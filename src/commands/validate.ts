import type { Ora } from 'ora';
import path from 'path';
import {
  describeNestedChange,
  findNestedChangesIn,
  NESTED_CHANGE_ISSUE_MARKER,
} from '../utils/nested-change.js';
import { Validator } from '../core/validation/validator.js';
import type { ValidationIssue } from '../core/validation/types.js';
import { VALIDATION_MESSAGES } from '../core/validation/constants.js';
import {
  resolveRootForCommand,
  toRootOutput,
  withStoreFlag,
  type ResolvedOpenSpecRoot,
  isStoreSelectedRoot,
} from '../core/root-selection.js';
import { canRenderSpinner, isInteractive, resolveNoInteractive } from '../utils/interactive.js';
import { getSpecIds } from '../utils/item-discovery.js';
import { getAvailableChanges } from './workflow/shared.js';
import { nearestMatches } from '../utils/match.js';
import { promises as fs } from 'fs';
import { getTaskProgressDetailForChange, type SchemaGlobCache } from '../utils/task-progress.js';
import { loadChangePreset } from '../utils/change-metadata.js';
import { FileSystemUtils } from '../utils/file-system.js';
import { folderStyleNameProblem } from '../core/id.js';
import { readConfigParseError } from '../core/project-config.js';
import { checkLifecycleConfigs } from '../core/lifecycle.js';

type ItemType = 'change' | 'spec';
/** Bulk results also carry project config checks (`validate --all` only). */
type BulkItemType = ItemType | 'config';

interface ExecuteOptions {
  all?: boolean;
  changes?: boolean;
  specs?: boolean;
  archived?: boolean;
  report?: string;
  type?: string;
  strict?: boolean;
  json?: boolean;
  noInteractive?: boolean;
  interactive?: boolean; // Commander sets this to false when --no-interactive is used
  concurrency?: string;
  store?: string;
  storePath?: string;
}

interface BulkItemResult {
  id: string;
  type: BulkItemType;
  valid: boolean;
  issues: { level: 'ERROR' | 'WARNING' | 'INFO'; path: string; message: string }[];
  durationMs: number;
}

type BulkScope = 'all' | 'changes' | 'specs' | 'archived';

interface BulkValidationResult<T extends BulkItemResult = BulkItemResult> {
  items: T[];
  summary: {
    totals: { items: number; passed: number; failed: number };
    byType: Partial<Record<BulkItemType, { items: number; passed: number; failed: number }>>;
  };
  root: ReturnType<typeof toRootOutput>;
}

/** Findings are a distinct report, not a partial full-v1 items collection. */
export function projectValidationFindings<T extends BulkItemResult>(full: BulkValidationResult<T>, scope: BulkScope) {
  const itemFindings = full.items.filter(item => item.issues.length > 0);
  return {
    report: {
      kind: 'validation-findings' as const,
      version: '1.0' as const,
      scope,
      returnedItems: itemFindings.length,
      totalItems: full.summary.totals.items,
    },
    itemFindings,
    summary: full.summary,
    root: full.root,
  };
}

export class ValidateCommand {
  async execute(itemName: string | undefined, options: ExecuteOptions = {}): Promise<void> {
    const bulk = options.all || options.changes || options.specs;
    let findingsScope: BulkScope | undefined;
    if (options.report !== undefined) {
      const message = options.report !== 'full' && options.report !== 'findings'
        ? `未知的校验报告类型 '${options.report}'。`
        : itemName !== undefined
          ? '校验报告不能与项目名称同时使用。'
          : options.archived && bulk
            ? '校验报告不能同时覆盖已归档和活跃范围。'
            : !options.archived && !bulk
              ? '校验报告需要显式的批量范围。'
              : undefined;
      if (message) {
        const fix = '请将 --report full|findings 与 --all、--changes、--specs 或 --archived 一起使用，且不要指定项目名称。不要同时覆盖已归档和活跃范围。';
        if (options.json) {
          console.log(JSON.stringify({ status: [{ severity: 'error', code: 'invalid_validation_report_request', message, fix }] }, null, 2));
        } else {
          console.error(`Error: ${message}`);
          console.error(`Fix: ${fix}`);
        }
        process.exitCode = 1;
        return;
      }
      if (options.report === 'findings') {
        findingsScope = options.archived ? 'archived'
          : options.all || (options.changes && options.specs) ? 'all'
            : options.changes ? 'changes' : 'specs';
      }
    }
    const root = await resolveRootForCommand(options, {
      json: options.json,
      ...(bulk ? { allowImplicitRoot: false } : {}),
    });
    if (!root) {
      return;
    }

    // Every other command ignores an unreadable or unparseable config with a
    // warning, so validate is where CI has to catch it (#1892).
    const configError = readConfigParseError(root.path);
    if (configError) {
      const unreadable = configError.kind === 'read';
      const message = unreadable
        ? `无法读取 ${configError.filePath}（${configError.message}）。`
        : `无法解析 ${configError.filePath}（${configError.message}）。`;
      const fix = unreadable
        ? `请把 ${configError.filePath} 变为可读文件，或将其删除。`
        : `请修复 ${configError.filePath} 中的 YAML 语法。`;
      const code = unreadable ? 'unreadable_config' : 'unparseable_config';
      if (options.json) {
        console.log(JSON.stringify({ status: [{ severity: 'error', code, message, fix }] }, null, 2));
      } else {
        console.error(`错误：${message}`);
        console.error(`修复：${fix}`);
      }
      process.exitCode = 1;
      return;
    }

    const interactive = isInteractive(options);

    // Archived-task linting is its own scope: it checks task completion of
    // already-archived changes, not delta specs (whose operations are already
    // applied). Handled before the other bulk flags so `--archived` is explicit
    // and never alters an existing invocation's behavior (#205).
    if (options.archived) {
      await this.runArchivedTaskValidation(root, {
        json: !!options.json,
        noInteractive: resolveNoInteractive(options),
        findingsScope,
      });
      return;
    }

    // Handle bulk flags first
    if (bulk) {
      await this.runBulkValidation(root, {
        changes: !!options.all || !!options.changes,
        specs: !!options.all || !!options.specs,
        config: !!options.all,
      }, { strict: !!options.strict, json: !!options.json, concurrency: options.concurrency, noInteractive: resolveNoInteractive(options), findingsScope });
      return;
    }

    // No item and no flags
    if (!itemName) {
      if (interactive) {
        await this.runInteractiveSelector(root, { strict: !!options.strict, json: !!options.json, concurrency: options.concurrency });
        return;
      }
      this.printNonInteractiveHint(root);
      process.exitCode = 1;
      return;
    }

    // Direct item validation with type detection or override
    const typeOverride = this.normalizeType(options.type);
    await this.validateDirectItem(root, itemName, { typeOverride, strict: !!options.strict, json: !!options.json });
  }

  private normalizeType(value?: string): ItemType | undefined {
    if (!value) return undefined;
    const v = value.toLowerCase();
    if (v === 'change' || v === 'spec') return v;
    return undefined;
  }

  /**
   * Resolve change IDs by directory existence within the resolved root — the
   * same rule `openspec status`/`instructions` use (`getAvailableChanges`) —
   * rather than requiring `proposal.md`. This lets `validate` resolve a
   * scaffolded or still-authoring change that the sibling commands already
   * resolve (#1182). Sorted to preserve the prior `getActiveChangeIds` ordering.
   */
  private async listChangeIds(root: ResolvedOpenSpecRoot): Promise<string[]> {
    const ids = await getAvailableChanges(root.path, root.changesDir);
    return ids.sort();
  }

  private async runInteractiveSelector(root: ResolvedOpenSpecRoot, opts: { strict: boolean; json: boolean; concurrency?: string }): Promise<void> {
    const { select } = await import('@inquirer/prompts');
    const choice = await select({
      message: '您想要验证什么？',
      choices: [
        { name: '全部（变更 + 规范）', value: 'all' },
        { name: '所有变更', value: 'changes' },
        { name: '所有规范', value: 'specs' },
        { name: '选择特定的变更或规范', value: 'one' },
      ],
    });

    if (choice === 'all') return this.runBulkValidation(root, { changes: true, specs: true }, opts);
    if (choice === 'changes') return this.runBulkValidation(root, { changes: true, specs: false }, opts);
    if (choice === 'specs') return this.runBulkValidation(root, { changes: false, specs: true }, opts);

    // one
    const [changes, specs] = await Promise.all([this.listChangeIds(root), getSpecIds(root.path)]);
    const items: { name: string; value: { type: ItemType; id: string } }[] = [];
    items.push(...changes.map(id => ({ name: `change/${id}`, value: { type: 'change' as const, id } })));
    items.push(...specs.map(id => ({ name: `spec/${id}`, value: { type: 'spec' as const, id } })));
    if (items.length === 0) {
      console.error('未找到要验证的项目。');
      process.exitCode = 1;
      return;
    }
    const picked = await select<{ type: ItemType; id: string }>({ message: '选择一个项目', choices: items });
    await this.validateByType(root, picked.type, picked.id, opts);
  }

  private printNonInteractiveHint(root: ResolvedOpenSpecRoot): void {
    console.error('没有可验证的内容。请尝试以下之一：');
    console.error(`  ${withStoreFlag(root, 'openspec-cn validate --all')}`);
    console.error(`  ${withStoreFlag(root, 'openspec-cn validate --changes')}`);
    console.error(`  ${withStoreFlag(root, 'openspec-cn validate --specs')}`);
    console.error(`  ${withStoreFlag(root, 'openspec-cn validate <item-name>')}`);
    console.error('或在交互式终端中运行。');
  }

  private async validateDirectItem(root: ResolvedOpenSpecRoot, itemName: string, opts: { typeOverride?: ItemType; strict: boolean; json: boolean }): Promise<void> {
    const [changes, specs] = await Promise.all([this.listChangeIds(root), getSpecIds(root.path)]);
    const isChange = changes.includes(itemName);
    const isSpec = specs.includes(itemName);

    const type = opts.typeOverride ?? (isChange ? 'change' : isSpec ? 'spec' : undefined);

    if (!type) {
      const suggestions = nearestMatches(itemName, [...changes, ...specs]);
      const message = suggestions.length
        ? `未知项目 '${itemName}'。您是否想要：${suggestions.join(', ')}?`
        : `未知项目 '${itemName}'。`;
      if (opts.json) {
        console.log(
          JSON.stringify(
            { status: [{ severity: 'error', code: 'unknown_item', message }] },
            null,
            2
          )
        );
      } else {
        console.error(message);
      }
      process.exitCode = 1;
      return;
    }

    if (!opts.typeOverride && isChange && isSpec) {
      if (opts.json) {
        console.log(
          JSON.stringify(
            {
              status: [
                {
                  severity: 'error',
                  code: 'ambiguous_item',
                  message: `模糊的项目 '${itemName}' 同时匹配变更和规范。`,
                  fix: '传递 --type change|spec。',
                },
              ],
            },
            null,
            2
          )
        );
        process.exitCode = 1;
        return;
      }
      console.error(`模糊的项目 '${itemName}' 同时匹配变更和规范。`);
      // The noun-form commands are cwd-based and cannot reach a selected store.
      if (isStoreSelectedRoot(root)) {
        console.error('传递 --type change|spec。');
      } else {
        console.error('传递 --type change|spec，或使用：openspec-cn change validate / openspec-cn spec validate');
      }
      process.exitCode = 1;
      return;
    }

    await this.validateByType(root, type, itemName, opts);
  }

  /**
   * A namespace folder wrapping nested change directories has no deltas of its
   * own and never will. The usual "add a delta spec" error points the author at
   * a directory that is not the change, so the nesting is reported instead
   * (#1846). Returns undefined for every ordinary change.
   */
  private async nestedChangeReport(
    root: ResolvedOpenSpecRoot,
    id: string
  ): Promise<{ valid: false; issues: ValidationIssue[] } | undefined> {
    const nested = await findNestedChangesIn(root.changesDir, id);
    if (!nested) return undefined;
    return {
      valid: false,
      issues: [{ level: 'ERROR', path: 'file', message: describeNestedChange(nested) }],
    };
  }

  private async validateByType(root: ResolvedOpenSpecRoot, type: ItemType, id: string, opts: { strict: boolean; json: boolean }): Promise<void> {
    // `--type` skips the membership check above, so the name still has to be
    // guarded before it is joined onto a directory. `show` already rejects a
    // traversing id.
    //
    // Spec ids are nested (`specs/<area>/<capability>/spec.md`, #1353), so the
    // guard runs per segment - rejecting the whole id for containing a `/`
    // would break every nested capability, including the hint that
    // `validate --specs` prints. Change names are flat, so they keep the
    // whole-value check.
    const nameProblem =
      type === 'change'
        ? folderStyleNameProblem(id, '变更名称')
        : (id.split('/').map((segment) => folderStyleNameProblem(segment, 'Spec id')).find(Boolean) ?? null);
    if (nameProblem) {
      if (opts.json) {
        console.log(
          JSON.stringify(
            { status: [{ severity: 'error', code: 'invalid_item', message: nameProblem }] },
            null,
            2
          )
        );
      } else {
        console.error(nameProblem);
      }
      process.exitCode = 1;
      return;
    }
    const validator = new Validator(opts.strict);
    if (type === 'change') {
      const changeDir = path.join(root.changesDir, id);
      const start = Date.now();
      const nestedReport = await this.nestedChangeReport(root, id);
      if (nestedReport) {
        this.printReport('change', id, nestedReport, Date.now() - start, opts.json, root);
        process.exitCode = 1;
        return;
      }
      loadChangePreset(changeDir, root.path);
      const report = await validator.validateChangeDeltaSpecs(changeDir, {
        mainSpecsDir: root.specsDir,
        projectRoot: root.path,
      });
      const durationMs = Date.now() - start;
      this.printReport('change', id, report, durationMs, opts.json, root);
      // Non-zero exit if invalid (keeps enriched output test semantics)
      process.exitCode = report.valid ? 0 : 1;
      return;
    }
    const file = path.join(root.specsDir, id, 'spec.md');
    const start = Date.now();
    const report = await validator.validateSpec(file);
    const durationMs = Date.now() - start;
    this.printReport('spec', id, report, durationMs, opts.json, root);
    process.exitCode = report.valid ? 0 : 1;
  }

  private printReport(type: ItemType, id: string, report: { valid: boolean; issues: any[] }, durationMs: number, json: boolean, root: ResolvedOpenSpecRoot): void {
    if (json) {
      const out = { items: [{ id, type, valid: report.valid, issues: report.issues, durationMs }], summary: { totals: { items: 1, passed: report.valid ? 1 : 0, failed: report.valid ? 0 : 1 }, byType: { [type]: { items: 1, passed: report.valid ? 1 : 0, failed: report.valid ? 0 : 1 } } }, version: '1.0', root: toRootOutput(root) };
      console.log(JSON.stringify(out, null, 2));
      return;
    }
    if (report.valid) {
      console.log(`${type === 'change' ? '变更' : '规范'} '${id}' 验证通过`);
    } else {
      console.error(`${type === 'change' ? '变更' : '规范'} '${id}' 存在问题`);
    }
    for (const issue of report.issues) {
      const prefix = issue.level === 'ERROR' ? '✗' : issue.level === 'WARNING' ? '⚠' : 'ℹ';
      console.error(`${prefix} [${issue.level}] ${issue.path}: ${issue.message}`);
    }
    if (!report.valid) {
      this.printNextSteps(type, id, root, report.issues);
    }
  }

  private printNextSteps(type: ItemType, id: string, root: ResolvedOpenSpecRoot, issues: Array<{ message: string }> = []): void {
    const bullets: string[] = [];
    // The delta-authoring bullets contradict a marker-related error ("add
    // deltas" vs "remove skip_specs or the files"), so branch on the exact
    // marker messages - the generic no-deltas guidance also mentions
    // skip_specs, which must not trigger this.
    const conflictIssue = issues.some(i =>
      i.message.includes(VALIDATION_MESSAGES.CHANGE_SKIP_SPECS_CONFLICT)
    );
    const invalidMarkerIssue = issues.some(i =>
      i.message.includes(VALIDATION_MESSAGES.CHANGE_SKIP_SPECS_INVALID_METADATA)
    );
    // A namespace folder has no deltas to author, so the delta-authoring
    // bullets below would point at a directory that is not the change (#1846).
    const nestedIssue = issues.some(i => i.message.includes(NESTED_CHANGE_ISSUE_MARKER));
    if (type === 'change' && nestedIssue) {
      bullets.push('- 将每个嵌套的变更直接移动到 openspec/changes/ 下，并把命名空间并入其名称');
      bullets.push('- 只有 specs 可以按领域嵌套；变更目录始终是平铺的');
    } else if (type === 'change' && conflictIssue) {
      bullets.push('- 此变更声明了 skip_specs（无 spec deltas）：请删除 specs/ 下的文件；如果需求确实发生了变化，则从 .openspec.yaml 中移除 skip_specs');
      bullets.push('- 只有当 .openspec.yaml 是有效的变更元数据时，skip_specs 才会生效（需要已知的 schema 或已链接的预设）');
    } else if (type === 'change' && invalidMarkerIssue) {
      bullets.push('- 请修复 .openspec.yaml，使 skip_specs 标记能够生效（需要已知的 schema 或已链接的预设）');
      bullets.push('- 或者从 .openspec.yaml 中移除 skip_specs，改为添加 delta specs');
    } else if (type === 'change') {
      bullets.push('- 确保变更在 specs/ 中有 deltas：使用 ## ADDED/MODIFIED/REMOVED/RENAMED Requirements 标题');
      bullets.push('- 每个需求必须包含至少一个 #### Scenario: 块');
      bullets.push(`- 调试解析的 deltas：${withStoreFlag(root, `openspec-cn show ${id} --json --deltas-only`)}`);
    } else {
      bullets.push('- 确保规范包含 ## Purpose 和 ## Requirements 部分');
      bullets.push('- 每个需求必须包含至少一个 #### Scenario: 块');
      bullets.push('- 使用 --json 重新运行以查看结构化报告');
    }
    console.error('后续步骤：');
    bullets.forEach(b => console.error(`  ${b}`));
  }

  private printFindingsReport(full: BulkValidationResult, scope: BulkScope, json: boolean, root: ResolvedOpenSpecRoot): void {
    const findings = projectValidationFindings(full, scope);
    if (json) {
      console.log(JSON.stringify(findings, null, 2));
      return;
    }
    console.log(`范围：${scope}（共 ${findings.report.totalItems} 项）`);
    if (findings.itemFindings.length === 0) {
      console.log('无发现项。');
    }
    for (const item of findings.itemFindings) {
      console.error(`${item.type}/${item.id}`);
      for (const issue of item.issues) {
        console.error(`  [${issue.level}] ${issue.path}: ${issue.message}`);
      }
    }
    const totals = findings.summary.totals;
    console.log(`汇总：通过 ${totals.passed} 项，失败 ${totals.failed} 项（共 ${totals.items} 项）`);
    if (scope !== 'archived') this.printBulkDetails(full.items, root);
  }

  private printBulkDetails(results: BulkItemResult[], root: ResolvedOpenSpecRoot): void {
    const firstFailure = results.find((res) => !res.valid);
    if (firstFailure?.type === 'config') {
      console.log(`详情：${withStoreFlag(root, 'openspec-cn lifecycle actions')}`);
    } else if (firstFailure) {
      const storeFlag = isStoreSelectedRoot(root) ? ` --store ${root.storeId}` : '';
      console.log(
        `详情：openspec-cn validate ${firstFailure.id} --type ${firstFailure.type}${storeFlag}`
      );
    }
  }

  private async runBulkValidation(root: ResolvedOpenSpecRoot, scope: { changes: boolean; specs: boolean; config?: boolean }, opts: { strict: boolean; json: boolean; concurrency?: string; noInteractive?: boolean; findingsScope?: BulkScope }): Promise<void> {
    let spinner: Ora | undefined;
    if (!opts.json && isInteractive(opts) && canRenderSpinner()) {
      const { default: ora } = await import('ora');
      spinner = ora('正在验证...').start();
    }
    const [changeIds, specIds] = await Promise.all([
      scope.changes ? this.listChangeIds(root) : Promise.resolve<string[]>([]),
      scope.specs ? getSpecIds(root.path) : Promise.resolve<string[]>([]),
    ]);

    const DEFAULT_CONCURRENCY = 6;
    const maxSuggestions = 5; // used by nearestMatches
    const concurrency = normalizeConcurrency(opts.concurrency) ?? normalizeConcurrency(process.env.OPENSPEC_CONCURRENCY) ?? DEFAULT_CONCURRENCY;
    const validator = new Validator(opts.strict);
    const queue: Array<() => Promise<BulkItemResult>> = [];

    for (const id of changeIds) {
      queue.push(async () => {
        const start = Date.now();
        const changeDir = path.join(root.changesDir, id);
        const nestedReport = await this.nestedChangeReport(root, id);
        if (nestedReport) {
          return {
            id,
            type: 'change' as const,
            valid: false,
            issues: nestedReport.issues,
            durationMs: Date.now() - start,
          };
        }
        loadChangePreset(changeDir, root.path);
        const report = await validator.validateChangeDeltaSpecs(changeDir, {
          mainSpecsDir: root.specsDir,
          projectRoot: root.path,
        });
        const durationMs = Date.now() - start;
        return { id, type: 'change' as const, valid: report.valid, issues: report.issues, durationMs };
      });
    }
    // Strict lifecycle config is checked by --all only, so a lifecycle typo
    // never blocks --specs, --changes, or single-item validation.
    const lifecycleIssues = scope.config ? checkLifecycleConfigs(root) : null;
    const configResults: BulkItemResult[] = lifecycleIssues === null ? [] : [{
      id: 'lifecycle',
      type: 'config',
      valid: lifecycleIssues.length === 0,
      issues: lifecycleIssues.map((message) => ({ level: 'ERROR' as const, path: 'lifecycle', message })),
      durationMs: 0,
    }];
    for (const id of specIds) {
      queue.push(async () => {
        const start = Date.now();
        const file = path.join(root.specsDir, id, 'spec.md');
        const report = await validator.validateSpec(file);
        const durationMs = Date.now() - start;
        return { id, type: 'spec' as const, valid: report.valid, issues: report.issues, durationMs };
      });
    }

    if (queue.length === 0 && configResults.length === 0) {
      spinner?.stop();

      const summary = {
        totals: { items: 0, passed: 0, failed: 0 },
        byType: {
          ...(scope.changes ? { change: { items: 0, passed: 0, failed: 0 } } : {}),
          ...(scope.specs ? { spec: { items: 0, passed: 0, failed: 0 } } : {}),
        },
      } as const;

      if (opts.findingsScope) {
        this.printFindingsReport({ items: [], summary, root: toRootOutput(root) }, opts.findingsScope, opts.json, root);
      } else if (opts.json) {
        const out = { items: [] as BulkItemResult[], summary, version: '1.0', root: toRootOutput(root) };
        console.log(JSON.stringify(out, null, 2));
      } else {
        console.log('未找到要验证的项目。');
      }

      process.exitCode = 0;
      return;
    }

    const results: BulkItemResult[] = [];
    let index = 0;
    let running = 0;
    let passed = 0;
    let failed = 0;

    // A config-only run has an empty queue, and next() would never resolve.
    if (queue.length > 0) await new Promise<void>((resolve) => {
      const next = () => {
        while (running < concurrency && index < queue.length) {
          const currentIndex = index++;
          const task = queue[currentIndex];
          running++;
          if (spinner) spinner.text = `正在验证 (${currentIndex + 1}/${queue.length})...`;
          task()
            .then(res => {
              results.push(res);
              if (res.valid) passed++; else failed++;
            })
            .catch((error: any) => {
              const message = error?.message || '未知错误';
              const res: BulkItemResult = { id: getPlannedId(currentIndex, changeIds, specIds) ?? 'unknown', type: getPlannedType(currentIndex, changeIds, specIds) ?? 'change', valid: false, issues: [{ level: 'ERROR', path: 'file', message }], durationMs: 0 };
              results.push(res);
              failed++;
            })
            .finally(() => {
              running--;
              if (index >= queue.length && running === 0) resolve();
              else next();
            });
        }
      };
      next();
    });

    spinner?.stop();

    results.sort((a, b) => a.id.localeCompare(b.id));
    for (const res of configResults) {
      results.push(res);
      if (res.valid) passed++; else failed++;
    }
    const summary = {
      totals: { items: results.length, passed, failed },
      byType: {
        ...(scope.changes ? { change: summarizeType(results, 'change') } : {}),
        ...(scope.specs ? { spec: summarizeType(results, 'spec') } : {}),
        ...(configResults.length > 0 ? { config: summarizeType(results, 'config') } : {}),
      },
    } as const;

    if (opts.findingsScope) {
      this.printFindingsReport({ items: results, summary, root: toRootOutput(root) }, opts.findingsScope, opts.json, root);
    } else if (opts.json) {
      const out = { items: results, summary, version: '1.0', root: toRootOutput(root) };
      console.log(JSON.stringify(out, null, 2));
    } else {
      for (const res of results) {
        if (res.valid) console.log(`✓ ${res.type}/${res.id}`);
        else console.error(`✗ ${res.type}/${res.id}`);
        for (const issue of res.issues) {
          const prefix = issue.level === 'ERROR' ? '✗' : issue.level === 'WARNING' ? '⚠' : 'ℹ';
          console.error(`  ${prefix} [${issue.level}] ${issue.path}: ${issue.message}`);
        }
      }
      console.log(`汇总：通过 ${summary.totals.passed} 项，失败 ${summary.totals.failed} 项（共 ${summary.totals.items} 项）`);
      this.printBulkDetails(results, root);
    }

    process.exitCode = failed > 0 ? 1 : 0;
  }

  /**
   * Lists archived change ids from the resolved root's archive directory,
   * mirroring `getArchivedChangeIds` but store-aware (uses `root.archiveDir`
   * rather than a cwd-relative path). Directories only, hidden entries skipped.
   *
   * Only a missing archive directory (ENOENT) is an empty list; a permission
   * error, an I/O error, or an `archive` path that is a file (ENOTDIR) is a real
   * failure and must not read as "no archived changes" — that would let a
   * pre-commit lint pass without inspecting anything (#205).
   */
  private async listArchivedChangeIds(root: ResolvedOpenSpecRoot): Promise<string[]> {
    try {
      const entries = await fs.readdir(root.archiveDir, { withFileTypes: true });
      return entries
        .filter((entry) => entry.isDirectory() && !entry.name.startsWith('.'))
        .map((entry) => entry.name)
        .sort();
    } catch (error: any) {
      if (error?.code === 'ENOENT') return [];
      throw error;
    }
  }

  /**
   * Validates that every archived change has all of its tasks completed.
   *
   * An archived change is expected to be finished; an archived change with
   * unchecked tasks is a real integrity problem the normal validate flow never
   * surfaces, because active-change discovery excludes the archive directory
   * (#205). Reuses the same task-progress counting `status`, `list`, and
   * `archive` rely on, so what counts as a task never forks. Changes with no
   * tasks pass (nothing to complete).
   */
  private async runArchivedTaskValidation(
    root: ResolvedOpenSpecRoot,
    opts: { json: boolean; noInteractive?: boolean; findingsScope?: BulkScope }
  ): Promise<void> {
    // List first (may throw on a real archive-read failure), then start the
    // spinner so a thrown error never leaves a spinner spinning.
    const ids = await this.listArchivedChangeIds(root);
    let spinner: Ora | undefined;
    if (!opts.json && isInteractive(opts) && canRenderSpinner()) {
      const { default: ora } = await import('ora');
      spinner = ora('正在验证归档变更...').start();
    }

    // The archive is append-only and can hold thousands of changes; a single
    // run resolves them all under one constant projectRoot (root.path), so
    // memoize the schema→glob lookup to avoid re-parsing the same schema.yaml
    // once per change. The loop is intentionally sequential: the per-change work
    // is dominated by synchronous schema/config resolution, which a promise pool
    // cannot overlap on Node's single thread — a pool would add complexity for
    // no real gain here.
    const schemaGlobCache: SchemaGlobCache = new Map();
    const results: BulkItemResult[] = [];
    let passed = 0;
    let failed = 0;
    for (const id of ids) {
      const start = Date.now();
      const issues: BulkItemResult['issues'] = [];
      try {
        // The explicit root.path override is load-bearing: an archived change
        // lives one directory deeper (changes/archive/<id>), so the default
        // "../../.." projectRoot derivation would be wrong without it.
        const progress = await getTaskProgressDetailForChange(root.archiveDir, id, root.path, schemaGlobCache);
        // A tasks file that exists but cannot be read must fail loudly, not be
        // silently counted as "no tasks" and pass. Report one issue per file,
        // pathed like every other validate issue (POSIX, root-relative).
        for (const file of progress.unreadable) {
          issues.push({
            level: 'ERROR',
            path: FileSystemUtils.toPosixPath(path.relative(root.path, file)),
            message: 'could not read task file',
          });
        }
        const incomplete = Math.max(progress.total - progress.completed, 0);
        if (incomplete > 0) {
          issues.push({
            level: 'ERROR',
            path: 'tasks.md',
            message: `${incomplete} 个未完成的任务（已完成 ${progress.completed}/${progress.total}）`,
          });
        }
      } catch (error: any) {
        issues.push({ level: 'ERROR', path: 'tasks.md', message: error?.message || '未知错误' });
      }
      const valid = issues.length === 0;
      if (valid) passed++; else failed++;
      results.push({ id, type: 'change', valid, issues, durationMs: Date.now() - start });
    }

    spinner?.stop();

    const summary = {
      totals: { items: results.length, passed, failed },
      byType: { change: summarizeType(results, 'change') },
    } as const;

    if (opts.findingsScope) {
      this.printFindingsReport({ items: results, summary, root: toRootOutput(root) }, opts.findingsScope, opts.json, root);
      process.exitCode = failed > 0 ? 1 : 0;
      return;
    }

    if (opts.json) {
      const out = { items: results, summary, version: '1.0', root: toRootOutput(root) };
      console.log(JSON.stringify(out, null, 2));
      process.exitCode = failed > 0 ? 1 : 0;
      return;
    }

    if (results.length === 0) {
      console.log('未找到已归档的变更。');
      process.exitCode = 0;
      return;
    }

    // Use the same `<type>/<id>` prefix bulk validation prints, so the plain
    // output maps to the JSON `type` ('change') and stays greppable the same way.
    for (const res of results) {
      if (res.valid) {
        console.log(`✓ change/${res.id}`);
      } else {
        console.error(`✗ change/${res.id}`);
        for (const issue of res.issues) {
          const prefix = issue.level === 'ERROR' ? '✗' : issue.level === 'WARNING' ? '⚠' : 'ℹ';
          console.error(`  ${prefix} ${issue.message}`);
        }
      }
    }
    console.log(`合计：${summary.totals.passed} 通过，${summary.totals.failed} 失败（共 ${summary.totals.items} 项）`);
    process.exitCode = failed > 0 ? 1 : 0;
  }
}

function summarizeType(results: BulkItemResult[], type: BulkItemType) {
  const filtered = results.filter(r => r.type === type);
  const items = filtered.length;
  const passed = filtered.filter(r => r.valid).length;
  const failed = items - passed;
  return { items, passed, failed };
}

function normalizeConcurrency(value?: string): number | undefined {
  if (!value) return undefined;
  const n = parseInt(value, 10);
  if (Number.isNaN(n) || n <= 0) return undefined;
  return n;
}

function getPlannedId(index: number, changeIds: string[], specIds: string[]): string | undefined {
  const totalChanges = changeIds.length;
  if (index < totalChanges) return changeIds[index];
  const specIndex = index - totalChanges;
  return specIds[specIndex];
}

function getPlannedType(index: number, changeIds: string[], specIds: string[]): ItemType | undefined {
  const totalChanges = changeIds.length;
  if (index < totalChanges) return 'change';
  const specIndex = index - totalChanges;
  if (specIndex >= 0 && specIndex < specIds.length) return 'spec';
  return undefined;
}
