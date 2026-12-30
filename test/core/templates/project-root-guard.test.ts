import { describe, expect, it } from 'vitest';

import {
  PROJECT_ROOT_GUARD,
  ROUTER_PROJECT_ROOT_GUARD,
} from '../../../src/core/templates/workflows/project-root.js';
import { EXPLORE_PROJECT_CHECK, EXPLORE_STORE_SELECTION } from '../../../src/core/templates/workflows/explore.js';
import { APPLY_PROJECT_CHECK } from '../../../src/core/templates/workflows/apply-change.js';
import { SYNC_PROJECT_CHECK } from '../../../src/core/templates/workflows/sync-specs.js';
import { ARCHIVE_PROJECT_CHECK } from '../../../src/core/templates/workflows/archive-change.js';
import { VERIFY_PROJECT_CHECK } from '../../../src/core/templates/workflows/verify-change.js';
import { BULK_ARCHIVE_PROJECT_CHECK } from '../../../src/core/templates/workflows/bulk-archive-change.js';
import {
  generateSkillContent,
  getSkillTemplates,
} from '../../../src/core/shared/skill-generation.js';

/**
 * Regression coverage for #1645 and #2363.
 *
 * Skills are installed once per machine and offered in every repository,
 * including ones that never ran `openspec init`. Nothing in the CLI stops the
 * workflow there - `openspec new change` falls back to an implicit root and
 * creates `openspec/` wherever the agent is standing - so the guard has to
 * live in the instructions themselves, in every workflow and in the router
 * skill.
 */
describe('project root guard', () => {
  // Explore states the check in its own words and keeps the no-root
  // instructions in references/project-recovery.md. Propose uses Explore's
  // check and keeps the rest of the shared guard in its own reference.
  // Apply keeps the shared check's first paragraph and moves the rest to
  // references/project-recovery.md.
  // Update uses Explore's check, as Propose does.
  // Sync has its own one-sentence check, in Explore's shape: it names the one
  // thing Sync writes, a main spec.
  // Archive has its own check in the same shape: it names the two things
  // Archive writes, a main spec and the change's folder.
  // Verify has its own check in the same shape. It writes nothing, so it
  // says "Before verifying".
  // Bulk archive has Archive's check with "a change" for "the change".
  const guardFor = (workflowId: string) => {
    if (workflowId === 'router') return ROUTER_PROJECT_ROOT_GUARD;
    if (workflowId === 'explore') return EXPLORE_PROJECT_CHECK;
    if (workflowId === 'propose') return EXPLORE_PROJECT_CHECK;
    if (workflowId === 'apply') return APPLY_PROJECT_CHECK;
    if (workflowId === 'update') return EXPLORE_PROJECT_CHECK;
    if (workflowId === 'sync') return SYNC_PROJECT_CHECK;
    if (workflowId === 'archive') return ARCHIVE_PROJECT_CHECK;
    if (workflowId === 'verify') return VERIFY_PROJECT_CHECK;
    if (workflowId === 'bulk-archive') return BULK_ARCHIVE_PROJECT_CHECK;
    return PROJECT_ROOT_GUARD;
  };

  it('warns about an uninitialized project in every deployed skill including the router', () => {
    for (const { template, dirName, workflowId } of getSkillTemplates()) {
      const content = generateSkillContent(template, 'PARITY-BASELINE');
      expect(content, dirName).toContain(guardFor(workflowId));
    }

    const explore = getSkillTemplates().find(({ workflowId }) => workflowId === 'explore')!.template;
    const recovery = explore.references?.['project-recovery.md'] ?? '';
    expect(EXPLORE_PROJECT_CHECK).toContain('references/project-recovery.md');
    for (const part of ['**自动选用**', '**明确要求 OpenSpec**', '绝不能把创建根目录当作副作用']) {
      expect(recovery, part).toContain(part);
    }

    // Apply's check and its reference together still carry the whole shared guard.
    const apply = getSkillTemplates().find(({ workflowId }) => workflowId === 'apply')!.template;
    const applyRecovery = apply.references?.['project-recovery.md'] ?? '';
    expect(APPLY_PROJECT_CHECK).toContain('references/project-recovery.md');
    for (const paragraph of PROJECT_ROOT_GUARD.split('\n\n')) {
      expect(`${APPLY_PROJECT_CHECK}\n\n${applyRecovery}`, paragraph).toContain(paragraph);
    }

    // Propose uses Explore's check. Its reference carries the shared guard's
    // other paragraphs, word for word.
    const propose = getSkillTemplates().find(({ workflowId }) => workflowId === 'propose')!.template;
    const proposeRecovery = propose.references?.['project-recovery.md'] ?? '';
    for (const paragraph of PROJECT_ROOT_GUARD.split('\n\n').slice(1)) {
      expect(proposeRecovery, paragraph).toContain(paragraph);
    }

    // Update splits the shared guard the same way as Propose.
    const update = getSkillTemplates().find(({ workflowId }) => workflowId === 'update')!.template;
    const updateRecovery = update.references?.['project-recovery.md'] ?? '';
    for (const paragraph of PROJECT_ROOT_GUARD.split('\n\n').slice(1)) {
      expect(updateRecovery, paragraph).toContain(paragraph);
    }

    // Sync splits the shared guard the same way as Propose and Update.
    const sync = getSkillTemplates().find(({ workflowId }) => workflowId === 'sync')!.template;
    const syncRecovery = sync.references?.['project-recovery.md'] ?? '';
    expect(SYNC_PROJECT_CHECK).toContain('references/project-recovery.md');
    for (const paragraph of PROJECT_ROOT_GUARD.split('\n\n').slice(1)) {
      expect(syncRecovery, paragraph).toContain(paragraph);
    }

    // Archive splits the shared guard the same way as Propose, Update and Sync.
    const archive = getSkillTemplates().find(({ workflowId }) => workflowId === 'archive')!.template;
    const archiveRecovery = archive.references?.['project-recovery.md'] ?? '';
    expect(ARCHIVE_PROJECT_CHECK).toContain('references/project-recovery.md');
    for (const paragraph of PROJECT_ROOT_GUARD.split('\n\n').slice(1)) {
      expect(archiveRecovery, paragraph).toContain(paragraph);
    }

    // Verify splits the shared guard the same way as Propose, Update and Sync.
    const verify = getSkillTemplates().find(({ workflowId }) => workflowId === 'verify')!.template;
    const verifyRecovery = verify.references?.['project-recovery.md'] ?? '';
    expect(VERIFY_PROJECT_CHECK).toContain('references/project-recovery.md');
    for (const paragraph of PROJECT_ROOT_GUARD.split('\n\n').slice(1)) {
      expect(verifyRecovery, paragraph).toContain(paragraph);
    }

    // Bulk archive splits the shared guard the same way as Propose, Update and Sync.
    const bulkArchive = getSkillTemplates().find(({ workflowId }) => workflowId === 'bulk-archive')!.template;
    const bulkArchiveRecovery = bulkArchive.references?.['project-recovery.md'] ?? '';
    expect(BULK_ARCHIVE_PROJECT_CHECK).toContain('references/project-recovery.md');
    for (const paragraph of PROJECT_ROOT_GUARD.split('\n\n').slice(1)) {
      expect(bulkArchiveRecovery, paragraph).toContain(paragraph);
    }
  });

  it('checks the project root before routing to references or picking a skill (#2363)', () => {
    const { template } = getSkillTemplates().find(({ workflowId }) => workflowId === 'router')!;
    const { instructions, references } = template;
    const guardStart = instructions.indexOf(ROUTER_PROJECT_ROOT_GUARD);
    const guardEnd = guardStart + ROUTER_PROJECT_ROOT_GUARD.length;
    const pickSkillStart = instructions.indexOf('**挑选 skill**');
    expect(guardStart).toBeGreaterThanOrEqual(0);
    expect(guardEnd).toBeLessThan(pickSkillStart);
    const routes = instructions.slice(guardEnd, pickSkillStart);
    for (const file of Object.keys(references ?? {})) {
      expect(routes).toContain(`references/${file}`);
    }
    expect(instructions).not.toContain('**如果本项目尚未使用 OpenSpec**');
    expect(ROUTER_PROJECT_ROOT_GUARD).not.toContain('在第一个会写入任何内容的步骤之前');
    expect(ROUTER_PROJECT_ROOT_GUARD).toContain(
      '常规帮助、安装与故障排查（`references/answers.md`）不需要项目根目录'
    );
    expect(ROUTER_PROJECT_ROOT_GUARD).toContain(
      '对于项目相关的请求，在回答、判断 OpenSpec 是否适用或挑选工作流之前先检查根目录'
    );
  });

  // The CN guard ships verbatim in skills; keep its Chinese branch anchors and
  // declared-store wording pinned in both variants. Propose states the check
  // in Explore's words and keeps the other paragraphs in a reference.
  it('keeps the localized guard branches in both guard variants', () => {
    const propose = getSkillTemplates().find(({ workflowId }) => workflowId === 'propose')!.template;
    const proposeRecovery = propose.references?.['project-recovery.md'] ?? '';
    const proposeGuard = [
      EXPLORE_STORE_SELECTION,
      guardFor('propose'),
      proposeRecovery.slice(0, proposeRecovery.indexOf('## 步骤 2')),
    ].join('\n\n');
    const guards: Array<[string, string]> = [
      ['propose', proposeGuard],
      ['router', guardFor('router')],
    ];
    for (const [workflowId, guard] of guards) {
      expect(guard, workflowId).toContain('**项目检查：**');
      expect(guard, workflowId).toContain('openspec-cn list --json');
      expect(guard, workflowId).toContain(
        workflowId === 'propose'
          ? '此后在每条读写 spec 或变更的命令上追加 `--store <id>`'
          : '当选择了 store 时加上 `--store <id>`'
      );
      expect(guard, workflowId).toContain('`"root": null`');
      expect(guard, workflowId).toMatch(/即使命令以非零状态退出，?也要读取 JSON/);
      expect(guard, workflowId).toContain('包含 `中声明` 或 `中的 store 声明无效`');
      expect(guard, workflowId).toContain('`openspec/config.yaml`（或 `config.yml`）');
      expect(guard, workflowId).toContain('不要走下面的分支');
      expect(guard, workflowId).toContain('把该错误的 `message` 和 `fix` 展示给用户');
      expect(guard, workflowId).toContain('**自动选用**');
      expect(guard, workflowId).toContain('**明确要求 OpenSpec**');
      expect(guard, workflowId).toContain('用户没有提到 OpenSpec');
      expect(guard, workflowId).toContain('按平常方式回答请求');
      expect(guard, workflowId).toContain('不要要求他们做任何配置');
      expect(guard, workflowId).toContain('用户提到了 OpenSpec、点名了这个 skill，或按名字调用了这个 skill');
      expect(guard, workflowId).toContain('并询问如何继续');
      expect(guard, workflowId).toContain('`openspec-cn init`');
      expect(guard, workflowId).toContain('本次请求不使用 OpenSpec 继续');
      expect(guard, workflowId).toContain('等待他们的答复');
      expect(guard, workflowId).toContain('无论走哪个分支，都绝不能把创建根目录当作副作用');
      expect(guard, workflowId).toContain('在用户要求之前不要运行 `openspec-cn init`');
      expect(guard, workflowId).toContain('不要手工创建 `openspec/` 文件');
      expect(guard, workflowId).toContain('也不要让任何命令创建它');
      expect(guard.indexOf('包含 `中声明`'), workflowId).toBeLessThan(
        guard.indexOf('**自动选用**')
      );
      expect(guard.indexOf('包含 `中声明`'), workflowId).toBeLessThan(
        guard.indexOf('**明确要求 OpenSpec**')
      );
      expect(guard, workflowId).not.toContain('no_openspec_root');
    }
    expect(proposeGuard).toContain('在写入前停下并询问如何继续');
    expect(guardFor('router')).toContain('停下并询问如何继续');
  });

  // A guard printed after the workflow has already scaffolded a change is no
  // guard at all, so nothing that runs a command or writes an artifact may
  // appear before it. Asserting on the text *preceding* the guard catches a
  // stray write wherever it sits - inside a fence or in bare prose - which
  // looking only at the first fenced block would miss.
  it('precedes every command block and write instruction it guards', () => {
    const writeMarkers = [
      '```', // any command block, whatever the language tag
      'openspec-cn new change',
      'openspec-cn archive',
      'openspec-cn sync',
      'openspec-cn instructions',
      'openspec-cn validate',
    ];

    for (const { template, dirName, workflowId } of getSkillTemplates()) {
      const body = generateSkillContent(template, 'PARITY-BASELINE');
      const guardStart = body.indexOf(guardFor(workflowId));
      expect(guardStart, dirName).toBeGreaterThanOrEqual(0);

      // A skill's YAML frontmatter is metadata a host reads to pick the skill,
      // not instructions the agent runs, so a description may quote a command
      // name without running it. Only the body after the frontmatter is guarded.
      const frontmatter = /^---\n[\s\S]*?\n---\n/.exec(body)?.[0] ?? '';
      const beforeGuard = body.slice(frontmatter.length, guardStart);
      for (const marker of writeMarkers) {
        expect(beforeGuard, `${dirName} runs "${marker}" before the project check`).not.toContain(
          marker
        );
      }
    }
  });
});
