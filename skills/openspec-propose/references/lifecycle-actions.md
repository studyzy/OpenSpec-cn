# 生命周期动作

运行 `openspec-cn new change` 之前：

若响应中存在 `lifecycleError`，报告其 `issues` 与 `fix`，并在创建任何文件之前停止。若存在 `lifecycle.before`，按 `lifecycle.handling` 处理这些动作一次。

运行 `openspec-cn new change` 之后：

若 `openspec-cn new change` 失败，报告错误并停止。否则，在写入任何规划制品之前，按 `lifecycle.handling` 处理上一步响应中的 `lifecycle.completed` 一次。若某个动作失败，保留该变更并报告发生的情况。若用户要求重试，先核对该动作已经完成了什么。

生命周期动作仅取自步骤 2 的读取，绝不取自 `openspec-cn lifecycle actions`。某个动作要做什么（包括暂停等待输入）来自它自身的 `instructions`。