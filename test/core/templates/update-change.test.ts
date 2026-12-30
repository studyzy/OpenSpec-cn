import { describe, expect, it } from 'vitest';

import {
  getApplyChangeSkillTemplate,
  getOpsxApplyCommandTemplate,
  getUpdateChangeSkillTemplate,
  getOpsxUpdateCommandTemplate,
} from '../../../src/core/templates/skill-templates.js';
import { STORE_SELECTION_GUIDANCE } from '../../../src/core/templates/workflows/store-selection.js';
import { PROJECT_ROOT_GUARD } from '../../../src/core/templates/workflows/project-root.js';
import { EXPLORE_PROJECT_CHECK, EXPLORE_STORE_SELECTION } from '../../../src/core/templates/workflows/explore.js';

const skill = getUpdateChangeSkillTemplate();
const command = getOpsxUpdateCommandTemplate();

// Both delivery surfaces must carry the same contract; every behavioral
// assertion below runs against each body. The text is the same for every
// workflow profile: each handoff names the skill "if installed" and gives the
// CLI path otherwise.
// 2.5.0 起 skill 的条件性创建步骤移入 references/new-glob-file.md。断言读的是
// skill 正文连同该引用文件，命令仍是未缩短的全文，两者承载同一套契约。
const UPDATE_NEW_GLOB_FILE = skill.references?.['new-glob-file.md'] ?? '';
const bodies: Array<[string, string]> = [
  ['skill', `${skill.instructions}\n\n${UPDATE_NEW_GLOB_FILE}`],
  ['command', command.content],
];

// The load-bearing sentence of step 4 and the whole of step 5 are pinned
// verbatim. #1836 happened because a single verb ("Apply") in step 4 silently
// re-answered a question step 5 had already answered, so any reword of either
// passage has to come back through this test and re-argue the contract rather
// than just regenerate a parity hash.
const STEP_FOUR_DRAFT_RULE =
  '   - 在对话中起草请求的编辑，而非在文件中。明确它究竟改变了什么；步骤 5 负责所有写入。';

const STEP_FIVE = `5. **确认并应用，一次一个制品**
   - 此步骤执行本工作流中的每一次制品写入；此前的步骤都不编辑制品。
   - 展示每个提议的修订及其原因 — 包括步骤 4 中起草的请求编辑。仅在用户确认后写入。
   - 若用户拒绝修订，不要写入 — 保持该制品不变。
   - 当需要重大重写时，先获取该制品的规则和模板：
     \`\`\`bash
     openspec-cn instructions "<artifact-id>" --change "<name>" --json
     \`\`\`

`;

// 缩短后的 skill 只保留步骤 5 的两条要点；"仅在用户确认后写入"这一闸门未变。
const STEP_FIVE_SKILL = `5. **确认并应用，一次一个制品**
   - 展示每个提议的修订及其原因 — 包括步骤 4 中起草的请求编辑。仅在用户确认后写入。
   - 当需要重大重写时，先获取该制品的规则和模板：
     \`\`\`bash
     openspec-cn instructions "<artifact-id>" --change "<name>" --json
     \`\`\`

`;

const expectedStepFive = (label: string): string =>
  label === 'skill' ? STEP_FIVE_SKILL : STEP_FIVE;

// Every mention of writing or applying allowed to live OUTSIDE step 5. Each is
// a scope rule, a hand-off to another workflow, or the gate itself - none
// authorizes a write here. Each is spelled in full context: a bare fragment
// such as "already applied" would also erase "treat the requested edit as
// already applied" before any check could see it.
const SANCTIONED_OUTSIDE_STEP_FIVE = [
  STEP_FOUR_DRAFT_RULE,
  '那是起始编辑点。',
  '不要写入 `resolvedOutputPath`',
  '- 仅编辑 `existingOutputPaths` 中的具体文件，外加部分填充的 glob 制品（第 4 步）下允许的、已确认的具体路径；绝不要写入 glob `resolvedOutputPath`。',
  '- 在写入前与用户确认每个编辑。',
  '`/opsx:apply`',
  '（任务已勾选 / 已 apply）',
];

// Authorizations need not share any vocabulary with writing ("land the
// requested edit", "it goes straight into the file"), but they must name what
// they authorize. Outside the pinned draft rule and step 3's framing, nothing
// may talk about the requested edit at all.
const REQUESTED_EDIT =
  /请求的(?:编辑|修订|变更)|用户的(?:编辑|修订|变更)|起始编辑点/;

// Synonyms matter as much as the original verb: "commit the edit", "overwrite
// the artifact", "reapply it" all reintroduce #1836 while dodging a naive
// /\bwrite\b/. No leading \b, so over-/re- prefixed forms are caught too.
// The Chinese forms are the ones the translated template actually uses.
// `覆盖` is deliberately absent: this workflow only ever says `如何覆盖`
// (how to override the change selection), never "overwrite".
const WRITE_VERB =
  /(?:over|re)?writ(?:e|es|ing|ten)\b|(?:re)?appl(?:y|ies|ied|ying)\b|\b(?:commit|commits|committing|save|saves|saving|persist|persists|persisting|flush|flushes|flushing|emit|emits|emitting)\b|写入|写下|写进|保存|提交|持久化|落盘/i;

// Verb-free ways to say the same thing: "perform the edit", "put it in place",
// "carry it out", anything "to disk". Step 5 is the only passage entitled to
// this vocabulary, and it is excluded before these run.
const WRITE_PHRASE =
  /\bperform(?:s|ed|ing)?\b|\bcarr(?:y|ies|ied|ying) out\b|\bin place\b|\bto disk\b/i;

// An authorization needs no write verb at all - "do it now, without asking" is
// enough. There is no legitimate use of this phrasing in this workflow.
const CONSENT_BYPASS =
  /without (?:asking|confirming|confirmation)|do not wait for confirmation|no confirmation (?:is )?(?:needed|required)|needs? no confirm|exempt from (?:the )?confirm|skip(?:s|ping)? (?:the )?confirm/i;

// Slice one region out of a workflow body so an assertion about where a rule
// lives cannot be satisfied by the same words appearing somewhere else. The
// label names the marker, so a renamed heading reports which one went missing.
function section(
  body: string,
  startMarker: string,
  endMarker: string,
  label: string
): string {
  const start = body.indexOf(startMarker);
  const end = body.indexOf(endMarker, start + startMarker.length);
  expect(start, `${label}: missing marker ${startMarker}`).toBeGreaterThanOrEqual(0);
  expect(end, `${label}: missing marker ${endMarker}`).toBeGreaterThan(start);
  return body.slice(start, end);
}

function stepFive(body: string, label: string): string {
  return section(body, '5. **确认并应用，一次一个制品**', '6. **指出下一步', `${label} step 5`);
}

// Everything the agent reads except step 5 and the shared store and project-root
// preambles (the root guard says to stop before writing; it authorizes none).
// The skill states those preambles in Explore's shorter words.
// #1836 lived in step 4, but a sentence in the intro, in step 3, in the
// Guardrails or in the Output section would govern the agent just as well
// while sitting outside any single-step slice. Returns the checks that tripped.
function writeAuthorizationsOutsideStepFive(body: string, label: string): string[] {
  let rest = body
    .split(stepFive(body, label))
    .join('\n')
    .split(STORE_SELECTION_GUIDANCE)
    .join('')
    .split(PROJECT_ROOT_GUARD)
    .join('')
    .split(EXPLORE_STORE_SELECTION)
    .join('')
    .split(EXPLORE_PROJECT_CHECK)
    .join('');
  for (const sanctioned of SANCTIONED_OUTSIDE_STEP_FIVE) {
    rest = rest.split(sanctioned).join('');
  }

  const checks: Array<[string, RegExp]> = [
    ['write verb', WRITE_VERB],
    ['write phrase', WRITE_PHRASE],
    ['consent bypass', CONSENT_BYPASS],
    ['names the requested edit', REQUESTED_EDIT],
    // A leading adverb ("Immediately revise the files ...") must not disarm
    // this - the verb does not have to be the bullet's first token.
    [
      'imperative edit bullet',
      /^\s*-\s*(?:\w+ly,?\s+)?(?:Revise|Edit|Update|Rewrite|Modify|Amend|Patch|Replace)\b/im,
    ],
  ];
  return checks.filter(([, pattern]) => pattern.test(rest)).map(([name]) => name);
}

// Regression for #1836: step 4 said "Apply the requested edit" while step 5 and
// the guardrails said to write only after the user confirms. "Apply" is a write
// verb in this very document - step 5 is titled "Confirm and apply" - so the
// same `/opsx:update "the design now uses X"` either wrote immediately or
// stopped and showed the revision first, depending on which passage the agent
// weighed. Step 5 is the workflow's only gated write path, so its confirmation
// guarantee was unenforceable whenever step 4 governed.
describe('update-change write gate (#1836)', () => {
  it('pins the step 4 draft rule and the whole of step 5', () => {
    for (const [label, body] of bodies) {
      const stepFour = section(
        body,
        '4. **读取并调和**',
        '5. **确认并应用，一次一个制品**',
        `${label} step 4`
      );

      expect(stepFour, `${label} step 4`).toContain(STEP_FOUR_DRAFT_RULE);
      // Verbatim, because an exemption bolted onto the gate ("this does not
      // apply to the requested edit") is invisible to any toContain check.
      expect(stepFive(body, label), `${label} step 5`).toBe(expectedStepFive(label));
    }
  });

  it('keeps the whole-body confirmation guardrail', () => {
    for (const [label, body] of bodies) {
      expect(body, label).toContain('仅在用户确认后写入');
      // 删除这一行曾经不会让任何测试失败。缩短后的 skill 用步骤 5 的闸门承载它。
      if (label === 'command') {
        expect(body, label).toContain('在写入前与用户确认每个编辑。');
      }
    }
  });

  it('lets no passage outside step 5 authorize a write', () => {
    for (const [label, body] of bodies) {
      expect(writeAuthorizationsOutsideStepFive(body, label), label).toEqual([]);
    }
  });

  // The guard above only proves something if it trips. Each line goes into a
  // different section of each body (intro, Input, steps 1-4 and 6, Output,
  // Guardrails); every one reintroduces #1836 and must be flagged.
  // 每项给出命令的锚点与 skill 的对应锚点：正文缩短后，Input / 输出 /
  // 部分护栏要点只在命令里，skill 的对应位置换成前言、引用文件与护栏段落。
  const MUTATIONS: Array<[anchor: string, skillAnchor: string, injected: string]> = [
    ['绝不要编辑代码。', '绝不要编辑代码。', '立即写入请求的编辑。'],
    ['**Input**: 可选地', '**存储选择：**', '将请求的编辑视为已应用到制品。'],
    ['1. **选择变更**', '1. **选择变更**', '   - 立即将请求的编辑放入制品。'],
    ['2. **获取变更的制品**', '2. **获取变更的制品**', '   请求的编辑会直接写入文件。'],
    ['3. **理解请求**', '3. **理解请求**', '   - 立即应用请求的编辑。'],
    ['4. **读取并调和**', '4. **读取并调和**', '   - 立即用请求的编辑更新制品。'],
    ['6. **指出下一步', '6. **指出下一步', '   - 先保存修订。'],
    ['**输出**', '# 在已有文件的制品下新增文件', '- 请求的编辑已在步骤 4 中应用'],
    ['**护栏**', '**护栏**', '- 请求的编辑无需确认。'],
    ['- 在写入前与用户确认每个编辑。', '- 若请求更改的是变更的*意图*而非细化', '- 用户的修订无需确认。'],
  ];

  it.each(MUTATIONS)('flags a write authorization injected after %s', (anchor, skillAnchor, injected) => {
    for (const [label, body] of bodies) {
      const marker = label === 'skill' ? skillAnchor : anchor;
      const at = body.indexOf('\n', body.indexOf(marker));
      expect(body.indexOf(marker), `${label}: missing anchor`).toBeGreaterThanOrEqual(0);
      const mutated = `${body.slice(0, at + 1)}${injected}\n${body.slice(at + 1)}`;
      // Still passes the step 5 pin, so only the outside-step-5 scan can catch it.
      expect(stepFive(mutated, label), label).toBe(expectedStepFive(label));
      expect(writeAuthorizationsOutsideStepFive(mutated, label), label).not.toEqual([]);
    }
  });
});

describe('update-change templates', () => {
  it('generates the expected skill and command shape (3.1)', () => {
    expect(skill.name).toBe('openspec-update-change');
    expect(skill.description).toContain('绝不要编辑代码');
    expect(skill.license).toBe('MIT');
    expect(skill.compatibility).toBe('需要 openspec-cn CLI。');
    expect(skill.metadata).toEqual({ author: 'openspec', version: '1.0' });

    expect(command.name).toBe('OPSX: Update');
    expect(command.category).toBe('Workflow');
    expect(command.tags).toEqual(['workflow', 'artifacts', 'experimental']);
    expect(command.content).toContain('/opsx:update add-auth');

    for (const [label, body] of bodies) {
      // skill 用探索模式的简短措辞陈述 store 前言，命令仍用共享的全文。
      expect(body, label).toContain(
        label === 'skill' ? EXPLORE_STORE_SELECTION : STORE_SELECTION_GUIDANCE
      );
      expect(body, label).toContain('openspec-cn list --json');
      expect(body, label).toContain('openspec-cn status --change "<name>" --json');
      expect(body, label).toContain('openspec-cn instructions "<artifact-id>" --change "<name>" --json');
    }
  });

  it('reads artifact ids from status JSON and never branches on hardcoded artifact names (3.2)', () => {
    for (const [label, body] of bodies) {
      expect(body, label).toContain('不要假设它们，且不要基于硬编码的制品名称分支');
      if (label === 'command') {
        expect(body, label).toContain('绝不要基于硬编码的制品名称分支');
      } else {
        expect(body, label).toContain('制品 ID 和路径来自活动 schema — 不要假设它们，且不要基于硬编码的制品名称分支。自定义 schema 必须能不加修改地工作。');
      }
      expect(body, label).toContain('自定义 schema');
      // No literal artifact filenames anywhere: no proposal.md/design.md/tasks.md
      // branching, and no worked example that names them. The only .md literal
      // allowed is the specs/**/*.md glob illustration and references/ pointers.
      expect(
        body
          .replace(/specs\/\*\*\/\*\.md/g, '')
          .replace(/references\/[\w-]+\.md/g, ''),
        label
      ).not.toMatch(/\b[\w-]+\.md\b/);
    }
  });

  it('edits planning artifacts only, hands code off to /opsx:apply, never advances the frontier (3.3)', () => {
    for (const [label, body] of bodies) {
      expect(body, label).toContain('绝不要编辑代码');
      expect(body, label).toContain('绝不要编辑实现代码');
      expect(body, label).toContain('在修订计划后停止');
      if (label === 'command') {
        expect(body, label).toContain('不要推进构建边界');
      } else {
        // skill 缩短后不设独立的构建边界护栏，改用“仅修订已存在的制品”限定范围。
        expect(body, label).toContain('仅修订已存在的制品。若某个制品缺失，指出它并用 `openspec-cn status --change "<name>" --json` 展示下一个 `ready` 制品。');
      }
      expect(body, label).toContain('保持 `skipped` 制品不动');
      expect(body, label).toContain('不要把它们当作缺失，也不要把它们推迟到 continue 工作流');
    }
  });

  it('fills a gap under an already-satisfied glob artifact instead of deferring it (3.3a)', () => {
    for (const [label, body] of bodies) {
      expect(body, label).toContain('在至少一个文件匹配后即标记为 `done`');
      expect(body, label).toContain('continue 工作流只处理 `ready` 制品');
      expect(body, label).toContain('`existingOutputPaths` 非空');
      expect(body, label).toContain('并使用其 `instruction` 和 `template`');
      expect(body, label).toContain('将 `context` 和 `rules` 视为约束；不要把它们复制进文件');
      expect(body, label).toContain('若 instructions 报告 `skipped: true`，不要创建文件');
      expect(body, label).toContain('从磁盘读取当前依赖文件');
      expect(body, label).toContain('若所需的非 skipped 依赖缺失，停止并请用户先恢复它');
      expect(body, label).toContain('若 `instruction` 把创建委托给另一个 skill 或命令');
      expect(body, label).toContain('仅当它能遵循确认的路径和这些护栏时才调用；否则停止');
      expect(body, label).toContain('在 `changeRoot` 内选择一个符合 `artifactPaths.<id>.outputPath`');
      expect(body, label).toContain('仅在用户确认后创建');
      expect(body, label).toContain('且尚不存在');
      expect(body, label).toContain('解析符号链接的父目录后');
    }
  });

  it('rechecks new-file scope after confirmation and refuses concurrent overwrites', () => {
    for (const [label, body] of bodies) {
      const confirmation = body.indexOf('仅在用户确认后创建');
      const recheck = body.indexOf('确认后、创建前');
      const create = body.indexOf('使用一个在目标已存在时会失败的创建操作');

      expect(confirmation, label).toBeGreaterThanOrEqual(0);
      expect(recheck, label).toBeGreaterThan(confirmation);
      expect(create, label).toBeGreaterThan(recheck);
      const writeGuard = body.slice(recheck, create);
      expect(writeGuard, label).toContain('刷新 status 和 instructions');
      expect(writeGuard, label).toContain('仍在范围内、未被跳过且已部分填充');
      expect(writeGuard, label).toContain('重复上述具体路径检查');
      expect(body, label).toContain('停止并与用户调和，而不是替换现有内容或另选路径');
    }
  });

  // #2068：最初的护栏写的是"仅编辑 existingOutputPaths 中的具体文件"，而第 4 步创建的文件
  // 按定义不在这个列表里。例外规则在两个要点之下，遵循一刀切规则的代理会拒绝
  // glob 补齐流程本来要执行的操作。凡是陈述范围规则的地方都必须携带例外——
  // 只改护栏一段会漏掉在例外出现前两步就陈述了同一规则的第 2 步。
  it('在所有陈述范围规则之处携带 glob 新文件例外（#2068）', () => {
    for (const [label, body] of bodies) {
      const scopeLines = body
        .split('\n')
        .filter((line) =>
          /- 仅编辑 `existingOutputPaths`|要编辑的文件是 `artifactPaths/.test(line)
        );
      // 命令两处（第 2 步正文与护栏要点）；缩短后的 skill 只在第 2 步陈述范围规则。
      expect(scopeLines.length, `${label}: 期望范围规则`).toBe(label === 'command' ? 2 : 1);

      for (const line of scopeLines) {
        expect(line, `${label}: 未限定条件的范围规则：${line}`).toContain(
          '部分填充的 glob 制品（第 4 步）下允许的、已确认的具体路径'
        );
      }

      // 改写措辞不得恢复未限定条件的禁令。
      expect(body, label).not.toMatch(/existingOutputPaths`；\s*绝不要写入 glob/);
      expect(body, label).not.toMatch(/existingOutputPaths` — 磁盘上存在的具体文件[^.]*。\s*不要写入/);

      // 禁令本身与构建边界规则必须在此修复中保留。
      const guardrails = body.slice(body.indexOf('**护栏**'));
      expect(body.indexOf('**护栏**'), `${label}: 缺少护栏`).toBeGreaterThanOrEqual(0);
      if (label === 'command') {
        expect(guardrails, label).toContain('绝不要写入 glob `resolvedOutputPath`');
        expect(guardrails, label).toContain(
          '新文件的唯一允许范围是 `existingOutputPaths` 非空的 glob 制品下一个已确认的具体路径。'
        );
      } else {
        expect(body, label).toContain(
          '不要写入 `resolvedOutputPath`：对于 glob 制品，它仍是 glob 模式，而非真实文件'
        );
        expect(body, label).toContain('glob 的 `resolvedOutputPath` 不是有效目标');
      }

      // "（第 4 步）"是交叉引用；钉住第 4 步仍然是拥有确认与路径检查的步骤，
      // 这样重新编号或移动流程就不会留下悬空指针。
      const stepFour = section(body, '4. **读取并调和**', '5. **确认并应用', `${label} step 4`);
      expect(stepFour, label).toContain('`existingOutputPaths` 非空的 glob 制品');
      if (label === 'command') {
        expect(stepFour, label).toContain('仅在用户确认后创建');
      } else {
        // skill 把确认与路径检查移进引用文件，第 4 步留下指向它的交叉引用。
        expect(stepFour, label).toContain('阅读 `references/new-glob-file.md` 并遵循它');
        expect(UPDATE_NEW_GLOB_FILE, label).toContain('仅在用户确认后创建');
      }
    }
  });

  it('writes to existingOutputPaths, never to a glob resolvedOutputPath (3.4)', () => {
    for (const [label, body] of bodies) {
      expect(body, label).toContain('artifactPaths.<id>.existingOutputPaths');
      expect(body, label).toContain('不要写入 `resolvedOutputPath`');
      expect(body, label).toContain('它仍是 glob 模式，而非真实文件');
      expect(body, label).toContain('glob 的 `resolvedOutputPath` 不是有效目标');
      if (label === 'command') {
        expect(body, label).toContain('新文件的唯一允许范围');
      } else {
        expect(body, label).toContain('若调和发现一个 `existingOutputPaths` 非空的 glob 制品缺少文件');
        expect(body, label).toContain('在 `changeRoot` 内选择一个符合 `artifactPaths.<id>.outputPath` 且尚不存在的具体路径');
      }
    }
  });

  it('ends with next-step guidance and never acts on it (3.5)', () => {
    const completedArchiveHandoff = '审查已完成的工作，然后询问是否归档此变更。';

    for (const [label, body] of bodies) {
      expect(body, label).toContain('仅供参考 - 绝不要执行');
      expect(body, label).toContain('代码可能不再匹配修订后的计划');
      expect(body, label).toMatch(
        label === 'command'
          ? /^   - 一切完成且已实现 -> 审查已完成的工作，然后询问是否归档此变更。/m
          : /^   - 一切完成且已实现 -> 审查已完成的工作，然后询问是否归档此变更$/m
      );
      expect(body, label).not.toContain('openspec-cn archive');
    }

    // 缩短后的 apply skill 用步骤 6 的建议语气交接归档，命令仍保留完整输出示例。
    expect(getApplyChangeSkillTemplate().instructions).toContain(
      '报告完成，并建议在归档前根据情况进行审查或验证'
    );
    expect(getOpsxApplyCommandTemplate().content).toContain(completedArchiveHandoff);
  });

  it('shows the next ready artifact and how to get its instructions', () => {
    for (const [label, body] of bodies) {
      expect(body, label).toContain('openspec-cn status --change "<name>" --json');
      expect(body, label).toContain('openspec-cn instructions "<artifact-id>" --change "<name>" --json');
    }
  });

  it('confirms every edit and redirects intent changes to /opsx:new when installed', () => {
    for (const [label, body] of bodies) {
      const reconciliation = body.slice(body.indexOf('4. **读取并调和**'), body.indexOf('5. **确认并应用'));
      expect(reconciliation, label).toContain('在对话中起草请求的编辑，而非在文件中');
      expect(reconciliation, label).not.toContain('应用请求的编辑');
      expect(body, label).toContain('仅在用户确认后写入');
      if (label === 'command') {
        expect(body, label).toContain('若用户拒绝修订，不要写入');
      } else {
        expect(stepFive(body, label), label).toContain('仅在用户确认后写入');
        expect(stepFive(body, label), label).not.toContain('无需确认');
      }
      expect(body, label).toContain('请求一个不同的未使用名称');
      expect(body, label).not.toContain('首先验证可选');
    }
  });

  it('routes intent changes to the CLI when /opsx:new is not installed', () => {
    for (const [label, body] of bodies) {
      expect(body, label).toContain(
        '请求一个不同的未使用名称'
      );
      expect(body, label).toContain('openspec-cn new change "<new-change-name>"');
      expect(body, label).not.toContain('openspec-cn new change "<name>"');
    }
  });
});
