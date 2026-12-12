import { describe, expect, it } from 'vitest';

import {
  PROJECT_ROOT_GUARD,
  ROUTER_PROJECT_ROOT_GUARD,
} from '../../../src/core/templates/workflows/project-root.js';
import { STORE_SELECTION_GUIDANCE } from '../../../src/core/templates/workflows/store-selection.js';
import { getFeedbackSkillTemplate } from '../../../src/core/templates/skill-templates.js';
import {
  generateSkillContent,
  getCommandContents,
  getSkillTemplates,
} from '../../../src/core/shared/skill-generation.js';

/**
 * Regression coverage for #1645 and #2363.
 *
 * Skills and commands are installed once per machine and offered in every
 * repository, including ones that never ran `openspec init`. Nothing in the
 * CLI stops the workflow there - `openspec new change` falls back to an
 * implicit root and creates `openspec/` wherever the agent is standing - so
 * the guard has to live in the instructions themselves, in every workflow and
 * in the router skill.
 */
/**
 * Workflow skills (all deployed skills except the router) also carry
 * `STORE_SELECTION_GUIDANCE`, so the placement assertion relative to store
 * guidance applies to them rather than the router.
 */
const workflowSkills = () => getSkillTemplates().filter(({ workflowId }) => workflowId !== 'router');

const SHARED_GUARDS: ReadonlyArray<readonly [string, string]> = [
  ['workflow guard', PROJECT_ROOT_GUARD],
  ['router guard', ROUTER_PROJECT_ROOT_GUARD],
];

describe('project root guard', () => {
  /** One bullet of the no-root branch table, from its anchor to the next. */
  function branch(guard: string, anchor: string): string {
    const start = guard.indexOf(anchor);
    expect(start, `${anchor} is missing`).toBeGreaterThanOrEqual(0);
    const next = guard.indexOf('\n- ', start);
    return guard.slice(start, next === -1 ? undefined : next);
  }

  // Both workflow surfaces, rendered exactly as they ship.
  function renderedWorkflowBodies(): Array<[string, string]> {
    return [
      ...workflowSkills().map(
        ({ template, dirName }): [string, string] => [
          `skill ${dirName}`,
          generateSkillContent(template, 'PARITY-BASELINE'),
        ]
      ),
      ...getCommandContents().map(
        (entry): [string, string] => [`command ${entry.id}`, entry.body]
      ),
    ];
  }

  it('warns about an uninitialized project in every deployed skill including the router', () => {
    for (const { template, dirName, workflowId } of getSkillTemplates()) {
      const content = generateSkillContent(template, 'PARITY-BASELINE');
      const expectedGuard = workflowId === 'router' ? ROUTER_PROJECT_ROOT_GUARD : PROJECT_ROOT_GUARD;
      expect(content, dirName).toContain(expectedGuard);
    }
  });

  // #2363: A missing root must not hide a broken project-declared store.
  it('checks the router root before project-specific requests but not general help (#2363)', () => {
    const router = getSkillTemplates().find(({ workflowId }) => workflowId === 'router')!;
    const instructions = router.template.instructions;
    const rendered = generateSkillContent(router.template, 'PARITY-BASELINE');

    expect(instructions).toContain(ROUTER_PROJECT_ROOT_GUARD);
    expect(rendered).toContain(ROUTER_PROJECT_ROOT_GUARD);
    expect(instructions).not.toContain('**如果本项目尚未使用 OpenSpec**');
    expect(ROUTER_PROJECT_ROOT_GUARD).not.toContain('在第一个会写入任何内容的步骤之前');
    expect(ROUTER_PROJECT_ROOT_GUARD).toContain(
      '常规帮助、安装与故障排查（`references/answers.md`）不需要项目根目录'
    );
    expect(ROUTER_PROJECT_ROOT_GUARD).toContain(
      '对于项目相关的请求，在回答、判断 OpenSpec 是否适用或挑选工作流之前先检查根目录'
    );

    const guardStart = instructions.indexOf(ROUTER_PROJECT_ROOT_GUARD);
    const unsureStart = instructions.indexOf('**当用户不确定时**');
    const pickSkillStart = instructions.indexOf('**挑选 skill**');
    expect(guardStart).toBeGreaterThanOrEqual(0);
    expect(guardStart).toBeLessThan(unsureStart);
    expect(guardStart).toBeLessThan(pickSkillStart);
  });

  it('warns about an uninitialized project in every deployed opsx command', () => {
    for (const entry of getCommandContents()) {
      expect(entry.body, entry.id).toContain(PROJECT_ROOT_GUARD);
    }
  });

  // Feedback files a GitHub issue through `openspec feedback`; it never reads
  // or writes a root, so it ships outside both registries and carries neither
  // the store teaching nor this guard.
  it('leaves the rootless feedback skill alone', () => {
    expect(getFeedbackSkillTemplate().instructions).not.toContain('**项目检查：**');
  });

  // The CLI contract behind this check - `list` reporting `root: null` instead
  // of fabricating an implicit root - is pinned in
  // test/commands/store-root-selection.test.ts.
  it('names the machine-readable signal rather than a guess', () => {
    for (const [label, guard] of SHARED_GUARDS) {
      expect(guard, label).toContain('openspec-cn list --json');
      // A selected store is a root, so the check has to carry the flag or it
      // answers a question about the wrong directory.
      expect(guard, label).toContain('当选择了 store 时加上 `--store <id>`');
      expect(guard, label).toContain('`"root": null`');
      // An agent that reads the non-zero exit as a broken CLI is one step from
      // hand-creating `openspec/` instead, which is the failure being guarded.
      expect(guard, label).toContain('即使命令以非零状态退出，也要读取 JSON');
    }
  });

  // A store-only project whose `store:` line names a store this machine has not
  // registered (a teammate's fresh clone) also reports `root: null`, with
  // `unknown_store` or `no_registered_stores`. A stale global `defaultStore`
  // reports the same codes in unrelated repositories, so only the message
  // suffix pinned in test/core/root-selection.test.ts tells them apart. Treating
  // that project as uninitialized would silently drop OpenSpec, or offer
  // `openspec init`, in a project that is already set up.
  it('does not mistake an unregistered or malformed declared store for an uninitialized project', () => {
    for (const [label, guard] of SHARED_GUARDS) {
      expect(guard, label).toContain('包含 `中声明` 或 `中的 store 声明无效`');
      expect(guard, label).toContain('`openspec/config.yaml`（或 `config.yml`）');
      expect(guard, label).toContain('不要走下面的分支');
      expect(guard, label).toContain('把该错误的 `message` 和 `fix` 展示给用户');
      expect(guard.indexOf('包含 `中声明`'), label).toBeLessThan(
        guard.indexOf('**自动选用**')
      );
      expect(guard.indexOf('包含 `中声明`'), label).toBeLessThan(
        guard.indexOf('**明确要求 OpenSpec**')
      );
      // Do not classify by status code alone: a stale global defaultStore in an
      // unrelated repo produces `no_registered_stores` or `unknown_store` too,
      // without the project-declaration message prefixes.
      expect(guard, label).not.toContain('no_openspec_root');
      expect(guard, label).not.toContain('no_registered_stores');
      expect(guard, label).not.toContain('unknown_store');
    }
  });

  // #1645 asks for the workflow to get out of the way, not to interrogate the
  // user: "if not exist it can go through the normal general propose not the
  // openspec". So the two ways of arriving here get opposite answers, and both
  // have to be pinned or the guard drifts back to one of them.
  it('gets out of the way when it selected itself', () => {
    for (const [label, guard] of SHARED_GUARDS) {
      const autoSelected = branch(guard, '**自动选用**');

      expect(autoSelected, label).toContain('用户没有提到 OpenSpec');
      expect(autoSelected, label).toContain('按平常方式回答请求');
      // The reported bug is being asked to choose a setup path for a project the
      // user never said was an OpenSpec project.
      expect(autoSelected, label).toContain('不要要求他们做任何配置');
      expect(autoSelected, label).not.toContain('openspec-cn init');
      expect(autoSelected, label).not.toContain('--store <id>');
    }
  });

  it('asks when the user named OpenSpec or this skill, or invoked it by name', () => {
    for (const [label, guard] of SHARED_GUARDS) {
      const explicit = branch(guard, '**明确要求 OpenSpec**');

      expect(explicit, label).toContain('用户提到了 OpenSpec、点名了这个 skill，或按名字调用了这个 skill');
      expect(explicit, label).toContain('并询问如何继续');
      expect(explicit, label).toContain('`openspec-cn init`');
      expect(explicit, label).toContain('`--store <id>`');
      expect(explicit, label).toContain('本次请求不使用 OpenSpec 继续');
      expect(explicit, label).toContain('等待他们的答复');
    }
    expect(branch(PROJECT_ROOT_GUARD, '**明确要求 OpenSpec**')).toContain(
      '在写入前停下并询问如何继续'
    );
    expect(branch(ROUTER_PROJECT_ROOT_GUARD, '**明确要求 OpenSpec**')).toContain(
      '停下并询问如何继续'
    );
  });

  // A slash command is an explicit invocation, so the ask branch is the one
  // that applies there. The guard ships whole into command files, which is what
  // keeps that branch reachable from a command surface.
  it('carries the explicit branch into every deployed opsx command', () => {
    for (const [label, body] of renderedWorkflowBodies()) {
      if (!label.startsWith('command ')) continue;
      expect(body, label).toContain('**明确要求 OpenSpec**');
      expect(body, label).toContain('在写入前停下并询问如何继续');
    }
  });

  it('never lets any branch create the root as a side effect', () => {
    for (const [label, guard] of SHARED_GUARDS) {
      expect(guard, label).toContain('无论走哪个分支，都绝不能把创建根目录当作副作用');
      expect(guard, label).toContain('在用户要求之前不要运行 `openspec-cn init`');
      expect(guard, label).toContain('不要手工创建 `openspec/` 文件');
      expect(guard, label).toContain('也不要让任何命令创建它');
    }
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

    const router = getSkillTemplates().find(({ workflowId }) => workflowId === 'router')!;
    const guardedBodies: Array<[string, string, string]> = [
      ...renderedWorkflowBodies().map(
        ([label, body]): [string, string, string] => [label, body, PROJECT_ROOT_GUARD]
      ),
      [
        `skill ${router.dirName}`,
        generateSkillContent(router.template, 'PARITY-BASELINE'),
        ROUTER_PROJECT_ROOT_GUARD,
      ],
    ];

    for (const [label, body, guard] of guardedBodies) {
      const guardStart = body.indexOf(guard);
      expect(guardStart, label).toBeGreaterThanOrEqual(0);

      // A skill's YAML frontmatter is metadata a host reads to pick the skill,
      // not instructions the agent runs, so a description may quote a command
      // name without running it. Only the body after the frontmatter is guarded.
      const frontmatter = /^---\n[\s\S]*?\n---\n/.exec(body)?.[0] ?? '';
      const beforeGuard = body.slice(frontmatter.length, guardStart);
      for (const marker of writeMarkers) {
        expect(beforeGuard, `${label} runs "${marker}" before the project check`).not.toContain(
          marker
        );
      }
    }
  });

  // The guard is worthless if it sits at the end of a long workflow, so pin
  // where it lives: directly under the store-selection guidance, in the
  // header every workflow reads before it starts.
  it('sits directly under the store-selection guidance', () => {
    for (const [label, body] of renderedWorkflowBodies()) {
      const storeStart = body.indexOf(STORE_SELECTION_GUIDANCE);
      expect(storeStart, label).toBeGreaterThanOrEqual(0);
      expect(body.indexOf(PROJECT_ROOT_GUARD), label).toBe(
        storeStart + STORE_SELECTION_GUIDANCE.length + '\n\n'.length
      );
    }
  });

  // The other half of #1645: a host picks skills by description, so a
  // description that never says "OpenSpec" reads as a generic offer to
  // explore or propose and wins in repositories that have no OpenSpec at all.
  it('scopes every deployed skill description to OpenSpec', () => {
    for (const { template, dirName } of getSkillTemplates()) {
      expect(template.description, dirName).toMatch(/OpenSpec|openspec/);
    }
  });
});
