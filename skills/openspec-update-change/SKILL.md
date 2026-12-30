---
name: openspec-update-change
description: 修订 OpenSpec 变更的现有规划制品并保持它们之间的一致。当用户想修订变更的计划、将新决定纳入其中，或在编辑后调和其制品时使用。也在用户说 "openspec update change" 或 "opsx update" 时使用。若用户指的是 openspec update CLI 命令（刷新生成的文件），请改为运行该命令。绝不要编辑代码。
allowed-tools: Bash(openspec-cn:*)
license: MIT
compatibility: 需要 openspec-cn CLI。
metadata:
  author: openspec
  version: "1.0"
  references: "5e1aa01b4809"
---

修订变更的现有规划制品并保持它们之间一致。绝不要编辑代码。

**存储选择：** 若用户指定了一个 store（注册在本机上的独立 OpenSpec 仓库）或工作位于某个 store 中，运行 `openspec-cn store list --json` 找到其 id。此后在每条读写 spec 或变更的命令上追加 `--store <id>`，包括引用文件中的命令。

**项目检查：** 在创建变更或写入制品文件之前，确认项目有 OpenSpec 根目录：运行 `openspec-cn list --json`，即使命令以非零状态退出也要读取 JSON。若 `root` 是对象，继续。若 `root` 是 `null`，或某条命令返回带 `recovery` 字段的 JSON 错误，读 `references/project-recovery.md` 并在运行其它任何命令前遵循它。

仅修订已存在的制品。若某个制品缺失，指出它并用 `openspec-cn status --change "<name>" --json` 展示下一个 `ready` 制品。

**步骤**

1. **选择变更**

   若提供了名称，使用它。否则：
   - 从对话上下文推断（若用户提到了某个变更）
   - 若仅有一个活跃变更则自动选择
   - 若存在歧义，运行 `openspec-cn list --json` 获取可用变更并让用户选择

   始终宣告："使用变更：<name>"，以及如何覆盖（例如 `openspec-update-change <other>`）。

2. **获取变更的制品**
   ```bash
   openspec-cn status --change "<name>" --json
   ```
   使用响应中的 `planningHome`、`changeRoot`、`artifactPaths` 和 `actionContext`，而非假设仓库本地路径。

   制品 ID 和路径来自活动 schema — 不要假设它们，且不要基于硬编码的制品名称分支。自定义 schema 必须能不加修改地工作。

   要编辑的文件是 `artifactPaths.<id>.existingOutputPaths` — 磁盘上存在的具体文件，已对 glob 制品（例如 `specs/**/*.md`）进行 glob 展开，外加部分填充的 glob 制品（第 4 步）下允许的、已确认的具体路径。不要写入 `resolvedOutputPath`：对于 glob 制品，它仍是 glob 模式，而非真实文件。

3. **理解请求**
   - 若用户仅说了 "update" / "make this coherent"，将其视为一致性审查：读取现有制品并相互检查矛盾、缺口和重复。

4. **读取并调和**
   - 在对话中起草请求的编辑，而非在文件中。明确它究竟改变了什么；步骤 5 负责所有写入。然后对照起草的编辑检查每个其他现有制品 — 在任何方向上：对后续制品的编辑可能需要修订前面的制品，而不仅仅是反过来。
   - 对已存在的文件（`existingOutputPaths`）提出修订。若制品没有现有输出文件且状态为 `ready` 或 `blocked`，指出它并展示如何用 `openspec-cn instructions "<artifact-id>" --change "<name>" --json` 创建下一个 `ready` 制品。保持 `skipped` 制品不动；不要把它们当作缺失，也不要把它们推迟到 continue 工作流。
   - 若调和发现一个 `existingOutputPaths` 非空的 glob 制品缺少文件（例如 `specs/**/*.md` 下的新 spec 文件），阅读 `references/new-glob-file.md` 并遵循它。
   - 若变更已一致，说明情况且不提议修订。

5. **确认并应用，一次一个制品**
   - 展示每个提议的修订及其原因 — 包括步骤 4 中起草的请求编辑。仅在用户确认后写入。
   - 当需要重大重写时，先获取该制品的规则和模板：
     ```bash
     openspec-cn instructions "<artifact-id>" --change "<name>" --json
     ```

6. **指出下一步（仅供参考 - 绝不要执行）**
   - 变更已实现（任务已勾选 / 已 apply） -> 代码可能不再匹配修订后的计划；告诉用户哪些实现任务需要重新审视。
   - 一切完成且已实现 -> 审查已完成的工作，然后询问是否归档此变更

**护栏**
- 仅规划制品 — 绝不要编辑实现代码。若修订后的计划暗示代码更改，在修订计划后停止，并指出它要求的任何代码更改。
- 若请求更改的是变更的*意图*而非细化，请求一个不同的未使用名称，并建议改用 `openspec-cn new change "<new-change-name>"`。
