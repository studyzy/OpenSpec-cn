/**
 * Shared project-root guidance for skill templates (workflow skills and the
 * router).
 *
 * Generated skills and commands are installed once per machine, so they are
 * offered in every repository the agent opens - including repositories that
 * never ran `openspec init`. Nothing stops the workflow there: `openspec new
 * change` falls back to an implicit root and creates `openspec/` in whatever
 * directory the agent happens to be in.
 *
 * `openspec list --json` checks for a root without creating one.
 *
 * Workflow skills check before writing. The router checks before answering
 * project-specific questions or choosing a workflow, but not for general help,
 * setup, or troubleshooting.
 *
 * The CLI owns recovery policy: a diagnostic's `recovery` field says whether
 * the agent carries out its `fix` or stops. That one rule comes first, so
 * skills need no branch per error code.
 *
 * If no root is resolved, distinguish a broken project-declared store from
 * a project that does not use OpenSpec. In the
 * latter case, auto-selected skills get out of the way; explicit requests ask
 * how to proceed (#1645).
 */
function buildProjectRootGuard(options: {
  leadIn: string;
  stopAction: string;
}): string {
  return `**项目检查：** ${options.leadIn}运行 \`openspec-cn list --json\`（当选择了 store 时加上 \`--store <id>\`，因为此时 store 就是根目录）。即使命令以非零状态退出，也要读取 JSON。

若某条 OpenSpec JSON 错误带 \`recovery: agent\`，就按它的 \`fix\` 执行，告诉用户你做了什么，然后重试失败的命令。若恢复失败或需要你没有的权限，就停下并报告错误。若为 \`recovery: user\`，就停下并把该错误及其 \`fix\` 展示给用户。

若 \`root\` 是对象，继续。若 \`"root": null\`，在假定项目未初始化之前先检查状态。像 \`openspec-cn new change\` 这样的命令会把创建根目录当作副作用。

若 \`"root": null\` 且某条 \`status\` 错误消息包含 \`中声明\` 或 \`中的 store 声明无效\`，并指向本项目的 \`openspec/config.yaml\`（或 \`config.yml\`），说明本项目确实通过它声明的某个 store 在使用 OpenSpec，只是本机无法解析该 store（store 未注册，或 \`store:\` 行格式有误）。${options.stopAction}，把该错误的 \`message\` 和 \`fix\` 展示给用户。不要走下面的分支。

否则，在没有根目录的情况下，接下来怎么做取决于这个工作流是如何被触发的：

- **自动选用**：这个工作流是你自己选的，用户没有提到 OpenSpec、没有点名这个 skill，也没有按名字调用这个 skill。停止使用 OpenSpec，按平常方式回答请求，就像没安装 OpenSpec 一样。不要要求他们做任何配置，也不要提及 OpenSpec 配置。
- **明确要求 OpenSpec**：用户提到了 OpenSpec、点名了这个 skill，或按名字调用了这个 skill。${options.stopAction}并询问如何继续：为本项目做配置（\`openspec-cn init\`）、指向他们已有的某个 store（\`--store <id>\`），还是本次请求不使用 OpenSpec 继续。等待他们的答复。

无论走哪个分支，都绝不能把创建根目录当作副作用：在用户要求之前不要运行 \`openspec-cn init\`，不要手工创建 \`openspec/\` 文件，也不要让任何命令创建它。`;
}

export const PROJECT_ROOT_GUARD = buildProjectRootGuard({
  leadIn:
    '以下步骤期望项目已经在使用 OpenSpec。在第一个会写入任何内容的步骤之前（`new change`、`archive`、`sync specs`，或撰写任何产出物文件），确认项目已有根目录：',
  stopAction: '在写入前停下',
});

export const ROUTER_PROJECT_ROOT_GUARD = buildProjectRootGuard({
  leadIn:
    '常规帮助、安装与故障排查（`references/answers.md`）不需要项目根目录。对于项目相关的请求，在回答、判断 OpenSpec 是否适用或挑选工作流之前先检查根目录：',
  stopAction: '停下',
});
