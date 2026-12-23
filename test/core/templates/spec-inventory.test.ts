import path from 'path';
import { fileURLToPath } from 'url';
import { describe, expect, it } from 'vitest';

import {
  getSkillTemplates,
  getCommandTemplates,
} from '../../../src/core/shared/skill-generation.js';
import {
  getExploreSkillTemplate,
  getOpsxExploreCommandTemplate,
} from '../../../src/core/templates/skill-templates.js';
import { loadSchema } from '../../../src/core/artifact-graph/schema.js';

// #1689: 1.9.0 removed openspec/AGENTS.md, which carried the spec index, and
// nothing that replaced it ever named the verb that lists specs. Measured
// across one repo's generated surfaces: `openspec list --json` (the CHANGE
// list) appeared 10 times, `openspec list --specs` zero times. An agent told
// to "read the existing specs first" reaches for the one enumeration verb it
// was taught, gets the in-flight change list, and reports the step complete
// against the wrong object.
const SPEC_INVENTORY = 'openspec-cn list --specs';
const SPEC_READ = 'openspec-cn show "<spec-id>" --type spec --json --no-scenarios';

// Assertions about the guidance attached to the command are scoped to a window
// after it rather than to the whole body, so an unrelated occurrence elsewhere
// in a long template cannot stand in for the passage under test.
const PASSAGE_WINDOW = 700;

const repoRoot = path.resolve(fileURLToPath(new URL('.', import.meta.url)), '../../..');
const defaultSchema = loadSchema(path.join(repoRoot, 'schemas', 'spec-driven', 'schema.yaml'));

function instructionFor(artifactId: string): string {
  const artifact = defaultSchema.artifacts.find(entry => entry.id === artifactId);
  expect(artifact, `spec-driven has no "${artifactId}" artifact`).toBeDefined();
  const instruction = artifact?.instruction;
  expect(instruction, `spec-driven "${artifactId}" has no instruction`).toBeDefined();
  return instruction as string;
}

const exploreBodies: Array<[string, string]> = [
  ['explore skill', getExploreSkillTemplate().instructions],
  ['explore command', getOpsxExploreCommandTemplate().content],
];

// 2.4.2 起 explore skill 缩短：不再逐条重复 store 限定，改用一条覆盖所有
// 读写命令（含引用文件）的全局规则。
const isShortExplore = (label: string) => label === 'explore skill';
const GLOBAL_STORE_RULE = '此后在每条读写 spec 或变更的命令上追加 `--store <id>`';

describe('spec inventory vocabulary (#1689)', () => {
  it('teaches the spec-inventory verb somewhere in the generated surfaces', () => {
    const bodies = [
      ...getSkillTemplates().map(entry => entry.template.instructions),
      ...getCommandTemplates().map(entry => entry.template.content),
    ];

    const carriers = bodies.filter(body => body.includes(SPEC_INVENTORY));
    expect(
      carriers.length,
      `no generated skill or command names "${SPEC_INVENTORY}", so the spec inventory is unreachable by any path the tool teaches`
    ).toBeGreaterThan(0);
  });

  it('names the spec inventory in explore, where the agent orients', () => {
    for (const [label, body] of exploreBodies) {
      expect(body, label).toContain(SPEC_INVENTORY);
    }
  });

  it('distinguishes the change list from the spec inventory in explore', () => {
    // Naming the command is not enough on its own: `openspec list` defaults to
    // changes, so the two enumerations have to be told apart explicitly.
    for (const [label, body] of exploreBodies) {
      expect(body, label).toContain('openspec-cn list --json');
      expect(body, label).toContain(
        isShortExplore(label)
          ? '那是*变更*列表 - 进行中的工作。它不包含项目持久稳固的能力'
          : '而单独的 `openspec-cn list` 永远不会显示它'
      );
    }
  });

  it('names the spec inventory where the proposal picks capabilities', () => {
    // "Research existing specs before filling this in" named no command, which
    // is how the Capabilities section ends up inventing a near-duplicate
    // capability instead of reusing the existing one.
    expect(instructionFor('proposal')).toContain(SPEC_INVENTORY);
  });

  it('names the spec inventory where a delta must match an existing path', () => {
    expect(instructionFor('specs')).toContain(SPEC_INVENTORY);
  });

  // A bare `openspec list --specs` reads the local inventory, so under a
  // selected store it confirms a capability path against the wrong root.
  // Every site that names the command must carry the store qualifier with it.
  it('carries the store qualifier everywhere it names the command', () => {
    const sites: Array<[string, string]> = [
      ...exploreBodies,
      ['proposal instruction', instructionFor('proposal')],
      ['specs instruction', instructionFor('specs')],
    ];

    for (const [label, body] of sites) {
      const start = body.indexOf(SPEC_INVENTORY);
      expect(start, label).toBeGreaterThanOrEqual(0);

      if (isShortExplore(label)) {
        expect(body, label).toContain(GLOBAL_STORE_RULE);
        expect(body, label).toContain('包括引用文件中的命令');
        continue;
      }

      // Scoped to the passage that names the command: every explore body
      // already carries the store qualifier in its unrelated capture steps,
      // so a whole-body match would pass even with the qualifier dropped here.
      const passage = body.slice(start, start + PASSAGE_WINDOW);
      expect(passage, `${label} names the command without its store qualifier`).toContain(
        '已注册的独立 store'
      );
      expect(passage, label).toContain('--store "<id>"');
    }
  });

  // Reading the inventory back by raw path defeats the fix under a store: the
  // ids `list --specs --store <id>` returns are not present under the local
  // `openspec/specs/`, so the read either fails or silently lands on a
  // same-named local capability - the wrong-object failure #1689 is about.
  // `openspec show` resolves against the same root the listing came from.
  it('reads a listed capability with the store-aware command', () => {
    const sites: Array<[string, string]> = [
      ...exploreBodies,
      ['proposal instruction', instructionFor('proposal')],
    ];

    for (const [label, body] of sites) {
      const start = body.indexOf(SPEC_INVENTORY);
      const passage = body.slice(start, start + PASSAGE_WINDOW);
      // Pin the complete low-context read. Each flag is load-bearing: --type
      // disambiguates a same-named change, JSON makes the result structured,
      // and --no-scenarios avoids pulling every scenario into context.
      expect(passage, `${label} does not name the complete store-aware read`).toContain(
        SPEC_READ
      );

      if (isShortExplore(label)) {
        expect(body, label).toContain(GLOBAL_STORE_RULE);
        continue;
      }

      // Tie the conditional store qualifier to the read itself. A separate
      // --store mention for the inventory list must not let a local-root read
      // pass this guard.
      const readStart = passage.indexOf(SPEC_READ);
      const readContext = passage.slice(readStart, readStart + 350);
      expect(readContext, `${label} does not apply the store rule to the read`).toMatch(
        /(?:`--store` 规则同上|仅当目标是已注册的独立 store 时，才给这两条命令追加)/
      );
    }
  });

  it('reads full relevant specs before deciding coverage or changes', () => {
    const sites: Array<[string, string]> = [
      ...exploreBodies,
      ['proposal instruction', instructionFor('proposal')],
    ];

    for (const [label, body] of sites) {
      const normalized = body.replace(/\s+/g, ' ');
      expect(normalized, label).toContain('这种带过滤的读取只是一份概览。');
      expect(normalized, label).toContain(
        isShortExplore(label)
          ? '在判断哪些内容已被覆盖或应当变更之前，请用 `openspec-cn show "<spec-id>" --type spec` 完整阅读每个相关 spec，包括其中的场景。'
          : '在判断哪些内容已被覆盖或应当变更之前，请用 `openspec-cn show "<spec-id>" --type spec`（`--store` 规则同上）完整阅读每个相关 spec，包括其中的场景。'
      );
    }
  });
});
