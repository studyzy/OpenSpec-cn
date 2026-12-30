# 社区

> 发现由 OpenSpec 社区构建的工作流与工具。

这些 schemas 与项目均由各自独立维护，收录不代表 OpenSpec 官方背书。安装与支持请查看各项目的仓库。

<a id="custom-schema-examples"></a>

## 自定义 schema 示例

试用某个 schema 时，请遵循其仓库中的安装说明。参见 [Schemas](../customize/schemas.md) 了解如何创建并分享自己的 schema。

| Schema | 增加的能力 |
|---|---|
| [intent-driven](https://github.com/intent-driven-dev/openspec-schemas/tree/main/openspec/schemas/intent-driven) | 捕获变更意图，并把架构决策记录为 ADR。 |
| [nanopm](https://github.com/nmrtn/nanopm/tree/main/openspec-schema) | 把产品审计、战略与 PRD 输入 OpenSpec 的 proposal、design 和 tasks。 |
| [epic-driven](https://github.com/IvanFeric/openspec-epic-driven/tree/main/openspec/schemas/epic-driven) | 把 epic 拆分为子故事，并跟踪它们的进展。 |
| [superpowers-bridge](https://github.com/JiangWay/openspec-schemas/tree/main/superpowers-bridge) | 把 OpenSpec 的规划制品连接到 Superpowers 执行技能。 |
| [anvil](https://github.com/jikkujoyce/openspec-schemas/tree/main/schemas/anvil) | 加入对抗式评审，把 spec 场景映射到测试，并跟踪测试是否通过。 |
| [egm](https://github.com/lutfi-zain/openspec-schema-egm) | 在实现前进行多轮对抗式评审。 |
| [e2e-runbooks](https://github.com/Lukk17/openspec-schemas/tree/master/openspec/schemas/e2e-runbooks) | 定义可重复的端到端测试运行手册，并记录每次运行。 |
| [ml-research](https://github.com/idealo/openspec-schemas/tree/main/openspec/schemas/ml-research) | 围绕评估标准与记录下来的发现组织机器学习实验。 |
| [secure-by-design](https://github.com/imsatinath/openspec-secure-by-design/tree/main/secure-by-design) | 扩展默认工作流，加入威胁建模、安全规划，以及按每个变更的风险进行的漏洞检查。 |
| [code-migration](https://github.com/ryukirin/openspec-code-migration/tree/main/skills/migration-setup/schema/code-migration) | 在保留既有行为的前提下，帮助把遗留系统迁移到新的语言或技术栈。 |
| [specwright](https://github.com/sh1ny/specwright/tree/main/schemas/specwright) | 按变更的复杂度调整设计与评审的深度，并把测试映射到需求。 |
| [ks-gated](https://github.com/MiLoe255/ks-kompass/tree/main/schemas/ks-gated) | 要求在任务前按关键程度与 AI 委派级别对每个变更分级，并让 Agent 在实现前请人确认。 |
| [spec-driven-with-beads](https://github.com/mehmood-baryalai/openspec-schemas/tree/main/openspec/schemas/spec-driven-with-beads) | 用 Beads（`bd`）追踪任务并按依赖顺序推进，在变更关闭前检查 spec 场景，并为后续会话保存经验。 |

## 社区项目

| 项目 | 提供什么 |
|---|---|
| [OpenSpec Workbench](https://github.com/VeryComplexAndLongName/OpenSpec-UI) | 桌面与 Web 界面，用于运行并监督处理 OpenSpec 变更的 Agent。 |
| [openspec-guard](https://github.com/guillaume-flambard/spec-guard) | CLI 与 GitHub Action，报告哪些 OpenSpec 场景已被 Vitest 或 Jest 测试覆盖。 |
| [rightcommit](https://github.com/rightcommit/rightcommit/blob/main/ADD-OPENSPEC.md) | 在自托管工具中用 Claude Code、Codex 或 Pi 运行 OpenSpec 工作流，可选地评审 proposal。 |
| [opsx-board](https://github.com/uzi0espil/opsx-board) | Claude Code 仪表盘，跟踪变更进度、token 用量、pull request 与下一步。 |
| [SpecTater](https://github.com/morhaf-ko/spectater) | 在浏览器中评审 OpenSpec 制品，并直接把反馈发给你的编程 Agent。 |
| [herdr-openspec](https://github.com/optioni/herdr-openspec) | 终端仪表盘，与你的 Agent 并排浏览 OpenSpec 变更、制品与任务进度。 |
| [openspec-steward](https://github.com/codecicada/openspec-steward) | Claude Code 插件，自动执行变更工作流，并用 CI 检测缺失的场景与 spec 漂移。 |
| [living-architecture](https://github.com/MotleyAI/living-architecture) | Claude Code 插件与 CLI，用 OpenSpec 规划变更，并对照 LikeC4 架构模型检查代码。 |
| [spec-ctx](https://github.com/sonqh/spec-ctx) | CLI，为需求与场景分配稳定 ID，并把每个任务相关的 specs 交给 Agent。 |
| [harness-sample](https://github.com/ccalabro/harness-sample) | Python 示例项目，演示多个 Agent 如何协作，同时把 spec 审批留给人。 |

## 提交 schema 或项目

用 OpenSpec 做了点什么？欢迎让我们看到。

要被收录，你的 schema 或项目必须有公开仓库、开源许可证，以及说明清楚的 OpenSpec 用法。它必须能在不依赖专有托管服务的情况下工作；提供可选的托管服务是可以的。

[提交 issue](https://github.com/studyzy/OpenSpec-cn/issues/new/choose)，附上名称、仓库链接、许可证，以及一句话说明用户能用它做什么。请保持客观，避免宣传性表述、推荐链接和跟踪链接。

更新或移除条目也走同样的流程。
