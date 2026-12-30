---
name: openspec-verify-change
description: 验证实现是否匹配 OpenSpec 变更产出物。当用户想在归档前确认实现完整、正确且连贯时使用。也在用户说 "openspec verify" 或 "opsx verify" 时使用。
allowed-tools: Bash(openspec-cn:*)
license: MIT
compatibility: 需要 openspec-cn CLI。
metadata:
  author: openspec
  version: "1.0"
  references: "e847a7e54879"
---

验证实现是否匹配变更产出物（specs、tasks、design）。

**存储选择：** 若用户指定了一个 store（注册在本机上的独立 OpenSpec 仓库）或工作位于某个 store 中，运行 `openspec-cn store list --json` 找到其 id。此后在每条读写 spec 或变更的命令上追加 `--store <id>`，包括引用文件中的命令。

**项目检查：** 在验证之前，确认项目有 OpenSpec 根目录：运行 `openspec-cn list --json`，即使命令以非零状态退出也要读取 JSON。若 `root` 是对象，继续。若 `root` 是 `null`，或某条命令返回带 `recovery` 字段的 JSON 错误，读 `references/project-recovery.md` 并在运行其它任何命令前遵循它。

**步骤**

1. **选择变更**

   若提供了名称，使用它。否则：
   - 从对话上下文推断（若用户提到了某个变更）
   - 若仅有一个活跃变更则自动选择
   - 若存在歧义，运行 `openspec-cn list --json` 获取可用变更并让用户选择

   提示时，包含 `status: "no-tasks"` 的变更。

   始终宣告："使用变更：<name>"，以及如何覆盖（例如 `openspec-verify-change <other>`）。

2. **检查状态**

   运行 `openspec-cn status --change "<name>" --json`。

3. **加载制品**

   运行 `openspec-cn instructions apply --change "<name>" --json`。读取 `contextFiles` 和 `trackingFiles` 中的每个文件。

   将 apply 的 `state` 和 `instruction` 视为上下文，而非验证结论。验证过程中不要实现任务或归档变更。忽略此响应中的 `lifecycle` 和 `lifecycleError`。

4. **标记无法执行的检查**

   验证是建议性的：`未验证` 描述的是本报告的局限，不是新的归档前置条件。不要为了得到干净的报告而要求或虚构可选的、被有意省略的产出物。

   将 schema 未定义的检查、或 status 报告为有意跳过的产出物，标记为**不适用**。将它们排除在跳过检查计数和归档就绪评估之外。**未验证**专用于证据缺失或不可用的适用检查。

   若适用检查仅有任务证据可用，只验证任务完成情况，并将其余适用检查（包括**代码模式一致性**）标记为未验证，原因写 "仅有任务证据可用"。

   若产出物无法读取，或不含可用的需求、场景或设计决策，将受影响的检查标记为未验证并写明具体原因。继续执行其余证据支持的检查，但部分检查过的输入集不算完全验证过的检查。

5. **验证完整性**

   **任务完成情况**：
   - 若 `taskTrackingConfigured` 为 false，将**任务完成情况**报告为不适用。
   - 否则，从 `trackingFiles` 中的文件读取任务描述及其复选框，并从 `progress` 报告已完成与总任务数。`trackingFiles` 已覆盖 `apply.tracks` 匹配到的所有具体文件，与被追踪产出物的 ID 无关；不要从 `contextFiles` 的键推断追踪情况。
   - 若 `unavailableTrackingFiles` 非空，将**任务完成情况**标记为未验证，并附上每个不可用路径及原因。可继续使用任何可读的任务证据，但不要从可读文件和不完整的 `progress` 推断完成情况。
   - 若 `taskTrackingConfigured` 为 true 且 `trackingFiles` 中的文件不含任何带描述的任务，或 `trackingFiles` 为空，将**任务完成情况**标记为未验证，并记录 apply 的 `state` 和 `instruction` 中的原因。仅凭非零总数不能确立可评估的任务描述。
   - 若 `progress.remaining` 大于 0：
     - 为每个未勾选的任务添加 CRITICAL 问题。还要报告没有描述的未勾选复选框，并建议补充描述并完成它们。
     - 建议："完成任务：<描述>" 或 "若已实现则标记为完成"

   **Spec 覆盖**：
   - 若 status 因 `skip_specs: true` 标记 spec 产出物被跳过，或 schema 未定义 spec 产出物（没有任何产出物的 `artifactPaths.<id>.outputPath` 位于 `specs/` 之下），将依赖 spec 的检查报告为不适用。
   - 否则，`contextFiles` 以产出物 ID 为键，产出物 ID 来自活跃 schema，因此不要假设存在诸如 `specs` 的 ID。spec 产出物是那些 `artifactPaths.<id>.outputPath` 位于 `specs/` 之下的产出物；从 `contextFiles.<id>` 读取它们的文件。若这些 spec 文件缺失或为空，将 **Spec 覆盖**、**需求实现映射**和**场景覆盖**标记为未验证；不要把它们中的任何一个当作通过。
   - 若这些 spec 文件中存在 delta specs：
     - 提取所有需求（以 "### Requirement:" 标记，或在 `## RENAMED Requirements` 下列为 `FROM:`/`TO:` 对），并记录每条需求所在的 delta 区块：`## ADDED`、`## MODIFIED`、`## REMOVED` 或 `## RENAMED Requirements`。
     - 对每条 ADDED 或 MODIFIED 需求（MODIFIED 检查 delta 中的文本，而非旧措辞），在代码库中搜索并评估实现是否可能存在。若似乎未实现：
       - 添加 CRITICAL 问题："未找到需求：<需求名>"
       - 建议："实现需求 X：<描述>"
     - 对每条 REMOVED 需求，变更要求该行为消失，因此反转检查：在搜索前阅读 `references/removed-requirements.md` 并遵循它。绝不把 REMOVED 需求报告为 "未找到需求"，也不建议实现它。
     - 对每条 RENAMED 条目（`FROM:`/`TO:`），名称改变但行为保持：阅读 `references/renamed-requirements.md` 并遵循它。不要把 FROM 名称报告为缺失。

6. **验证正确性**

   若 delta specs 可读且至少包含一条 REMOVED 或 RENAMED 需求、但没有 ADDED 或 MODIFIED 需求，将**需求实现映射**和**场景覆盖**报告为**不适用**。此类变更的证据就是 Spec 覆盖下的 REMOVED 和 RENAMED 检查，因此不要把这两项检查标记为未验证。完全没有可解析需求的 delta spec 属于不可用证据，而非仅移除的变更：将这些检查标记为未验证。

   **需求实现映射**：
   - 对 delta specs 中的每条 ADDED 或 MODIFIED 需求（REMOVED 条目以及没有 MODIFIED 块的 RENAMED 条目已在 Spec 覆盖下处理）：
     - 在代码库中搜索实现证据
     - 若找到，记录文件路径和行范围
     - 评估实现是否匹配需求意图
     - 若检测到偏离：
       - 添加 WARNING："实现可能偏离 spec：<详情>"
       - 建议："对照需求 X 审查 <file>:<lines>"

   **场景覆盖**：
   - 对 delta specs 中 ADDED 或 MODIFIED 需求下的每个场景：
     - 检查代码中是否处理了这些条件
     - 检查是否存在覆盖该场景的测试
     - 若场景似乎未覆盖：
       - 添加 WARNING："场景未覆盖：<场景名>"
       - 建议："为场景添加测试或实现：<描述>"
   - 跳过 REMOVED 需求下的场景；该行为本就应消失。

7. **验证连贯性**

   **设计遵循**：
   - 若 schema 未定义 design 产出物（没有 ID 为 `design` 的产出物，也没有任何产出物的 `artifactPaths.<id>.outputPath` 为 `design.md` 或以其结尾），将**设计遵循**报告为不适用。
   - 若 design 产出物的 `contextFiles.<id>` 文件存在：
     - 提取关键决策
     - 验证实现是否遵循这些决策
     - 若检测到矛盾：
       - 添加 WARNING："未遵循设计决策：<决策>"
       - 建议："更新实现或修订 design.md 以匹配现实"
   - 否则，若 design 产出物的 `contextFiles.<id>` 文件缺失或为空：将**设计遵循**标记为未验证。有其他支撑产出物时**代码模式一致性**仍然执行。

   **代码模式一致性**：
   - 若无法识别实现变更，将**代码模式一致性**标记为未验证，并说明缺失的证据。
   - 否则，审查新代码与项目模式的一致性
   - 若发现显著偏差：
     - 添加 SUGGESTION："代码模式偏差：<详情>"
     - 建议："考虑遵循项目模式：<示例>"

8. **生成验证报告**

   **汇总记分卡**：
   ```markdown
   ## 验证报告：<change-name>

   ### 汇总
   | 维度         | 状态               |
   |--------------|------------------|
   | 完整性       | X/Y 任务，N 个需求|
   | 正确性       | M/N 需求已覆盖    |
   | 连贯性       | 已遵循/问题       |
   ```

   在每个状态格中，报告已执行检查的结果，每个跳过的检查写 `未验证（<原因>）`。若某维度的全部检查都被跳过，状态格以 `未验证` 开头。绝不把跳过的检查计为通过。最终评估中把每个未验证或部分验证的检查视为跳过。N 只统计 ADDED 和 MODIFIED 需求，REMOVED 和 RENAMED 需求单独报告（例如 "确认 1 项移除，验证 1 项重命名"，或 "1 项移除未验证（基线不可用）"）。对仅移除或重命名需求的变更，正确性格写 `不适用（无 ADDED 或 MODIFIED 需求）`。

   **按优先级分组的问题**：按 **CRITICAL**（归档前必须修复）、**WARNING**（应修复）、**SUGGESTION**（最好修复）分组问题。

   **最终评估**：
   - 若有 CRITICAL 问题："发现 X 个严重问题。归档前请修复。"若有检查被跳过，还要列出每个被跳过的检查及其原因。
   - 若无 CRITICAL 问题、有一个或多个警告、且没有检查被跳过："无严重问题。有 Y 个警告需考虑。可归档（带有注明的改进）。"
   - 若仅有建议且没有检查被跳过："无严重问题或警告。有 Z 个建议需考虑。可归档（带有注明的改进）。"
   - 若无任何问题且没有检查被跳过："所有检查通过。可以归档。"
   - 若有检查被跳过且没有 CRITICAL 问题：不要声称可归档。说 "已执行的检查中未发现严重问题。<检查> 未验证：<原因>。"警告数非零时一并给出。
   - 每个最终评估中，建议数非零时都要给出。

**验证启发式**

- **正确性**：使用关键词搜索、文件路径分析、合理推断 - 不要求完全确定
- **连贯性**：寻找明显不一致，不挑剔风格
- **误报**：不确定时，优先 SUGGESTION 而非 WARNING，WARNING 而非 CRITICAL
- **可操作性**：每个问题必须有具体建议，适用时附文件/行引用
