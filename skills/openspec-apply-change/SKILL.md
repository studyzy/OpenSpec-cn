---
name: openspec-apply-change
description: 从 OpenSpec 变更中实现任务。当用户想开始实现、继续实现或处理任务时使用。也在用户说 "openspec apply"、"opsx apply" 或 "openspec implement" 时使用。
allowed-tools: Bash(openspec-cn:*)
license: MIT
compatibility: 需要 openspec-cn CLI。
metadata:
  author: openspec
  version: "1.0"
  references: "25a151662066"
---

**存储选择：** 若用户指定了一个存储（存储是注册在本机上的独立 OpenSpec 仓库）或工作位于某个存储中，请运行 `openspec-cn store list --json` 发现已注册的存储 ID，然后在读写 spec 和变更的命令上传递 `--store <id>`（`new change`、`status`、`instructions`、`lifecycle actions`、`list`、`show`、`validate`、`archive`、`doctor`、`context`、`schemas`、`view`）。选定后，将 `--store <id>` 视为在当前工作流其余部分中固定不变。以下每个未限定范围的命令示例均为简写形式：运行前请追加该标志。例如，运行 `openspec-cn status --change "<name>" --json --store "<id>"`，而非下面展示的未限定形式。其他命令不接受此标志。命令输出的提示已包含该标志；在后续操作中请保留它。若不指定存储，命令将对最近的本地 `openspec/` 根目录生效。

**项目检查：** 以下步骤期望项目已经在使用 OpenSpec。在第一个会写入任何内容的步骤之前（`new change`、`archive`、`sync specs`，或撰写任何产出物文件），确认项目已有根目录：运行 `openspec-cn list --json`（当选择了 store 时加上 `--store <id>`，因为此时 store 就是根目录）。即使命令以非零状态退出，也要读取 JSON。 若 `root` 是对象，继续。若 `root` 是 `null`，或某条命令返回带 `recovery` 字段的 JSON 错误，读 `references/project-recovery.md` 并在运行其它任何命令前遵循它。

**步骤**

1. **选择变更**

   若提供了名称，使用它。否则：
   - 若仅有一个活跃变更则自动选择
   - 若存在歧义，运行 `openspec-cn list --json` 获取可用变更并让用户选择

   始终宣告："使用变更：<name>"，以及如何覆盖（例如 `openspec-apply-change <other>`）。

2. **检查状态以理解 schema**
   ```bash
   openspec-cn status --change "<name>" --json
   ```
   解析 JSON 以理解：
   - `planningHome`、`changeRoot` 和 `actionContext`：规划范围与编辑约束

3. **获取实现指令**

   ```bash
   openspec-cn instructions apply --change "<name>" --json
   ```

   响应可能包含 `lifecycle`（`before`、`completed`、`handling`）或 `lifecycleError`：本次运行的项目生命周期动作。

   **处理状态：**
   - 若 `state: "blocked"`：显示消息并暂停实现。跳过生命周期动作。
     - 若 `missingArtifacts` 非空：展示缺失的制品以及 CLI `instruction` 字段中的恢复步骤。
     - 否则，遵循 CLI 指令从现有规划制品创建或修复 schema 配置的跟踪文件。在受阻时不要假设另一个制品已就绪，也不要开始实现。
   - 若 `state: "all_done"`：显示消息。跳过 `lifecycle.before`。若 `lifecycle.completed` 存在，先读取所有 `contextFiles` 路径，再按照 `lifecycle.handling` 处理它。若 `lifecycleError` 存在，报告它并结束。
   - 否则：继续实现

   若响应包含 `context` 或 `operationGuidance`，读 `references/context-and-guidance.md` 并遵循它。

4. **读取上下文文件**

   读取实现指令输出中 `contextFiles` 和 `trackingFiles` 下列出的每个文件。

   准备实现时，在每次开始或恢复时、进行任何编辑之前执行一次：
   - 若 `lifecycleError` 存在：报告其 `issues` 和 `fix`，并在进行任何编辑前停止。
   - 若 `lifecycle.before` 存在：按照 `lifecycle.handling` 处理它。

5. **展示当前进度**

   展示：
   - 使用的 schema
   - 进度："N/M 个任务已完成"
   - 剩余任务概览
   - CLI 的动态指令

6. **实现任务（循环直至完成或受阻）**

   对每个待处理任务：
   - 保持更改限于任务所要求的范围，并在每个任务完成后立即于其任务文件（`trackingFiles` 中的文件）勾选该任务，再开始下一个：`- [ ]` → `- [x]`

   循环结束时，重新运行一次 apply 指令，并以该响应中的进度计数和 `state` 作为你所报告的内容，而非你自己的计数。

   在这些重新运行中忽略 `lifecycle` 和 `lifecycleError`。

   **暂停条件：**
   - 实现揭示设计问题 → 建议更新产出物
   - 任务需要超出 spec 和 tasks 描述的工作，或者你想删减、收窄、推迟或接受指定行为的例外来勉强适配 → 把新增的范围摆出来并询问；不要默默吸收

7. **完成或暂停时，展示状态**

   展示：
   - 本次会话完成的任务
   - 总体进度："N/M 个任务已完成"
   - 若全部完成（最新的 apply 响应在有任务跟踪的 schema 上为 `state: "all_done"`，或在无任务跟踪的 schema 上实现完成且未暂停）：报告完成，并建议在归档前根据情况进行审查或验证。然后，若步骤 3 中的 `lifecycle.completed` 存在，按照 `lifecycle.handling` 处理它一次。
   - 若暂停：解释原因并等待指导。不要处理 `lifecycle.completed`。

**护栏**
- 只有当任务的指定行为被完整实现时才将任务标记为 `- [x]`，而不是部分完成或推迟时
- 生命周期动作仅取自步骤 3 的读取，绝不取自 `openspec-cn lifecycle actions`
