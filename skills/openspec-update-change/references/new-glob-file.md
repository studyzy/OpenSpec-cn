# 在已有文件的制品下新增文件

glob 制品（例如 `specs/**/*.md`）在至少一个文件匹配后即标记为 `done`，而 continue 工作流只处理 `ready` 制品。当调和发现一个 `existingOutputPaths` 非空的 glob 制品缺少文件时：

1. 运行 `openspec-cn instructions "<artifact-id>" --change "<name>" --json` 并使用其 `instruction` 和 `template`。将 `context` 和 `rules` 视为约束；不要把它们复制进文件。若 instructions 报告 `skipped: true`，不要创建文件。从磁盘读取当前依赖文件；若所需的非 skipped 依赖缺失，停止并请用户先恢复它。
2. 在 `changeRoot` 内选择一个符合 `artifactPaths.<id>.outputPath` 且尚不存在的具体路径。解析符号链接的父目录后，验证它仍在 `changeRoot` 内。glob 的 `resolvedOutputPath` 不是有效目标。
3. 把新文件纳入步骤 5 提议的修订中，仅在用户确认后创建。
4. 确认后、创建前，刷新 status 和 instructions。验证该制品仍在范围内、未被跳过且已部分填充；重复上述具体路径检查。
5. 使用一个在目标已存在时会失败的创建操作。若 `instruction` 把创建委托给另一个 skill 或命令，仅当它能遵循确认的路径和这些护栏时才调用；否则停止。若任何检查失败或确认的草稿不再有效，停止并与用户调和，而不是替换现有内容或另选路径。