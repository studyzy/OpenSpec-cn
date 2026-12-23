import { describe, it, expect } from 'vitest';
import {
  getOpsxProposeCommandTemplate,
  getOpsxProposeSkillTemplate,
} from '../../../src/core/templates/workflows/propose.js';
import {
  getNewChangeSkillTemplate,
  getOpsxNewCommandTemplate,
} from '../../../src/core/templates/workflows/new-change.js';
import { getFfChangeSkillTemplate, getOpsxFfCommandTemplate } from '../../../src/core/templates/workflows/ff-change.js';
import { getExploreSkillTemplate, getOpsxExploreCommandTemplate } from '../../../src/core/templates/workflows/explore.js';
import { getOnboardSkillTemplate, getOpsxOnboardCommandTemplate } from '../../../src/core/templates/workflows/onboard.js';
import {
  getArchiveChangeSkillTemplate,
  getOpsxArchiveCommandTemplate,
} from '../../../src/core/templates/workflows/archive-change.js';
import {
  getBulkArchiveChangeSkillTemplate,
  getOpsxBulkArchiveCommandTemplate,
} from '../../../src/core/templates/workflows/bulk-archive-change.js';

/** The text of one numbered step, up to the next numbered step or bold section. */
function step(body: string, n: number): string {
  const start = body.indexOf(`\n${n}. **`);
  expect(start, `step ${n} exists`).toBeGreaterThan(-1);
  const next = body.indexOf(`\n${n + 1}. **`, start);
  return body.slice(start, next === -1 ? body.indexOf('\n**', start + 1) : next);
}

const proposeBodies: Array<[string, string]> = [
  ['propose skill', getOpsxProposeSkillTemplate().instructions],
  ['propose command', getOpsxProposeCommandTemplate().content],
];
const newBodies: Array<[string, string]> = [
  ['new skill', getNewChangeSkillTemplate().instructions],
  ['new command', getOpsxNewCommandTemplate().content],
];
const ffBodies: Array<[string, string]> = [
  ['fast-forward skill', getFfChangeSkillTemplate().instructions],
  ['fast-forward command', getOpsxFfCommandTemplate().content],
];
const exploreBodies: Array<[string, string]> = [
  ['explore skill', getExploreSkillTemplate().instructions],
  ['explore command', getOpsxExploreCommandTemplate().content],
];
const onboardBodies: Array<[string, string]> = [
  ['onboard skill', getOnboardSkillTemplate().instructions],
  ['onboard command', getOpsxOnboardCommandTemplate().content],
];
// 2.4.2 起 explore skill 缩短，创建步骤移进 references/create-change.md，
// 不再与 slash 命令共用整套生命周期检查点文案。
const creators = [...newBodies, ...proposeBodies, ...ffBodies, ...onboardBodies];
const exploreReference = getExploreSkillTemplate().references?.['create-change.md'] ?? '';
const archiveBodies: Array<[string, string]> = [
  ['archive skill', getArchiveChangeSkillTemplate().instructions],
  ['archive command', getOpsxArchiveCommandTemplate().content],
];
const bulkBodies: Array<[string, string]> = [
  ['bulk-archive skill', getBulkArchiveChangeSkillTemplate().instructions],
  ['bulk-archive command', getOpsxBulkArchiveCommandTemplate().content],
];

const CREATE_READ = 'openspec-cn instructions create --json';

describe('lifecycle checkpoints never call the lookup command', () => {
  it('takes actions from operation reads only', () => {
    for (const [label, body] of [...proposeBodies, ...newBodies, ...archiveBodies, ...bulkBodies]) {
      expect(body, label).not.toMatch(/```bash\n\s*openspec-cn lifecycle actions/);
      expect(body, label).toContain('绝不取自 `openspec-cn lifecycle actions`');
      expect(body, label).toContain(
        '某个动作要做什么（包括暂停等待输入）来自它自身的 `instructions`'
      );
    }
  });
});

describe('change.create.before in propose', () => {
  it('reads create inputs in step 2 instead of openspec context and config.yaml', () => {
    for (const [label, body] of proposeBodies) {
      const s2 = step(body, 2);
      expect(s2, label).toContain(`\`${CREATE_READ}\``);
      expect(s2, label).toContain('`lifecycle`（`before`、`completed`、`handling`）或 `lifecycleError`');
      expect(s2, label).toContain('两者都缺失时，跳过生命周期检查点。');
      expect(s2, label).not.toContain('config.yaml');
    }
  });

  it('falls back to openspec context when the CLI predates instructions create', () => {
    for (const [label, body] of proposeBodies) {
      const s2 = step(body, 2);
      expect(s2, label).toContain('若 JSON 中没有 `root` 字段，说明 CLI 早于 `instructions create`');
      expect(s2, label).toContain('以同样方式运行 `openspec-cn context --json`');
      expect(s2, label).toContain('在没有提前加载项目上下文或生命周期动作的情况下继续');
    }
  });
});

describe('change.create.before in new', () => {
  it('uses the create read as the project check, before openspec new change', () => {
    for (const [label, body] of newBodies) {
      const s3 = step(body, 3);
      expect(s3, label).toContain(`\`${CREATE_READ}\``);
      expect(s3, label).toContain('作为创建变更的**项目检查**');
    }
  });

  it('falls back to the list-based project check when the CLI predates instructions create', () => {
    for (const [label, body] of newBodies) {
      expect(step(body, 3), label).toContain(
        '若旧版 CLI 返回的 JSON 没有 `root` 字段，则改用 `openspec-cn list --json` 完成检查，并跳过所有生命周期动作。'
      );
    }
  });

});

describe('Create checkpoints in every built-in creator', () => {
  it.each(creators)('%s brackets the scaffold with actions from the initial read', (_label, body) => {
    const read = body.indexOf(CREATE_READ);
    const error = body.indexOf('若响应中存在 `lifecycleError`');
    const before = body.indexOf('若存在 `lifecycle.before`');
    const scaffolds = [...body.matchAll(/^(?: *|1\.[^\n]*?`)openspec-cn new change "<name>"/gm)];
    const firstScaffold = scaffolds[0]?.index ?? -1;
    const lastScaffold = scaffolds.at(-1)?.index ?? -1;
    const failure = body.indexOf('若 `openspec-cn new change` 失败');
    const completed = body.indexOf('在写入任何规划制品之前，按 `lifecycle.handling` 处理上一步响应中的 `lifecycle.completed` 一次');
    const status = body.indexOf('openspec-cn status --change', firstScaffold);

    expect(read).toBeGreaterThanOrEqual(0);
    expect(error).toBeGreaterThan(read);
    expect(before).toBeGreaterThan(error);
    expect(firstScaffold).toBeGreaterThan(before);
    expect(failure).toBeGreaterThan(lastScaffold);
    expect(completed).toBeGreaterThan(failure);
    expect(status).toBeGreaterThan(completed);
    expect(body.slice(completed, status)).toContain('在写入任何规划制品之前');
    expect(body).not.toMatch(/^ *openspec-cn lifecycle actions/m);
  });

  it.each([exploreBodies[1]])('%s handles Create only within confirmed new-change capture', (_label, body) => {
    const gate = body.indexOf('创建得到确认后');
    const existing = body.indexOf('### 当存在变更时');
    expect(gate).toBeGreaterThan(-1);
    expect(body.indexOf(CREATE_READ)).toBeGreaterThan(gate);
    expect(body.lastIndexOf('lifecycle.completed')).toBeLessThan(existing);
    expect(body.slice(existing)).not.toContain(CREATE_READ);
  });

  it('explore reference reads lifecycle before scaffolding the change', () => {
    expect(exploreReference).toContain(CREATE_READ);
    expect(exploreReference).toContain('`lifecycleError`');
    expect(exploreReference).toContain('`lifecycle.handling`');
    expect(exploreReference.indexOf(CREATE_READ)).toBeLessThan(
      exploreReference.indexOf('openspec-cn new change "<name>"')
    );
    expect(exploreReference).toContain('openspec-cn status --change "<name>" --json');
  });

  it.each(onboardBodies)('%s handles Create only for the real change and uses the Apply workflow', (_label, body) => {
    const acknowledged = body.indexOf('等待用户确认后再继续');
    const create = body.indexOf('## 阶段 4：创建变更');
    const plan = body.indexOf('## 阶段 5：Proposal');
    expect(acknowledged).toBeGreaterThan(-1);
    expect(create).toBeGreaterThan(acknowledged);
    expect(body.indexOf(CREATE_READ)).toBeGreaterThan(create);
    expect(body.lastIndexOf('lifecycle.completed')).toBeLessThan(plan);
    const apply = body.slice(body.indexOf('## 阶段 9：Apply'), body.indexOf('## 阶段 10：归档'));
    expect(apply).toContain('/opsx:apply');
    expect(apply).toContain('若 Apply 暂停或被阻塞');
    expect(apply).toContain('若 Apply 不可用');
  });

  it.each([...newBodies, ...proposeBodies, ...ffBodies, ...onboardBodies])('%s skips creation when resuming', (_label, body) => {
    expect(body.indexOf('继续一个已有变更')).toBeGreaterThanOrEqual(0);
    expect(body.indexOf('继续一个已有变更')).toBeLessThan(body.indexOf('若存在 `lifecycle.before`'));
  });
});

describe('change.archive.* in archive', () => {
  it('reads lifecycle from the existing archive-inputs read', () => {
    for (const [label, body] of archiveBodies) {
      const s1 = step(body, 1);
      expect(s1, label).toContain('openspec-cn instructions archive --change "<name>" --json');
      expect(s1, label).toContain('`lifecycle`（`before`、`completed`、`handling`）或 `lifecycleError`');
      expect(s1, label).toContain('较旧的 CLI 会同时省略两者。当两者都不存在时，跳过以下所有生命周期步骤。');
      expect(s1, label).toContain('在没有 context、operation guidance 与生命周期动作的情况下继续归档工作流');
    }
  });

  it('handles before, or stops on lifecycleError, before syncing specs or moving the change', () => {
    for (const [label, body] of archiveBodies) {
      const s4 = step(body, 4);
      const error = s4.indexOf(
        '若 `lifecycleError` 存在：报告其 `issues` 和 `fix`，并在同步 specs 或移动变更之前停止'
      );
      const noDeltas = s4.slice(s4.indexOf('若 `specs` 条目缺失'), s4.indexOf('**若存在 delta specs：**'));
      expect(noDeltas, label).toContain('跳过同步并在下方归档目标复查处继续');
      expect(noDeltas, label).toContain('生命周期 before 动作仍然适用');
      const cancel = s4.indexOf('"取消" — 停止，不归档');
      const recheck = s4.indexOf('现在再次检查归档目标');
      const rules = s4.indexOf('openspec-cn instructions specs');
      const before = s4.indexOf('若 `lifecycle.before` 存在');
      expect(error, label).toBeGreaterThan(-1);
      expect(cancel, label).toBeGreaterThan(error);
      expect(recheck, label).toBeGreaterThan(cancel);
      expect(s4.slice(cancel, recheck), label).toContain('复用步骤 1 中的归档输入，不要重新获取');
      expect(rules, label).toBeGreaterThan(recheck);
      expect(before, label).toBeGreaterThan(rules);
      expect(s4.slice(recheck, rules), label).toContain('仅当选择了同步时');
      expect(s4.slice(before), label).toContain('若未选择同步，跳过同步及其验证并继续到步骤 5');
      expect(s4.indexOf('传入上面的 delta spec 分析'), label).toBeGreaterThan(before);
      expect(s4, label).toContain('配置损坏时归档绝不会到达 `lifecycle.completed`');
    }
  });

  it('handles completed after the move, whether or not specs were synced', () => {
    for (const [label, body] of archiveBodies) {
      const s5 = step(body, 5);
      const completed = s5.indexOf(
        '移动之后，若 `lifecycle.completed` 存在，无论是否同步了 specs，都按照 `lifecycle.handling` 处理它一次'
      );
      expect(completed, label).toBeGreaterThan(s5.indexOf('mv "<changeRoot>"'));
    }
  });
});

describe('change.archive.* in bulk-archive', () => {
  it('reads lifecycle once from the existing archive-inputs read', () => {
    for (const [label, body] of bulkBodies) {
      const s2 = step(body, 2);
      expect(body.match(/openspec-cn instructions archive --change/g), label).toHaveLength(1);
      expect(s2, label).toContain('`lifecycle`（`before`、`completed`、`handling`）或 `lifecycleError`');
      expect(s2, label).toContain('它们适用于批次中的每个变更');
      expect(s2, label).toContain('在没有 context、operation guidance 与生命周期动作的情况下继续批量操作');
    }
  });

  it('stops the batch on lifecycleError and handles before per change before sync or move', () => {
    for (const [label, body] of bulkBodies) {
      const s8 = step(body, 8);
      const error = s8.indexOf(
        '若 `lifecycleError` 存在：报告其 `issues` 和 `fix`，并在任何主 spec 写入或变更移动之前停止整个批次'
      );
      const before = s8.indexOf(
        '若 `lifecycle.before` 存在，则在 8a 同步或 8c 移动该变更之前'
      );
      expect(error, label).toBeGreaterThan(-1);
      expect(before, label).toBeGreaterThan(error);
      const recheck = s8.indexOf('若某个 before 动作暂停');
      const sync = s8.indexOf('a. **同步包含的增量 spec**');
      expect(recheck, label).toBeGreaterThan(before);
      expect(sync, label).toBeGreaterThan(recheck);
      expect(s8.slice(recheck, sync), label).toContain('然后继续处理下一个变更，不对此变更进行同步或移动');
    }
  });

  it('handles completed once per change after its move, whether or not specs were synced', () => {
    for (const [label, body] of bulkBodies) {
      const s8 = step(body, 8);
      const completed = s8.indexOf(
        '**成功移动之后**，若 `lifecycle.completed` 存在，无论是否同步了它的 specs，都按照 `lifecycle.handling` 为该变更处理它一次'
      );
      expect(completed, label).toBeGreaterThan(s8.indexOf('**确认移动没有嵌套：**'));
      expect(completed, label).toBeLessThan(s8.indexOf('d. **记录每个变更的结果**'));
    }
  });
});
