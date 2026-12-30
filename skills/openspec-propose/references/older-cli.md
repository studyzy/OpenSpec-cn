# 较旧的 CLI

若 JSON 中没有 `root` 字段，说明 CLI 早于 `instructions create`，会改为报告变更或制品错误。以同样方式运行 `openspec-cn context --json`，对其结果套用步骤 2 的根路径检查，并在没有提前加载项目上下文或生命周期动作的情况下继续。每个制品的指令仍会携带 `context`。