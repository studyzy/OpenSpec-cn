import { describe, it, expect } from 'vitest';
import {
  getApplyChangeSkillTemplate,
  getOpsxApplyCommandTemplate,
} from '../../../src/core/templates/workflows/apply-change.js';
import {
  getOpsxVerifyCommandTemplate,
  getVerifyChangeSkillTemplate,
} from '../../../src/core/templates/workflows/verify-change.js';

/** The text of one numbered step, up to the next numbered step. */
function step(body: string, n: number): string {
  const start = body.indexOf(`\n${n}. **`);
  expect(start, `step ${n} exists`).toBeGreaterThan(-1);
  const end = body.indexOf(`\n${n + 1}. **`, start);
  return body.slice(start, end === -1 ? body.indexOf('\n**实现期间输出**', start) : end);
}

const applyBodies: Array<[string, string]> = [
  ['apply skill', getApplyChangeSkillTemplate().instructions],
  ['apply command', getOpsxApplyCommandTemplate().content],
];

// 2.5.0 起缩短的 skill 把可选字段与动作行为各说一次，命令则另有复述。
const OPTIONAL_FIELDS_PHRASE: Record<string, string> = {
  'apply skill': '响应可能包含 `lifecycle`（`before`、`completed`、`handling`）或 `lifecycleError`：本次运行的项目生命周期动作。',
};
const ACTION_BEHAVIOR_PHRASE: Record<string, string> = {
  'apply skill': '按照 `lifecycle.handling` 处理它',
};

describe('apply lifecycle checkpoints', () => {
  it('reads lifecycle only from the Step 3 apply read, with no extra CLI call', () => {
    for (const [label, body] of applyBodies) {
      expect(body, label).not.toMatch(/```bash\n\s*openspec-cn lifecycle actions/);
      expect(body, label).toContain('绝不取自 `openspec-cn lifecycle actions`');
      const s3 = step(body, 3);
      expect(s3, label).toContain('`lifecycle`（`before`、`completed`、`handling`）或 `lifecycleError`');
      expect(s3, label).toContain(
        OPTIONAL_FIELDS_PHRASE[label] ?? '较旧的 CLI 会同时省略两者。当两者都不存在时，跳过以下所有生命周期步骤。'
      );
    }
  });

  it('skips both checkpoints when blocked', () => {
    for (const [label, body] of applyBodies) {
      expect(step(body, 3), label).toMatch(/若 `state: "blocked"`：显示消息并暂停实现。跳过生命周期动作。/);
      expect(body, label).toContain('跳过生命周期动作');
      expect(body, label).toContain('不要处理 `lifecycle.completed`。');
    }
  });

  it('on an already complete change, skips before and reads contextFiles before completed', () => {
    for (const [label, body] of applyBodies) {
      const allDone = step(body, 3).split('\n').find((line) => line.includes('state: "all_done"'));
      expect(allDone, label).toBeDefined();
      expect(allDone, label).toContain('跳过 `lifecycle.before`');
      expect(allDone, label).toContain(
        '若 `lifecycle.completed` 存在，先读取所有 `contextFiles` 路径，再按照 `lifecycle.handling` 处理它。'
      );
      expect(allDone, label).toContain('若 `lifecycleError` 存在，报告它并结束。');
    }
  });

  it('handles before once after context files and before edits, and stops on lifecycleError', () => {
    for (const [label, body] of applyBodies) {
      const s4 = step(body, 4);
      const readContext = s4.indexOf('读取实现指令输出中 `contextFiles`');
      const before = s4.indexOf('准备实现时，在每次开始或恢复时、进行任何编辑之前执行一次');
      expect(readContext, label).toBeGreaterThan(-1);
      expect(before, label).toBeGreaterThan(readContext);
      expect(s4, label).toContain(
        '若 `lifecycleError` 存在：报告其 `issues` 和 `fix`，并在进行任何编辑前停止。'
      );
      expect(s4, label).toContain('若 `lifecycle.before` 存在：按照 `lifecycle.handling` 处理它。');
    }
  });

  it('ignores lifecycle on task-loop reruns', () => {
    for (const [label, body] of applyBodies) {
      expect(step(body, 6), label).toContain('在这些重新运行中忽略 `lifecycle` 和 `lifecycleError`。');
      expect(body, label).toContain('生命周期动作仅取自步骤 3 的读取');
    }
  });

  it('handles completed when Apply finishes on tracked or untracked schemas, never on pause', () => {
    for (const [label, body] of applyBodies) {
      const s7 = step(body, 7);
      const allDone = s7.split('\n').find((line) => line.includes('若全部完成'));
      const paused = s7.split('\n').find((line) => line.includes('若暂停：'));
      expect(allDone, label).toContain('在有任务跟踪的 schema 上为 `state: "all_done"`');
      expect(allDone, label).toContain('无任务跟踪的 schema');
      expect(allDone, label).toContain(
        '若步骤 3 中的 `lifecycle.completed` 存在，按照 `lifecycle.handling` 处理它一次'
      );
      const allDoneRead = step(body, 3).split('\n').find((line) => line.includes('state: "all_done"'));
      expect(allDoneRead, label).toContain('若 `lifecycleError` 存在，报告它并结束。');
      expect(paused, label).toContain('不要处理 `lifecycle.completed`。');
    }
  });

  it('leaves action behavior to the action instructions', () => {
    for (const [label, body] of applyBodies) {
      expect(body, label).toContain(
        ACTION_BEHAVIOR_PHRASE[label] ?? '某个动作要做什么（包括暂停等待输入）来自它自身的 `instructions`'
      );
    }
  });
});

describe('verify ignores apply lifecycle fields', () => {
  it('tells both verify surfaces to ignore lifecycle and lifecycleError', () => {
    for (const [label, body] of [
      ['verify skill', getVerifyChangeSkillTemplate().instructions],
      ['verify command', getOpsxVerifyCommandTemplate().content],
    ] as const) {
      const s3 = step(body, 3);
      expect(s3, label).toContain('openspec-cn instructions apply --change "<name>" --json');
      expect(s3, label).toContain(
        '将 apply 的 `state` 和 `instruction` 视为上下文，而非验证结论。验证过程中不要实现任务或归档变更。忽略此响应中的 `lifecycle` 和 `lifecycleError`。'
      );
    }
  });
});
