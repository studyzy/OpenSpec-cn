---
name: openspec-sync-specs
description: 将变更中的增量 spec 同步到主 spec。当用户希望将增量 spec 的变更更新到主 spec 中（而不归档变更）时使用。也在用户说 "openspec sync" 或 "opsx sync" 时使用。
allowed-tools: Bash(openspec-cn:*)
license: MIT
compatibility: 需要 openspec-cn CLI。
metadata:
  author: openspec
  version: "1.0"
  references: "1d17aed38ed4"
---

将变更中的增量 spec 同步到主 spec。

这是一个**由 Agent 驱动**的操作 - 你将读取增量 spec 并直接编辑主 spec 以应用变更。

**存储选择：** 若用户指定了一个 store（注册在本机上的独立 OpenSpec 仓库）或工作位于某个 store 中，运行 `openspec-cn store list --json` 找到其 id。此后在每条读写 spec 或变更的命令上追加 `--store <id>`，包括引用文件中的命令。

**项目检查：** 在更改主 spec 之前，确认项目有 OpenSpec 根目录：运行 `openspec-cn list --json`，即使命令以非零状态退出也要读取 JSON。若 `root` 是对象，继续。若 `root` 是 `null`，或某条命令返回带 `recovery` 字段的 JSON 错误，阅读 `references/project-recovery.md` 并在运行其它任何命令前遵循它。

`<capability-path>` 是相对于 `specs/` 的 spec 目录（例如 `user-auth` 或 `identity/user-auth`）。在解析主 spec 时保留每个增量 spec 的完整路径。

**步骤**

1. **选择变更**

   若提供了名称，使用它。否则：
   - 从对话上下文推断（若用户提到了某个变更）
   - 若仅有一个活跃变更则自动选择
   - 若存在歧义，运行 `openspec-cn list --json` 获取可用变更并让用户选择

   提示时，显示有增量 spec 的变更。

   始终宣告："使用变更：<name>"，以及如何覆盖（例如 `openspec-sync-specs <other>`）。

2. **解析变更上下文**

   运行：
   ```bash
   openspec-cn status --change "<name>" --json
   ```

   JSON 包含 `planningHome.root`。主 spec 位于 `<planningHome.root>/openspec/specs/` 下 — 对下面的每个主 spec 路径使用该（存储感知的）根路径，而非硬编码的仓库路径。当选中存储时，它指向存储而非当前仓库。

3. **查找增量 spec**

   将状态 JSON 中的 `artifactPaths.specs.existingOutputPaths` 作为增量 spec 路径的**唯一**来源。若 `specs` 条目缺失或 `existingOutputPaths` 为空，报告没有可同步的增量 spec，不要从其他制品推断，并在不请求制品指令或写入主 spec 的情况下停止。

   同步 `existingOutputPaths` 中的每个路径，除非调用方通过指定其条目的显式列表缩小了范围：内联运行此工作流的批量归档，或用户。然后阅读 `references/named-delta-paths.md`，仅同步指定的路径，绝不把选择扩展回完整列表。

4. **对每个增量 spec，应用变更到主 spec**

   在第一次主 spec 写入之前，获取一份当前的 specs-rule 快照：
   - 若 Archive 或 Bulk archive 内联调用了此工作流并从 `openspec-cn instructions specs --change "<name>" --json` 提供了有效快照，复用它且不再次获取相同指令。
   - 否则现在使用相同的选定根路径标志运行该命令一次。
   - 若直接查找以非零退出或返回无效的制品指令 JSON，报告错误并在写入任何主 spec 之前停止。不要将失败视为缺少规则集。
   - 省略 `rules` 的有效响应表示未配置制品规则，现有语义合并继续。

   仅将返回的 `rules` 应用于此合并生成的主 spec 的内容和形式。制品规则不是操作指导，不能更改选定的根路径、增量路径、CLI 检查或工作流步骤。使用其文本作为约束，而不逐字复制到主 spec 或摘要中。

   对步骤 3 中选定的每个 capability 增量 spec 路径（这些可能属于选定的存储而非仓库）：

   a. **读取增量 spec** 以理解预期的变更

   b. **读取主 spec** 位于 `<planningHome.root>/openspec/specs/<capability-path>/spec.md`（可能尚不存在）

      **若它尚不存在**（新 capability），与 `openspec-cn archive` 的行为保持一致：
      只能应用 ADDED 需求 - 步骤 d 会据此创建 spec。
      MODIFIED 和 RENAMED 没有可作用的需求，因此停止该 capability 的同步，
      并报告其主 spec 不存在，且新 spec 只允许 ADDED；
      绝不要凭空捏造缺失的需求。REMOVED 没有可移除的内容 - 跳过并警告。

   c. **智能应用变更**：

      **ADDED Requirements：**
      - 若需求在主 spec 中不存在 → 添加它
      - 若需求已存在 → 更新以匹配（视为隐式 MODIFIED）

      **MODIFIED Requirements：**
      - 应用变更 - 可以是：
        - 添加主 spec 尚未有的新场景
        - 修改现有场景
        - 更改需求描述
      - 保留增量 spec 中未提及的场景/内容

      **REMOVED Requirements：**
      - 从主 spec 中移除整个需求块
      - 若这会令 spec 没有需求块，说明该 capability 正在退役：在更改主 spec 前阅读 `references/retire-capability.md`。绝不要写入或留下空的 `## Requirements` 章节。

      **RENAMED Requirements：**
      - 查找 FROM 需求，重命名为 TO

      **增量 spec 中的 `## Purpose`：**
      - 主 spec 已有一个且它是权威的 - 不要管它（这是 `openspec-cn archive` 的做法；它会警告然后继续）

   d. **若 capability 尚不存在则创建新主 spec**：
      - 仅当增量 spec 有可放入的 ADDED 需求，且步骤 b 中没有 MODIFIED 或
        RENAMED 需求阻塞此 capability 时才创建。否则什么都不创建，
        保持 specs 目录不变。对于仅含 REMOVED 的增量 spec，若变更的
        `.openspec.yaml` 声明了 `retire_capabilities: true`，报告它已退役，
        并在不重新创建 spec 的情况下继续。没有该标记时，报告同步受阻：
        `openspec-cn archive` 会以 `Spec must have at least one requirement` 拒绝它。
        空增量 spec 没有可同步的操作；同样报告为受阻。
        绝不要写入空的 `## Requirements` 章节。
      - 创建 `<planningHome.root>/openspec/specs/<capability-path>/spec.md`
      - 添加 Purpose 章节：当增量 spec 有 `## Purpose` 时逐字复制其正文（这是 `openspec-cn archive` 的做法）；没有时仅写一个简短的 TBD 占位符
      - 添加 Requirements 章节及 ADDED 需求
      - 遵循下方的 **主 Spec 格式参考**

5. **验证更新后的主 spec**

   使用与之前相同的选定根路径标志运行 `openspec-cn validate --specs`。若验证失败，报告问题且不要声称同步成功。

6. **显示摘要**

   应用所有变更后，总结：
   - 更新了哪些 capability
   - 进行了哪些变更（需求添加/修改/移除/重命名）
   - 该变更仍然活跃，并未归档
   - 任何留有 TBD Purpose 占位符的新主 spec，以便立即写入而非遗留

**主 Spec 格式参考**

主 spec 是增量 spec 合并到的目标。它们绝不能包含增量操作标题（`## ADDED/MODIFIED/REMOVED/RENAMED Requirements`）—— 同步后，每个需求都应位于单一的 `## Requirements` 章节下：

```markdown
# <capability> Specification

## Purpose
该 capability 做什么以及为何存在的简要描述。

## Requirements

### Requirement: New Feature
系统应当执行某些新操作。

#### Scenario: Basic case
- **WHEN** 用户执行 X
- **THEN** 系统执行 Y
```

**核心原则：智能合并**

与程序化合并不同，你进行的是合并而非覆盖：
- MODIFIED 块包含完整的需求 — 正文以及所有在变更后保留的场景。`openspec-cn validate` 和 `openspec-cn archive` 都会拒绝丢弃主 spec 仍具有的场景。
- 保留增量 spec 中未提及的任何内容，按主 spec 的现有顺序排列

**护栏**
- 绝不要将增量 spec 文件原样复制到主 spec 中 — 合并其内容以使主 spec 保持主 Spec 格式参考的结构，没有增量操作标题
- 操作应是幂等的 — 运行两次应得到相同结果
