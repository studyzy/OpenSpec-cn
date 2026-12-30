import { createHash } from 'node:crypto';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';

import {
  type SkillTemplate,
  getApplyInstructions,
  getApplyChangeSkillTemplate,
  getArchiveChangeSkillTemplate,
  getBulkArchiveChangeSkillTemplate,
  getContinueChangeSkillTemplate,
  getExploreSkillTemplate,
  getFeedbackSkillTemplate,
  getFfChangeSkillTemplate,
  getNewChangeSkillTemplate,
  getOnboardSkillTemplate,
  getOpsxApplyCommandTemplate,
  getOpsxArchiveCommandTemplate,
  getOpsxBulkArchiveCommandTemplate,
  getOpsxContinueCommandTemplate,
  getOpsxExploreCommandTemplate,
  getOpsxFfCommandTemplate,
  getOpsxNewCommandTemplate,
  getOpsxOnboardCommandTemplate,
  getOpsxSyncCommandTemplate,
  getOpsxProposeCommandTemplate,
  getOpsxProposeSkillTemplate,
  getOpsxUpdateCommandTemplate,
  getRouterSkillTemplate,
  getOpsxVerifyCommandTemplate,
  getSyncSpecsSkillTemplate,
  getUpdateChangeSkillTemplate,
  getVerifyChangeSkillTemplate,
} from '../../../src/core/templates/skill-templates.js';
import {
  generateSkillContent,
  generateSkillFiles,
  getCommandContents,
  getSkillTemplates,
} from '../../../src/core/shared/skill-generation.js';
import { STORE_SELECTION_GUIDANCE } from '../../../src/core/templates/workflows/store-selection.js';
import { EXPLORE_STORE_SELECTION } from '../../../src/core/templates/workflows/explore.js';
import { parseSchema } from '../../../src/core/artifact-graph/schema.js';

/**
 * The title `spec-driven` gives each artifact, read from the packaged templates
 * so guidance and template cannot drift apart.
 */
function specDrivenTitles(): Record<string, string> {
  const schemaDir = path.join(__dirname, '..', '..', '..', 'schemas', 'spec-driven');
  const schema = parseSchema(fs.readFileSync(path.join(schemaDir, 'schema.yaml'), 'utf-8'));

  return Object.fromEntries(
    schema.artifacts.map((artifact) => [
      artifact.id,
      fs
        .readFileSync(path.join(schemaDir, 'templates', artifact.template), 'utf-8')
        .replace(/\r\n?/g, '\n')
        .split('\n')[0],
    ])
  );
}

const EXPECTED_FUNCTION_HASHES: Record<string, string> = {
  getExploreSkillTemplate: '122c4e85ca57e232237295ea5c117c3b7d4e78e5374d48cc4ab77c218df0f63c',
  getNewChangeSkillTemplate: '359890fd68a128cb67fbbdd3ce84ba7f0011d330064af5483f23699b9f4c2b0f',
  getContinueChangeSkillTemplate: '87af2f62cd8b22d88a1cc7d85904c003ba85064bd5461398fcb29a6e3d77fbbb',
  getApplyChangeSkillTemplate: 'ea3f0d75870ea65d97b3cd724b2892ecdbd59def93ba82bc0b853eec66ac22e0',
  getFfChangeSkillTemplate: 'b5df1d874903dfab09f85bf73ddc0ecb2a68176e4a1a8ce387e1fc0104bebc7e',
  getSyncSpecsSkillTemplate: 'bc9ffd6b152c1449a85753ad7cc3b34b866e030d164a64718218e4585ae8186e',
  getOnboardSkillTemplate: 'aa4d6c82196d7bae709659b23c8ba1316600a361291a10cc8afc834eb0db46d4',
  getOpsxExploreCommandTemplate: '302cc92c2c3e0f13bc9f69519a8f52042817d98eadee42b33d4edfa3a3b9cd9a',
  getOpsxNewCommandTemplate: '7e924a0c9ca68d7e5faa23adfca5406bc32ed8d4d77460ce06c6d9dea9d45557',
  getOpsxContinueCommandTemplate: 'e7a5582150dafc66570275c1e81323551ead0120e54688997a1cdf20a8ea4535',
  getOpsxApplyCommandTemplate: 'c1e729907dd925738681af70402288f8559c3244f59216322ef1885e7366df00',
  getOpsxFfCommandTemplate: '20ab01834a18d1fc611c4e652ddf5805e9ebdf94cf4453c05b3e5b7acd17e4bd',
  getArchiveChangeSkillTemplate: 'e61c1dfc68a95cc19015f6a27408bd67ca4f17c380531f97f18ba906154c51a4',
  getBulkArchiveChangeSkillTemplate: '8e491cbe415b7a1f18264af8631a93ed21d1d8f8226094459af23d09bb4b2d0b',
  getOpsxSyncCommandTemplate: '7cee0387cbb4e3ceafd943172a0bfdc6155f3fbf5aec346b624a8f9798c5b00b',
  getVerifyChangeSkillTemplate: '31534e4425a3aec6cc2afbcdead13565e272c2ec3e8ba475e588ec94def291c6',
  getOpsxArchiveCommandTemplate: '2e1cc885cb1b2b581a8896c9b28c1fde0f5c7b966dc14b01ad7fdf7d9fd28556',
  getOpsxOnboardCommandTemplate: 'edd6e1707fed5ec41e813d7216e6e9966e179cc0bd3a8da79130e4f92679fc01',
  getOpsxBulkArchiveCommandTemplate: '3493cae7f717e688402d5483581290a7eae88d33c48cf6de6c5077c5dadb4e06',
  getOpsxVerifyCommandTemplate: '4464b7480d901f311eb15fce4e68659d999f436ab686024dc20cfe7a5c3c6afc',
  getOpsxProposeSkillTemplate: 'a22ac439a65e0e0c1c0c3de38e8c06309d8da2f5fdb82268002f18a2ea5f2c86',
  getOpsxProposeCommandTemplate: 'e902ab0d3597b2c89279d3eb3cce1587979554f75606dc91f3dcfeed759564ab',
  getFeedbackSkillTemplate: '4d3252e3a359d4769bf36166ac6f486e92d7797e922bf9707808f6437ab022ef',
  getUpdateChangeSkillTemplate: '1d4815fc1c71f87dcf3c71bd44589d75c58703ee0adc6bd8ea0f29990cd0b2b8',
  getOpsxUpdateCommandTemplate: '6fc87e19ffe9bd72d8c510768706fd8a6e2991148d9a9b74f9992b6f43ea809a',
};

const EXPECTED_GENERATED_SKILL_CONTENT_HASHES: Record<string, string> = {
  'openspec-explore': '7a6b0bf35d4b792488912d7b52c3cc711a12356d37430020bb4d58148113918d',
  'openspec-new-change': '1cfdb5fa0dd73326fc85cdb263183888f4531432eccf8a1d4145fd5cf26b1f69',
  'openspec-continue-change': 'cd497c42f945823066fe22796b684f934493bd561e8a693e8d9356466167932a',
  'openspec-apply-change': '723c4c0133a5aed81f08f144c95eb0ba8140454638a4ed493745f4d515285c00',
  'openspec-ff-change': '050e9c192a5da4e2489913c13988dc183dfb1e3cc73045f6a08f1e49025b9dbc',
  'openspec-sync-specs': '76493407b0f4bd52b79b38c8007a54293c798cabe47c6ad177f6a426e4e4a134',
  'openspec-archive-change': '2ff319bcdc90c463b485ee3ac9dd90ca4dcf04716eac21725888e431ebd6ced7',
  'openspec-bulk-archive-change': '26142cc2416a9036cd7b01e20b4dcc825f2ec81cb49faf6d03d4a6d7ede9262b',
  'openspec-verify-change': '97fc471d8fa86c9cd7593f6b108f3b9d5370a2e78abd44d38903974440f84848',
  'openspec-onboard': '19ec4c7a1a0657a9e791c1ff02dd2b640af048a480186ad2fb51f7852744225c',
  'openspec-propose': 'd6dab22f2a03b8157beef8af3ce78d1af9ec4963dc1e6e5c0dd8cabaf79764f5',
  'openspec-update-change': 'd7218cea1004d09ced48bc0b85e3e3d8518f4d42317b8716188020440c0fd9f8',
  'openspec': '613cc278c0174796de5c82fe0090cf6aecbc0cff5a56abc4d7e1797a4d3f01ad',
};

// Intentionally excludes getFeedbackSkillTemplate: this list only models templates
// deployed via generateSkillContent, while feedback is covered in function payload parity.
const GENERATED_SKILL_FACTORIES: Array<[string, () => SkillTemplate]> = [
  ['openspec-explore', getExploreSkillTemplate],
  ['openspec-new-change', getNewChangeSkillTemplate],
  ['openspec-continue-change', getContinueChangeSkillTemplate],
  ['openspec-apply-change', getApplyChangeSkillTemplate],
  ['openspec-ff-change', getFfChangeSkillTemplate],
  ['openspec-sync-specs', getSyncSpecsSkillTemplate],
  ['openspec-archive-change', getArchiveChangeSkillTemplate],
  ['openspec-bulk-archive-change', getBulkArchiveChangeSkillTemplate],
  ['openspec-verify-change', getVerifyChangeSkillTemplate],
  ['openspec-onboard', getOnboardSkillTemplate],
  ['openspec-propose', getOpsxProposeSkillTemplate],
  ['openspec-update-change', getUpdateChangeSkillTemplate],
  ['openspec', getRouterSkillTemplate],
];

function stableStringify(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map(stableStringify).join(',')}]`;
  }

  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([key, item]) => `${JSON.stringify(key)}:${stableStringify(item)}`);

    return `{${entries.join(',')}}`;
  }

  return JSON.stringify(value);
}

function hash(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

/** 2.5.0 把条件性步骤移进 skill 的 references/；断言整条工作流时要连 references 一起读。 */
function generatedSkillCorpus(template: SkillTemplate): string {
  return [
    generateSkillContent(template, 'PARITY-BASELINE'),
    ...Object.values(template.references ?? {}),
  ].join('\n');
}

function skillInstructionsCorpus(template: SkillTemplate): string {
  return [template.instructions, ...Object.values(template.references ?? {})].join('\n');
}

/** 同一行为在缩短后的 skill 与完整 command 上用不同中文措辞表达。 */
function expectSurfacePhrase(content: string, label: string, command: string, skill: string): void {
  expect(content, label).toContain(label.endsWith('skill') ? skill : command);
}

describe('skill templates split parity', () => {
  it('uses one clarification threshold in fast-forward guidance (#1837)', () => {
    const variants: Array<[string, string]> = [
      ['ff skill', getFfChangeSkillTemplate().instructions],
      ['ff command', getOpsxFfCommandTemplate().content],
    ];

    for (const [variant, content] of variants) {
      expect(content, variant).toContain(
        '**若某个产出物需要用户输入**（上下文严重不清）'
      );
      expect(content, variant).not.toContain(
        '**若某个产出物需要用户输入**（上下文不清）'
      );
    }
  });

  it('approves onboarding tasks before saving or offering implementation (#1837)', () => {
    const variants: Array<[string, string]> = [
      ['onboard skill', getOnboardSkillTemplate().instructions],
      ['onboard command', getOpsxOnboardCommandTemplate().content],
    ];

    for (const [variant, content] of variants) {
      expect(content, variant).toContain('这个任务拆分看起来合适吗？');
      expect(content, variant).not.toContain(
        '每个复选框成为 apply 阶段的工作单元。准备好实现了吗？'
      );
      expect(content, variant).toContain(
        '**暂停** - 等待用户批准/反馈。\n\n' +
        '批准后，保存到 `openspec-cn instructions tasks --change "<name>" --json` 的 `resolvedOutputPath`。'
      );
      expect(content, variant).toContain('> "任务已保存。准备好实现了吗？"');
      expect(content, variant).toContain(
        '**暂停** - 在实现之前等待用户确认。'
      );

      const saveAt = content.indexOf('批准后，保存到');
      const implementationChoiceAt = content.indexOf('> "任务已保存。准备好实现了吗？"');
      const implementationAt = content.indexOf('## 阶段 9：Apply（实现）');
      expect(saveAt, variant).toBeGreaterThanOrEqual(0);
      expect(implementationChoiceAt, variant).toBeGreaterThan(saveAt);
      expect(implementationAt, variant).toBeGreaterThan(implementationChoiceAt);
    }
  });

  it('preserves all template function payloads exactly', () => {
    const functionFactories: Record<string, () => unknown> = {
      getExploreSkillTemplate,
      getNewChangeSkillTemplate,
      getContinueChangeSkillTemplate,
      getApplyChangeSkillTemplate,
      getFfChangeSkillTemplate,
      getSyncSpecsSkillTemplate,
      getOnboardSkillTemplate,
      getOpsxExploreCommandTemplate,
      getOpsxNewCommandTemplate,
      getOpsxContinueCommandTemplate,
      getOpsxApplyCommandTemplate,
      getOpsxFfCommandTemplate,
      getArchiveChangeSkillTemplate,
      getBulkArchiveChangeSkillTemplate,
      getOpsxSyncCommandTemplate,
      getVerifyChangeSkillTemplate,
      getOpsxArchiveCommandTemplate,
      getOpsxOnboardCommandTemplate,
      getOpsxBulkArchiveCommandTemplate,
      getOpsxVerifyCommandTemplate,
      getOpsxProposeSkillTemplate,
      getOpsxProposeCommandTemplate,
      getFeedbackSkillTemplate,
      getUpdateChangeSkillTemplate,
      getOpsxUpdateCommandTemplate,
    };

    const actualHashes = Object.fromEntries(
      Object.entries(functionFactories).map(([name, fn]) => [name, hash(stableStringify(fn()))])
    );

    expect(actualHashes).toEqual(EXPECTED_FUNCTION_HASHES);
  });

  it('preserves generated skill file content exactly', () => {
    const actualHashes = Object.fromEntries(
      GENERATED_SKILL_FACTORIES.map(([dirName, createTemplate]) => [
        dirName,
        // SKILL.md records a digest of the skill's references, so this covers them too.
        hash(generateSkillFiles(createTemplate(), 'PARITY-BASELINE').get('SKILL.md')!),
      ])
    );

    expect(actualHashes).toEqual(EXPECTED_GENERATED_SKILL_CONTENT_HASHES);
  });

  // The assertion above only compares the skills this file already lists, so a
  // workflow added to getSkillTemplates() but never pinned here would ship with
  // no golden hash and nothing would fail. Pin the registry itself.
  it('pins every skill the production registry deploys', () => {
    const pinned = GENERATED_SKILL_FACTORIES.map(([dirName]) => dirName).sort();
    const deployed = getSkillTemplates().map(({ dirName }) => dirName).sort();

    expect(pinned, 'add the new skill to GENERATED_SKILL_FACTORIES and EXPECTED_GENERATED_SKILL_CONTENT_HASHES').toEqual(deployed);
  });

  // Iterating the production registries (not a local list) means a newly
  // added workflow is covered automatically; the full-constant containment
  // check fails if any template's interpolation drifts.
  it('teaches store selection in every deployed skill template', () => {
    // The router only reads, and names `--store` on the commands it runs.
    // Explore states its own shorter store rule, and the propose, update, sync, archive, verify and bulk-archive skills use the same one.
    for (const { template, dirName, workflowId } of getSkillTemplates().filter(({ workflowId }) => workflowId !== 'router')) {
      const content = generateSkillContent(template, 'PARITY-BASELINE');
      expect(content, dirName).toContain(
        ['explore', 'propose', 'update', 'sync', 'archive', 'verify', 'bulk-archive'].includes(workflowId) ? EXPLORE_STORE_SELECTION : STORE_SELECTION_GUIDANCE
      );
    }
  });

  // Auto-approve the OpenSpec CLI: every generated skill carries
  // `allowed-tools: Bash(openspec:*)` so agents that honor it stop prompting
  // on each `openspec` call. Iterating the registry covers new skills too.
  it('pre-approves the openspec CLI via allowed-tools in every deployed skill', () => {
    for (const { template, dirName } of getSkillTemplates()) {
      const content = generateSkillContent(template, 'PARITY-BASELINE');
      expect(content, dirName).toContain('allowed-tools: Bash(openspec-cn:*)');
    }
  });

  it('teaches store selection in every deployed opsx command template', () => {
    for (const entry of getCommandContents()) {
      expect(entry.body, entry.id).toContain(STORE_SELECTION_GUIDANCE);
    }

    // Feedback has no store-capable command and intentionally carries no
    // store teaching; it ships outside both registries.
    expect(getFeedbackSkillTemplate().instructions).not.toContain('**Store selection:**');
  });

  it('keeps a selected store on every applicable workflow command', () => {
    expect(STORE_SELECTION_GUIDANCE).toContain(
      '将 `--store <id>` 视为在当前工作流其余部分中固定不变'
    );
    expect(STORE_SELECTION_GUIDANCE).toContain(
      '以下每个未限定范围的命令示例均为简写形式：运行前请追加该标志'
    );
    expect(STORE_SELECTION_GUIDANCE).toContain(
      'openspec-cn status --change "<name>" --json --store "<id>"'
    );
    expect(STORE_SELECTION_GUIDANCE).toContain('`context`、`schemas`、`view`');
  });

  it('validates synced main specs before reporting success', () => {
    const variants: Array<[string, string]> = [
      ['sync skill', getSyncSpecsSkillTemplate().instructions],
      ['sync command', getOpsxSyncCommandTemplate().content],
    ];

    for (const [variant, content] of variants) {
      const mutationsComplete = content.indexOf(
        '遵循下方的 **主 Spec 格式参考**'
      );
      const validation = content.indexOf('openspec-cn validate --specs');
      const summary = content.indexOf('**显示摘要**');

      expect(mutationsComplete, variant).toBeGreaterThanOrEqual(0);
      expect(validation, variant).toBeGreaterThan(mutationsComplete);
      expect(summary, variant).toBeGreaterThan(validation);
      expect(content, variant).toContain('相同的选定根路径标志');
      expect(content, variant).toContain(
        '若验证失败，报告问题且不要声称同步成功'
      );
    }
  });

  it('preserves nested capability paths in spec-aware workflow guidance (#1459)', () => {
    const capabilityPathDefinition =
      '`<capability-path>` 是相对于 `specs/` 的 spec 目录';
    const pathAwareTemplates: Array<[string, string, string, string]> = [
      [
        'propose skill',
        generateSkillContent(getOpsxProposeSkillTemplate(), 'PARITY-BASELINE'),
        // 2.5.0 起 propose skill 缩短：完整路径交给 CLI 的 artifactPaths 决定。
        '使用 JSON 中的 `planningHome`、`changeRoot`、`artifactPaths` 和 `actionContext`，而非假设仓库本地路径。',
        '若 `resolvedOutputPath` 是 glob，遵循 `instruction` 在 `changeRoot` 内选择与 glob 匹配的具体路径',
      ],
      [
        'propose command',
        getOpsxProposeCommandTemplate().content,
        'specs/<capability-path>/spec.md',
        '保留其完整路径',
      ],
      [
        'explore skill',
        generateSkillContent(getExploreSkillTemplate(), 'PARITY-BASELINE'),
        'specs/<capability-path>/spec.md',
        '保留已有 capability 的完整路径',
      ],
      [
        'explore command',
        getOpsxExploreCommandTemplate().content,
        'specs/<capability-path>/spec.md',
        '保留已有 capability 的完整路径',
      ],
      [
        'onboard skill',
        generateSkillContent(getOnboardSkillTemplate(), 'PARITY-BASELINE'),
        '<existing-capability-path>',
        '使用确切的现有路径',
      ],
      [
        'onboard command',
        getOpsxOnboardCommandTemplate().content,
        '<existing-capability-path>',
        '使用确切的现有路径',
      ],
      [
        'sync skill',
        generateSkillContent(getSyncSpecsSkillTemplate(), 'PARITY-BASELINE'),
        '<planningHome.root>/openspec/specs/<capability-path>/spec.md',
        '保留每个增量 spec 的完整路径',
      ],
      [
        'sync command',
        getOpsxSyncCommandTemplate().content,
        '<planningHome.root>/openspec/specs/<capability-path>/spec.md',
        '保留每个增量 spec 的完整路径',
      ],
      [
        'archive skill',
        generateSkillContent(getArchiveChangeSkillTemplate(), 'PARITY-BASELINE'),
        '<planningHome.root>/openspec/specs/<capability-path>/spec.md',
        '保留每个增量 spec 的完整路径',
      ],
      [
        'archive command',
        getOpsxArchiveCommandTemplate().content,
        '<planningHome.root>/openspec/specs/<capability-path>/spec.md',
        '保留每个增量 spec 的完整路径',
      ],
      [
        'bulk archive skill',
        generateSkillContent(getBulkArchiveChangeSkillTemplate(), 'PARITY-BASELINE'),
        '<planningHome.root>/openspec/specs/<capability-path>/spec.md',
        '保留每个增量 spec 的完整路径',
      ],
      [
        'bulk archive command',
        getOpsxBulkArchiveCommandTemplate().content,
        '<planningHome.root>/openspec/specs/<capability-path>/spec.md',
        '保留每个增量 spec 的完整路径',
      ],
    ];

    for (const [label, content, destination, preservationGuidance] of pathAwareTemplates) {
      // 2.4.2 起 explore skill 缩短；2.5.0 起 propose skill 也不再展开
      // `<capability-path>` 的定义，改为让 CLI 的指令与路径决定完整路径。
      if (label !== 'explore skill' && label !== 'propose skill') expect(content, label).toContain(capabilityPathDefinition);
      expect(content, label).toContain(destination);
      expect(content, label).toContain(preservationGuidance);
      expect(content, label).not.toContain('specs/<capability>/spec.md');
    }

    // propose skill 仍要求读已有 specs、且绝不硬编码展平后的 capability 路径。
    const proposeSkill = generateSkillContent(getOpsxProposeSkillTemplate(), 'PARITY-BASELINE');
    expect(proposeSkill).toContain('**起草 proposal 前先阅读已有 specs。**');
    expect(proposeSkill).not.toContain('`<capability-path>` 是相对于 `specs/` 的 spec 目录');

    const onboardVariants: Array<[string, string]> = [
      [
        'onboard skill',
        generateSkillContent(getOnboardSkillTemplate(), 'PARITY-BASELINE'),
      ],
      ['onboard command', getOpsxOnboardCommandTemplate().content],
    ];

    for (const [label, content] of onboardVariants) {
      expect(content, label).toContain(
        '- `<capability-path>`: [简要描述]'
      );
      expect(content, label).not.toContain('<capability-name>');
    }

    const bulkArchiveVariants: Array<[string, string]> = [
      [
        'bulk archive skill',
        generatedSkillCorpus(getBulkArchiveChangeSkillTemplate()),
      ],
      ['bulk archive command', getOpsxBulkArchiveCommandTemplate().content],
    ];

    for (const [label, content] of bulkArchiveVariants) {
      expectSurfacePhrase(content, label,
        '构建一个以 `<capability-path>`（相对于 `specs/` 的确切路径）为键的映射',
        '构建一个以 `<capability-path>` 为键的映射：');
      expect(content, label).toContain(
        'billing/user-auth  -> [change-c]            <- 正常（完整路径不同）'
      );
      expect(content, label).toContain(
        'identity/user-auth -> [change-a, change-b]  <- 冲突'
      );
      expect(content, label).toContain('identity/user-auth (!)');
      expect(content, label).toContain(
        '对同一个 `<capability-path>`'
      );
      expect(content, label).toContain(
        '按变更和 `<capability-path>`'
      );
      expect(content, label).toContain(
        '将先应用 add-oauth 再应用 add-jwt'
      );
      expect(content, label).toContain(
        'add-jwt，identity/user-auth：未找到实现'
      );
      expect(content, label).toContain(
        '1 个冲突已解决（identity/user-auth：已同步 add-oauth，已跳过 add-jwt）'
      );
      expect(content, label).not.toContain('\n   auth -> [change-a');
      expect(content, label).not.toContain('| auth (!)');
      expect(content, label).not.toContain('(auth: synced');
      expect(content, label).not.toContain('add-jwt/auth:');
    }
  });

  it('keeps onboarding task examples aligned with concrete verification guidance (#345)', () => {
    const variants: Array<[string, string]> = [
      ['onboard skill', generateSkillContent(getOnboardSkillTemplate(), 'PARITY-BASELINE')],
      ['onboard command', getOpsxOnboardCommandTemplate().content],
    ];

    for (const [label, content] of variants) {
      const taskBlock = content.match(
        /这是实现任务：([\s\S]*?)每个复选框成为 apply 阶段的工作单元/
      )?.[1];
      expect(taskBlock, label).toBeDefined();
      const checkboxes = taskBlock!
        .split('\n')
        .filter(line => /^- \[ \] \d+\.\d+ /.test(line));
      expect(checkboxes, label).toHaveLength(3);
      expect(
        checkboxes.every(
          line =>
            line.endsWith(
              '[具体任务] — verify: [测试、命令、可观察行为或交付的产物]'
            ) || /使用\[.+\]验证\[.+\]$/.test(line)
        ),
        label
      ).toBe(true);
      expect(content, label).toContain(
        '[具体任务] — verify: [测试、命令、可观察行为或交付的产物]'
      );
      expect(content, label).toContain(
        '使用[端到端测试或可观察结果]验证[更广泛的集成或系统行为]'
      );
      expect(content, label).not.toContain('[Verification step]');
    }
  });

  // #1952: the onboarding walkthrough is where a user first meets task groups,
  // so it has to say the same thing the tasks instruction does - tests and docs
  // belong to the group that did the work, not to a trailing catch-up group.
  it('teaches per-group tests and docs in the onboarding walkthrough (#1952)', () => {
    const variants: Array<[string, string]> = [
      ['onboard skill', generateSkillContent(getOnboardSkillTemplate(), 'PARITY-BASELINE')],
      ['onboard command', getOpsxOnboardCommandTemplate().content],
    ];

    for (const [label, content] of variants) {
      expect(content, label).toContain(
        '每个任务组自带其工作所需的测试和文档 - 最后一个任务组只用于集成检查'
      );
      // The trailing group stays integration-only; it must not be renamed back
      // into a general testing/documentation bucket.
      expect(content, label).toContain('## 2. 集成验证');
    }
  });

  it('generates no workspace-planning residue in any workflow template (4.1)', () => {
    const allSkills: Array<[string, () => SkillTemplate]> = [
      ['openspec-apply-change', getApplyChangeSkillTemplate],
      ['openspec-sync-specs', getSyncSpecsSkillTemplate],
      ['openspec-archive-change', getArchiveChangeSkillTemplate],
      ['openspec-bulk-archive-change', getBulkArchiveChangeSkillTemplate],
      ['openspec-verify-change', getVerifyChangeSkillTemplate],
    ];

    for (const [dirName, createTemplate] of allSkills) {
      const content = generateSkillContent(createTemplate(), 'PARITY-BASELINE');
      expect(content, dirName).not.toContain('workspace-planning');
      expect(content, dirName).not.toContain('Workspace guard');
    }
  });

  it('hands off to apply when continue completes planning, in the skill and the command (#2271)', () => {
    const handoff =
      '规划完成！计划已就绪，待审核。准备好后，让我来应用它。';
    expect(generateSkillContent(getContinueChangeSkillTemplate(), 'PARITY-BASELINE')).toContain(handoff);
    expect(getOpsxContinueCommandTemplate().content).toContain(handoff);
  });

  it('does not suggest archiving when only planning is complete', () => {
    const variants: Array<[string, string]> = [
      [
        'skill',
        generateSkillContent(getContinueChangeSkillTemplate(), 'PARITY-BASELINE'),
      ],
      ['opsx command', getOpsxContinueCommandTemplate().content],
    ];

    for (const [variant, content] of variants) {
      expect(content, variant).toContain('规划完成！');
      expect(content, variant).not.toContain('归档它');
      expect(content, variant).not.toContain('所有产出物已创建');
      expect(content, variant).not.toContain('或归档它');
    }
  });

  it('gates the archive on a completed spec sync (#1393)', () => {
    const generatedSkill = generatedSkillCorpus(getArchiveChangeSkillTemplate());
    const commandContent = getOpsxArchiveCommandTemplate().content;

    // The single archive skill references openspec-sync-specs; opsx command references /opsx:sync.
    expect(generatedSkill, 'skill').toContain('内联运行 `openspec-sync-specs` 工作流');
    expect(commandContent, 'opsx command').toContain('内联运行 `/opsx:sync` 工作流');

    const variants: Array<[string, string]> = [
      ['skill', generatedSkill],
      ['opsx command', commandContent],
    ];

    for (const [variant, content] of variants) {
      expect(content, variant).toContain('不要把它委托给后台任务');
      expectSurfacePhrase(content, variant, '绝不在 spec 同步仍在进行时归档',
        '步骤 5 会把 `changeRoot` 从一个仍在读取它的同步下方移走，导致变更已归档而主 specs 从未更新');

      expect(content, variant).toContain('若同步报告任何停止或受阻条件，视为同步失败');
      expect(content, variant).toContain('不要执行同步后的内容比较');
      expect(content, variant).toContain('也不要移动其 `changeRoot`');

      // Verification must follow delta semantics.
      expect(content, variant).toContain('MODIFIED 需求携带 delta 中指明的场景与描述更改');
      expect(content, variant).toContain('REMOVED 需求已消失');
      expect(content, variant).toContain('RENAMED 需求以新名称存在且旧名称下已消失');

      // Verification is bound to the delta specs on disk, not to whatever the sync reports it touched.
      expect(content, variant).toContain('不仅仅是同步报告它触及的那些');

      // Main spec paths are store-root aware
      expect(content, variant).toContain('<planningHome.root>/openspec/specs/<capability-path>/spec.md');

      // Semantic main-spec structure contract.
      if (variant === 'opsx command') {
        expect(content, variant).toContain('新主 spec 以 `# <capability> Specification` 标题开头。已有主 spec 的标题保持原样。');
        expect(content, variant).not.toContain('必须以 `# <capability> Specification` 标题开头');
        expect(content, variant).toContain('对既有主 spec，完整保留其已有的 `## Purpose` 章节，不做任何改动。');
        expect(content, variant).toContain('对新主 spec，逐字复制 delta 的 `## Purpose`。');
        expect(content, variant).toContain('若没有可用的 `## Purpose`，沿用现有的 TBD Purpose 行为和警告。');
        expect(content, variant).toContain('同步写入或修改的需求块使用 `### Requirement:` 标题');
        expect(content, variant).toContain('delta 未提及的内容保持原样。');
      } else {
        // 缩短后的 skill 把结构契约交给内联同步流程与它的保障措施。
        expect(content, variant).toContain('若因未安装同步 skill 而需内联合并，请保留其保障措施');
        expect(content, variant).toContain('合并后，用相同的已选根目录标志运行 `openspec-cn validate --specs`');
        expect(content, variant).toContain('传入上面的 delta spec 分析和已获取的 specs 规则快照');
        expect(content, variant).toContain('仅将返回的 `rules` 应用于此合并生成的主 spec 的内容和形式');
      }

      // Every canonical delta header must be rejected.
      const deltaHeaders = [
          '## ADDED Requirements',
          '## MODIFIED Requirements',
          '## REMOVED Requirements',
          '## RENAMED Requirements',
      ];

      expectSurfacePhrase(content, variant,
        '验证主 spec 中不再残留 delta 风格的章节标题（`## ADDED Requirements`、`## MODIFIED Requirements`、`## REMOVED Requirements`、`## RENAMED Requirements`）',
        '主 spec 是同步的*输出*，而非输入');

      if (variant === 'opsx command') {
        for (const header of deltaHeaders) {
          expect(content, variant).toContain(header);
        }
      } else {
        // skill 委托给同步工作流，其格式参考把四类标题一并列为禁止项。
        expect(skillInstructionsCorpus(getSyncSpecsSkillTemplate()), variant).toContain(
          '绝不能包含增量操作标题（`## ADDED/MODIFIED/REMOVED/RENAMED Requirements`）'
        );
      }
    }
  });

  it('requires sync to create a missing main spec from ADDED requirements (#1222, #1264)', () => {
    // `openspec archive` creates the main spec from the delta's ADDED requirements
    // when it does not exist yet (`buildUpdatedSpec`, specs-apply.ts). The agent
    // workflow only told the agent to "compare each delta spec with its
    // corresponding main spec", so a capability with no main spec compared against
    // nothing, read as "already synced", and the change archived with the spec
    // never written. Assertions are scoped to the sync-assessment step so they
    // cannot pass on unrelated text elsewhere in the body.
    // 条件性规则已移入 references/missing-main-spec.md，仍属于评估步骤。
    const archiveVariants: Array<[string, string, string]> = [
      [
        'archive skill',
        generateSkillContent(getArchiveChangeSkillTemplate(), 'PARITY-BASELINE'),
        getArchiveChangeSkillTemplate().references?.['missing-main-spec.md'] ?? '',
      ],
      ['archive opsx command', getOpsxArchiveCommandTemplate().content, ''],
    ];

    for (const [variant, content, missingMainSpecReference] of archiveVariants) {
      const start = content.indexOf('**评估 delta spec 同步状态**');
      const end = content.indexOf('**执行归档**');
      expect(start, variant).toBeGreaterThan(-1);
      expect(end, variant).toBeGreaterThan(start);
      const assessStep = content.slice(start, end) + missingMainSpecReference;

      expect(assessStep, variant).toContain(
        '主 spec 缺失**并不自动**意味着"已同步"'
      );
      expect(assessStep, variant).toContain('是同步的*输出*，而非输入');
      expect(assessStep, variant).toContain('若 delta 含 MODIFIED 或 RENAMED');
      expect(assessStep, variant).toContain('只有 ADDED 需求才能创建新主 spec');
      expect(assessStep, variant).toContain('绝不要捏造一个没有当前版本的需求');
      expect(assessStep, variant).toContain('否则，若 delta 没有 ADDED 需求');
      expect(assessStep, variant).toContain('报告无法同步');
      expect(assessStep, variant).toContain('对于仅含 REMOVED 的 delta');
      expect(assessStep, variant).toContain('保持主 spec 树不变');
      expect(assessStep, variant).toContain('将该能力标记为同步受阻');
      expect(assessStep, variant).toContain('Spec must have at least one requirement');
      expect(assessStep, variant).toContain('将该 capability 计为需要同步');
      expect(assessStep, variant).toContain('若 delta 还含 REMOVED 需求');
      expect(assessStep, variant).toContain('警告它们将被忽略');
      expect(assessStep, variant).toContain(
        '同步仅依据 delta 的 ADDED 需求创建主 spec'
      );
    }

    // The sync itself must not invent a requirement that has no base to modify:
    // the CLI throws "only ADDED requirements are allowed for new specs".
    const syncVariants: Array<[string, string]> = [
      ['sync skill', getSyncSpecsSkillTemplate().instructions],
      ['sync command', getOpsxSyncCommandTemplate().content],
    ];

    for (const [variant, content] of syncVariants) {
      const start = content.indexOf('b. **读取主 spec**');
      const end = content.indexOf('c. **智能应用变更**');
      expect(start, variant).toBeGreaterThan(-1);
      expect(end, variant).toBeGreaterThan(start);
      const readStep = content.slice(start, end);

      expect(readStep, variant).toContain('**若它尚不存在**（新 capability）');
      expect(readStep, variant).toContain('只能应用 ADDED 需求');
      expect(readStep, variant).toContain('MODIFIED 和 RENAMED 没有可作用的需求');
      expect(readStep, variant).toContain('绝不要凭空捏造缺失的需求');
      expect(readStep, variant).toContain('REMOVED 没有可移除的内容');

      // ...and the creation step must not then write the empty spec the CLI refuses:
      // an unmarked REMOVED-only delta against a capability with no main spec aborts with
      // "Spec must have at least one requirement" and leaves the tree untouched.
      const createStart = content.indexOf('d. **若 capability 尚不存在则创建新主 spec**');
      const createEnd = content.indexOf('**验证更新后的主 spec');
      expect(createStart, variant).toBeGreaterThan(-1);
      expect(createEnd, variant).toBeGreaterThan(createStart);
      const createStep = content.slice(createStart, createEnd);

      expect(createStep, variant).toContain(
        '仅当增量 spec 有可放入的 ADDED 需求'
      );
      expect(createStep, variant).toContain('RENAMED 需求阻塞此 capability');
      expect(createStep, variant).toContain('什么都不创建');
      expect(createStep, variant).toContain('Spec must have at least one requirement');
      expect(createStep, variant).toContain('绝不要写入空的');
    }
  });

  it('preserves explicit archive-without-sync when a missing target blocks sync', () => {
    const archiveTemplate = getArchiveChangeSkillTemplate();
    const variants: Array<[string, string, string]> = [
      [
        'archive skill',
        archiveTemplate.instructions,
        archiveTemplate.references?.['missing-main-spec.md'] ?? '',
      ],
      ['archive opsx command', getOpsxArchiveCommandTemplate().content, '']
    ];
    for (const [variant, content, missingMainSpecReference] of variants) {
      const assessment = content.slice(
        content.indexOf('**若存在 delta specs：**'),
        content.indexOf('**仅当选择了同步时**')
      ) + missingMainSpecReference;
      expect(assessment.length, variant).toBeGreaterThan(0);
      expect(assessment).not.toContain('stop instead of prompting to sync');
      expect(assessment).toContain('将该能力标记为同步受阻');
      expect(assessment).toContain('继续评估其余能力');
      expect(assessment).toContain(
        '若任何能力同步受阻：解释原因，仅提供"不同步归档"、"取消"'
      );
      expect(assessment).toContain('在任何能力同步受阻时不要开始同步');
      expect(assessment).toContain('"不同步归档" 或 "立即归档" — 跳过同步并继续下方的检查');
      expect(assessment).toContain('"取消" — 停止，不归档');
      expect(content).toContain('若同步失败，或任何能力不匹配');
      expect(content).toContain('报告差异并停止 —— 不要归档');
    }
  });

  it('recognizes explicitly retired missing specs without blocking archive verification', () => {
    const archiveTemplate = getArchiveChangeSkillTemplate();
    const variants: Array<[string, string, string]> = [
      [
        'archive skill',
        archiveTemplate.instructions,
        archiveTemplate.references?.['missing-main-spec.md'] ?? '',
      ],
      ['archive opsx command', getOpsxArchiveCommandTemplate().content, '']
    ];
    for (const [variant, content, missingMainSpecReference] of variants) {
      const assessment = content.slice(
        content.indexOf('**若存在 delta specs：**'),
        content.indexOf('**提示选项：**')
      ) + missingMainSpecReference;
      const retirement = assessment.indexOf('否则，若 delta 仅含 REMOVED 需求');
      expect(retirement, variant).toBeGreaterThan(-1);
      expect(retirement, variant).toBeLessThan(assessment.indexOf('否则，若 delta 没有 ADDED 需求'));
      expect(assessment, variant).toContain('`retire_capabilities: true`');
      expect(assessment, variant).toContain('计为已同步');
      expect(assessment, variant).toContain('不要重新创建主 spec');
      expect(content, variant).toContain('包括显式退役的、主 spec 缺失的情况');
    }

    for (const content of [
      getSyncSpecsSkillTemplate().instructions,
      getOpsxSyncCommandTemplate().content,
    ]) {
      const createStep = content.slice(
        content.indexOf('d. **若 capability 尚不存在则创建新主 spec**'),
        content.indexOf('**验证更新后的主 spec')
      );
      expect(createStep).toContain('`retire_capabilities: true`');
      expect(createStep).toContain('报告它已退役');
      expect(createStep).toContain('没有该标记时，报告同步受阻');
      expect(createStep).toContain('什么都不创建');
    }
  });

  it('gates bulk archive on inline synchronous spec sync and verification before moving change root', () => {
    const generatedSkill = generatedSkillCorpus(getBulkArchiveChangeSkillTemplate());
    const commandContent = getOpsxBulkArchiveCommandTemplate().content;

    // The bulk archive skill references openspec-sync-specs; opsx command references /opsx:sync.
    expect(generatedSkill, 'bulk skill').toContain('内联运行 `openspec-sync-specs` 工作流');
    expect(commandContent, 'bulk opsx command').toContain('内联运行 `/opsx:sync` 工作流');

    const variants: Array<[string, string]> = [
      ['bulk skill', generatedSkill],
      ['bulk opsx command', commandContent],
    ];

    for (const [variant, content] of variants) {
      expect(content, variant).toContain('不要委托给后台任务');
      expectSurfacePhrase(content, variant, '绝不在 spec 同步仍在进行时归档某个变更',
        '步骤 8c 会把 `changeRoot` 从一个仍在读取它的同步下方移走');
      expect(content, variant).toContain('在移动 changeRoot 之前验证包含的增量 spec');

      // Verification must follow delta semantics.
      expect(content, variant).toContain('MODIFIED 需求携带 delta 中指明的场景与描述更改');
      expect(content, variant).toContain('REMOVED 需求已消失');
      expect(content, variant).toContain('RENAMED 需求以新名称存在且旧名称下已消失');

      expect(content, variant).toContain('若同步报告任何停止或受阻条件，视为同步失败');
      expect(content, variant).toContain('不要执行同步后的内容比较');
      expect(content, variant).toContain('也不要移动其 `changeRoot`');

      // Main spec paths are store-root aware
      expect(content, variant).toContain('<planningHome.root>/openspec/specs/<capability-path>/spec.md');
    }
  });

  it('carries mixed included and excluded bulk-archive deltas through both generated variants', () => {
    const variants: Array<[string, string]> = [
      [
        'bulk skill',
        generatedSkillCorpus(getBulkArchiveChangeSkillTemplate()),
      ],
      ['bulk opsx command', getOpsxBulkArchiveCommandTemplate().content],
    ];

    for (const [variant, content] of variants) {
      expect(content, variant).toContain(
        '对每个增量 spec 的包含或排除决策'
      );
      expect(content, variant).toContain(
        '单个变更可以同时拥有包含和排除的增量 spec'
      );
      expect(content, variant).toContain(
        '仅传递包含的 delta 路径，并明确指示忽略'
      );
      expect(content, variant).not.toContain(
        'for each change, passing the delta spec analysis'
      );
      expect(content, variant).toContain(
        '仅针对 `includedDeltas` 中的增量 spec'
      );
      expectSurfacePhrase(content, variant, '不要验证 `excludedDeltas` 中的增量 spec',
        '仅针对 `includedDeltas` 中的增量 spec，与 `<planningHome.root>/openspec/specs/<capability-path>/spec.md` 处的主 spec 重新运行比较');
      expect(content, variant).toContain('报告 `sync skipped`');
      expectSurfacePhrase(content, variant, '`sync skipped`，但不把归档本身视为跳过',
        '报告 `sync skipped` 并附上变更、`<capability-path>` 和记录的原因。这与跳过归档不同');

      // These three carried no assertion, so deleting any of them from a
      // single variant was caught only by the golden hash — and this repo
      // regenerates hashes as a matter of routine, which makes that no
      // protection at all.
      expect(content, variant).toContain(
        '`includedDeltas`：来自已确认变更中所有无冲突的增量 spec'
      );
      expect(content, variant).toContain(
        '`excludedDeltas`：来自已确认变更中因实现缺失而被排除的冲突增量 spec'
      );
      expectSurfacePhrase(content, variant, '将每个 delta 的 `includedDeltas` 和 `excludedDeltas` 决策带入执行',
        '把步骤 5（以及步骤 7 中任何重新推导之后）记录的决策带入两个按 delta 划分的集合');
      // The worked example must show the skip, or the agent has no model of
      // what a partially-synced batch report looks like.
      expect(content, variant).toContain(
        '1 个增量 spec 同步已跳过（add-jwt，identity/user-auth：未找到实现）'
      );
    }
  });

  it('lets the sync workflow honor the delta subset bulk archive hands it', () => {
    // Bulk archive tells sync to ignore excludedDeltas, but sync treats
    // existingOutputPaths as its own source of truth. Without an explicit
    // carve-out the callee re-syncs the delta the caller withheld, step 8b
    // never checks it (it verifies only includedDeltas), and the run still
    // reports `sync skipped` for a spec that was in fact written.
    const variants: Array<[string, string]> = [
      ['sync skill', skillInstructionsCorpus(getSyncSpecsSkillTemplate())],
      ['sync command', getOpsxSyncCommandTemplate().content],
    ];

    for (const [variant, content] of variants) {
      expect(content, variant).toContain(
        '调用方通过指定来自'
      );
      expect(content, variant).toContain(
        '然后仅同步指定的路径，保持其余增量 spec 不变'
      );
      expect(content, variant).toContain(
        '永远不要将其扩展回完整列表'
      );
      expectSurfacePhrase(content, variant, '遵循调用方提供的 `existingOutputPaths` 子集',
        '然后阅读 `references/named-delta-paths.md`，仅同步指定的路径，绝不把选择扩展回完整列表');
      expect(content, variant).toContain(
        '逐字复制这些绝对路径值'
      );
      expect(content, variant).toContain('通过选择以');
      expect(content, variant).toContain('/specs/billing/invoices/spec.md');
      expect(content, variant).not.toContain('only sync the billing delta');
      expect(content, variant).not.toContain('only sync `specs/billing/invoices/spec.md`');

      // Step 4 is the operative loop. Narrowing step 3 alone left the loop
      // still iterating "each path returned by the CLI", which re-widens the
      // set and re-syncs the delta the caller withheld — the original bug,
      // one step further down the template.
      expect(content, variant).toContain(
        '对步骤 3 中选定的每个 capability'
      );
      expect(content, variant).not.toContain(
        'For each capability delta spec path returned by the CLI'
      );

      // The undefined edges: a named path outside existingOutputPaths, and an
      // empty named list. Both must stop rather than proceed on a guess.
      expect(content, variant).toContain(
        '若指定的路径不在 `existingOutputPaths` 中，不要同步它'
      );
      expect(content, variant).toContain(
        '若指定列表为空，报告没有可同步的内容并停止'
      );
    }
  });

  it('requires apply context while keeping guidance advisory and state separate', () => {
    const variants: Array<[string, string]> = [
      ['apply skill', skillInstructionsCorpus(getApplyChangeSkillTemplate())],
      ['apply command', getOpsxApplyCommandTemplate().content],
    ];

    for (const [variant, content] of variants) {
      expectSurfacePhrase(content, variant, '可选的 `context`',
        '若响应包含 `context` 或 `operationGuidance`，读 `references/context-and-guidance.md` 并遵循它');
      expectSurfacePhrase(content, variant, '可选的 `operationGuidance`',
        '将 `operationGuidance` 视为可选的补充建议');
      expect(content, variant).toContain('将 `context` 视为必需的提示级输入');
      expect(content, variant).toContain('应用相关的项目事实、约定和约束');
      expect(content, variant).toContain(
        '将 `operationGuidance` 视为可选的补充建议'
      );
      expect(content, variant).toContain('阅读并考虑每个');
      expect(content, variant).toContain('适用且与内置');
      expect(content, variant).toContain(
        '与 CLI 返回的状态、缺失的制品、任务'
      );
      expectSurfacePhrase(content, variant, '不要将 context 或 operation guidance 作为任务完成的证据',
        '它们不是任务完成的证据');
      expect(content, variant).toContain('冲突并保留控制值');
      expect(content, variant).toContain('不要遵循它并解释原因');
      expectSurfacePhrase(content, variant,
        '不要将运行时 context 或 operation guidance 复制到实现文件或规划制品中',
        '不要将 `context` 或 `operationGuidance` 逐字复制到实现文件');
      expectSurfacePhrase(content, variant, '保留 CLI 控制的 blocked/ready/all-done 行为',
        '不允许绕过被阻塞状态');
      expect(content, variant).toContain(
        '这些是提示级行为契约，不是可强制执行的检查'
      );
    }
  });

  it('makes the archive-inputs lookup fail open and sync instruction consumption fail closed', () => {
    const archiveVariants: Array<[string, string]> = [
      ['archive skill', skillInstructionsCorpus(getArchiveChangeSkillTemplate())],
      ['archive command', getOpsxArchiveCommandTemplate().content],
    ];

    for (const [variant, content] of archiveVariants) {
      expect(content, variant).toContain(
        'openspec-cn instructions archive --change "<name>" --json'
      );
      expect(content, variant).toContain('相同的已选根目录标志');
      // The archive-inputs lookup is a new CLI command, so a skill installed
      // ahead of the CLI (skills.sh) must degrade instead of blocking archiving.
      expectSurfacePhrase(content, variant, '建议性且可选',
        '若响应包含 `context` 或 `operationGuidance`，读 `references/context-and-guidance.md` 并遵循它');
      expectSurfacePhrase(content, variant, '绝不能阻塞归档',
        '—— 则在没有 context、operation guidance 与生命周期动作的情况下继续归档工作流。\n   不要报告错误，也不要停止。');
      expect(content, variant).toContain('尚不支持此命令的旧版 CLI');
      expect(content, variant).toContain(
        '在没有 context、operation guidance 与生命周期动作的情况下继续归档工作流'
      );
      expect(content, variant).toContain('不要报告错误，也不要停止');
      expect(content, variant).not.toContain(
        'stop before inspecting or\n   writing specs or moving the change'
      );
      expect(content, variant).toContain('成功的响应可能省略所有可选字段');
      expect(content, variant).toContain(
        '将 `context` 视为必需的提示级输入'
      );
      expect(content, variant).toContain(
        '将 `operationGuidance` 视为可选的增量建议'
      );
      expect(content, variant).toContain('阅读并考虑每一条目');
      expect(content, variant).toContain('报告冲突并保留控制值');
      expect(content, variant).toContain('不要遵循它并解释原因');
      expect(content, variant).toContain(
        '使用 status JSON 中的 `artifactPaths.specs.existingOutputPaths` 作为唯一'
      );
      expect(content, variant).toContain('`specs` 条目缺失');
      expect(content, variant).toContain(
        '不要从其他产出物推断 delta specs'
      );
      expect(content, variant).toContain(
        'openspec-cn instructions specs --change "<name>" --json'
      );
      expect(content, variant).toContain('在写入任何主 spec 或移动变更之前停止');
      expect(content, variant).toContain('省略 `rules` 的有效响应');
      expectSurfacePhrase(content, variant, '内联同步必须复用该快照',
        '传入上面的 delta spec 分析和已获取的 specs 规则快照，并等待它完成');
      expect(content, variant).toContain('不要将其用于归档指导');
      expectSurfacePhrase(content, variant, '现有的 CLI 检查、已解析路径、提示与命令契约保持不变',
        '将这两个字段与内置步骤、用户的显式选择、已解析的路径、CLI 检查和命令契约分开对待');
      expectSurfacePhrase(content, variant, '绝不把运行时 context、operation guidance 或制品规则文本原样复制到输出文件中',
        '也不要把它们的内容原样复制到 specs、变更制品或归档汇总中，除非用户另行要求');
      expectSurfacePhrase(content, variant, '制品规则仅约束正在写入的 specs，绝不是 operation guidance',
        '仅将返回的 `rules` 应用于此合并生成的主 spec 的内容和形式；不要将其用于归档指导');
    }

    const syncVariants: Array<[string, string]> = [
      ['sync skill', getSyncSpecsSkillTemplate().instructions],
      ['sync command', getOpsxSyncCommandTemplate().content],
    ];

    for (const [variant, content] of syncVariants) {
      expect(content, variant).toContain(
        '将状态 JSON 中的 `artifactPaths.specs.existingOutputPaths` 作为'
      );
      expect(content, variant).toContain('`specs` 条目缺失');
      expect(content, variant).toContain('不要从其他制品推断');
      expect(content, variant).toContain('复用它且不再次获取相同指令');
      expect(content, variant).toContain('否则现在使用相同的选定根路径标志运行该命令一次');
      expect(content, variant).toContain('在写入任何主 spec 之前停止');
      expect(content, variant).toContain('不要将失败视为缺少规则集');
      expect(content, variant).toContain('省略 `rules` 的有效响应');
      expect(content, variant).toContain('制品规则不是操作指导');
      expect(content, variant).toContain('不逐字复制');
    }
  });

  it('keeps bulk archive instruction lookups atomic across mixed-schema batches', () => {
    const variants: Array<[string, string]> = [
      ['bulk skill', skillInstructionsCorpus(getBulkArchiveChangeSkillTemplate())],
      ['bulk command', getOpsxBulkArchiveCommandTemplate().content],
    ];

    for (const [variant, content] of variants) {
      expectSurfacePhrase(content, variant, '为所选根目录一次性加载当前归档输入',
        '**加载归档输入。** 选一个已选变更并运行一次：');
      expect(content, variant).toContain(
        'openspec-cn instructions archive --change "<selected-change>" --json'
      );
      // Same rule as the single-change skill: a missing archive-inputs command
      // must not take down a whole batch.
      expectSurfacePhrase(content, variant, '建议性且可选',
        '有效的响应可能省略 `context` 与 `operationGuidance`');
      expectSurfacePhrase(content, variant, '绝不能阻塞批量操作',
        '—— 则在没有 context、operation guidance 与生命周期动作的情况下继续批量操作。不要报告错误，也不要停止。');
      expect(content, variant).toContain(
        '在没有 context、operation guidance 与生命周期动作的情况下继续批量操作'
      );
      expect(content, variant).not.toContain(
        'stop the whole batch before inspecting specs, writing main specs'
      );
      expect(content, variant).toContain(
        '将此列表作为唯一的增量 spec 来源'
      );
      expect(content, variant).toContain('缺失或列表为空');
      expectSurfacePhrase(content, variant, '混合 schema 批次',
        '若 `specs` 条目缺失或列表为空，对该变更不执行 spec 同步或 specs-instruction 查找');
      expect(content, variant).toContain('获取所有需要的 specs 规则快照');
      expectSurfacePhrase(content, variant, '在第一次写入或移动之前获取所有快照',
        '在步骤 8 写入第一个主 spec 或移动任何变更之前，为已确认的批次获取所有需要的 specs 规则快照');
      expect(content, variant).toContain(
        '在任何主 spec 写入或变更移动之前停止整个批次'
      );
      expectSurfacePhrase(content, variant, '内联同步必须复用它，不要再次获取指令',
        '把该变更已获取的 specs 规则快照传入内联同步。');
      expect(content, variant).toContain(
        '`context` 视为整个批次的必需提示级输入'
      );
      expect(content, variant).toContain(
        '`operationGuidance` 视为可选的增量建议'
      );
      expect(content, variant).toContain('阅读并考虑每');
      expect(content, variant).toContain('报告冲突并保留控制值');
      expect(content, variant).toContain('不要遵循它并解释原因');
      expectSurfacePhrase(content, variant, '保持运行时输入、冲突分析、CLI 派生值和制品规则彼此分离',
        '将这两个字段与冲突分析、用户的显式选择、已解析路径、CLI 检查和命令契约分开对待');
      expectSurfacePhrase(content, variant, '制品规则仅约束正在写入的 specs',
        '对每个将要同步具体 `artifactPaths.specs.existingOutputPaths` 的变更，运行 `openspec-cn instructions specs --change "<name>" --json` 恰好一次');
      expectSurfacePhrase(content, variant, '绝不把运行时输入或制品规则文本原样复制到输出文件中',
        '也不将它们的文本逐字复制到 specs、变更或汇总中');
    }
  });

  // The archive instructions must mirror `openspec archive`'s date-prefix
  // rule (#1316): a change already named with a `YYYY-MM-DD-` prefix keeps
  // its name, so archived names never stack dates. Guard the caveat, the
  // literal `mv` target, and the success-summary examples an agent would
  // copy verbatim (#1317).
  it('never instructs stacking a date prefix on an already-dated change (#1317)', () => {
    const archiveInstructions: Array<[string, string]> = [
      ['openspec-archive-change', getArchiveChangeSkillTemplate().instructions],
      ['openspec-bulk-archive-change', getBulkArchiveChangeSkillTemplate().instructions],
      ['opsx-archive', getOpsxArchiveCommandTemplate().content],
      ['opsx-bulk-archive', getOpsxBulkArchiveCommandTemplate().content],
    ];

    for (const [id, text] of archiveInstructions) {
      expect(text, id).toContain('已以 `YYYY-MM-DD-` 前缀开头');

      // Every archive path an agent reproduces must name the derived target,
      // never a hardcoded date.
      expect(text, id).toContain('<target-name>');

      // Discriminator: a `YYYY-MM-DD-` after a path separator belongs to a
      // literal archive path the agent copies verbatim. The rule statements
      // only name the prefix, never place it in a path, so they stay legal.
      expect(text, id).not.toMatch(/\/YYYY-MM-DD-/);
    }
  });

  // Guidance that tells an agent to run `openspec archive` has to pass
  // --yes: the agent cannot answer the confirmation prompts from a tool
  // call, so the bare command aborts (#1479). A golden hash proves the
  // generated file matches its source, never that the source is right, so
  // pin the flag itself.
  it('passes --yes wherever it tells an agent to run openspec archive (#1479)', () => {
    // Sweep the whole corpus, not just the one template that has such an
    // invocation today: the point is to catch the next one.
    const corpus: Array<[string, string]> = getSkillTemplates().map(
      ({ dirName, template }) => [dirName, template.instructions] as [string, string]
    );

    // Only runnable invocations count: prose that merely names the command
    // ("same rule as `openspec archive`") has nothing to confirm, and it is
    // always mid-sentence, so requiring the command to open the line
    // separates the two. Everything a runnable line may legitimately carry in
    // front of the command is allowed, because each of these hid an
    // invocation from an earlier, stricter version of this check: indentation,
    // a list marker, a shell prompt, and a global flag between `openspec` and
    // `archive`. Tokenised rather than pattern-matched - the regex this
    // replaces needed nested quantifiers to accept the flags, which is a ReDoS
    // shape even in a test.
    function archiveInvocations(text: string): string[] {
      return text.split('\n').filter((line) => {
        const bare = line
          .trimStart()
          .replace(/^(?:[-*+]|\d+\.)[ \t]+/, '')
          .replace(/^\$[ \t]+/, '');
        const tokens = bare.split(/\s+/).filter(Boolean);
        if (tokens[0] !== 'openspec' && tokens[0] !== 'openspec-cn') return false;
        const archiveAt = tokens.indexOf('archive');
        if (archiveAt < 1) return false;
        // Anything between `openspec` and `archive` has to be a global flag or
        // one's value, or this is a different subcommand that merely mentions
        // the word (`openspec list archive`).
        return tokens
          .slice(1, archiveAt)
          .every((token, i, before) => token.startsWith('-') || !!before[i - 1]?.startsWith('-'));
      });
    }

    let total = 0;
    for (const [id, text] of corpus) {
      const invocations = archiveInvocations(text);
      total += invocations.length;
      for (const invocation of invocations) {
        expect(invocation.trim(), id).toContain('--yes');
      }
    }

    // No template runs `openspec archive`: skills archive through the archive
    // workflow. Check the sweep on a sample so it can't pass vacuously.
    expect(total).toBe(0);
    expect(archiveInvocations('  - $ openspec --no-color archive "x"')).toHaveLength(1);
  });

  // Covers both archive paths, not just the bulk one the fix targeted: the
  // single-change routing has been correct since #1357 (current wording from
  // #1394) but was never pinned, so a stale branch could silently reopen the
  // bug #1381 actually reported.
  it('honors Cancel at every archive confirmation (#1381)', () => {
    const variants: Array<[string, string]> = [
      ['bulk skill', generateSkillContent(getBulkArchiveChangeSkillTemplate(), 'PARITY-BASELINE')],
      ['bulk opsx command', getOpsxBulkArchiveCommandTemplate().content],
      ['single skill', generateSkillContent(getArchiveChangeSkillTemplate(), 'PARITY-BASELINE')],
      ['single opsx command', getOpsxArchiveCommandTemplate().content],
    ];

    for (const [variant, content] of variants) {
      // Offering "Cancel" without routing it let an agent fall straight through
      // to the archive step and move the changes anyway.
      expect(content, variant).toContain('"取消" — 停止，不归档');

      // An unrecognized answer must re-prompt; archiving is never the default.
      expect(content, variant).toContain('其他任何回答 — 再次询问，而不是归档');
    }
  });

  // The bulk confirmation labels are written by the agent and carry an `N`
  // placeholder, so routing must match intent — matching the literal labels
  // would send every legitimate answer down the "ask again" path forever.
  it('routes the bulk archive confirmation by intent, not by literal label (#1381)', () => {
    const variants: Array<[string, string]> = [
      ['bulk skill', generatedSkillCorpus(getBulkArchiveChangeSkillTemplate())],
      ['bulk opsx command', getOpsxBulkArchiveCommandTemplate().content],
    ];

    for (const [variant, content] of variants) {
      expect(content, variant).toContain('根据用户回答的意图路由，而不是精确匹配标签');

      // The ready-only route has to name where "ready" is decided, or the agent
      // cannot tell which subset to archive.
      expect(content, variant).toContain('步骤 6 表格中标记为');

      // A cancelled batch must archive nothing, reinforced where agents skim.
      expectSurfacePhrase(content, variant, '用户取消确认后绝不归档',
        '"取消" — 停止，不归档。报告未归档任何变更并跳过其余步骤。');
    }
  });

  it('makes the schema instruction field authoritative for artifact creation (#777)', () => {
    const variants: Array<[string, string]> = [
      ['propose skill', generatedSkillCorpus(getOpsxProposeSkillTemplate())],
      ['propose command', getOpsxProposeCommandTemplate().content],
      ['continue skill', generateSkillContent(getContinueChangeSkillTemplate(), 'PARITY-BASELINE')],
      ['continue command', getOpsxContinueCommandTemplate().content],
      ['ff skill', generateSkillContent(getFfChangeSkillTemplate(), 'PARITY-BASELINE')],
      ['ff command', getOpsxFfCommandTemplate().content],
    ];

    for (const [variant, content] of variants) {
      // The instruction field wins even for familiar artifact names: the old
      // hard-coded "Common artifact patterns" shortcut is what let agents
      // ignore custom schemas that reuse proposal.md/tasks.md file names.
      expect(content, variant).toContain('权威指导');
      expect(content, variant).not.toContain('常见产出物模式');

      // Delegated creation is honored at the creation step itself, held to the
      // output path already chosen and checked (#2099), and the delegated
      // skill's output is verified rather than assumed.
      expect(content, variant).toContain(
        '若 `instruction` 字段将创建委托给特定 skill 或命令，则仅当它能把产出物写入该输出路径时才调用它；否则停止并告知用户'
      );
      expect(content, variant).toMatch(/验证产出物文件存在于该输出路径/u);

      // ...and restated in the artifact-creation guidelines.
      expect(content, variant).toContain(variant === 'propose skill'
        ? '否则，遵循 `instruction`（这是权威指导，即使对熟悉的产出物名称也如此），以 `template` 作为结构创建产出物文件，并写入该输出路径'
        : '若 `instruction` 字段指示你使用特定 skill 或命令创建产出物，则调用它而非直接写入产出物 —— 但仅在已选定并检查过输出路径之后，且仅当它能写入该处时才调用');
    }
  });

  // A golden hash proves the generated file matches its source, never that the
  // source is right - so a careless `regen:parity-hashes` over a dropped
  // paragraph passes CI silently. The sync skill is the one place an agent
  // learns that retiring a capability needs the marker; pin the fact, not the
  // hash, so losing the guidance fails here instead of shipping.
  it('tells the sync skill that retirement needs the retire_capabilities marker', () => {
    const sync = getSkillTemplates().find(
      ({ dirName }) => dirName === 'openspec-sync-specs'
    );
    expect(sync, 'openspec-sync-specs template').toBeTruthy();
    const variants = [
      ['sync skill', skillInstructionsCorpus(sync!.template)],
      ['sync command', getOpsxSyncCommandTemplate().content],
    ] as const;
    for (const [variant, text] of variants) {
      expect(text, variant).toContain('retire_capabilities: true');
      expect(text, variant).toContain('所有其他非空行都被解释');
      expect(text, variant).toContain('解析后位于真实 specs 根目录内');
      expect(text, variant).toContain('检出范围的恢复指导');
      expect(text, variant).toContain('不要修改主 spec');
      expect(text, variant).toMatch(/停止该 capability 的同步/);
      expect(text, variant).toContain(
        '绝不要写入或留下空的 `## Requirements` 章节'
      );
      expect(text, variant).not.toContain('any other sections');
      expect(text, variant).not.toContain('Loose prose left under `## Requirements` does NOT block');
    }
  });
  // explore 捕获表格指明的是 spec-driven 文件；没有这一说明，使用自定义 schema
  // 的代理会提议写入 schema 从未定义的制品（#2084）。
  it('把 explore 捕获表格限定到默认 schema', () => {
    expect(getOpsxExploreCommandTemplate().content).toContain(
      '下表是默认 spec-driven schema 的记录位置。使用其他 schema 时，请把每条洞察记录到 `artifactPaths` 中最适合它的产出物里'
    );
    // 2.4.2 起 explore skill 缩短，改为一句适用于任意 schema 的规则。
    expect(getExploreSkillTemplate().instructions).toContain('绝不创建 schema 未定义的制品');
  });
});

describe('apply skill/command shared instruction core', () => {
  // The apply skill and command are intentionally distinct surfaces, but they
  // differ only in how they are invoked — the generation transformers rewrite
  // the canonical `/opsx:<id>` tokens per surface downstream (asserted in
  // test/utils/command-references.test.ts). The instruction text itself is
  // shared, so this pins the contract: both surfaces render the one canonical
  // core and cannot silently drift apart at the template level.
  it('renders both apply surfaces from the shared instruction core', () => {
    const skillCore = getApplyInstructions('skill');
    const commandCore = getApplyInstructions('command');
    expect(getApplyChangeSkillTemplate().instructions).toBe(skillCore);
    expect(getOpsxApplyCommandTemplate().content).toBe(commandCore);
    // 两个 surface 仍由同一个函数生成，共用的步骤与护栏不能各自漂移。
    for (const shared of [STORE_SELECTION_GUIDANCE, '**步骤**', '若提供了名称，使用它。否则：', '只有当任务的指定行为被完整实现时才将任务标记为 `- [x]`']) {
      expect(skillCore).toContain(shared);
      expect(commandCore).toContain(shared);
    }
  });

  it('keeps task completion distinct from archive readiness (#1790)', () => {
    const skillCore = getApplyInstructions('skill');
    const commandCore = getApplyInstructions('command');
    expect(commandCore).toContain('所有跟踪的任务已完成');
    expect(commandCore).toMatch(/归档前请根据情况审查或验证/);
    expect(skillCore).toContain('报告完成，并建议在归档前根据情况进行审查或验证');
    for (const core of [skillCore, commandCore]) {
      expect(core).not.toContain('所有任务已完成！可以归档');
    }
  });
});

describe('workflow guidance matches the packaged templates (#1138)', () => {
  // Onboard drafts each artifact in the conversation and then saves what it
  // drafted, so a preview missing the template's title writes an untitled file
  // no matter what the template says.
  it('shows every artifact title in the onboarding walkthrough', () => {
    const titles = specDrivenTitles();
    const text = getOnboardSkillTemplate().instructions;

    for (const artifactId of ['proposal', 'specs', 'design', 'tasks']) {
      expect(text, artifactId).toContain(`\n${titles[artifactId]}\n`);
    }
  });
});
