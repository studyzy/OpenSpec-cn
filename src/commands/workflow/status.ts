/**
 * Status Command
 *
 * Displays artifact completion status for a change.
 */

import type { Ora } from 'ora';
import chalk from 'chalk';
import { getChangeDir } from '../../core/planning-home.js';
import {
  resolveRootForCommand,
  toPlanningHome,
  toRootOutput,
  withStoreFlag,
  isStoreSelectedRoot,
  findDeclaringProjectRoot,
} from '../../core/root-selection.js';
import {
  loadChangeContext,
  formatChangeStatus,
  type ChangeStatus,
} from '../../core/artifact-graph/index.js';
import { resolveNextStep } from '../../core/change-status-policy.js';
import { asStatus } from '../shared-output.js';
import {
  describeNestedChange,
  findNestedChanges,
} from '../../utils/nested-change.js';
import type { StoreDiagnostic } from '../../core/store/errors.js';
import {
  validateChangeExists,
  validateSchemaExists,
  getAvailableChanges,
  getStatusIndicator,
  getStatusColor,
} from './shared.js';

// -----------------------------------------------------------------------------
// Types
// -----------------------------------------------------------------------------

export interface StatusOptions {
  change?: string;
  all?: boolean;
  schema?: string;
  store?: string;
  storePath?: string;
  json?: boolean;
}

// -----------------------------------------------------------------------------
// Command Implementation
// -----------------------------------------------------------------------------

// A batch entry is either a fully loaded status or, for a change that failed
// to load, the change name plus the diagnostic — the sweep never aborts.
type BatchStatusEntry = ChangeStatus | { changeName: string; status: StoreDiagnostic[] };

// The --all --json failure null-shape. Root-selection failures (handled in
// resolveRootForCommand) and thrown errors (caught by the CLI wrapper) must
// emit the same shape, so both call sites reference this one constant.
export const BATCH_STATUS_FAILURE_PAYLOAD: Record<string, unknown> = {
  changes: [],
  root: null,
};

export async function statusCommand(options: StatusOptions): Promise<void> {
  if (options.all && options.change) {
    throw new Error('--all 和 --change 选项互斥。');
  }

  // The root resolves (and the store banner prints) before the spinner starts
  // so the two do not fight over stderr. The batch null-shape rides along so
  // a root-selection failure under --all --json still carries `changes: []`.
  const root = await resolveRootForCommand(options, {
    json: options.json,
    failurePayload: options.all ? BATCH_STATUS_FAILURE_PAYLOAD : undefined,
  });
  if (!root) {
    return;
  }

  let spinner: Ora | undefined;
  if (!options.json) {
    const { default: ora } = await import('ora');
    spinner = ora('正在加载变更状态...').start();
  }

  try {
    const planningHome = toPlanningHome(root);
    const projectRoot = root.path;
    const rootOutput = toRootOutput(root);
    const newChangeHint = withStoreFlag(root, 'openspec-cn new change <name>');

    // One store-flag decision serves the JSON `nextSteps` sentence and the text
    // `Next:` line, so a store-selected root can never carry `--store` in one
    // and drop it from the other.
    const storeOptions = isStoreSelectedRoot(root) ? { storeId: root.storeId } : {};
    // A store holds planning artifacts only; the project declaring it is
    // where implementation edits go (#2013).
    const implementationRoot = isStoreSelectedRoot(root)
      ? findDeclaringProjectRoot(root.storeId)
      : null;
    const statusOptions = implementationRoot
      ? { ...storeOptions, implementationRoot }
      : storeOptions;

    // Single definition of "load one change's status" so the batch and
    // single-change payloads can never drift apart.
    const loadStatus = (changeName: string): ChangeStatus =>
      formatChangeStatus(
        loadChangeContext(projectRoot, changeName, options.schema, {
          changeDir: getChangeDir(planningHome, changeName),
          planningHome,
        }),
        statusOptions
      );

    // Handle no-changes case gracefully — status is informational,
    // so "no changes" is a valid state, not an error.
    if (!options.change) {
      // Validate before the no-changes early return so a bogus --schema
      // fails the same way whether or not any change exists yet.
      if (options.all && options.schema) {
        validateSchemaExists(options.schema, projectRoot);
      }

      const available = await getAvailableChanges(projectRoot, root.changesDir);
      if (available.length === 0) {
        spinner?.stop();
        if (options.json) {
          console.log(
            JSON.stringify(
              { changes: [], message: '没有活跃的变更。', root: rootOutput },
              null,
              2
            )
          );
          return;
        }
        console.log(`没有活跃的变更。使用以下命令创建：${newChangeHint}`);
        return;
      }

      if (options.all) {
        // readdir order is platform-dependent; sort for deterministic output,
        // with the same comparator validate --all uses so the two batch
        // commands order a given change set identically.
        const entries: BatchStatusEntry[] = [];
        // The sweep reads each directory straight through `loadStatus`, so a
        // namespace folder wrapping nested changes would report a whole
        // artifact plan for work that is not there (#1846). It carries the same
        // per-change diagnostic a malformed change does.
        const nestedByName = new Map(
          (await findNestedChanges(root.changesDir, available)).map((finding) => [
            finding.name,
            finding,
          ])
        );
        for (const changeName of available.sort((a, b) => a.localeCompare(b))) {
          const nested = nestedByName.get(changeName);
          if (nested) {
            entries.push({
              changeName,
              status: [asStatus(new Error(describeNestedChange(nested)), 'change_error')],
            });
            continue;
          }
          try {
            entries.push(loadStatus(changeName));
          } catch (error) {
            // One malformed change must not blank the sweep; carry its
            // diagnostic in place and keep going.
            entries.push({ changeName, status: [asStatus(error, 'change_error')] });
          }
        }

        spinner?.stop();
        const failed = entries.some((entry) => !('artifacts' in entry));

        if (options.json) {
          console.log(JSON.stringify({ changes: entries, root: rootOutput }, null, 2));
          if (failed) {
            process.exitCode = 1;
          }
          return;
        }

        entries.forEach((entry, index) => {
          if (index > 0) {
            console.log();
          }
          if ('artifacts' in entry) {
            printStatusText(entry, storeOptions);
          } else {
            console.log(chalk.red(`✗ ${entry.changeName}: ${entry.status[0]?.message}`));
          }
        });
        // A partial load is still a failed command in both output modes;
        // JSON callers can parse the complete envelope independently of
        // the process exit code.
        if (failed) {
          process.exitCode = 1;
        }
        return;
      }

      // Changes exist but neither --change nor --all provided. Name --all
      // here too: it is the other way to answer this prompt, and a caller
      // who wants every change should not have to find it in --help.
      spinner?.stop();
      throw new Error(
        `缺少必需选项 --change（或使用 --all 查看所有活跃变更）。可用的变更：\n  ${available.join('\n  ')}`
      );
    }

    const changeName = await validateChangeExists(
      options.change,
      projectRoot,
      root.changesDir,
      { newChangeHint }
    );

    // Validate schema if explicitly provided
    if (options.schema) {
      validateSchemaExists(options.schema, projectRoot);
    }

    // loadChangeContext will auto-detect schema from metadata if not provided
    const status = loadStatus(changeName);

    spinner?.stop();

    if (options.json) {
      console.log(JSON.stringify({ ...status, root: rootOutput }, null, 2));
      return;
    }

    printStatusText(status, storeOptions);
  } catch (error) {
    spinner?.stop();
    throw error;
  }
}

export interface PrintStatusTextOptions {
  /** Selected store id, so the printed command carries `--store`. */
  storeId?: string;
}

export function printStatusText(status: ChangeStatus, options: PrintStatusTextOptions = {}): void {
  const doneCount = status.artifacts.filter((a) => a.status === 'done').length;
  const skippedCount = status.artifacts.filter((a) => a.status === 'skipped').length;
  const total = status.artifacts.length - skippedCount;

  console.log(`变更：${status.changeName}`);
  console.log(`Schema：${status.schemaName}`);
  if (status.preset) {
    console.log(`Preset: ${status.preset}`);
  }
  if (status.warnings) {
    for (const warning of status.warnings) {
      console.log(chalk.yellow(`警告：${warning}`));
    }
  }
  if (status.changeRoot) {
    console.log(`变更根目录：${status.changeRoot}`);
  }
  const skippedSuffix = skippedCount > 0 ? ` (${skippedCount} 已跳过)` : '';
  console.log(`进度：${doneCount}/${total} 个制品已完成${skippedSuffix}`);
  console.log();

  for (const artifact of status.artifacts) {
    const indicator = getStatusIndicator(artifact.status);
    const color = getStatusColor(artifact.status);
    let line = `${indicator} ${artifact.id}`;

    if (artifact.status === 'skipped') {
      line += color(' (已跳过：变更声明了 skip_specs)');
    }

    if (artifact.status === 'blocked' && artifact.missingDeps && artifact.missingDeps.length > 0) {
      line += color(`（被阻塞：${artifact.missingDeps.join(', ')}）`);
    }

    console.log(line);
  }

  // Derived from the same inputs as the JSON `nextSteps` sentence, so the two
  // surfaces always name the same command. Without this line the text surface
  // reports state and no verb, which leaves someone resuming a change - after a
  // lost session, or on a change they did not start - with nowhere to go.
  const nextStep = resolveNextStep({
    changeName: status.changeName,
    artifactStatuses: status.artifacts,
    allArtifactsComplete: status.isPlanningComplete,
    ...(options.storeId ? { storeId: options.storeId } : {}),
  });

  if (status.isPlanningComplete || nextStep) {
    console.log();
  }

  if (status.isPlanningComplete) {
    console.log(chalk.green('所有规划制品已完成！'));
  }

  if (nextStep) {
    console.log(`Next: ${nextStep.command}`);
  }
}
