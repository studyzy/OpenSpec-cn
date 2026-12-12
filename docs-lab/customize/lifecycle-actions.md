# 生命周期操作

> 在 OpenSpec 工作流的关键检查点添加可复用的操作。

生命周期操作让你在工作流的特定检查点给 Agent 增加步骤。例如，把新建的变更关联到某个 issue、在动手实现前对照当前外部需求检查方案，或在工作开始时更新 issue。当操作的时机重要时使用它们，而不是用来描述 Agent 应当如何完成日常工作。

## 何时使用生命周期操作

从能满足需求的最简单机制入手。某个变更特有的工作放在它的 tasks 里，反复出现的项目约定放在[项目配置](project-config.md)里。

| 用途 | 适用场景 | 示例 |
| --- | --- | --- |
| `tasks.md` | 交付这个变更所需的工作 | 实现该接口并补上回归测试。 |
| `context` | 项目事实与约束 | 我们使用 PostgreSQL，并用 Linear 跟踪工作。 |
| `rules` | 规划制品应当如何撰写 | 若提供了来源 issue 的 URL，就写进 proposal。 |
| `operations` | Agent 应当如何开展日常工作 | 把任务标记为完成前先跑相关测试。 |
| `lifecycle` | 在有意义检查点上的可复用、独立操作 | 改动实现代码前把关联的 issue 移到 In Progress。 |

`operations.apply` 中的一条指令也可以要求 Agent 更新 issue。当需要明确的时机、具名的可复用操作、独立的确认模式，或与其它操作的先后顺序时，才使用生命周期操作。避免在 tasks 和操作中重复同一份工作。

若要更全面地评估实现是否符合计划，使用 Verify，最好在全新的 Agent 会话中进行，以便获得更独立的复核。对于必须可靠运行、与 Agent 无关的检查与更新，使用 CI 或外部自动化。

## 工作原理

定义一次操作，再决定 Agent 何时、以何种方式运行它。

![配置模型图：一个 mode: auto 的 Trigger 通过 on 连接 change.apply.before Hook，并通过 action 连接 start-issue Action（其指令为 Mark issue as In Progress）](../diagrams/lifecycle-action-model.svg)

| 概念 | 含义 |
| --- | --- |
| **Action** | Agent 应当做什么。 |
| **Hook** | 工作流中的具名检查点。 |
| **Trigger** | 指定在哪个 hook 上以哪种 mode 运行哪个操作。 |
| **Mode** | Agent 自动运行操作还是先征询。 |

## 配置你的第一个操作

例如，在着手实现时同步更新你的 issue 跟踪系统。本示例使用 Linear，并假定 Agent 有权访问具备更新 issue 权限的 Linear 集成。状态名请按团队的工作流调整。

### 让 Agent 代劳

```text
/openspec Help me set up a lifecycle action that automatically moves a change's linked Linear issue from Todo to In Progress when implementation begins. Skip changes without a linked issue and don't move issues backward.
```

Agent 应当先提出操作及其 trigger，再在修改配置前征询你的意见。

### 自行配置

把下面这段加入 `openspec/config.yaml`（或你的 [store 配置](../multi-repo/stores.md)）：

```yaml
lifecycle:
  actions:
    start-issue:
      title: Mark issue as In Progress
      instructions: |
        Find the Linear issue linked in the change's proposal.
        If no issue is linked, skip this action. If the link is ambiguous, ask.
        Move the issue from Todo to In Progress only.
        Leave issues in other statuses unchanged.
        Report any failed lookup or update; continue without it.

  triggers:
    - on: change.apply.before
      action: start-issue
      mode: auto
```

把 issue URL 写进变更的 proposal，然后照常让 Agent 实现该变更。在动手修改实现代码前，Agent 会收到更新 issue 的指令。你无需单独调用该操作。

如果已经有 `lifecycle:` 块，把操作和 trigger 加进去，不要再建第二个块。运行 `openspec-cn lifecycle actions` 检查配置；指定某个 store 时加上 `--store <id>`。该命令只列出操作，不执行它们。

## Agent 收到的内容

Agent 启动一次 OpenSpec 操作时，会读取该操作的指令。对 Apply 来说，是类似这样的命令：

```bash
openspec-cn instructions apply --change add-rate-limit --json
```

OpenSpec 解析已配置的操作，并把它们连同正常工作流指令一起放进初始响应。

![指令交付流程：Agent 启动 Apply 时运行 openspec-cn instructions apply；CLI 返回工作流与生命周期指令而不执行操作，Agent 在实现变更之前处理 change.apply.before](../diagrams/lifecycle-instruction-delivery.svg)

上面示例中响应的生命周期部分如下：

```json
{
  "lifecycle": {
    "before": [
      {
        "id": "start-issue",
        "mode": "auto",
        "title": "Mark issue as In Progress",
        "instructions": "Find the Linear issue linked in the change's proposal.\nIf no issue is linked, skip this action. If the link is ambiguous, ask.\nMove the issue from Todo to In Progress only.\nLeave issues in other statuses unchanged.\nReport any failed lookup or update; continue without it."
      }
    ],
    "handling": "...instructions for when and how to run the actions..."
  }
}
```

响应只展示了一部分，handling 指令作了省略。OpenSpec 负责解析操作。Agent 用自己现有的工具、权限和上下文，在指定检查点处理它们。

`before` 和 `completed` 操作都在操作开始时加载。它们与正常工作共享 Agent 的上下文窗口，不会自动开启独立会话。让操作保持聚焦。若需要全新上下文来做实质性复核，请使用单独的工作流。

Create 和 Archive 通过各自的指令命令沿用同样的交付方式。完整契约见 [CLI 参考](../reference/cli.md#openspec-instructions)。

## 操作何时运行

OpenSpec 有六个内置 hook：创建、应用和归档变更前与完成后。它们嵌入你现有的工作流，不新增阶段。

| Hook | 运行时机 |
| --- | --- |
| `change.create.before` | 创建变更前。 |
| `change.create.completed` | 变更创建后、写入任何规划制品前。 |
| `change.apply.before` | 工作准备就绪、开始或恢复实现前。 |
| `change.apply.completed` | 被跟踪的任务完成，或实现结束且未启用任务跟踪时。 |
| `change.archive.before` | 同步 specs 或把变更移入归档前；在需要用户确认归档时，确认之后。 |
| `change.archive.completed` | 变更移入归档后，即使未同步 specs。 |

创建变更并不等于完成它的规划。要在实现前检查规划，用 `change.apply.before`。

### 模式

| Mode | 行为 | 适用于 |
| --- | --- | --- |
| `auto` | 不事先询问直接运行。 | 常规操作，例如把关联 issue 移到 In Progress。 |
| `suggest` | 提供该操作并等待你的回答。 | 可选步骤，例如起草一条 release note。 |

用 `suggest` 时，Agent 可能会问：“要为这个变更起草发布说明吗？”你接受就运行操作；拒绝则跳过并继续。title 和可选的 description 帮助你做决定。

用 `auto` 时，如果操作需要你的输入，Agent 仍可提问。两种模式都遵守 Agent 通常的工具权限。

用 `mode` 决定 Agent 是否在运行操作前询问；用操作的 `instructions` 决定发现问题时怎么做。

可以把一个操作挂到多个 hook，也可以在同一个 hook 上运行多个操作。同一 hook 上的操作按 trigger 顺序执行。

## 能做到什么

生命周期操作适合在推进工作流的过程中保持各项工作彼此关联。

| 示例 | Hook |
| --- | --- |
| 在创建重复变更前，标记出范围重叠的进行中变更。 | `change.create.before` |
| 若提供过来源 issue，把新变更 ID 记录到该 issue 上。 | `change.create.completed` |
| 把规划与关联 issue 的当前需求作对照，或把 issue 标为 In Progress。 | `change.apply.before` |
| 实现完成时把关联 issue 移到 In Review（若符合团队工作流）。 | `change.apply.completed` |
| 若团队在合并后归档，检查关联 pull request 是否已合并。 | `change.archive.before` |
| 把已归档变更的位置补到关联 issue 上。 | `change.archive.completed` |

这些是可按需适配到你的工具的示例，不是 OpenSpec 内置的集成。请使用显式的 issue 或 pull request 链接。Apply 完成不代表工作已验证或已合并，归档也不一定意味着已发布。

使用生命周期操作不需要集成。例如，可以配置一个归档后的可选交接：

```text
/openspec Help me set up a lifecycle action that offers to draft a release-note entry after archiving a change. If I accept, draft it from the archived artifacts for my review without publishing anything.
```

## 写好操作的要点

- **让操作保持聚焦：** 写明预期结果、要使用的工具或证据，以及何时跳过。避免大范围复核，或与正常工作流重复的指令。
- **处理缺失输入与失败：** 说明 issue 未关联、工具不可用或检查失败时怎么办。写明是继续还是询问用户。
- **让操作可安全重复：** 写入前先检查当前状态，避免重复的评论或链接，绝不无意中把 issue 状态往回移。

例如，不要写“更新 issue”，而要写“找到关联的 issue。若它处于 Todo，就移到 In Progress。其它状态保持不变。报告任何更新失败。”

若操作需要运行现有脚本，把处理其输出的命令和指令写进 `instructions`。Agent 用自己可用的工具运行它；没有单独的 `command:` 字段。

## 还需知道

- **执行方式：** 操作是给 Agent 的指令，不是后台任务，也不保证事件一定送达。`openspec-cn new change` 和 `openspec-cn archive` 这类直接 CLI 命令不会运行操作。
- **强制性：** 操作可以要求 Agent 暂停或报告失败，但 OpenSpec 不会把操作结果当作策略门禁来强制执行。对于必须独立于 Agent 运行或阻止合并的检查，使用 CI。
- **重复与中断的运行：** 恢复 Apply 或重看已完成工作时，操作可能再次运行。OpenSpec 不跟踪操作执行，也不会自动重试失败的更新。恢复已有变更不会重放 Create 操作，创建失败会跳过 `change.create.completed`。
- **配置：** 工作流使用其初次读取指令时得到的操作列表。配置改动在下一次操作时生效。运行 `openspec-cn lifecycle actions` 诊断无效配置；返回生命周期错误会停止相关编辑。
- **预设：** 如果变更使用[预设](presets.md)，预设的操作先于项目的运行。同一个操作名不能同时出现在两处。

升级 OpenSpec 后，运行 `openspec-cn update` 刷新 skills。

精确语法与校验规则见[配置参考](../reference/configuration/config-yaml.md#lifecycle)，各操作的行为见 [CLI 参考](../reference/cli.md#openspec-instructions)。

要构建自己的工作流？定义一个 `custom.` hook，并用 [`openspec-cn lifecycle actions --at <hook>`](../reference/cli.md#openspec-lifecycle-actions) 从你自己的 skill 或编排器中取回它的操作。
