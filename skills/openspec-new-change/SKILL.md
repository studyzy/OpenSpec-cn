---
name: openspec-new-change
description: 使用实验性产出物工作流启动新的 OpenSpec 变更。当用户想以结构化的分步方法创建新功能、修复或修改时使用。也在用户说 "openspec new change" 或 "opsx new" 时使用。
allowed-tools: Bash(openspec-cn:*)
license: MIT
compatibility: 需要 openspec-cn CLI。
metadata:
  author: openspec
  version: "1.0"
---

使用实验性产出物驱动方法启动新变更。

**存储选择：** 若用户指定了一个存储（存储是注册在本机上的独立 OpenSpec 仓库）或工作位于某个存储中，请运行 `openspec-cn store list --json` 发现已注册的存储 ID，然后在读写 spec 和变更的命令上传递 `--store <id>`（`new change`、`status`、`instructions`、`lifecycle actions`、`list`、`show`、`validate`、`archive`、`doctor`、`context`、`schemas`、`view`）。选定后，将 `--store <id>` 视为在当前工作流其余部分中固定不变。以下每个未限定范围的命令示例均为简写形式：运行前请追加该标志。例如，运行 `openspec-cn status --change "<name>" --json --store "<id>"`，而非下面展示的未限定形式。其他命令不接受此标志。命令输出的提示已包含该标志；在后续操作中请保留它。若不指定存储，命令将对最近的本地 `openspec/` 根目录生效。

**项目检查：** 以下步骤期望项目已经在使用 OpenSpec。在第一个会写入任何内容的步骤之前（`new change`、`archive`、`sync specs`，或撰写任何产出物文件），确认项目已有根目录：运行 `openspec-cn list --json`（当选择了 store 时加上 `--store <id>`，因为此时 store 就是根目录）。即使命令以非零状态退出，也要读取 JSON。

若某条 OpenSpec JSON 错误带 `recovery: agent`，就按它的 `fix` 执行，告诉用户你做了什么，然后重试失败的命令。若恢复失败或需要你没有的权限，就停下并报告错误。若为 `recovery: user`，就停下并把该错误及其 `fix` 展示给用户。

若 `root` 是对象，继续。若 `"root": null`，在假定项目未初始化之前先检查状态。像 `openspec-cn new change` 这样的命令会把创建根目录当作副作用。

若 `"root": null` 且某条 `status` 错误消息包含 `中声明` 或 `中的 store 声明无效`，并指向本项目的 `openspec/config.yaml`（或 `config.yml`），说明本项目确实通过它声明的某个 store 在使用 OpenSpec，只是本机无法解析该 store（store 未注册，或 `store:` 行格式有误）。在写入前停下，把该错误的 `message` 和 `fix` 展示给用户。不要走下面的分支。

否则，在没有根目录的情况下，接下来怎么做取决于这个工作流是如何被触发的：

- **自动选用**：这个工作流是你自己选的，用户没有提到 OpenSpec、没有点名这个 skill，也没有按名字调用这个 skill。停止使用 OpenSpec，按平常方式回答请求，就像没安装 OpenSpec 一样。不要要求他们做任何配置，也不要提及 OpenSpec 配置。
- **明确要求 OpenSpec**：用户提到了 OpenSpec、点名了这个 skill，或按名字调用了这个 skill。在写入前停下并询问如何继续：为本项目做配置（`openspec-cn init`）、指向他们已有的某个 store（`--store <id>`），还是本次请求不使用 OpenSpec 继续。等待他们的答复。

无论走哪个分支，都绝不能把创建根目录当作副作用：在用户要求之前不要运行 `openspec-cn init`，不要手工创建 `openspec/` 文件，也不要让任何命令创建它。

**Input**: 用户的请求应当包含变更名（kebab-case）或对想要构建内容的描述。

**步骤**

1. **如果没有提供明确的输入，询问他们想要构建什么**

   询问用户（开放式，不设预设选项）：
   > "你想做什么变更？描述一下你想构建或修复的内容。"

   根据他们的描述，推导出一个 kebab-case 名称（例如："add user authentication" → `add-user-auth`）。

   **重要提示**：在不了解用户想要构建什么的情况下，请勿继续。

2. **确定工作流 schema**

   除非用户明确请求不同的工作流，否则使用默认 schema（省略 `--schema`）。

   **仅在用户提到以下情况时使用不同 schema：**
   - 特定 schema 名 → 使用 `--schema <name>`
   - "show workflows" 或 "what workflows" → 运行 `openspec-cn schemas --json` 让他们选择

   **否则**：省略 `--schema` 使用默认值。

3. **创建变更目录**

   若用户正在继续一个已有变更，跳过此步并使用其状态。

   用 `openspec-cn instructions create --json`（选定 store 时追加 `--store <id>`）作为创建变更的**项目检查**。遵循上文的根目录与错误规则。若旧版 CLI 返回的 JSON 没有 `root` 字段，则改用 `openspec-cn list --json` 完成检查，并跳过所有生命周期动作。

   若响应中存在 `lifecycleError`，报告其 `issues` 与 `fix`，并在创建任何文件之前停止。若存在 `lifecycle.before`，按 `lifecycle.handling` 处理这些动作一次。

   ```bash
   openspec-cn new change "<name>"
   ```
   仅在用户请求特定工作流时添加 `--schema <name>`。
   这将在 CLI 解析的规划主目录中创建一个脚手架变更。

   若 `openspec-cn new change` 失败，报告错误并停止。否则，在写入任何规划制品之前，按 `lifecycle.handling` 处理上一步响应中的 `lifecycle.completed` 一次。若某个动作失败，保留该变更并报告发生的情况。若用户要求重试，先核对该动作已经完成了什么。

4. **展示产出物状态**
   ```bash
   openspec-cn status --change "<name>" --json
   ```
   使用返回的 `planningHome`、`changeRoot`、`artifactPaths` 和 `nextSteps`，而不是假设仓库本地路径。

5. **获取第一个产出物的指令**
   第一个产出物取决于 schema（例如 spec-driven 的 `proposal`）。
   检查状态输出找到第一个 status 为 "ready" 的产出物。
   ```bash
   openspec-cn instructions <first-artifact-id> --change "<name>"
   ```
   这会输出创建第一个产出物的模板和上下文。

6. **停止并等待用户指示**

**输出**

完成步骤后，总结：
- 变更名称和位置
- 使用的 schema/工作流及其产出物序列
- 当前状态（0/N 个产出物已完成）
- 第一个产出物的模板
- 提示："准备好创建第一个产出物了吗？只要描述这个变更是关于什么的，我来起草，或让我继续。"

**护栏**
- 不要创建任何产出物 - 仅展示指令
- 不要超出展示第一个产出物模板的范围
- 若名称无效（非 kebab-case），请求有效名称
- 若同名变更已存在，建议继续处理该变更
- 若使用非默认工作流则传递 --schema
- 生命周期动作仅取自步骤 3 的读取，绝不取自 `openspec-cn lifecycle actions`。某个动作要做什么（包括暂停等待输入）来自它自身的 `instructions`。
