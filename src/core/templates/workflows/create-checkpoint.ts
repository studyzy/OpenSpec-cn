export const CREATE_PROJECT_CHECK = `用 \`openspec-cn instructions create --json\`（选定 store 时追加 \`--store <id>\`）作为创建变更的**项目检查**。遵循上文的根目录与错误规则。若旧版 CLI 返回的 JSON 没有 \`root\` 字段，则改用 \`openspec-cn list --json\` 完成检查，并跳过所有生命周期动作。`;

export const CREATE_BEFORE_CHECKPOINT = `若响应中存在 \`lifecycleError\`，报告其 \`issues\` 与 \`fix\`，并在创建任何文件之前停止。若存在 \`lifecycle.before\`，按 \`lifecycle.handling\` 处理这些动作一次。`;

export const CREATE_COMPLETED_CHECKPOINT = `若 \`openspec-cn new change\` 失败，报告错误并停止。否则，在写入任何规划制品之前，按 \`lifecycle.handling\` 处理上一步响应中的 \`lifecycle.completed\` 一次。若某个动作失败，保留该变更并报告发生的情况。若用户要求重试，先核对该动作已经完成了什么。`;
