---
"@studyzy/openspec-cn": patch
---

合入上游 OpenSpec 2.4.1 的全部变更，并完成汉化与测试适配：

- `openspec-cn config path`、`config list`、`config get` 改为轻量读取路径，启动更快：不再为读取配置而做校验与工具探测。
- `openspec-cn init --scope project` 会把选择写入项目配置，`openspec-cn update` 不再重复询问；已有项目跳过欢迎屏，直接进入工具选择。
- `openspec-cn init` / `update` 在丢弃用户编辑过的全局 skills 前会先询问，除非传入 `--force`；`--dry-run` 现在把全局 skills 的潜在改动单独报告出来。
- 路由 skill `/openspec` 新增 `references/project-config.md`：编辑 `openspec/config.yaml` 时引导 Agent 把共享约束放进 `context`、单制品说明放进 `rules`、apply/archive 的做法放进 `operations.*.guidance`，并说明何时才该保存为长期规则。
- 依赖升级：`skills` 1.9.1、`@inquirer/core` 12.1.2；CI 改为按变更分类并分片运行测试，避免重复校验；上游清理了大量冗余测试。
- 同步汉化新增的 CLI 文案、工作流模板、生成的 skills 与 `docs-lab` 文档，重算模板 parity 哈希、适配测试断言，并把版本号与上游对齐为 2.4.1。

本次无破坏性 API 变更。
