/**
 * The router skill: the one place to start for anything OpenSpec. It answers
 * questions about where things stand and how OpenSpec works, hands a request
 * to the workflow skill that does it, and runs several of them in order. It
 * holds no workflow steps of its own. What it needs only sometimes lives in
 * its `references/` files.
 */
import type { SkillTemplate } from '../types.js';
import { PROJECT_CONFIG_REFERENCE } from './project-config.js';
import { ROUTER_PROJECT_ROOT_GUARD } from './project-root.js';

export const ROUTER_SKILL_NAME = 'openspec';

const WHERE_THINGS_STAND = `# 当前进展

当用户问进展如何或下一步做什么时使用。回答前先查看：

- \`openspec-cn list --json\` 列出进行中的变更。
- \`openspec-cn status --change "<name>" --json\` 显示某个变更的计划已有哪些部分、下一步是什么。\`openspec-cn status --all --json\` 对所有变更做同样的事。
- \`openspec-cn show "<name>"\` 打印一个变更或一条 spec。
- 如果用户点名了 store，给以上每条加上 \`--store <id>\`。\`openspec-cn store list --json\` 列出所有 store。

用一两句话说明当前进展，点名下一步和负责它的 skill，并提议由你来执行。在用户同意之前不要开始。
`;

const ANSWERS = `# 常见问题

在依赖某个标志之前，先用 CLI 自己的帮助（\`openspec-cn <command> --help\`）核对答案。

## 文件都在哪里

- \`openspec/specs/<capability>/spec.md\`：系统当下的行为，以带场景的需求描述。
- \`openspec/changes/<name>/\`：一个计划中的变更。通常有 \`proposal.md\`、\`specs/\`（spec 更新）、\`design.md\`（可选）和 \`tasks.md\`。
- \`openspec/changes/archive/\`：已完成的变更。
- \`openspec/config.yaml\`：项目的 schema、工作流指引（每个 Agent 都会读到的 \`context\` 行、每个制品的 \`rules\`），以及链接的预设。

## 查看状态

- 进行中的变更：\`openspec-cn list\`。specs：\`openspec-cn list --specs\`。
- 某个变更的进展：\`openspec-cn status --change "<name>"\`。
- 读取变更或 spec：\`openspec-cn show "<name>"\`。
- 检查文件格式是否正确：\`openspec-cn validate "<name>"\`，或 \`openspec-cn validate --all\`。
- 总览仪表盘：\`openspec-cn view\`。

## 初始化与配置

- 初始化项目，或给它添加一个 Agent：\`openspec-cn init\`。
- 选择安装哪些 skills：\`openspec-cn config profile\`，然后在每个项目里运行 \`openspec-cn update\`。
- 升级 OpenSpec 后刷新 skills：\`openspec-cn update\`。
- 让 Agent 了解这个项目的特定约定：在 \`openspec/config.yaml\` 的 \`context\` 下加一行简短说明。只有在用户认可措辞后才修改文件。
- 查看或修改制品工作流：\`openspec-cn schemas\` 列出所有 schema，\`openspec-cn templates\` 显示每个制品的模板来自哪里。
- 在多个项目里使用同一套配置：把它共享为预设。

### 配置检查与动作

在项目的 \`openspec/config.yaml\` 或所选 store 的配置中设置 \`lifecycle\`。在 \`actions\` 下用 \`instructions\` 以及可选的 \`title\` 和 \`description\` 定义每个动作。在 \`triggers\` 下添加 \`on\`、\`action\`（动作 ID）和 \`mode\`。

根据希望动作运行的时机选择 \`on\`：创建用 \`change.create.before\` 或 \`change.create.completed\`，实施用 \`change.apply.before\` 或 \`change.apply.completed\`，归档用 \`change.archive.before\` 或 \`change.archive.completed\`。创建完成发生在第一个规划制品之前。用 \`auto\` 自动运行动作，或用 \`suggest\` 先询问。

保留已有的 actions 和 triggers。修改前先与用户确认拟议的配置。用 \`openspec-cn lifecycle actions\` 校验；若选定了 store，加上 \`--store <id>\`。

## Stores

store 是注册在本机上的、独立于代码仓库的 OpenSpec 仓库，用于存放代码之外的 specs。\`openspec-cn store --help\` 列出它的命令。大多数命令都接受 \`--store <id>\`，以便在 store 而非当前项目中工作。

## 出了问题时

- 运行 \`openspec-cn doctor\` 并阅读它的报告。
- 要告诉维护者，在用户认可消息内容后使用 \`openspec-cn feedback "<message>"\`。
`;

export function getRouterSkillTemplate(): SkillTemplate {
  return {
    name: ROUTER_SKILL_NAME,
    description: '任何 OpenSpec 工作的起点。对 openspec/config.yaml 的任何编辑，哪怕只改一条规则，都使用本 skill。当用户提出 OpenSpec 相关请求却没有点名某个 skill、不确定在 OpenSpec 里该怎么做、询问某个变更的进展或下一步、或一次要求多个 OpenSpec 步骤时使用。用户只说 "openspec" 且没有更具体的 OpenSpec skill 匹配时也使用。',
    instructions: `OpenSpec 帮助人与编程 Agent 就软件该做什么达成一致，并在代码变化后保持这份共识为真。每个变更都规划为对 specs 的一次更新，在写代码前经过评审，构建完成后再合并进 specs。

使用与请求匹配的 reference 或工作流 skill。

**OpenSpec 如何组织**

- \`openspec/specs/\` 记录系统当下的行为。
- \`openspec/changes/<name>/\` 存放一个计划中的变更：proposal、spec 更新、design 和 tasks。
- 一个变更通常经历：探索（可选）、提案、实施、验证（可选）、归档。归档会更新 specs，并把变更移到 \`openspec/changes/archive/\`。

${ROUTER_PROJECT_ROOT_GUARD}

**读取匹配的参考**

- 进展或下一步 → \`references/where-things-stand.md\`
- 在 \`openspec/config.yaml\` 或 \`config.yml\` 中写入或编辑项目指引 → \`references/project-config.md\`
- 常规帮助、设置、lifecycle 动作或故障排查 → \`references/answers.md\`

**挑选 skill**

当用户要求做事时，找到匹配的那一行，然后使用对应的 skill 并按它的步骤操作。

| 用户想要 | 使用 |
|---|---|
| 在决定构建什么之前，把一个想法或问题想清楚 | \`/opsx:explore\` |
| 描述要构建什么，并一次拿到完整计划：proposal、specs、design、tasks | \`/opsx:propose\` |
| 启动一个变更，逐个制品撰写计划 | \`/opsx:new\` |
| 撰写变更的下一个制品 | \`/opsx:continue\` |
| 一次写完所有剩余制品 | \`/opsx:ff\` |
| 修订已有变更的计划 | \`/opsx:update\` |
| 实施变更的任务 | \`/opsx:apply\` |
| 归档前把代码与变更逐项核对 | \`/opsx:verify\` |
| 从变更更新主 specs，同时保持变更开启 | \`/opsx:sync\` |
| 完成变更并归档 | \`/opsx:archive\` |
| 一次归档多个已完成的变更 | \`/opsx:bulk-archive\` |
| 在引导下完整走一遍 OpenSpec | \`/opsx:onboard\` |

- 如果一个请求可能对应多行，就点名这些选项，问用户要哪一个。
- 如果所需的 skill 不可用，就在该步停下，告诉用户用 \`openspec-cn config profile\` 添加哪个 skill，再运行 \`openspec-cn update\`。除非用户明确要求替代方案，否则不要换用其他工作流。

**一次做多步**

如果请求包含多步，例如"实现这个变更，然后归档它"，就按顺序、一次一个 skill 地完成。遵循每个 skill 的指令，完成一个再开始下一个。若某个 skill 需要用户输入或不可用，就停下并说明还剩下什么。若已知后续某个 skill 不可用，在开始前就提出来。`,
    references: {
      'answers.md': ANSWERS,
      'project-config.md': PROJECT_CONFIG_REFERENCE,
      'where-things-stand.md': WHERE_THINGS_STAND,
    },
    license: 'MIT',
    compatibility: '需要 openspec-cn CLI。',
    metadata: { author: 'openspec', version: '1.0' },
  };
}
