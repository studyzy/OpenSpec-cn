import { describe, expect, it } from 'vitest';

import {
  PROJECT_ROOT_GUARD,
  ROUTER_PROJECT_ROOT_GUARD,
} from '../../../src/core/templates/workflows/project-root.js';
import { EXPLORE_PROJECT_CHECK } from '../../../src/core/templates/workflows/explore.js';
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
  // instructions in references/project-recovery.md.
  const guardFor = (workflowId: string) => {
    if (workflowId === 'router') return ROUTER_PROJECT_ROOT_GUARD;
    if (workflowId === 'explore') return EXPLORE_PROJECT_CHECK;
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
  // declared-store wording pinned in both variants.
  it('keeps the localized guard branches in both guard variants', () => {
    for (const workflowId of ['propose', 'router']) {
      const guard = guardFor(workflowId);
      expect(guard, workflowId).toContain('**项目检查：**');
      expect(guard, workflowId).toContain('openspec-cn list --json');
      expect(guard, workflowId).toContain('当选择了 store 时加上 `--store <id>`');
      expect(guard, workflowId).toContain('`"root": null`');
      expect(guard, workflowId).toContain('即使命令以非零状态退出，也要读取 JSON');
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
    expect(guardFor('propose')).toContain('在写入前停下并询问如何继续');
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
