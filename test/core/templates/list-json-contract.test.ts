import { describe, expect, it } from 'vitest';

import {
  getBulkArchiveChangeSkillTemplate,
  getContinueChangeSkillTemplate,
  getExploreSkillTemplate,
  getOpsxBulkArchiveCommandTemplate,
  getOpsxContinueCommandTemplate,
  getOpsxExploreCommandTemplate,
  getOpsxUpdateCommandTemplate,
  getUpdateChangeSkillTemplate,
} from '../../../src/core/templates/skill-templates.js';
import { getCommandTemplates, getSkillTemplates } from '../../../src/core/shared/skill-generation.js';

describe('workflow list --json field usage', () => {
  it('does not invent schema labels in update and continue pickers', () => {
    const bodies: Array<[string, string]> = [
      ['update skill', getUpdateChangeSkillTemplate().instructions],
      ['update command', getOpsxUpdateCommandTemplate().content],
      ['continue skill', getContinueChangeSkillTemplate().instructions],
      ['continue command', getOpsxContinueCommandTemplate().content],
    ];

    for (const [label, body] of bodies) {
      const picker = body.slice(body.indexOf('1. **选择变更**'), body.indexOf('2. **'));
      expect(picker, label).toContain('openspec-cn list --json');
      if (label === 'update skill') {
        // 缩短后的 skill 在步骤 1 只让用户从 list 输出里挑变更，不逐项列字段。
        expect(picker, label).toContain('获取可用变更并让用户选择');
      } else {
        expect(picker, label).toContain('- 变更名称');
        expect(picker, label).toContain('- 状态');
        expect(picker, label).toContain('`lastModified`');
      }
      expect(picker, label).not.toMatch(/schema/i);
      expect(picker, label).not.toContain('openspec status');

      const status = body.slice(body.indexOf('2. **'), body.indexOf('3. **'));
      expect(status, label).toContain('openspec-cn status --change "<name>" --json');
      if (label === 'update skill') {
        // 状态段落改用路径与作用域字段，不再列出 schemaName。
        expect(status, label).toContain('使用响应中的 `planningHome`、`changeRoot`、`artifactPaths` 和 `actionContext`');
        expect(status, label).not.toContain('`schemaName`');
      } else {
        expect(status, label).toContain('`schemaName`');
      }
    }
  });

  it('limits bulk archive selection to list fields', () => {
    const bodies: Array<[string, string]> = [
      ['bulk-archive skill', getBulkArchiveChangeSkillTemplate().instructions],
      ['bulk-archive command', getOpsxBulkArchiveCommandTemplate().content],
    ];

    for (const [label, body] of bodies) {
      const picker = body.slice(body.indexOf('2. **'), body.indexOf('3. **'));
      expect(picker, label).toContain('展示列表输出中每个变更的名称和任务状态');
      expect(picker, label).not.toMatch(/schema/i);
      expect(picker, label).not.toContain('openspec status');

      const status = body.slice(body.indexOf('3. **'), body.indexOf('4. **'));
      expect(status, label).toContain('openspec-cn status --change "<name>" --json');
      if (label === 'bulk-archive command') {
        expect(status, label).toContain('`schemaName`');
      } else {
        // 缩短后的 skill 从状态 JSON 只取产出物状态与增量 spec 路径，不列 schemaName。
        expect(status, label).toContain('从状态 JSON 检查 `artifactPaths.specs.existingOutputPaths`');
        expect(status, label).toContain('记录哪些产出物为 `done`，哪些为其他状态');
      }
    }
  });

  it('does not claim explore receives schemas from list output', () => {
    // 2.4.2 起 explore skill 缩短，只有 slash 命令还逐项列出 list --json 的字段。
    expect(getOpsxExploreCommandTemplate().content).toContain('它们的名称和任务状态');
    for (const body of [
      getExploreSkillTemplate().instructions,
      getOpsxExploreCommandTemplate().content,
    ]) {
      expect(body).not.toContain('它们的名称、schema 和状态');
    }
  });

  // One text for every profile: it names the sync workflow "if installed"
  // and the inline merge otherwise, whether or not sync sits beside it.
  it('keeps bulk archive sync available with and without the sync workflow', () => {
    const variants = [
      [
        getSkillTemplates(['bulk-archive', 'sync']).find((entry) => entry.workflowId === 'bulk-archive')!.template.instructions,
        getSkillTemplates(['bulk-archive'])[0].template.instructions,
        'openspec-sync-specs',
      ],
      [
        getCommandTemplates(['bulk-archive', 'sync']).find((entry) => entry.id === 'bulk-archive')!.template.content,
        getCommandTemplates(['bulk-archive'])[0].template.content,
        '/opsx:sync',
      ],
    ] as const;

    for (const [withSync, withoutSync, workflow] of variants) {
      const syncStep = (text: string) => text.slice(
        text.indexOf('a. **同步包含的增量 spec**'),
        text.indexOf('b. **在移动 changeRoot 之前验证包含的增量 spec')
      );

      expect(withoutSync).toBe(withSync);
      expect(syncStep(withSync)).toContain(
        `内联运行 \`${workflow}\` 工作流（若已安装该 skill），否则自行内联执行 delta 到主 spec 的合并`
      );
      expect(syncStep(withSync)).toContain('`includedDeltas`');
      expect(syncStep(withSync)).toContain('`excludedDeltas`');
      expect(withSync).toContain(
        `内联运行 \`${workflow}\` 工作流（若已安装该 skill），否则自行内联执行 delta 到主 spec 的合并`
      );
    }
  });

  it('keeps archive sync available with and without the sync workflow', () => {
    const variants = [
      [
        getSkillTemplates(['archive', 'sync']).find((entry) => entry.workflowId === 'archive')!.template.instructions,
        getSkillTemplates(['archive'])[0].template.instructions,
        'openspec-sync-specs',
      ],
      [
        getCommandTemplates(['archive', 'sync']).find((entry) => entry.id === 'archive')!.template.content,
        getCommandTemplates(['archive'])[0].template.content,
        '/opsx:sync',
      ],
    ] as const;

    for (const [withSync, withoutSync, workflow] of variants) {
      const syncStep = (text: string) => text.slice(
        text.indexOf('4. **评估 delta spec 同步状态**'),
        text.indexOf('5. **执行归档**')
      );

      expect(withoutSync).toBe(withSync);
      expect(syncStep(withSync)).toContain(
        `内联运行 \`${workflow}\` 工作流（若已安装该 skill），否则自行内联执行 delta 到主 spec 的合并`
      );
      expect(withSync).toContain(
        `内联运行 \`${workflow}\` 工作流（若已安装该 skill），否则自行内联执行 delta 到主 spec 的合并`
      );
    }
  });
});
