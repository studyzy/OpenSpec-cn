# OpenSpec Agent 契约

机器可读的 `openspec` CLI 接口，已对照 `src/` 校验（截止审计，2026-06-11）。下面每个结构都有对应的发出代码作为依据。

## 1. 通用约定

- **每次调用一个 JSON 文档。** 在 `--json` 模式下，stdout 恰好携带一个 JSON 文档（2 空格缩进美化输出）。人类可读文字、加载动画、store 横幅走 stderr。
- **Store 横幅。** 在人类模式下，选中 store 的根目录会在 stderr 打印 `Using OpenSpec root: <id> (<path>)`。JSON 模式下永不打印。
- **键名大小写取决于接口**（见已知不一致项）：store/doctor/context 载荷使用 `snake_case`；工作流载荷（`status`、`instructions`、`new change`、`validate`、`list`）使用 `camelCase`，但内嵌的 `root` 对象始终使用 `store_id`。
- **可选键省略而非为 null**，绝大多数载荷如此（例如 `root.store_id`、`member.path`）。例外情况会使用显式 `null`，在对应结构中特别标注（store doctor 的 `git.*`、失败载荷）。

## 2. 诊断信封

每个机器可读诊断共享同一个信封结构（`StoreDiagnostic`）：

```json
{
  "severity": "error" | "warning" | "info",
  "code": "snake_case_string",
  "message": "human sentence",
  "target": "dotted.surface (optional)",
  "fix": "one actionable sentence/command (optional)"
}
```

诊断出现在两个位置：**status 数组**（`status: StoreDiagnostic[]`，顶层每个条目）用于健康检查结果，**抛出的错误**在命令失败时被转换为单元素 `status` 数组。

所有需要解析根目录的命令（`list`、`show`、`validate`、`status`、`instructions`、`instructions apply`、`instructions archive`、`new change`、`archive`、`doctor`、`context`、`schemas`）都按同一套优先级解析出唯一一个 OpenSpec 根目录：

1. `--store <id>` → 该已注册 store 的根目录（`source: "store"`）。
2. 否则，取最近的含有 `openspec/` 的祖先目录：若为规划结构 → `source: "nearest"`（此时 `store:` 指针会被忽略，并在 stderr 输出警告）；若为仅含配置的目录且带有效 `store:` 指针 → 指向该 store，`source: "declared"`。
3. 没有最近根目录，但设置了全局 `defaultStore`（`openspec-cn config set defaultStore <id>`）→ 指向该 store，`source: "global_default"`；若该 id 已失效，则以底层 store 错误失败，并给出提示 `openspec-cn config unset defaultStore` 的 `fix`。
4. 没有最近根目录、没有默认值，但存在已注册的 stores → 报错 `no_root_with_registered_stores`。
5. 没有根目录、没有默认值、也没有 stores：命令可将 cwd 视为 `source: "implicit"`；而 `doctor`、`context`、`list` 以及批量 `validate` 则以 `no_openspec_root` 失败。`list` 为带有 `openspec/project.md` 的遗留项目保留隐式回退。

成功的 JSON 载荷通常会内嵌 root；而成功的 `schemas --json` 刻意保持为第 4.13 节记录的兼容性裸数组：

```json
"root": { "path": "/abs/path", "source": "store" | "declared" | "global_default" | "nearest" | "implicit", "store_id": "id (only when store-selected)" }
```

**根失败契约**：在 JSON 模式下，解析失败会在 stdout 打印 `{ ...commandNullShape, "status": [diagnostic] }` 并退出 1。

## 4. 命令 JSON 结构

### 4.1 `list --json`

`{ "changes": [ { "name", "completedTasks", "totalTasks", "lastModified", "status": "no-tasks"|"complete"|"in-progress", "nested"?: ["<area>/<name>", ...] } ], "warnings"?: [ { "code", "name", "nested", "message" } ], "root": RootOutput }` —— 注意这里的每个变更 `status` 是字符串枚举。`--specs`：`{ "specs": [ { "id", "requirementCount" } ], "root" }`。

`warnings`（为空时省略）报告 `changes/` 下不是变更的目录。目前唯一的 code 是 `nested_change_directory`：一个包裹变更目录的命名空间文件夹，OpenSpec 无法定位它，因为变更永远是 `changes/` 直接下级的一个目录。同一条目会在所列变更上附带 `nested`，此时该变更的 `status` 没有意义。不要把这样的条目当作变更；请转述该消息并保持这些目录不动。

### 4.2 `show <item> --json`

变更：`{ "id", "title", "deltaCount", "deltas": [...], "root" }`。Spec：`{ "id", "title", "overview", "requirementCount", "requirements": [...], "metadata": { "version", "format", "sourcePath"? }, "root" }`。spec 或变更 delta 的 `requirement`/`requirements` 中的需求为 `{ "name", "text", "scenarios": [ { "name", "rawText" } ] }`。需求的 `name` 是其标题去掉 `Requirement:` 并去掉结尾的 `#` 序列后的精确名称，归档时用它匹配 MODIFIED/REMOVED/RENAMED 条目。场景的 `name` 是其 4 级标题去掉 `Scenario:` 并去掉结尾的 `#` 序列后的名称，MODIFIED 场景丢失检查比较的就是该名称。

### 4.3 `validate --json`

`{ "items": [ { "id", "type": "change"|"spec", "valid", "issues": [ { "level", "path", "message", "line"?, "column"? } ], "durationMs" } ], "summary": { "totals": {items,passed,failed}, "byType": {...} }, "version": "1.0", "root" }`。任一 item 失败时退出 1。

### 4.4 `status --json`
`{ "changeName", "schemaName", "planningHome"?: { "kind", "root", "changesDir", "defaultSchema" }, "changeRoot", "artifactPaths": { "<id>": {outputPath, resolvedOutputPath, existingOutputPaths} }, "nextSteps": ["..."], "actionContext": { "mode": "repo-local", "sourceOfTruth": "repo", "planningArtifacts", "linkedContext", "allowedEditRoots", "requiresAffectedAreaSelection", "constraints" }, "isPlanningComplete", "isComplete", "applyRequires", "artifacts": [ {id, outputPath, status: "done"|"skipped"|"ready"|"blocked", requires, missingDeps?} ], "root" }`。对于选择了 store 的根目录，当当前路径上最近的项目是其 `store:` 指针指向该 store 的纯配置根目录时，`allowedEditRoots` 为 `[<声明项目>, <store>]`；否则（包括全局 `defaultStore`）为 `[<store>]`，并附带一条要求 agent 询问应编辑哪个仓库的约束。OpenSpec 不会把 store 的任务路由到各个仓库，因此声明项目就是当前项目，而非该变更涉及的每个仓库。`isPlanningComplete` 表示每个未被跳过的规划制品都已存在；被跳过的制品无需创建即视为已满足。它并不表示实现任务已完成。`isComplete` 作为兼容别名保留，取值相同。每个制品的 `requires` 是其直接依赖的 id（在任何状态下都存在，因此即使制品已 `done` 也能推算出传递依赖集合）；`missingDeps` 仅在 `blocked` 时出现。`artifacts` 数组按依赖顺序排列，当多个制品同时就绪时，以 schema 中 `artifacts:` 的声明顺序打破平局（绝不按字母序），因此第一个 `ready` 条目就是下一个该写的制品；`missingDeps` 也采用同样的顺序。`"skipped"` 标记的是这样一类制品：其 `generates` 路径位于 `specs/` 之下，且所在变更的 `.openspec.yaml` 声明了 `skip_specs: true`；它满足依赖关系，但不得被创建。没有活跃变更时：`{ "changes": [], "message", "root" }`，退出 0。

`--all` (batch, mutually exclusive with `--change` — combining them is an error with the `{ "changes": [], "root": null, "status": [d] }` null-shape): `{ "changes": [ <per-change status object, no per-change root>, ... ], "root" }`, sorted by change name. A change that fails to load contributes `{ "changeName", "status": [d] }` in place; the sweep continues, preserves the complete envelope, and exits 1 in both text and JSON modes. An invalid `--schema` fails the whole invocation with the null-shape, even when no changes exist.

### 4.5 `instructions <artifact> --json`
`{ "changeName", "artifactId", "schemaName", "changeDir", "planningHome"?, "outputPath", "resolvedOutputPath", "existingOutputPaths", "description", "instruction"?, "context"?, "rules"?, "references"?: ReferenceIndexEntry[], "skipped"?, "warning"?, "template", "dependencies": [{id,done,path,description,skipped?}], "unlocks", "root" }`。`unlocks` 列出本制品会使哪些制品变为就绪，按 schema 的声明顺序排列（与 `status` 推荐它们的顺序一致）。当变更声明了 `skip_specs: true` 且本制品被跳过时，会出现 `"skipped": true`（并带 `"warning"`）—— 此时不要创建它的文件。带 `skipped: true` 的依赖条目无需文件即视为已满足 —— 不要尝试读取其路径。

`{ "changeName", "artifactId", "schemaName", "changeDir", "planningHome"?, "outputPath", "resolvedOutputPath", "existingOutputPaths", "description", "instruction"?, "context"?, "rules"?, "references"?: ReferenceIndexEntry[], "template", "dependencies": [{id,done,path,description}], "unlocks", "root" }`。

`ReferenceIndexEntry`：`{ "store_id", "root"?, "specs"?: [{id,summary}], "fetch"?, "status": [] }` —— 已解析的条目携带 root/specs/fetch；未解析的条目携带 store_id + 警告状态。索引上限 50KB（`reference_index_truncated`）。

### 4.6 `instructions apply --json`
`{ "changeName", "changeDir", "schemaName", "contextFiles": { "<artifactId>": ["/abs", ...] }, "progress": {total,complete,remaining}, "trackingFiles": ["/abs", ...], "tasks": [{id,description,done,sourcePath,line}], "taskTrackingConfigured", "unavailableTrackingFiles"?: [{path,reason}], "state": "blocked"|"all_done"|"ready", "missingArtifacts"?, "missingPrerequisites"?, "warnings"?, "instruction", "references"?, "context"?, "operationGuidance"?, "root" }`。`trackingFiles` 是存放该变更被追踪任务的每个现存文件的绝对路径，各出现一次：在这些文件中读取并勾选任务。当 schema 不追踪任务（`taskTrackingConfigured: false`）或尚不存在被追踪文件时，它为空。无法读取的被追踪文件仍会列出，并在 `unavailableTrackingFiles` 中附上原因；`progress` 只统计可读取的文件。**`tasks` 已弃用**，将在下一个主版本移除（[#2487](https://github.com/Fission-AI/OpenSpec/issues/2487)）：任务改用 `trackingFiles`，计数改用 `progress`。在此之前它保持原样返回。`missingArtifacts` 是 apply 被阻塞的原因（schema 的 `apply.requires`）；`missingPrerequisites` 是 apply 能运行前仍需构建的全部内容，按构建顺序排列 —— 即那些 requires 的传递闭包，因此可能是更长的列表。`warnings` 列出变更本身的非阻塞问题 —— 目前是「已就绪可实现，但没有增量规范（delta specs）且没有 `skip_specs: true`」这一会被 `openspec validate` 拒绝的状态。两个可选根目录字段（`context`、`operationGuidance`）在每次调用时都会从选中的根目录读取。`context` 是提示词层面的必需输入，其中相关的项目事实、约定与约束必须被应用；`operationGuidance` 是建议性输入，仅当其条目适用且与内置工作流兼容时才遵循。两者都独立于 state、tasks、progress、上下文文件以及内置 instruction。

### 4.7 `instructions archive --json`
`{ "changeName", "context"?, "operationGuidance"?, "root" }`。要求在已解析的仓库/store 根目录中存在有效的 `--change`，并采用与 apply 相同的「必需上下文 / 建议性指引」语义。这是一个只读的运行时输入接口：它不返回静态的归档工作流，不检查或合并增量规范（delta specs），不写入主 specs，也不移动变更。

### 4.8 `new change <name> --json`

成功：`{ "change": { "id", "path", "metadataPath", "schema" }, "root" }`。失败：`{ "change": null, "status": [d] }`，退出 1。

### 4.9 `archive <name> --json`
成功：`{ "archive": { "change", "archivedAs": "YYYY-MM-DD-name", "path", "specsUpdated", "totals"?, "warnings"? }, "root" }`。失败：`{ "archive": null, "root"?, "status": [d] }`，退出 1。仅当至少写入或退役了一个 spec 文件时，`specsUpdated` 才为 true（若某项能力的最后一条需求被该变更移除，其 spec 会被删除，这需要变更的 `.openspec.yaml` 中设置 `retire_capabilities: true`；每次退役都会在 `warnings` 中列明，且仅当该 spec 位于调用方的检出目录中时才附带可直接粘贴的 Git 恢复命令）；已经同步过的变更归档时 totals 全为零，跳过项列在 `warnings` 中。JSON 模式严格非交互：每个提示点都会转化为一个 `archive_*` 代码。

- **`archive: null`**: the command failed. This is not a guarantee that files are unchanged.
- **`archive_retirement_cleanup_failed`**: the change was archived, but retirement backup verification or cleanup failed. A listed backup path may have changed or disappeared. The message can also report a staged source left by a failed fallback-copy cleanup. Inspect the current archive and all reported recovery paths before cleanup. Preserve any needed content. Retrying archive does not clean up these paths.
- **`archive_error`**: the fallback diagnostic does not identify whether files changed. Inspect the change, archive, and affected specs before retrying.

### 4.10 `doctor --json`
`{ "root": { "path", "source", "store_id"?, "healthy", "status": [] }, "store": { "id", "metadata": {present,valid,remote?}, "origin_url"?, "drift"?: {ahead,behind}, "status": [] } | null, "references": [...], "status": [] }`。`drift`（仅当 store 检出目录由 git 支撑且存在上游跟踪引用时才出现）是相对于最后一次 fetch 到的上游的领先/落后计数，而非实时远端。任何严重程度的健康检查结果都退出 0。失败载荷：`{ "root": null, "store": null, "references": [], "status": [d] }`，退出 1。

### 4.11 `context --json`

`{ "root": { "path", "source", "store_id"?, "role": "openspec_root" }, "members": [ { "role": "referenced_store", "id", "path"?, "remote"?, "fetch"?, "status": [] } ], "status": [] }`。AVAILABLE = 路径存在且 status 为空。`--code-workspace <path>` 写入 `{folders:[{name,path}]}`（仅含可用的被引用 store，带 `ref:` 前缀）；在 JSON 模式下写入操作先于打印执行，因此即使写入失败 stdout 也恰好持有一个文档。失败：`{ "root": null, "members": [], "status": [d] }`，退出 1。

### 4.12 `store ... --json`

setup/register：`{ "store": {id, root, metadata_path?}, "registry": {path, registered, already_registered}, "git": {is_repository, initialized, committed}, "created_files": [], "status": [] }`。unregister/remove：`{ "store", "registry": {path, removed}, "files": {deleted, deleted_path, left_on_disk}, "status": [] }`。list：`{ "stores": [{id, root}], "status": [] }`。doctor：`{ "stores": [ { id, root, metadata_path?, openspec_root: {...healthy, status}, metadata: {present, valid, id?, remote}, git: {is_repository, has_commits, has_uncommitted_changes, has_remote, origin_url}, status } ], "status": [] }`（`null` = 未知/未探测）。健康检查结果退出 0；失败退出 1 并返回对应的 null 结构。提示取消退出 130。

### 4.13 `schemas --json` / `templates --json`

`schemas`：成功时保持为裸数组 `[ {name, description, artifacts, source} ]`；它解析规范化的根目录选择优先级，并接受 `--store <id>`。根目录选择失败：`{ "schemas": [], "root": null, "status": [d] }`，退出 1。`templates`：键控对象 `{ "<artifactId>": {path, source} }`，仍基于 cwd，没有 root/status 键。

## 5. 退出码契约

| 情形 | 退出码 | Stdout |
|---|---|---|
| 成功，含健康检查结果（doctor/context/store doctor） | 0 | 对应的载荷 |
| `--json` 模式下的命令失败 | 1 | 一个带有 `status: [d]` 和该命令 null 结构的 JSON 文档 |
| `validate` 有失败项 | 1 | 完整报告 |
| 提示取消（store 组，人类模式） | 130 | 仅 stderr |

## 6. 诊断代码目录

### 解析

`no_openspec_root`, `no_root_with_registered_stores`, `no_registered_stores`, `unknown_store`, `store_identity_mismatch`, `unhealthy_store_root`, `store_path_not_supported`, `invalid_store_pointer`, `initiative_option_removed`, `areas_option_removed`；透传：`invalid_store_id`, `invalid_store_registry`, `invalid_store_metadata`。

### OpenSpec 根目录健康（错误，无修复建议）

`openspec_store_root_missing`, `openspec_store_root_not_directory`, `openspec_root_missing`, `openspec_root_not_directory`, `openspec_config_missing`, `openspec_config_not_file`, `openspec_specs_not_directory`, `openspec_changes_not_directory`, `openspec_archive_not_directory`。在 stores beta 期间，`openspec/specs/`、`openspec/changes/`、`openspec/changes/archive/` 在健康根目录中可缺失；只有当它们存在但不是目录时才是健康错误。

### Store 注册表/身份/状态

`invalid_store_id`, `invalid_store_registry`, `invalid_store_metadata`, `store_registry_busy`, `store_not_found`, `no_store_registry`, `store_registry_changed`, `store_metadata_missing`, `store_metadata_id_mismatch`, `store_metadata_invalid`, `store_id_conflict`, `store_path_conflict`, `store_already_registered`（info）。

### Store setup/register/remove

`store_setup_id_required`, `store_setup_path_required`, `store_setup_path_not_directory`, `store_setup_inside_git_repo`, `store_setup_non_empty_directory`, `store_setup_cancelled`, `store_path_required`, `store_path_missing`, `store_path_not_directory`, `store_root_pointer_declared`, `store_register_root_unhealthy`, `store_register_identity_confirmation_required`, `store_register_cancelled`, `store_remote_empty`, `store_remote_requires_hand_edit`, `store_remove_confirmation_required`, `store_remove_cancelled`, `store_remove_path_not_directory`, `store_remove_metadata_missing`, `store_remove_contains_registered_store`, `store_root_missing`（在 remove 中为 warning，在 doctor 中为 error）, `store_root_not_directory`。

### Store git
`store_git_init_failed`, `store_git_identity_missing`, `store_git_commit_failed`, `store_git_no_commits`（warning）, `store_clone_fragile_directories`（warning）, `store_remote_divergence`（info，doctor）, `store_checkout_drift`（info，doctor）。

`relationship_registry_unreadable`, `root_pointer_ignored`, `root_pointer_invalid`, `pointer_declarations_inert`。

### 归档（JSON 模式）

`archive_change_name_required`, `archive_change_not_found`, `archive_change_symlink`, `archive_validation_failed`, `archive_confirmation_required`, `archive_tasks_incomplete`, `archive_spec_update_failed`, `archive_spec_validation_failed`, `archive_target_exists`, `archive_error`。

### 上下文写入

`context_file_exists`、`context_output_dir_missing`。

### 归档（JSON 模式）
`archive_change_name_required`、`archive_change_not_found`、`archive_change_symlink`、`archive_validation_failed`、`archive_confirmation_required`、`archive_tasks_incomplete`、`archive_spec_update_failed`、`archive_spec_validation_failed`、`archive_target_exists`、`archive_retirement_cleanup_failed`、`archive_error`。

### 兜底

`doctor_failed`, `context_failed`, `store_error`, `change_error`, `archive_error`。

## 已知不一致项

由封顶审计记录；公开键的重命名属于延后到本版本之后的产品决策：

1. ~~在 `--json` 模式下，若干失败路径仅打印 stderr 而没有 JSON 文档。~~ 已在封顶测试轮次中修复：`show`/`validate` 对未知和歧义 item 会发出 `{status:[{code: unknown_item | ambiguous_item, ...}]}`；`status`/`instructions`/`list`/`show`/`validate` 中抛出的错误会经由 JSON 感知的失败辅助函数路由（命令的 null 结构 + `status`）；`store <unknown subcommand> --json` 发出 `{status:[{code: unknown_store_subcommand}]}`；`list` 在解析失败时会携带其 `{changes|specs: [], root: null}` null 结构。
2. `store_root_missing` 以两种严重程度发出（在 remove 中为 warning，在 store doctor 中为 error）—— 视上下文而定，如上所述。
3. snake_case（store 系列）与 camelCase（工作流系列）的键名大小写差异；`root.store_id` 处处都是 snake_case。
4. src 中存在四份并行的信封类型声明；归档诊断从不携带 `target`。
5. `list --json` 复用 `status` 键作为每个变更的字符串枚举。
6. 只有 `validate` 输出携带 `version` 字段。
7. `templates` 忽略根目录选择（基于 cwd，无 `--store`）。
8. 已废弃的名词形式（`change`/`spec` 子命令）发出不带 `root`/`status` 的非信封载荷。
