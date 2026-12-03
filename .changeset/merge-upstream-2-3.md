---
"@studyzy/openspec-cn": minor
---

合入上游 OpenSpec 2.3.0 的全部变更，并完成汉化与测试适配：

- 新增**生命周期动作（lifecycle actions）**：在 `openspec/config.yaml` 的 `lifecycle:` 下声明命名的 Agent 指令，并用 `suggest` 或 `auto` 模式挂到工作流钩子（`change.create.before`、`change.create.completed`、`change.apply.before`、`change.apply.completed`、`change.archive.before`、`change.archive.completed`，或自定义 `custom.*` 钩子）。OpenSpec 只负责解析哪些动作适用，具体执行由 Agent 完成。新增 `openspec-cn lifecycle actions`（可加 `--at <hook>`、`--json`）查看已配置动作；`openspec-cn instructions create|apply|archive --json` 现在会在可选的 `lifecycle` 字段中返回匹配动作；`openspec-cn validate --all` 会校验 `lifecycle:` 块。未配置 `lifecycle:` 的项目行为不变，配置有误也不会阻塞其它命令。
- 各工作流 skill 增加生命周期检查点：apply 在改代码前处理 `change.apply.before`、实现完成时处理 `change.apply.completed`（verify 忽略）；propose/new 在创建变更前、归档/批量归档在同步 specs 与移动变更前处理对应的 before/completed 动作。继续已有变更会跳过创建类钩子；取消单个归档会跳过它的 before 动作。Onboard 在实施阶段跟随 Apply。
- 路由 skill `/openspec` 不再用 CLI 兜底替代缺失的 skill：现在会告诉你该安装哪个 skill（`openspec-cn config profile` 后 `openspec-cn update`）。多步请求按顺序执行，遇到第一个缺失的 skill 即停止，已完成的步骤保留；Onboard 改用与常规变更相同的归档工作流。
- `openspec-cn update` 在自带 skills 的项目内运行时不再改动全局 skills；要更新全局 skills 请在该项目之外运行。更新 skill 不再推荐用 `openspec-cn archive` 代替归档工作流，CLI 的确定性 spec 合并进入维护模式。
- `openspec-cn instructions create` 现在会在找不到 OpenSpec 根目录时明确报告，而不再隐式解析一个根目录；propose/new 改为通过它读取项目上下文，而不再直接读 `config.yaml`。
- 依赖调整：`cross-spawn` 升至 7.1.2（修复 Windows 命令注入公告 GHSA-ghv9-86vm-4v8m），`skills` 升至 1.9.0，并新增 `tar@<8.0.2` 覆盖以规避 node-tar 公告。`pnpm-workspace.yaml` 保留本仓库原有的 `auditConfig` 例外。
- 文档新增社区页面（`docs-lab/community/index.md`），并同步 Nix 安装/升级/卸载命令与 `nix profile add` 写法。
- 同步汉化新增的 CLI 文案、工作流模板、生成的 skills 与 `docs-lab` 文档，重算模板 parity 哈希、适配测试断言，并把版本号与上游对齐为 2.3.0。

**行为变化（需注意）**：路由 skill 缺失目标 skill 时不再自动改用 CLI 完成该步；`openspec-cn instructions create` 不再隐式解析根目录；项目内 `openspec-cn update` 不再刷新全局 skills。本次无破坏性 API 变更。
