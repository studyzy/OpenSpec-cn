import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

import {
  LIFECYCLE_HOOKS,
  lifecycleHookProblem,
  loadOperationLifecycle,
  readLifecycleConfig,
  resolveLifecycleActions,
  type LifecycleConfigRead,
} from '../../src/core/lifecycle.js';
import {
  readConfigParseError,
  readProjectConfig,
  readStorePointer,
} from '../../src/core/project-config.js';
import type { ResolvedOpenSpecRoot } from '../../src/core/root-selection.js';

const UNRESOLVED_ALIAS = `lifecycle:
  actions: *missing
`;

const ALIAS_BOMB = `lifecycle:
  a: &a [x, x, x, x, x, x, x, x, x]
  b: &b [*a, *a, *a, *a, *a, *a, *a, *a, *a]
  c: &c [*b, *b, *b, *b, *b, *b, *b, *b, *b]
  d: &d [*c, *c, *c, *c, *c, *c, *c, *c, *c]
  e: &e [*d, *d, *d, *d, *d, *d, *d, *d, *d]
`;

const DUPLICATE_BLOCKS = `lifecycle:
  actions:
    review:
      instructions: Review.
lifecycle:
  triggers:
    - on: change.apply.before
      action: review
      mode: suggest
`;

const VALID_LIFECYCLE = `lifecycle:
  actions:
    requirements-review:
      title: Review requirements against the plan
      description: Reread linked requirements.
      instructions: |
        Read the sources.
        Report conflicts.
    upstream-feedback:
      instructions: Draft feedback.
    drift-check:
      instructions: Run the drift script.
  triggers:
    - on: change.apply.before
      action: drift-check
      mode: auto
    - on: change.apply.before
      action: requirements-review
      mode: suggest
    - on: change.apply.completed
      action: upstream-feedback
      mode: suggest
    - on: custom.security-review.completed
      action: upstream-feedback
      mode: auto
`;

describe('lifecycle config', () => {
  let tempDir: string;
  let warnSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'openspec-lifecycle-'));
    fs.mkdirSync(path.join(tempDir, 'openspec'), { recursive: true });
    warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    warnSpy.mockRestore();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  function writeConfig(content: string): void {
    fs.writeFileSync(path.join(tempDir, 'openspec', 'config.yaml'), content);
  }

  function issuesFor(lifecycle: string): string[] {
    writeConfig(`schema: spec-driven\n${lifecycle}`);
    const read = readLifecycleConfig(tempDir);
    expect(read.status).toBe('invalid');
    return (read as Extract<LifecycleConfigRead, { status: 'invalid' }>).issues;
  }

  function root(): ResolvedOpenSpecRoot {
    return {
      path: tempDir,
      changesDir: path.join(tempDir, 'openspec', 'changes'),
      specsDir: path.join(tempDir, 'openspec', 'specs'),
      archiveDir: path.join(tempDir, 'openspec', 'changes', 'archive'),
      defaultSchema: 'spec-driven',
      source: 'nearest',
    };
  }

  describe('hook names', () => {
    it.each(LIFECYCLE_HOOKS)('accepts built-in hook %s', (hook) => {
      expect(lifecycleHookProblem(hook)).toBeNull();
    });

    it.each(['custom.security-review', 'custom.security-review.completed', 'custom.a1.b-2'])(
      'accepts custom hook %s',
      (hook) => {
        expect(lifecycleHookProblem(hook)).toBeNull();
      }
    );

    it.each([
      'custom.',
      'custom..foo',
      'custom.Foo',
      'custom.foo.',
      'custom.foo_bar',
      'change.aply.before',
      'change.verify.before',
      'change.apply',
      'custom',
      '',
    ])('rejects %j', (hook) => {
      expect(lifecycleHookProblem(hook)).toEqual(expect.any(String));
    });
  });

  describe('readLifecycleConfig', () => {
    it('is unconfigured without a config file or lifecycle block', () => {
      expect(readLifecycleConfig(tempDir)).toEqual({ status: 'unconfigured' });
      writeConfig('schema: spec-driven\ncontext: hi\n');
      expect(readLifecycleConfig(tempDir)).toEqual({ status: 'unconfigured' });
    });

    it('accepts an empty lifecycle block', () => {
      writeConfig('schema: spec-driven\nlifecycle:\n');
      const read = readLifecycleConfig(tempDir);
      expect(read).toMatchObject({ status: 'ok', config: { triggers: [] } });
    });

    it('parses a valid config, trimming instructions and keeping trigger order', () => {
      writeConfig(`schema: spec-driven\n${VALID_LIFECYCLE}`);
      const read = readLifecycleConfig(tempDir);
      expect(read.status).toBe('ok');
      const config = (read as Extract<LifecycleConfigRead, { status: 'ok' }>).config;
      expect(config.actions['requirements-review']).toEqual({
        title: 'Review requirements against the plan',
        description: 'Reread linked requirements.',
        instructions: 'Read the sources.\nReport conflicts.',
      });
      expect(config.triggers.map((t) => t.action)).toEqual([
        'drift-check',
        'requirements-review',
        'upstream-feedback',
        'upstream-feedback',
      ]);
    });

    it('reads config.yml too', () => {
      fs.writeFileSync(
        path.join(tempDir, 'openspec', 'config.yml'),
        `schema: spec-driven\n${VALID_LIFECYCLE}`
      );
      expect(readLifecycleConfig(tempDir).status).toBe('ok');
    });

    it('rejects policy on a trigger with a tailored unsupported error', () => {
      const issues = issuesFor(`lifecycle:
  actions:
    review:
      instructions: Review.
  triggers:
    - on: change.apply.before
      action: review
      mode: suggest
      policy: block
`);
      expect(issues).toEqual([expect.stringContaining("设置了尚不支持的 'policy'")]);
    });

    it('rejects unknown keys at every level', () => {
      const issues = issuesFor(`lifecycle:
  plugins: []
  actions:
    review:
      instructions: Review.
      command: ./check.sh
  triggers:
    - on: change.apply.before
      action: review
      mode: suggest
      when: always
`);
      expect(issues).toEqual([
        expect.stringContaining('lifecycle 中存在未知键：plugins'),
        expect.stringContaining('lifecycle.actions.review 中存在未知键：command'),
        expect.stringContaining('lifecycle.triggers[0] 中存在未知键：when'),
      ]);
    });

    it('reports duplicate action ids written as duplicate YAML keys', () => {
      const issues = issuesFor(`lifecycle:
  actions:
    review:
      instructions: One.
    review:
      instructions: Two.
`);
      expect(issues).toEqual(["lifecycle.actions 中重复的动作 id 'review'。"]);
    });

    it('reports duplicate keys inside a trigger', () => {
      const issues = issuesFor(`lifecycle:
  actions:
    review:
      instructions: One.
  triggers:
    - on: change.apply.before
      on: change.apply.completed
      action: review
      mode: auto
`);
      expect(issues).toEqual(["lifecycle.triggers[0] 中重复的键 'on'。"]);
    });

    it('rejects duplicate (on, action) trigger pairs', () => {
      const issues = issuesFor(`lifecycle:
  actions:
    review:
      instructions: One.
  triggers:
    - on: change.apply.before
      action: review
      mode: auto
    - on: change.apply.before
      action: review
      mode: suggest
`);
      expect(issues).toEqual([
        "lifecycle.triggers[1] 与动作 'review' 在 'change.apply.before' 上的更早触发器重复。",
      ]);
    });

    it('rejects missing references, missing or invalid modes, and invalid hooks', () => {
      const issues = issuesFor(`lifecycle:
  actions:
    review:
      instructions: One.
  triggers:
    - on: change.apply.before
      action: missing
      mode: auto
    - on: change.apply.before
      action: review
    - on: change.apply.completed
      action: review
      mode: always
    - on: change.aply.before
      action: review
      mode: auto
    - on: custom.
      action: review
      mode: auto
    - action: review
      mode: auto
`);
      expect(issues).toEqual([
        "lifecycle.triggers[0].action 'missing' 与 lifecycle.actions 中的任何动作都不匹配。",
        'lifecycle.triggers[1].mode 为必填项：请使用 suggest 或 auto。',
        "lifecycle.triggers[2].mode 'always' 不受支持：请使用 suggest 或 auto。",
        expect.stringContaining("lifecycle.triggers[3].on: 未知的钩子 'change.aply.before'"),
        expect.stringContaining("lifecycle.triggers[4].on: 无效的自定义钩子 'custom.'"),
        'lifecycle.triggers[5].on 为必填项，且必须是钩子名称。',
      ]);
    });

    it('rejects invalid action ids and empty or missing instructions', () => {
      const issues = issuesFor(`lifecycle:
  actions:
    Bad_Id:
      instructions: Fine.
    blank:
      instructions: "   "
    missing:
      title: No instructions
    titled:
      instructions: Fine.
      title: ""
`);
      expect(issues).toEqual([
        expect.stringContaining("无效的动作 id 'Bad_Id'"),
        'lifecycle.actions.blank.instructions 为必填项，且必须是非空字符串。',
        'lifecycle.actions.missing.instructions 为必填项，且必须是非空字符串。',
        'lifecycle.actions.titled.title 设置时必须为非空字符串。',
      ]);
    });

    it('rejects wrong shapes', () => {
      expect(issuesFor('lifecycle: []\n')).toEqual([
        "lifecycle 必须是包含 'actions' 和 'triggers' 的映射。",
      ]);
      expect(issuesFor('lifecycle:\n  actions: []\n  triggers: {}\n')).toEqual([
        'lifecycle.actions 必须是动作 id 到动作的映射。',
        'lifecycle.triggers 必须是触发器列表。',
      ]);
    });

    it('reports a config that is not valid YAML', () => {
      writeConfig('schema: [unclosed\nlifecycle:\n');
      const read = readLifecycleConfig(tempDir);
      expect(read.status).toBe('invalid');
    });

    it('reports unresolved aliases and alias bombs as invalid instead of throwing', () => {
      expect(issuesFor(UNRESOLVED_ALIAS)).toEqual([expect.stringContaining('Unresolved alias')]);
      expect(issuesFor(ALIAS_BOMB)).toEqual([expect.stringContaining('Excessive alias count')]);
    });

    it('rejects duplicate top-level lifecycle blocks', () => {
      expect(issuesFor(DUPLICATE_BLOCKS)).toEqual([
        expect.stringContaining(
          `顶层 'lifecycle' 键在 ${path.join(tempDir, 'openspec', 'config.yaml')} 中重复。请将所有 actions 和 triggers 合并到一个 'lifecycle:' 块下。`
        ),
      ]);
    });
  });

  describe('forgiving readers stay unaffected by lifecycle problems', () => {
    it('keeps context when lifecycle has duplicate keys or invalid fields', () => {
      writeConfig(`schema: spec-driven
context: Project context
lifecycle:
  actions:
    review:
      instructions: One.
      policy: block
    review:
      instructions: Two.
`);
      expect(readProjectConfig(tempDir)).toMatchObject({
        schema: 'spec-driven',
        context: 'Project context',
      });
      expect(readConfigParseError(tempDir)).toBeNull();
      expect(warnSpy).not.toHaveBeenCalled();
    });

    it.each([
      ['an unresolved alias', UNRESOLVED_ALIAS],
      ['an alias bomb', ALIAS_BOMB],
      ['duplicate top-level blocks', DUPLICATE_BLOCKS],
    ])('keeps the rest of the config when lifecycle has %s', (_label, lifecycle) => {
      writeConfig(`schema: spec-driven\ncontext: Project context\nstore: team-context\n${lifecycle}`);
      expect(readProjectConfig(tempDir)).toMatchObject({
        schema: 'spec-driven',
        context: 'Project context',
      });
      expect(readConfigParseError(tempDir)).toBeNull();
      expect(readStorePointer(tempDir)).toMatchObject({ value: 'team-context' });
      expect(warnSpy).not.toHaveBeenCalled();
    });

    it('still reports errors outside lifecycle', () => {
      writeConfig(`schema: spec-driven\ncontext: *missing\n${VALID_LIFECYCLE}`);
      expect(readProjectConfig(tempDir)).toBeNull();
      expect(readStorePointer(tempDir)).toMatchObject({ malformed: 'unparseable' });
    });

    it('still reports duplicate keys outside lifecycle as unparseable', () => {
      writeConfig('schema: spec-driven\nschema: other\nlifecycle:\n  actions: {}\n');
      expect(readConfigParseError(tempDir)).toMatchObject({ kind: 'parse' });
    });

    it.each([
      [
        'immediately after an empty lifecycle mapping',
        'schema: spec-driven\nstore: first-store\nlifecycle: {}\nstore: other-store\n',
      ],
      [
        'immediately after a nested lifecycle mapping',
        `schema: spec-driven\nstore: first-store\n${VALID_LIFECYCLE}store: other-store\n`,
      ],
      [
        'immediately after a null lifecycle entry',
        'schema: spec-driven\nstore: first-store\nlifecycle:\nstore: other-store\n',
      ],
      [
        'duplicate context around an empty lifecycle mapping',
        'schema: spec-driven\ncontext: first\nlifecycle: {}\ncontext: second\n',
      ],
    ])('rejects duplicate non-lifecycle keys %s', (_label, content) => {
      writeConfig(content);
      expect(readConfigParseError(tempDir)).toMatchObject({ kind: 'parse' });
      expect(readStorePointer(tempDir)).toMatchObject({ malformed: 'unparseable' });
      expect(readProjectConfig(tempDir)).toBeNull();
    });

    it('keeps forgiving readers working for repeated empty lifecycle entries', () => {
      writeConfig('schema: spec-driven\ncontext: Project context\nlifecycle:\nlifecycle:\n');
      expect(readConfigParseError(tempDir)).toBeNull();
      expect(readProjectConfig(tempDir)).toMatchObject({
        schema: 'spec-driven',
        context: 'Project context',
      });
    });
  });

  describe('resolution', () => {
    it('returns actions for a hook in trigger order with title defaulting to the id', () => {
      writeConfig(`schema: spec-driven\n${VALID_LIFECYCLE}`);
      const read = readLifecycleConfig(tempDir) as Extract<LifecycleConfigRead, { status: 'ok' }>;
      expect(resolveLifecycleActions(read.config, 'change.apply.before')).toEqual([
        {
          id: 'drift-check',
          mode: 'auto',
          title: 'drift-check',
          instructions: 'Run the drift script.',
        },
        {
          id: 'requirements-review',
          mode: 'suggest',
          title: 'Review requirements against the plan',
          description: 'Reread linked requirements.',
          instructions: 'Read the sources.\nReport conflicts.',
        },
      ]);
      expect(resolveLifecycleActions(read.config, 'change.archive.before')).toEqual([]);
    });

    it('groups operation actions by checkpoint and omits empty checkpoints', () => {
      writeConfig(`schema: spec-driven\n${VALID_LIFECYCLE}`);
      const apply = loadOperationLifecycle(root(), 'apply', tempDir);
      expect(apply.lifecycle?.before?.map((a) => a.id)).toEqual(['drift-check', 'requirements-review']);
      expect(apply.lifecycle?.completed?.map((a) => a.id)).toEqual(['upstream-feedback']);
      expect(apply.lifecycle?.handling).toContain('`suggest`');
      expect(apply.lifecycle?.handling).toContain('`auto`');
      expect(apply.lifecycleError).toBeUndefined();

      expect(loadOperationLifecycle(root(), 'archive', tempDir)).toEqual({});
      expect(loadOperationLifecycle(root(), 'create', tempDir)).toEqual({});
    });

    it('describes only the modes and checkpoints present', () => {
      writeConfig(`schema: spec-driven
lifecycle:
  actions:
    note:
      instructions: Note it.
  triggers:
    - on: change.archive.completed
      action: note
      mode: suggest
`);
      const { lifecycle } = loadOperationLifecycle(root(), 'archive', tempDir);
      expect(lifecycle?.before).toBeUndefined();
      expect(Object.keys(lifecycle ?? {})).toEqual(['completed', 'handling']);
      expect(lifecycle?.handling).toContain('`completed`');
      expect(lifecycle?.handling).not.toContain('`before`');
      expect(lifecycle?.handling).not.toContain('`auto`');
    });

    it('tells the agent to stop and wait for the user before anything else on suggest', () => {
      writeConfig(`schema: spec-driven\n${VALID_LIFECYCLE}`);
      const { lifecycle } = loadOperationLifecycle(root(), 'apply', tempDir);
      expect(lifecycle?.handling).toContain(
        '`suggest`：按其 title 和 description 提供该动作，然后停下来等待用户回答，在此之前不要做任何其他事，包括后续动作和任何文件更改。仅在用户接受后才遵循其 instructions。'
      );
    });

    it('returns lifecycleError instead of lifecycle when config is invalid', () => {
      writeConfig(`schema: spec-driven
lifecycle:
  actions: {}
  triggers:
    - on: change.apply.before
      action: missing
      mode: auto
`);
      const fields = loadOperationLifecycle(root(), 'apply', tempDir);
      expect(fields.lifecycle).toBeUndefined();
      expect(fields.lifecycleError).toMatchObject({
        message: expect.stringContaining('生命周期配置无效'),
        issues: [expect.stringContaining("'missing' 与 lifecycle.actions 中的任何动作都不匹配")],
        fix: expect.stringContaining('openspec-cn lifecycle actions'),
      });
    });
  });
});
