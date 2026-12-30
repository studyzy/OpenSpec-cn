---
name: openspec-bulk-archive-change
description: 一次性归档多个已完成的变更。当需要归档多个并行变更时使用。也用于复数形式的归档请求 —— "openspec bulk-archive"、"opsx bulk-archive"、"openspec archive all" 或 "openspec archive these changes"。
allowed-tools: Bash(openspec-cn:*)
license: MIT
compatibility: 需要 openspec-cn CLI。
metadata:
  author: openspec
  version: "1.0"
  references: "607575da4813"
---

在单次操作中归档多个已完成的变更。

**存储选择：** 若用户指定了一个 store（注册在本机上的独立 OpenSpec 仓库）或工作位于某个 store 中，运行 `openspec-cn store list --json` 找到其 id。此后在每条读写 spec 或变更的命令上追加 `--store <id>`，包括引用文件中的命令。

**项目检查：** 在更改主 spec 或移动变更之前，确认项目有 OpenSpec 根目录：运行 `openspec-cn list --json`，即使命令以非零状态退出，也要读取 JSON。若 `root` 是对象，继续。若 `root` 是 `null`，或某条命令返回带 `recovery` 字段的 JSON 错误，读 `references/project-recovery.md` 并在运行其它任何命令前遵循它。

`<capability-path>` 是相对于 `specs/` 的 spec 目录（例如 `user-auth` 或 `identity/user-auth`）。在解析主 spec 时保留每个增量 spec 的完整路径。

**步骤**

1. **获取活跃变更**

   运行 `openspec-cn list --json` 获取所有活跃变更。

   若无活跃变更，告知用户并停止。

2. **提示选择变更**

   请用户选择变更（多选）：
   - 展示列表输出中每个变更的名称和任务状态
   - 包含"全部变更"选项

   **重要提示**：切勿自动选择。始终由用户选择。

   **加载归档输入。** 选一个已选变更并运行一次：
   ```bash
   openspec-cn instructions archive --change "<selected-change>" --json
   ```
   若它以非零状态退出或返回无效 JSON —— 例如在尚不支持此命令的旧版 CLI 上
   —— 则在没有 context、operation guidance 与生命周期动作的情况下继续批量操作。不要报告错误，也不要停止。

   若响应包含 `context` 或 `operationGuidance`，读 `references/context-and-guidance.md` 并遵循它。

   响应还可能包含 `lifecycle`（`before`、`completed`、
   `handling`）或 `lifecycleError`。它们适用于批次中的每个变更。
   当两者都不存在时，跳过以下所有生命周期步骤。

3. **批量校验 - 收集所有所选变更的状态**

   运行一次 `openspec-cn list --json` 以获取任务进度。若查询失败、返回无效 JSON、遗漏任何所选变更、包含重复的所选变更、或返回无效计数，报告问题并在同步或归档该批次之前停止。

   对每个所选变更，收集：

   a. **产出物状态** - 运行 `openspec-cn status --change "<name>" --json`
      - 记录哪些产出物为 `done`，哪些为其他状态

   b. **任务完成情况** - 从列表响应中找到 `name` 与该变更完全匹配的 `changes` 条目
      - 不要从制品状态、`tasks` 制品 ID 或顶层 `tasks.md` 的缺失推断任务完成情况
      - 若 `totalTasks` 为零，记为"无任务"

   c. **Delta specs** - 从状态 JSON 检查 `artifactPaths.specs.existingOutputPaths`
      - 将此列表作为唯一的增量 spec 来源。若 `specs` 条目缺失或列表为空，对该变更不执行 spec 同步或 specs-instruction 查找；不要从无关制品推断增量 spec。

   d. **归档目标** - 每个变更的目标名称只计算一次，并记录为该变更的 `<target-name>`
      - 若变更名已以 `YYYY-MM-DD-` 前缀开头则原样使用；否则将当前日期前置为 `YYYY-MM-DD-<name>`
      - 检查 `<planningHome.changesDir>/archive/<target-name>` 是否已存在
      - 若已存在，或另一个所选变更解析出相同的目标名称，将所有这些变更标记为 `受阻`，原因为 `归档目录已存在`
      - 受阻的变更绝不被同步或移动：在步骤 6 表格中显示为 `受阻`，将其排除在冲突解决之外（仅用其他变更来解决冲突），并在步骤 8d 中记为失败

4. **检测 spec 冲突**

   构建一个以 `<capability-path>` 为键的映射：

   ```text
   identity/user-auth -> [change-a, change-b]  <- 冲突（2 个及以上变更）
   billing/user-auth  -> [change-c]            <- 正常（完整路径不同）
   ```

   当 2 个及以上所选变更对同一个 `<capability-path>` 拥有 delta specs 时，即存在冲突。

5. **主动解决冲突**

   **对每个冲突**，调查代码库：

   a. **阅读 delta specs** - 从每个冲突变更中理解其声称新增/修改的内容

   b. **搜索代码库** 寻找实现证据

   c. **确定解决方案**：
      - 若仅一个变更实际已实现 -> 仅同步该变更的 specs
      - 若两者都已实现 -> 按时间顺序应用（先旧后新）
      - 若两者都未实现 -> 跳过 spec 同步，警告用户

   d. **记录每个冲突的解决方案**：
      - 对每个增量 spec 的包含或排除决策，按变更和 `<capability-path>` 索引
      - 要应用哪些包含的增量 spec 以及按什么顺序
      - 理由（在代码库中发现了什么）

6. **展示汇总状态表**

   展示一个汇总所有变更的表格：

   ```markdown
   | 变更               | 产出物 | 任务 | Specs   | 冲突      | 状态   |
   |---------------------|-----------|-------|---------|-----------|--------|
   | schema-management   | 完成      | 5/5   | 2 delta | 无        | 就绪   |
   | project-config      | 完成      | 3/3   | 1 delta | 无        | 就绪   |
   | add-oauth           | 完成      | 4/4   | 1 delta | identity/user-auth (!) | 就绪*  |
   | add-verify-skill    | 剩余 1    | 2/5   | 无      | 无        | 警告   |
   ```

   对冲突，展示解决方案：
   ```text
   * 冲突解决：
     - identity/user-auth spec：将先应用 add-oauth 再应用 add-jwt（两者都已实现，按时间顺序）
   ```

   对未完成的变更，展示警告：
   ```text
   警告：
   - add-verify-skill：1 个未完成产出物，3 个未完成任务
   ```

7. **确认批量操作**

   询问用户单个确认问题并等待答复，即使请求已经点名了变更：

   - "归档 N 个变更？" 选项依据状态而定
   - 选项可能包括：
     - "归档全部 N 个变更"
     - "仅归档 N 个就绪变更（跳过未完成）"
     - "取消"

   若存在未完成变更，明确说明它们将带警告归档。

   根据用户回答的意图路由，而不是精确匹配标签 —— 标签是你自己写的，
   所以匹配用户选择的选项，而非上面的措辞：
   - "取消" — 停止，不归档。报告未归档任何变更并跳过其余步骤。
   - "归档全部"选项 — 对每个未被 `受阻` 的已选变更继续
   - "仅就绪"选项 — 只继续步骤 6 表格中标记为 `就绪` 或 `就绪*` 的变更，其余在步骤 8d 中记为"跳过"，但 `受阻` 的变更保持为失败并附上 `归档目录已存在`。若某个 `就绪*` 变更的冲突对象被跳过，则仅基于将要归档的变更重新推导该冲突的解决方案。
   - 其他任何回答 — 再次询问，而不是归档

   在步骤 8 写入第一个主 spec 或移动任何变更之前，为已确认的批次获取所有需要的 specs 规则快照。对每个将要同步具体 `artifactPaths.specs.existingOutputPaths` 的变更，运行 `openspec-cn instructions specs --change "<name>" --json` 恰好一次。若任何查询以非零状态退出或返回无效的制品指令 JSON，找出受影响的变更，报告错误，并在任何主 spec 写入或变更移动之前停止整个批次。不要把查询失败当作省略了规则。没有 `rules` 的有效响应就是无规则情况。

8. **为每个确认的变更执行归档**

   若 `lifecycleError` 存在：报告其 `issues` 和 `fix`，并在任何主 spec 写入或变更移动之前停止整个批次。

   在处理之前，把步骤 5（以及步骤 7 中任何重新推导之后）记录的决策带入两个按 delta 划分的集合：
   - `includedDeltas`：来自已确认变更中所有无冲突的增量 spec，以及为解决冲突而选入同步的增量 spec
   - `excludedDeltas`：来自已确认变更中因实现缺失而被排除的冲突增量 spec
   - 单个变更可以同时拥有包含和排除的增量 spec。保持按 delta 决策，不要合并为按变更的同步标志。

   按确定的顺序处理各变更（遵循冲突解决方案）：若 `lifecycle.before` 存在，则在 8a 同步或 8c 移动该变更之前，按照 `lifecycle.handling` 为每个变更处理它一次。若某个 before 动作暂停，写入前再次检查该变更的归档目标。若目标此时已被占用，将该变更记为失败并附上 `归档目录已存在`，然后继续处理下一个变更，不对此变更进行同步或移动。

   a. **同步包含的增量 spec**：
      - 仅为有条目在 `includedDeltas` 中的变更内联运行 `openspec-sync-specs` 工作流（若已安装该 skill），否则自行内联执行 delta 到主 spec 的合并，仅传递包含的 delta 路径，并明确指示忽略该变更的 `excludedDeltas`。等待其完成。
      - 若同步报告任何停止或受阻条件，视为同步失败。立即停止处理该变更。在继续下一个变更之前，在批次结果中把该变更的结果记为失败，并附上同步的受阻/错误条件。
      - 不要执行同步后的内容比较，也不要移动其 `changeRoot`。
      - 把该变更已获取的 specs 规则快照传入内联同步。
      - 不要委托给后台任务 —— 步骤 8c 会把 `changeRoot` 从一个仍在读取它的同步下方移走。

   b. **在移动 changeRoot 之前验证包含的增量 spec**：
      - 仅针对 `includedDeltas` 中的增量 spec，与 `<planningHome.root>/openspec/specs/<capability-path>/spec.md` 处的主 spec 重新运行比较。
      - 验证主 specs 已更新：
        - ADDED 需求存在
        - MODIFIED 需求携带 delta 中指明的场景与描述更改，且其其他场景保持完好
        - REMOVED 需求已消失 —— 若此次同步退役了某个能力（移除了它的最后一条需求，使 `## Requirements` 为空），其主 spec 应被删除而不是留空。
        - RENAMED 需求以新名称存在且旧名称下已消失
      - 若同步失败或任何能力未通过验证，报告差异并使该变更的 `changeRoot` 移动失败/跳过 —— 不要归档该变更。`changeRoot` 保持完好。

   c. **执行归档**：

      目标名称：使用步骤 3d 中为该变更记录的 `<target-name>`，保持不变。

      **检查目标是否已存在：**
      - 在移动前立即再检查一次
      - 是：将该变更记为失败并附上 `归档目录已存在`，保持 `changeRoot` 原位不动，报告步骤 8a 已为它同步过的主 specs，并继续处理其余变更
      - 否：移动 `changeRoot` 到归档目录

      ```bash
      mkdir -p "<planningHome.changesDir>/archive"
      mv "<changeRoot>" "<planningHome.changesDir>/archive/<target-name>"
      ```

      **确认移动没有嵌套：** 即使目标在检查之后才出现，`mv` 也会以 0 退出，把变更移动*到*它内部。若 `<planningHome.changesDir>/archive/<target-name>/<change-directory-name>` 现在存在（`changeRoot` 的最后一段路径），将该目录移回 `changeRoot`，并把此变更记为失败并附上 `归档目录已存在`。绝不要报告它为已归档。

      **成功移动之后**，若 `lifecycle.completed` 存在，无论是否同步了它的 specs，都按照 `lifecycle.handling` 为该变更处理它一次。该变更现在位于其归档路径下。

   d. **记录每个变更的结果**：
      - 成功：归档成功
      - 失败：归档或 spec 验证期间出错（记录错误）
      - 跳过：用户选择不归档（如适用）
      - 同步跳过：对 `excludedDeltas` 中的每个增量，报告 `sync skipped` 并附上变更、`<capability-path>` 和记录的原因。这与跳过归档不同。

9. **展示汇总**

   展示最终结果：

   ```markdown
   ## 批量归档完成

   已归档 3 个变更：
   - schema-management-cli -> archive/2026-01-19-schema-management-cli/
   - project-config -> archive/2026-01-19-project-config/
   - add-oauth -> archive/2026-01-19-add-oauth/

   跳过 1 个变更：
   - add-verify-skill（用户选择不归档未完成项）

   Spec 同步汇总：
   - 4 个增量 spec 已同步到主 specs
   - 1 个增量 spec 同步已跳过（add-jwt，identity/user-auth：未找到实现）
   - 1 个冲突已解决（identity/user-auth：已同步 add-oauth，已跳过 add-jwt）
   ```

   若有失败：
   ```text
   失败 1 个变更：
   - some-change：归档目录已存在
   ```

**护栏**
- 若因未安装同步 skill 而需内联合并，请保留其保障措施。仅当变更的 `.openspec.yaml` 声明 `retire_capabilities: true`、该 spec 没有其他撰写章节、且其路径解析到真实 specs 根目录之内时，才删除其最后一条需求被 delta 移除的 spec；否则在写入前停止。合并后，用相同的已选根目录标志运行 `openspec-cn validate --specs`，并将失败视为同步失败：停止并保持 `changeRoot` 原位不动
- 生命周期动作仅取自步骤 2 的归档输入读取，绝不取自 `openspec-cn lifecycle actions`
