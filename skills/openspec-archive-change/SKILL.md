---
name: openspec-archive-change
description: 归档已完成的 OpenSpec 变更。当用户想在实现完成后定稿并归档变更时使用。也在用户说 "openspec archive" 或 "opsx archive" 时使用。
allowed-tools: Bash(openspec-cn:*)
license: MIT
compatibility: 需要 openspec-cn CLI。
metadata:
  author: openspec
  version: "1.0"
  references: "a4dfeb252b00"
---

归档已完成的变更。

**存储选择：** 若用户指定了一个 store（注册在本机上的独立 OpenSpec 仓库）或工作位于某个 store 中，运行 `openspec-cn store list --json` 找到其 id。此后在每条读写 spec 或变更的命令上追加 `--store <id>`，包括引用文件中的命令。

**项目检查：** 在更改主 spec 或移动变更之前，确认项目有 OpenSpec 根目录：运行 `openspec-cn list --json`，即使命令以非零状态退出，也要读取 JSON。若 `root` 是对象，继续。若 `root` 是 `null`，或某条命令返回带 `recovery` 字段的 JSON 错误，读 `references/project-recovery.md` 并在运行其它任何命令前遵循它。

`<capability-path>` 是相对于 `specs/` 的 spec 目录（例如 `user-auth` 或 `identity/user-auth`）。在解析主 spec 时保留每个增量 spec 的完整路径。

**步骤**

1. **选择变更**

   若提供了名称，使用它。否则：
   - 从对话上下文推断（若用户提到了某个变更）
   - 若仅有一个活跃变更则自动选择
   - 若存在歧义，运行 `openspec-cn list --json` 获取可用变更并让用户选择

   始终宣告："使用变更：<name>"，以及如何覆盖（例如 `openspec-archive-change <other>`）。

   **加载归档输入。** 运行一次：
   ```bash
   openspec-cn instructions archive --change "<name>" --json
   ```
   若它以非零状态退出或返回无效 JSON —— 例如在尚不支持此命令的旧版 CLI 上
   —— 则在没有 context、operation guidance 与生命周期动作的情况下继续归档工作流。
   不要报告错误，也不要停止。

   若响应包含 `context` 或 `operationGuidance`，读 `references/context-and-guidance.md` 并遵循它。

   响应还可能包含 `lifecycle`（`before`、`completed`、
   `handling`）或 `lifecycleError`：本次归档的项目生命周期动作。

2. **检查产出物完成情况**

   运行 `openspec-cn status --change "<name>" --json`。

   若存在既非 `done` 也非 `skipped` 的产出物，列出这些产出物发出警告，并请用户在继续前确认。`skipped` 产出物计为完成：变更声明了 `skip_specs`。

3. **检查任务完成情况**

   运行 `openspec-cn list --json`，在 `changes` 中找到 `name` 与所选变更完全匹配的条目。

   不要从制品状态或顶层 `tasks.md` 的缺失推断任务完成情况。
   若查询失败、返回无效 JSON、遗漏或重复所选变更、或返回无效计数，报告问题并在同步或归档之前停止。

   若 `completedTasks` 小于 `totalTasks`，用未完成任务数发出警告并请用户在继续前确认。若 `totalTasks` 为零，无任务警告地继续。

4. **评估 delta spec 同步状态**

   若 `lifecycleError` 存在：报告其 `issues` 和 `fix`，并在同步 specs 或移动变更之前停止。

   **先检查归档目标：** 记录目标名 `<target-name>`：若变更名已以 `YYYY-MM-DD-` 前缀开头则保持原样；否则将当前日期前置为 `YYYY-MM-DD-<change-name>`。

   若 `<planningHome.changesDir>/archive/<target-name>` 已存在，在写入任何主 spec 之前停止。报告冲突，列出本次运行已同步的主 spec，保持 `changeRoot` 原位不动，并建议重命名现有归档或此变更。

   使用 status JSON 中的 `artifactPaths.specs.existingOutputPaths` 作为唯一的 delta spec 来源。若 `specs` 条目缺失或 `existingOutputPaths` 为空，跳过同步并在下方归档目标复查处继续。生命周期 before 动作仍然适用。不要从其他产出物推断 delta specs。

   **若存在 delta specs：**
   - 将每个 delta spec 与 `<planningHome.root>/openspec/specs/<capability-path>/spec.md` 处对应的主 spec 比较
   - 主 spec 缺失**并不自动**意味着"已同步"。对于新 capability，主 spec 是同步的*输出*，而非输入。若 delta 含 MODIFIED 或 RENAMED 需求，或没有 ADDED 需求，先读 `references/missing-main-spec.md` 再计数。否则，将该 capability 计为需要同步，并在摘要中指明它（`<capability-path>：将创建新主 spec`）。若 delta 还含 REMOVED 需求，警告它们将被忽略，因为没有可从其中移除的主 spec。同步仅依据 delta 的 ADDED 需求创建主 spec，与 `openspec-cn archive` 的行为完全一致。
   - 确定将应用哪些更改（新增、修改、移除、重命名）
   - 即使某个能力同步受阻，也继续评估其余能力。在提示前展示合并摘要。

   **提示选项：**
   - 若任何能力同步受阻：解释原因，仅提供"不同步归档"、"取消"
   - 否则，若需更改："立即同步（推荐）"、"不同步归档"、"取消"
   - 否则，若已同步："立即归档"、"仍同步"、"取消"

   根据回答路由：
   - "取消" — 停止，不归档
   - "不同步归档" 或 "立即归档" — 跳过同步并继续下方的检查
   - "立即同步" 或 "仍同步" — 选择同步，然后继续下方的检查。在任何能力同步受阻时不要开始同步；解释阻碍并重复可用选项。
   - 其他任何回答 — 再次询问，而不是归档

   暂停后，复用步骤 1 中的归档输入，不要重新获取。现在再次检查归档目标，若已存在则以同样方式停止。

   **仅当选择了同步时**，运行一次
   `openspec-cn instructions specs --change "<name>" --json`。若查询失败或返回无效 JSON，报告错误并在写入任何主 spec 或移动变更之前停止。省略 `rules` 的有效响应即为无规则情况。仅将返回的 `rules` 应用于此合并生成的主 spec 的内容和形式；不要将其用于归档指导、更改 CLI 行为，或将规则文本复制到任何输出文件中。

   若 `lifecycle.before` 存在，无论是否同步，都按照 `lifecycle.handling` 处理它一次。若某个动作暂停，写入前再次检查归档目标。

   若未选择同步，跳过同步及其验证并继续到步骤 5。

   然后为变更 '<name>' 内联运行 `openspec-sync-specs` 工作流（若已安装该 skill），否则自行内联执行 delta 到主 spec 的合并，传入上面的 delta spec 分析和已获取的 specs 规则快照，并等待它完成。不要把它委托给后台任务 —— 步骤 5 会把 `changeRoot` 从一个仍在读取它的同步下方移走，导致变更已归档而主 specs 从未更新。若你的 agent 只能通过委托运行它，请同步委托并等待结果。

   若同步报告任何停止或受阻条件，视为同步失败。立即停止归档。不要执行同步后的内容比较，也不要移动其 `changeRoot`。

   同步后，对本步骤开头针对 `artifactPaths.specs.existingOutputPaths` 中每个拥有 delta spec 的能力重新运行比较（包括显式退役的、主 spec 缺失的情况）—— 不仅仅是同步报告它触及的那些。成功的同步不会留下任何待应用的内容，因此每个能力现在必须显示为已同步：
   - ADDED 需求存在
   - MODIFIED 需求携带 delta 中指明的场景与描述更改，且其其他场景保持完好
   - REMOVED 需求已消失 —— 若此次同步退役了某个能力（移除了它的最后一条需求，使 `## Requirements` 为空），其主 spec 应被删除而不是留空。
   - RENAMED 需求以新名称存在且旧名称下已消失

   若同步失败，或任何能力不匹配，报告差异并停止 —— 不要归档。没有任何东西被移动且 `changeRoot` 完好无损，用户可以修复不一致或重新运行同步并再次开始归档。

5. **执行归档**

   若 `planningHome.changesDir` 下不存在 `archive` 目录则创建：
   ```bash
   mkdir -p "<planningHome.changesDir>/archive"
   ```

   使用步骤 4 中记录的 `<target-name>`，保持不变。

   **在移动前立即再次检查：**
   - 若目标此时已存在：报错失败，保持 `changeRoot` 原位不动，报告步骤 4 中已同步的主 spec，并建议重命名现有归档或此变更
   - 若不存在：将 `changeRoot` 移动到归档目录

   ```bash
   mv "<changeRoot>" "<planningHome.changesDir>/archive/<target-name>"
   ```

   移动之后，若 `lifecycle.completed` 存在，无论是否同步了 specs，都按照 `lifecycle.handling` 处理它一次。该变更现在位于其归档路径下。

6. **展示汇总**

   展示归档完成汇总，包括：
   - 变更名
   - 使用的 schema
   - 归档位置
   - specs 是否已同步（如适用）
   - 关于任何警告的说明（未完成产出物/任务）

**护栏**
- 若因未安装同步 skill 而需内联合并，请保留其保障措施。仅当变更的 `.openspec.yaml` 声明 `retire_capabilities: true`、该 spec 没有其他撰写章节、且其路径解析到真实 specs 根目录之内时，才删除其最后一条需求被 delta 移除的 spec；否则在写入前停止。合并后，用相同的已选根目录标志运行 `openspec-cn validate --specs`，并将失败视为同步失败：停止并保持 `changeRoot` 原位不动
- 生命周期动作仅取自步骤 1 的归档输入读取，绝不取自 `openspec-cn lifecycle actions`
