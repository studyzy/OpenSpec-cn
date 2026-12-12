---
"@studyzy/openspec-cn": minor
---

合入上游 OpenSpec 2.4.0 的全部变更，并完成汉化与测试适配：

- 新增**预设（presets）**：把一套 OpenSpec 配置（schema、context、rules、操作指引与生命周期动作）打包成可在多个项目复用的预设。`openspec-cn preset add` 从 git 仓库或本地文件夹链接预设，`openspec-cn preset update` 把链接移到仓库最新提交，`openspec-cn preset extract` 把当前项目的配置抽成预设。链接写在 `openspec/config.yaml` 的 `presets:`，变更可通过 `.openspec.yaml` 的 `preset` 字段指定所用的预设；`openspec-cn instructions`、`openspec-cn lifecycle actions`、`openspec-cn validate --all`、`openspec-cn status` 等命令会解析并注入预设内容，下载集合失败时给出可执行的修复建议。
- 新增**独立 store 检出（dedicated checkouts）**：在 store 配置里写 `checkout: dedicated` 后，worktree 与克隆可以各用一份 store 检出，便于多个 Agent 并行工作而不互相覆盖规划文件。`openspec-cn store bind` / `openspec-cn store unbind` 可手动管理绑定；在已绑定该 store 的检出内运行 `--store <id>` 时直接使用该检出。共享检出仍是默认值。
- `openspec-cn update --dry-run --json` 新增 `asks` 字段，报告交互式更新是否会提问，脚本可据此只对需要提问的项目开终端；`--force` 时恒为 `false`，且不含 CLI 升级提示。
- 路由 skill `/openspec` 的项目根目录检查改为统一 guard：常规帮助/安装/排障不要求根目录，项目相关请求先检查根目录；声明了缺失或配置有误的 store 时现在会明确报错并给出修复方式，不再静默跳过 OpenSpec。CLI 的 `recovery` 字段决定由 Agent 执行 `fix` 还是停下告知用户。
- 同步汉化新增的 CLI 文案、工作流模板、生成的 skills 与 `docs-lab` 文档（含预设指南、生命周期动作指南与 CLI 参考新增章节），重算模板 parity 哈希、适配测试断言，并把版本号与上游对齐为 2.4.0。

**行为变化（需注意）**：链接预设前需先把所有项目升级到 2.4.0，旧版 CLI 会无警告地忽略 `presets:` 链接；`checkout: dedicated` 配置同样不被旧版 CLI 支持。本次无破坏性 API 变更。
