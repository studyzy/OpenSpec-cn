---
"@studyzy/openspec-cn": patch
---

合入上游 OpenSpec 2.5.0 的全部变更，并完成汉化与测试适配：

- 其余 9 个工作流 skill 全部缩短（apply、archive、bulk-archive、propose、sync、update、verify、explore 等），把只在特定场景用到的步骤移入各自的 `references/` 子目录，Agent 按需读取。升级后请运行 `openspec-cn update` 刷新已安装的 skills，否则仍使用旧的长版。
- `openspec-cn instructions apply --json` 新增 `trackingFiles`，列出存放该变更任务的每个文件；Apply 在这些文件中读取并勾选任务，Verify 也从这些文件读取任务，计数取自 `progress`。顶层 `tasks` 标记为弃用但仍原样返回，下一个主版本才移除：读取 `tasks` 的脚本请改用 `trackingFiles` 与 `progress`。
- Bulk archive 在改动主 spec 或移动变更前一律等待确认；Propose 在会影响方案的问题不清楚时先提问并等待答复；Explore 恢复创建变更的保障措施，并在写入规划文件时应用所链接预设的 context 与 rules。
- 预设边界修复：隐藏预设不再被静默忽略、下载预设期间 `config.yaml` 变化会中止、经符号链接的 `openspec/` 目录写入相对文件夹链接时能正确解析；`openspec/config.yaml` 新增设置改为写在示例注释上方。
- 独立安装脚本不再把缺失的下载文件当作成功，会回退到文件齐全的最新发布版。
- 同步汉化新增模板文案、生成物与新增测试断言，重算 parity 哈希，依赖升级 `ora` 10.0.0 与 `skills` 1.11.0，并把版本号与上游对齐为 2.5.0。

本次无破坏性 API 变更。