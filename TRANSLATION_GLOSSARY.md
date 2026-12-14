# OpenSpec-cn 翻译术语表

本文件为 `@studyzy/openspec-cn`(OpenSpec 简体中文汉化分支)的翻译对照表。
供 AI Agent 或人工在汉化本项目文档、界面文字、模板时使用,确保术语统一。

## 项目基本规则

- 项目 npm 名:`@studyzy/openspec-cn`;CLI 命令:`openspec-cn`(不是 `openspec`)。
- 目录名仍为 `openspec`(如 `openspec/specs/`、`openspec/changes/`)。
- 技能名保持 `openspec-XXX` 不变(不改成 `openspec-cn-XXX`)。
- **Schema** 作为特殊计算机词汇,不翻译,保持 `Schema` / `schema`。
- 代码中的注释不翻译(保持英文)。
- 界面文字、文档、模板需要汉化。

## 通用汉化原则

1. 所有界面说明文字、段落、列表项、表头/表格内容、标题 → 汉化为简体中文。
2. 以下**保持英文原样,不要翻译**:
   - 代码块内内容(``` 包裹)、YAML 内容、bash 命令、文件名、目录路径
   - CLI 命令名及参数(如 `openspec-cn init`、`/opsx:propose`、`proposal.md`、`schema.yaml`)
   - 专有名词(见下表"保持英文"列)
   - RFC 2119 关键词:`SHALL` / `MUST` / `SHOULD` / `MAY`
   - 内部代码标识符、JSON 字段名
3. 保持 Markdown 结构、标题层级、代码块、表格不变;只翻译文字,不改写技术含义。
4. 文档内相对链接路径保持不变,链接显示文字可汉化。

## 术语对照表

| 英文 | 简体中文 | 说明 |
|------|----------|------|
| OpenSpec | OpenSpec | 保持(项目/框架名) |
| openspec-cn | openspec-cn | 保持(汉化版 CLI/包名) |
| openspec (目录) | openspec | 保持(目录名) |
| schema / schemas | schema / schemas | 保持(Schema 计算机词汇不译) |
| spec / specs | spec / specs | 保持(文件名/制品名);概念语境可写"规范" |
| spec.md | spec.md | 保持(文件名) |
| proposal | proposal | 保持(制品名/文件名) |
| design | design | 保持(制品名/文件名) |
| tasks | tasks | 保持(制品名/文件名) |
| artifact | 制品 | 概念译"制品" |
| artifacts | 制品 | 概念译"制品" |
| change | 变更 | — |
| changes | 变更 | 目录 `changes/` 保持英文 |
| delta spec | 增量规范(delta spec) | 首次出现可注英文 |
| delta specs | 增量规范(delta specs) | — |
| store / stores | store / stores | 保持(专用名词) |
| CLI | CLI | 保持 |
| Agent Skills | Agent Skills | 保持 |
| slash command | 斜杠命令 | 命令本身(如 `/opsx:propose`)保持英文 |
| scenario | 场景 | — |
| requirement | 需求 | — |
| requirements | 需求 | — |
| workflow | 工作流 | — |
| archive | 归档 | 动词/名词 |
| verify | 验证 | — |
| validate | 校验 / 验证 | — |
| implementation | 实现 | — |
| source of truth | 事实来源 / 单一事实来源 | — |
| brownfield | 存量 / 既有代码库 | 语境:`brownfield-first` 译"存量优先" |
| greenfield | 全新 / 从零开始 | — |
| capability | 能力 | — |
| profile | profile | 保持(`core`/`custom` profile) |
| flag | 标志 | CLI 标志 |
| option | 选项 | CLI 选项 |
| configuration | 配置 | — |
| context | 上下文 / 语境 | — |
| requirement strength | 需求强度 | — |
| ADDED / MODIFIED / REMOVED Requirements | ADDED/MODIFIED/REMOVED Requirements | 保持(YAML 区块名) |
| GIVEN / WHEN / THEN | GIVEN / WHEN / THEN | 保持(场景格式关键词) |
| intent | 意图 | — |
| scope | 范围 / 范畴 | — |
| domain | 领域 | specs 的逻辑分组 |
| enabler | 促成因素 / 赋能者 | — |
| idempotency | 幂等性 | — |
| brownfield-first | 存量优先 | — |
| exploration | 探索 | — |
| delivery | 交付 / 交付方式 | — |
| scaffolding | 脚手架 | — |
| onboarding | 引导 / 入门 | — |
| source of truth | 事实来源 | — |
| monorepo | 单体仓库 | — |
| prompt | 提示 / 提示词 | — |
| feedback | 反馈 | — |
| telemetry | 遥测 | — |
| OPSX | OPSX | 保持(工作流名称) |
| reference | 引用 | store 相关概念 |
| workset | 工作集 | 个人本地文件夹组合 |
| root | 根目录 | — |
| initiative | 倡议 / initiative | beta 功能,保留英文 |
| context store | context store | 保持(beta 功能名) |
| workspace | workspace / 工作台 | beta 功能 |
| doctor | doctor | 保持(CLI 子命令) |
| lifecycle | 生命周期 | — |
| recipe | 配方 | 文档中的示例模式 |
| tradeoff | 权衡 | — |
| edge case | 边界情况 | — |
| happy path | 正常路径 | — |
| checklist | 清单 | — |
| dashboard | 仪表盘 | — |
| guardrail | 护栏 / 约束 | — |
| operation guidance | 操作指引 | `operations.*.guidance` 配置项 |
| advisory | 建议性 | 与"必需/强制"相对 |
| cloud coding agent | 云端编程 Agent | GitHub Copilot 相关 |
| opt-in | 主动选择启用 | — |
| vendor-neutral | 与厂商无关 | 共享 `.agents` 目标 |
| delivery mode | 交付模式 | 2.0 起已退役，文案中保留原文 `delivery` |
| skills-only | 仅 skills | 2.0 起唯一的安装方式 |
| shared skills | 共享 skills | 指 `.agents/skills/` 中的唯一副本 |
| skill link | skill 链接 | 工具自身文件夹中指向共享副本的符号链接/junction |
| router (skill) / `openspec` | 路由 skill | 2.2 起随每个 profile 安装的统一入口，不属于任何工作流集合 |
| `references/` (folder) | `references/` 文件夹 | skill 文件夹内存放补充细节的子目录，Agent 按需读取 |
| `.openspec-target` | （不译） | 记录项目中 OpenSpec 管理内容的清单文件 |
| retired tool | 退役工具 | 如 Amazon Q Developer，不再支持并清理其文件 |
| keep / kept | 保留 | 用户编辑过、OpenSpec 不会覆盖的文件 |
| own-files | own-files | `.openspec-target` 中的标记，保持原文 |
| upgrade to 2.0 | 升级到 2.0 | 文档标题 |
| Not generated | 不生成 | 工具表格中的命令路径单元格 |
| shadowing (on PATH) | 遮蔽 | PATH 上存在更早的副本 |
| version manager | 版本管理器 | nvm / fnm / asdf / volta |
| shim | shim | 保持(版本管理器概念) |
| envelope | 信封 | 诊断载荷结构 |
| payload | 载荷 | — |
| precedence | 优先级 | 根目录解析顺序 |
| snapshot | 快照 | — |
| drift | 漂移 / 领先落后计数 | store git 状态 |
| retire / retirement | 退役 | 能力的 spec 被删除 |
| ledger | 台账 | 红/绿测试状态记录 |
| gate | 门禁 | 流程卡点 |
| runbook | 运行手册 | — |
| reconcile | 协调处理 | 新旧 skill 文件的对齐 |
| affected area | 受影响领域 | workspace-planning schema 用语 |
| allowed edit root | 允许编辑的根目录 | workspace-planning schema 用语 |
| behavior contract | 行为契约 | spec 的定义性说法 |
| entry criteria | 准入条件 | — |
| handoff | 交接 | 领域之间的工作交接 |
| diff | diff / 差异 | `show --diff` 的逐需求对比功能；命令名保留英文 |
| rollback | 回滚 | schema fork/init 的事务回滚 |
| fork | fork | 保持（schema 复制功能，如 `schema fork`） |
| placeholder | 占位符 | archive 为新建能力写入的 `## Purpose` 占位文本 |
| diagram | 图 / 图示 | ASCII 图；`ASCII diagram` 译"ASCII 图" |
| write-capable action | 可写入操作 | explore 模板中需确认才能执行的操作 |
| confirmation | 确认 | 写文件前的用户确认 |
| batch | 批处理 | `status --all` / `validate --all` 的批量模式 |
| glob (pattern) | glob | 保持（如 `specs/**/*.md`）；`brace expansion` 译"花括号展开" |
| symlink | 符号链接 | 文件/目录链接 |
| containment | 路径边界约束 | 路径必须落在允许目录内 |
| spinner | 加载指示器 | CLI 的旋转提示符号；`ora` 文本 |
| NUL byte | NUL 字节 | 路径中的 `\0` |
| stack overflow | 栈溢出 | — |
| out-of-memory | 内存耗尽 | — |
| `--global` | 保持英文（CLI 标志） | 2.1 机器级安装 skills |
| `--scope project` / `--scope global` | 保持英文（CLI 标志） | 2.1 指定 skills 安装在项目还是本机 |
| `skillsScope: project` | 保持英文（YAML 配置） | 2.4.1 起 `init --scope project` 写入项目配置的选择，供 `update` 记忆 |
| `skills: global` / `skills: project` | 保持英文（YAML 配置） | `openspec/config.yaml` 中的配置值 |
| machine-wide skills / global skills | 机器级 skills / 全局 skills | 装在本机、所有项目共用的一份 skills |
| project skills | 项目 skills | 提交在仓库里的那份 skills |
| home skills folder | 主目录 skills 文件夹 | 各工具在用户主目录下读取 skills 的目录 |
| skills 安装器（`skills` 包） | skills 安装器 | 2.1 起依赖的 Vercel skills CLI，负责安装与链接 |
| release tag | release 标签 | 发布版本对应的 Git tag |
| preset / presets | 预设 | 2.4 起可跨项目复用的一套配置；`presets:`、`preset` 字段与 `openspec-cn preset` 命令名保持英文 |
| preset collection | 预设集合 | 存放多个预设的 git 仓库或本地文件夹 |
| checkout | 检出 | store 的某份 Git 工作副本；`store bind` / `unbind` 管理的是绑定 |
| dedicated checkout | 独立检出 | `checkout: dedicated`，worktree 与克隆各用一份；`shared` 为默认值 |
| binding | 绑定 | 项目与其 store 检出之间的记录，存放在 `openspec/.local/store-checkout.yaml` |
| recovery | recovery | 保持（诊断字段 `recovery: agent` / `recovery: user`，决定由 Agent 执行 `fix` 还是停下） |
| asks | asks | 保持（`update --dry-run --json` 的字段，报告是否会有交互式提问） |

## 锚点链接处理约定

翻译标题会让指向该标题的英文锚点(如 `supported-tools.md#how-to-invoke`)失效,
而引用方往往是**其他**文件。约定做法:在译后标题上方插入一行 HTML 锚点,保留原英文 id:

```markdown
<a id="how-to-invoke"></a>

## 如何调用
```

这样既完成汉化,又不破坏任何站内链接,且改动只落在被引用的文件内。
翻译任一文件后,请用下面的命令自查全仓库指向它的锚点是否仍然有效:

```bash
grep -rhoP '(docs/)?<文件名>\.md#[a-z0-9-]+' docs/ *.md | sort -u
```

已按此方式处理的文件:`docs/supported-tools.md`、`docs/installation.md`、`docs/customization.md`。

> 已知遗留问题:`docs/faq.md` 引用的 `troubleshooting.md#commands-dont-show-up` 已失效
> (该标题已被译为「## 命令不显示」),需由负责 `troubleshooting.md` 的人补上锚点。

## 特殊文件注意事项

- `docs/multi-language.md`:多语言配置指南,其中各语言示例(葡萄牙语、西班牙语、日语、法语、德语等)的 YAML `context` 块内容**保留原文**,不翻译;只汉化说明性文字。
- `docs/glossary.md`:术语表,左侧术语列保持英文,右侧定义列汉化。
- 测试相关:`EXPECTED_FUNCTION_HASHES` 与 `EXPECTED_GENERATED_SKILL_CONTENT_HASHES` 因汉化改变,相关 UT 需在所有汉化完成后重算 Hash 修复(见 CODEBUDDY.md 注意项)。
- `schemas/**/templates/*.md`:以下标记由硬编码正则匹配,**绝对不可翻译**,否则功能静默失效:
  - `### Requirement:`(`src/core/parsers/spec-structure.ts`)
  - `#### Scenario:`(`src/core/parsers/requirement-blocks.ts`)
  - `## ADDED/MODIFIED/REMOVED/RENAMED Requirements`(虽有中文别名,但项目内到处引用英文名,统一保持英文)
  - `## Purpose`:`src/core/specs-apply.ts` 中 `/^##\s+Purpose\s*$/i` **没有**中文别名,译成中文会导致归档时 Purpose 无法沿用到主 spec。
  - `## Why` / `## What Changes`:parser 有中文别名,但 validator 报错文案引用英文名,保持英文更一致。
  - delta spec 开头的 **frontmatter 块**(`---` 包围的 YAML):块内容原样保留,不翻译;归档时它留在变更里,不会被并入主 spec。
  - 归档目标名中的 `YYYY-MM-DD-` 日期前缀:保持原样,绝不叠加第二个日期。

## 包管理器与安装来源

- 包管理器名(`npm`、`pnpm`、`yarn`、`bun`、`volta`、`Homebrew`、`Nix`)与它们各自的命令(`brew upgrade openspec-cn` 等)保持原样,不翻译也不改写。
- 本仓库身份统一为 `@studyzy/openspec-cn`(npm 包)、`openspec-cn`(命令与独立二进制)、`studyzy/OpenSpec-cn`(仓库、`npx skills add` 与 skills 锁文件来源)。上游名 `@fission-ai/openspec`、`Fission-AI/OpenSpec` 不得出现在本仓库的源码、测试与文档中。
- `skills-lock.json` 与 `~/.agents/.skill-lock.json` 是 `skills` 包的文件名,保持英文。

## 翻译风格

- 简洁、准确,技术文档语气,不口语化、不添加原意没有的内容。
- 优先使用动词+宾语的短句(如"创建变更"、"合并增量规范")。
- 同一术语全项目统一,以上表为准。
