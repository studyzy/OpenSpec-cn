# 当 delta 的主 spec 缺失且 delta 无法创建它时

- 若 delta 含 MODIFIED 或 RENAMED 需求，报告只有 ADDED 需求才能创建新主 spec，并将该能力标记为同步受阻。绝不要捏造一个没有当前版本的需求。
- 否则，若 delta 仅含 REMOVED 需求且变更的 `.openspec.yaml` 声明了 `retire_capabilities: true`，该 capability 已退役：计为已同步，警告没有可移除的内容，且不要重新创建主 spec。现在以及在验证已完成的同步时都应用此规则。
- 否则，若 delta 没有 ADDED 需求，报告无法同步并将该能力标记为同步受阻。对于仅含 REMOVED 的 delta，警告没有可从其中移除的主 spec，并保持主 spec 树不变。`openspec-cn archive` 会以 `Spec must have at least one requirement` 拒绝未标记的仅 REMOVED 情况。