# 检查 RENAMED 需求

对每条 RENAMED 条目（`FROM:`/`TO:`），名称改变但行为保持，因此检查 TO 需求所保留的该行为：

- 不要把 FROM 名称报告为缺失，也不要要求重命名代码符号、标识符或文件名。
- 若 TO 名称也出现在 MODIFIED 下，其行为在彼处对照 MODIFIED 文本检查；此处跳过。
- 否则，读取主 spec 中 `<planningHome.root>/openspec/specs/<capability-path>/spec.md` 的基线需求，使用与 delta spec 相同的 capability 路径：优先取 FROM 名称下的需求；仅当 FROM 名称不存在（主 spec 已同步）时取 TO 名称。其正文和场景就是 TO 需求所保留行为的证据。
- 在代码库中搜索该行为并评估是否仍有实现。
- 若似乎未实现：
  - 添加 CRITICAL 问题："未找到重命名需求：<TO 名称>"
  - 建议："恢复 <TO 名称>（由 <FROM 名称> 重命名而来）的行为；重命名不得改变行为"
- 若找不到或无法读取基线需求，将该条目的 **Spec 覆盖**标记为未验证并写明原因。绝不把未检查的重命名计为通过。