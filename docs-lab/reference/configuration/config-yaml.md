# 项目配置（config.yaml）

> openspec/config.yaml 的每一个字段：这个项目规划时使用的 schema、上下文与规则。

## 位置

每个 OpenSpec 项目都将配置文件保存在项目根目录的 `openspec/config.yaml`。

## 字段

| 键 | 类型 | 必填 | 作用 |
| --- | --- | --- | --- |
| `schema` | string | Yes | 该项目变更遵循的工作流 schema |
| `context` | string | No | 注入到每个制品、apply 和 archive 中 |
| `rules` | map: artifact ID → list of strings | No | 添加到某个制品内置指引之上的额外规则 |
| `operations` | map: operation → guidance list | No | 针对 apply 与 archive 工作的建议性指引 |
| `store` | string 或 map | No | 当此 openspec/ 仅为纯配置时的回退 OpenSpec 根目录 |
| `references` | list | No | 其 specs 被编入指令索引的 store |
| `skillsScope` | string: `project` | No | 团队把 OpenSpec 的 skills 保留在这个仓库里 |
| `lifecycle` | map: `actions`, `triggers` | No | 挂到工作流 hooks 上的 Agent 操作 |
| `presets` | list | No | 该项目的变更可以使用的预设 |

无效字段永远不会让命令失败。每个字段单独校验，坏值会以警告方式丢弃。无法读取或不是合法 YAML 的文件会以警告方式忽略，但 `openspec-cn validate` 例外：它会以退出码 1 结束，好让 CI 捕获到问题。

其中两个字段改为严格校验：[`lifecycle`](#validation) 和 [`presets`](#presets)。

这些字段中该写什么，参见 [项目配置](../../customize/project-config.md)。

### schema

该项目中每个变更遵循的工作流 schema。有效值为 `spec-driven` 或项目自定义的 schema 名称。运行 [`openspec schemas`](../cli.md#openspec-schemas) 可列出可用的 schema 名称。

### context

注入到每个制品的指令中、并提供给 apply 和 archive 的自由文本。上限为 50KB，更大的值会被忽略并发出警告。

### rules

针对某个制品的额外规则，添加到 schema 的内置指引之上：

```yaml
rules:
  proposal:
    - Keep proposals under 500 words
```

制品 ID 不限于内置名称，因此自定义 schema 的制品也可以作为键。

### operations

针对 apply 与 archive 工作如何开展的建议性指引，与制品规则分开存放：

```yaml
operations:
  apply:
    guidance:
      - Keep test summaries concise
```

只读取 `apply` 和 `archive`。

### store

用作 OpenSpec 根目录的 store id，仅当此 openspec/ 目录为纯配置（没有 specs/ 或 changes/）时才查询。它是回退，绝不是覆盖。完整的解析阶梯参见 [根目录解析](../../multi-repo/stores.md#where-artifacts-get-created-when-using-stores)。

该值可以是一个 store id，也可以是一个映射：

```yaml
store:
  id: team-plans
  checkout: dedicated
```

| 键 | 类型 | 必填 | 含义 |
|---|---|---|---|
| `id` | string | Yes | store id。 |
| `checkout` | `shared` 或 `dedicated` | No | 该项目使用哪个 store 检出。默认 `shared`。 |

- **`shared`**：使用已注册的检出（默认）。直接写 `store: team-plans` 效果相同。
- **`dedicated`**：使用通过 [`openspec-cn store bind`](../cli.md#openspec-store-bind) 绑定到该项目的检出。

未知的键或 `checkout` 取值均无效。较旧的 CLI 版本不支持映射形式。

设置与排错参见[在 Git worktree 中使用 store](../../multi-repo/stores.md#using-stores-with-git-worktrees)。

### references

该项目工作所引用的 store id。每个 store 的 specs 索引（id、摘要、获取命令）会被添加到指令输出中。spec 内容绝不会内联，根目录解析也绝不受影响。条目是一个 store id，或一个包含 `id` 和可选 `remote` 克隆源的映射：

```yaml
references:
  - platform-specs
  - id: billing-specs
    remote: git@github.com:acme/billing-specs.git
```

### skillsScope

`skillsScope: project` 记录你的团队把 OpenSpec 的 skills 保留在这个仓库里。当你选择 **Keep in this project** 时，`openspec-cn update` 会写入它；文件被提交并被拉取后，它就不会再询问。若之后要把该仓库切换到[全局 skills](../../start/setup.md#move-an-existing-project-to-the-global-skills)，运行 `openspec-cn init --scope global`，它也会移除这一行。手动删除这一行不会移动任何东西：update 会再次询问。

### lifecycle

具名的 Agent 操作（`actions`），以及它们所挂接的 hooks（`triggers`）。OpenSpec 把匹配的操作返回给请求某个 hook 的 skills 和命令，自身不执行任何操作。这些操作的用途参见[生命周期操作](../../customize/lifecycle-actions.md)。

```yaml
lifecycle:
  actions:
    check-requirements:
      title: Check linked requirements before implementation
      description: Flag missing or conflicting requirements from the linked issue.
      instructions: |
        Read the change's planning artifacts and its linked issue.
        If no issue is linked, skip this action.
        Report missing or conflicting requirements and ask how to proceed.
        If the issue cannot be accessed, report that limitation.
  triggers:
    - on: change.apply.before
      action: check-requirements
      mode: suggest
```

`lifecycle` 只接受 `actions` 和 `triggers` 两个键，且两者均为可选。

#### actions

从操作 id 到操作的映射。操作 id 采用 kebab-case（`check-requirements`）。

| 键 | 约定 |
| --- | --- |
| `instructions` | 必填。Agent 遵循的非空字符串。 |
| `title` | 可选。Agent 在提供该操作时显示的非空字符串。默认值为操作 id。 |
| `description` | 可选。与 title 一同显示的非空字符串。 |

#### triggers

一个列表。每个 trigger 把一个操作挂到一个 hook 上。

| 键 | 约定 |
| --- | --- |
| `on` | 必填。hook 名称：内置 hook 或自定义 hook。 |
| `action` | 必填。来自 `lifecycle.actions` 的操作 id。 |
| `mode` | 必填。`suggest`（先提供操作并等待用户回答，用户接受后才执行）或 `auto`（不经询问直接执行）。 |

内置 hooks 为 `change.create.before`、`change.create.completed`、`change.apply.before`、`change.apply.completed`、`change.archive.before` 和 `change.archive.completed`。自定义 hook 以 `custom.` 开头，后接以点分隔的 kebab-case 段，例如 `custom.security-review.completed`。

同一 hook 上的操作保持其 triggers 的顺序。一个操作可以在多个 hook 上有 trigger。

<a id="validation"></a>

#### 校验

出现以下任一情况，整个 `lifecycle:` 块都无效：

- 文件顶层多次写出 `lifecycle:`
- `lifecycle:` 内存在无法加载的 YAML 别名，例如 `*missing`
- 任一层级出现未知键，包括 `command:` 之类的未来字段
- trigger 上出现尚未支持的 `policy`
- 操作 id 重复，包括重复的 YAML 键
- 两个 trigger 具有相同的 `on` 和 `action`
- trigger 缺少 `on`、`action` 或 `mode`
- trigger 的 `action` 未指向 `lifecycle.actions` 中的任何操作
- `mode` 不是 `suggest` 或 `auto`
- `instructions` 缺失或为空，或 `title`、`description` 为空
- 操作 id 不是 kebab-case
- hook 名称既非内置也不以 `custom.` 开头，或自定义 hook 格式错误（`custom.`、`custom..foo`、`custom.Foo`）

无效的块不会加载任何操作：

- `openspec-cn lifecycle actions` 以退出码 1 结束并逐条列出问题。
- `openspec-cn validate --all` 在失败的 `config/lifecycle` 项上报告问题，并以退出码 1 结束。
- `openspec-cn instructions create`、`openspec-cn instructions apply --change <id>` 和 `openspec-cn instructions archive --change <id>` 会报告无效的块，但仍以退出码 0 结束。使用 `--json` 时，它们返回 `lifecycleError` 代替 `lifecycle`，其余输出不变。在文本模式下，它们把问题打印在 `### Lifecycle Config Error` 下。

不使用 lifecycle 配置的命令（如 `openspec-cn list`、`openspec-cn status`、`openspec-cn archive` 以及针对特定制品的 `openspec-cn instructions <artifact> --change <id>`）会忽略 `lifecycle:` 块，无论其是否有效。

#### 与 store 配合

对于根目录是 [store](../../multi-repo/stores.md) 的项目，`lifecycle:` 只从该 store 的 `openspec/config.yaml` 读取。仓库与 store 的配置绝不合并。

用 `store:` 选中该 store 的仓库 `config.yaml` 不能带有 `lifecycle:`。其中的块会被报告为无效，并提示把它移到 store 的配置里。

### presets

该项目的变更可以使用的预设。预设的用途参见[预设](../../customize/presets.md)。

```yaml
presets:
  - repo: https://github.com/acme/openspec-presets
    sha: 3f9c2e1a7b5d4c0e9f8a1b2c3d4e5f6a7b8c9d0e
    use: [strict-tdd, lightweight-tdd]
  - path: ../../my-presets
    use: [experimental]
```

每个条目是一个预设集合，来自 git 仓库或本地文件夹：

| 键 | 约定 |
| --- | --- |
| `repo` | git 仓库必填。不含用户名或密码的 HTTPS URL，或不含密码的 SSH URL。 |
| `sha` | git 仓库必填。所使用提交的完整哈希。 |
| `path` | 本地文件夹必填。该文件夹的绝对路径，或相对于存放 `config.yaml` 的文件夹的路径。 |
| `use` | 必填。要链接的预设名称，至少一个。 |

列表中的第一个预设是新建变更的默认值。

名称必须与预设集合 `presets/` 文件夹中的文件名完全一致，包括大写字母。不能链接两个同名的预设。

#### 预设文件

预设是预设集合中的 `presets/<name>.yaml`。它可以设置以下字段：

| 键 | 约定 |
| --- | --- |
| `schema` | 必填。预设集合 `schemas/` 文件夹中的 schema 名称，或内置 schema 的名称。若两者同名，使用预设集合中的那个。 |
| `context`、`rules`、`operations`、`lifecycle` | 可选。与 `config.yaml` 中的相同。 |

其他任何字段都是错误。

<a id="downloads"></a>

#### 下载

OpenSpec 使用 Git 把每个提交下载一次，放入其数据目录中的 `presets` 文件夹：

| 平台 | 文件夹 |
| --- | --- |
| macOS, Linux | `~/.local/share/openspec/presets/` |
| Windows | `%LOCALAPPDATA%\openspec\presets\` |

若设置了 `XDG_DATA_HOME`，各平台上的文件夹均为 `$XDG_DATA_HOME/openspec/presets/`。你随时可以删除它。

#### 错误

任一链接的预设出现问题，都会让使用该项目的命令停止，直到你修复它或移除链接。这也包括在 `config.yaml` 中 OpenSpec 只会以警告忽略的预设值，例如不是列表的 `rules`。使用 `--json` 时，错误的 `code` 以 `preset_` 开头。`openspec-cn init`、`openspec-cn update` 和 `openspec-cn doctor` 仍可运行。

#### 与 store 配合

对于根目录是 [store](../../multi-repo/stores.md) 的项目，`presets` 从该 store 的 `openspec/config.yaml` 读取。用 `store:` 选中该 store 的仓库 `config.yaml` 不能设置 `presets`。

## 示例

一个填写完整的 config.yaml：

```yaml
schema: spec-driven

context: |
  Designs and tasks must cover Windows, macOS, and Linux
  Write all artifacts in Spanish

rules:
  proposal:
    - Keep proposals under 500 words
    - Always state what is out of scope
  tasks:
    - Break tasks into chunks of max 2 hours

operations:
  apply:
    guidance:
      - Keep test summaries concise
  archive:
    guidance:
      - Summarize the archive outcome before finishing
```

## 旧名称

当 `config.yaml` 不存在时，`openspec/config.yml` 会被作为别名读取。当两个文件都存在时，`config.yaml` 优先，`config.yml` 被忽略。`openspec-cn init` 创建的是 `config.yaml`。
