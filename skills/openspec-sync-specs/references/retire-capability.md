# 退役 capability

退役 capability。仅当**全部**满足以下条件时，删除整个 `spec.md` — 以及目录（一旦其中无其他内容）：

1. 本次运行移除需求后没有剩余的需求块；
2. spec 的其余部分格式正确（仍有 `## Purpose`）；
3. 主 spec 在同步前并非空文件 — 如果你没有移除任何内容，不做更改；
4. 整个文件中所有其他非空行都被解释为标题、Purpose、Requirements 标题，或规范需求的陈述、场景或代码块示例；
5. 变更的 `.openspec.yaml` 声明了 `retire_capabilities: true`；
6. `spec.md` 解析后位于真实 specs 根目录内（不要跟随 capability 目录符号链接删除外部文件）。

若移除选定需求后没有需求块剩余且任何退役条件不满足，不要修改主 spec。停止该 capability 的同步，报告阻塞条件并告知用户如何解决。绝不要写入或留下空的 `## Requirements` 章节。当仅缺少标记时，也说明这一点 — 这是用户唯一可以添加以使退役通过的东西。

删除文件也删除了其 `## Purpose`；任何其他章节会阻塞退役。在报告退役时指出 Purpose。仅当 spec 位于调用方检出中时包含可粘贴的 `git checkout`；否则提供检出范围的恢复指导。