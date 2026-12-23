---
"@studyzy/openspec-cn": patch
---

合入上游 OpenSpec 2.4.2 的全部变更，并完成汉化与测试适配：

- `openspec-explore` skill 缩短到原来的一半左右（约 1400 词，原来约 3300 词）：删去重复的思考建议、示例对话与冗余护栏，保留 store、自定义 schema 与 Create 生命周期动作的规则。升级后请运行 `openspec-cn update` 刷新已安装的 skills，否则仍会使用旧的长版。
- 创建变更的详细步骤移到 `references/create-change.md`，项目根目录检查失败时的恢复步骤移到 `references/project-recovery.md`，Agent 只在对话需要时读取；探索模式仍不写应用代码、写规划文件前仍需确认。这两个文件由 `pnpm generate:skills` 从中文模板生成，安装、更新与移除都按整个 skill 文件夹处理。
- `openspec-explore` 改用独立的存储选择规则（`--store <id>` 对读写 spec 与变更的命令一律生效，包括引用文件中的命令）与独立的项目检查文案，其余工作流仍用共享文案。
- `docs-lab/community/index.md` 收录 `ks-gated` schema；依赖升级 `skills` 1.10.1、`@types/node` 22.20.8 与网站依赖，CI 的 `actions/setup-node` 升到 v7.2.0。
- 同步汉化新增的模板文案、生成物与新增测试断言，重算模板 parity 哈希、适配被上游缩短的 explore 断言，并把版本号与上游对齐为 2.4.2。

本次无破坏性 API 变更。
