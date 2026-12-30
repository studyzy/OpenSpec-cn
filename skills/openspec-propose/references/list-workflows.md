# 列出可用工作流

通过从当前工作目录运行 `openspec-cn context --json` 解析权威根路径。若用户显式选中了已注册的 store，使用 `openspec-cn context --json --store "<store-id>"`。然后在其工作目录设置为返回的 `root.path` 的情况下运行 `openspec-cn schemas --json`，让用户选择。这保留了由本地 `store:` 指针或全局 `defaultStore` 选择的根路径；当显式选中了已注册的 store 时，同样向 `openspec-cn schemas --json` 追加 `--store "<store-id>"`。若 context 失败，阅读 `references/project-recovery.md` 并在运行其它任何命令前遵循它；不要回退到当前目录。