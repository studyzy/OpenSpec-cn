import { describe, expect, it } from 'vitest';
import { getApplyInstructions } from '../../../src/core/templates/workflows/apply-change.js';

/**
 * The Apply skill works from the task files the CLI names in `trackingFiles`
 * and asks the CLI for progress once, when the loop ends. The parsed `tasks`
 * list, with its `sourcePath` and `line`, is deprecated (#2487), so the skill
 * must not send the agent back to it.
 */
describe('apply skill task tracking', () => {
  const skill = getApplyInstructions('skill');

  it('ticks tasks in the task files, not at locations from the parsed list', () => {
    expect(skill).toContain('`trackingFiles`');
    expect(skill).not.toContain('sourcePath');
    expect(skill).not.toMatch(/`line`/);
  });

  it('has the agent read the task files before it reports the remaining tasks', () => {
    // A schema can track files that no artifact generates, and those are in
    // `trackingFiles` but not in `contextFiles`.
    const readStep = skill.indexOf('读取实现指令输出中 `contextFiles` 和 `trackingFiles` 下列出的每个文件。');
    expect(readStep).toBeGreaterThan(-1);
    expect(readStep).toBeLessThan(skill.indexOf('剩余任务概览'));
  });

  it('keeps the instruction to tick each task as soon as it is done', () => {
    expect(skill).toContain('完成后立即于其任务文件');
  });

  it('rereads the apply instructions once, when the loop ends', () => {
    expect(skill).toContain(
      '循环结束时，重新运行一次 apply 指令，并以该响应中的进度计数和 `state` 作为你所报告的内容，而非你自己的计数。'
    );
  });

  it('asks for no reread after each task', () => {
    expect(skill).not.toContain('重新运行 apply 指令，确认该任务已完成且进度发生变化');
    expect(skill.match(/重新运行(一次 )?apply 指令/g)).toHaveLength(1);
  });

  it('leaves the retired command text on the parsed list, so old command files are still recognised', () => {
    const command = getApplyInstructions('command');
    expect(command).toContain('在返回的 `sourcePath` 和 `line` 位置标记任务完成');
    expect(command).toContain('重新运行 apply 指令，确认该任务已完成且进度发生变化');
    expect(command).not.toContain('`trackingFiles`');
  });
});
