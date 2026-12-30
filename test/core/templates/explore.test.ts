import { describe, expect, it } from 'vitest';

import { getSkillTemplates } from '../../../src/core/shared/skill-generation.js';

const skill = getSkillTemplates().find(e => e.workflowId === 'explore')!.template;

const NON_ASCII = /[^\x00-\x7F]/;

// Diagram lines are the ones drawn with box/arrow glyphs. Prose lines in the
// worked examples (user dialog, the optional summary) are not diagrams, and the
// CN build localizes them, so only the graphic lines must stay ASCII.
const DIAGRAM_LINE = /[\|+v^=<>]/;

function fencedBlockLines(body: string): Array<[number, string]> {
  const lines: Array<[number, string]> = [];
  let inFence = false;

  body.split('\n').forEach((line, index) => {
    if (line.trimStart().startsWith('```')) {
      inFence = !inFence;
      return;
    }
    if (inFence && DIAGRAM_LINE.test(line)) {
      lines.push([index + 1, line]);
    }
  });

  return lines;
}

describe('explore templates', () => {
  // Regression for #983: the worked examples drew boxes and tables with
  // Unicode box-drawing, arrow, and marker glyphs. Agents copy those
  // examples verbatim, and on terminals that render the glyphs
  // double-width the right border of every padded box drifted loose.
  it('draws every fenced example with plain ASCII only (#983)', () => {
    const offenders = fencedBlockLines(skill.instructions)
      .filter(([, line]) => NON_ASCII.test(line))
      .map(([lineNumber, line]) => `${lineNumber}: ${line}`);

    expect(offenders, 'fenced examples must be pure ASCII').toEqual([]);
  });

  // The golden hashes only show that this text changed, not that a safeguard
  // was lost. Shortening the skill in #2454 dropped these.
  it('keeps the safeguards for creating a change', () => {
    const createChange = skill.references!['create-change.md'];

    expect(createChange).toContain('运行 `openspec-cn new change "<name>"`。若失败，报告错误并停止。');
    expect(createChange).toContain('任何重试之前，先核对该动作已经完成了什么。');
    expect(createChange).toContain('将 `context` 和 `rules` 作为约束应用，但不要把它们复制进制品。');
  });

  // `openspec status` does not return a linked preset's context and rules.
  it('applies context and rules when it edits an existing change', () => {
    expect(skill.instructions).toContain(
      '编辑制品前，运行 `openspec-cn instructions "<artifact-id>" --change "<name>" --json`，并将 `context` 和 `rules` 作为约束应用，但不要把它们复制进制品。'
    );
  });

  it('limits the specs/ path to the default schema', () => {
    expect(skill.instructions).toContain(
      '在默认 schema 下，spec 位于 `specs/<capability-path>/spec.md`。'
    );
  });
});
