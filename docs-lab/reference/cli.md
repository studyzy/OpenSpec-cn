# CLI

> `openspec-cn` 终端命令。

<!-- Installing, updating, and uninstalling the CLI itself live in installation.md. -->

## 命令

**设置**

| 命令 | 作用 |
|---|---|
| [`openspec-cn init`](#openspec-cn-init) | 在项目中初始化 OpenSpec。 |
| [`openspec-cn update`](#openspec-cn-update) | 更新 OpenSpec 已安装的指令文件。 |
| [`openspec-cn config`](#openspec-cn-config) | 查看和修改全局配置。 |

**变更与 specs**

| 命令 | 作用 |
|---|---|
| [`openspec-cn list`](#openspec-cn-list) | 列出变更，或配合 `--specs` 列出 specs。 |
| [`openspec-cn show`](#openspec-cn-show) | 以 markdown 或 JSON 打印一个变更或 spec。 |
| [`openspec-cn view`](#openspec-cn-view) | specs 和变更的单屏仪表盘。 |
| [`openspec-cn validate`](#openspec-cn-validate) | 检查变更和 specs 的结构问题。 |
| [`openspec-cn archive`](#openspec-cn-archive) | 把已完成的变更移入归档并更新主 specs。 |

**工作流与 schemas**

你的 Agent 会在工作流期间运行其中大部分命令。

| 命令 | 作用 |
|---|---|
| [`openspec-cn new`](#openspec-cn-new) | 创建新的变更目录。 |
| [`openspec-cn status`](#openspec-cn-status) | 一个或每个活跃变更的制品完成状态。 |
| [`openspec-cn instructions`](#openspec-cn-instructions) | 创建制品或变更、apply 或 archive 的指令。 |
| [`openspec-cn lifecycle`](#openspec-cn-lifecycle) | 列出每个 hook 配置的生命周期操作。 |
| [`openspec-cn templates`](#openspec-cn-templates) | schema 制品的解析后模板路径。 |
| [`openspec-cn schemas`](#openspec-cn-schemas) | 列出可用的工作流 schemas。 |
| [`openspec-cn schema`](#openspec-cn-schema) | 检查、fork 或创建 schema（实验性）。 |
| [`openspec-cn preset`](#openspec-cn-preset) | 把预设链接到项目。 |

**多仓库（beta）**

| 命令 | 作用 |
|---|---|
| [`openspec-cn store`](#openspec-cn-store) | 创建和管理 store：注册在你机器上的独立 OpenSpec 仓库。 |
| [`openspec-cn doctor`](#openspec-cn-doctor) | 报告已解析 OpenSpec 根目录的关系健康状况。 |
| [`openspec-cn context`](#openspec-cn-context) | 打印已解析 OpenSpec 根目录的工作上下文。 |
| [`openspec-cn workset`](#openspec-cn-workset) | 组合、保存并打开个人工作视图。 |

**实用工具**

| 命令 | 作用 |
|---|---|
| [`openspec-cn version`](#openspec-cn-version) | 报告已安装的版本，并可选检查更新。 |
| [`openspec-cn install`](#openspec-cn-install) | 安装独立 `openspec-cn`，无需 Node.js 即可运行。 |
| [`openspec-cn feedback`](#openspec-cn-feedback) | 提交关于 OpenSpec 的反馈。 |
| [`openspec-cn completion`](#openspec-cn-completion) | 安装或生成 shell 补全。 |

**已弃用**

| 命令 | 作用 |
|---|---|
| [`openspec-cn change`](#openspec-cn-change) | show、list 和 validate 针对变更的名词形式。CLI 会警告并指向动词优先的命令。 |
| [`openspec-cn spec`](#openspec-cn-spec) | show、list 和 validate 针对 specs 的名词形式，附带同样的警告。 |

每个命令都支持 `-h, --help`。裸的 `openspec-cn` 命令还支持：

- `-V, --version`：打印 CLI 版本。
- `--no-color`：禁用彩色输出。

## openspec-cn init

在项目中初始化 OpenSpec。

```bash
openspec-cn init                        # 当前目录，交互式工具选择器
openspec-cn init --tools claude,cursor  # 设置特定工具，无提示
openspec-cn init --tools none           # 仅 openspec/ 结构，不生成工具文件
```

没有 `--tools` 时，init 会在交互式终端中提示你选择工具。在非交互终端中，它会设置项目里检测到的工具。若一个都未检测到，则退出 1 并列出有效的 id——除非已安装[全局 skills](../start/setup.md#install-the-skills-once-for-every-project)：此时项目会使用它们。

**仅有 store 的仓库**

当 `openspec/config.yaml` 包含 `store:` 行且仓库没有本地 specs 或 changes 时，请从仓库根目录运行 init：

```bash
# 在代码仓库中安装 Claude Code 集成文件
openspec-cn init --scope project --tools claude
```

- **集成文件**：写入代码仓库。
- **`openspec/config.yaml`**：逐字节保留。
- **`openspec/specs/` 和 `openspec/changes/`**：不会在代码仓库中创建。

从子目录运行 init 会以退出码 1 结束，并提示从仓库根目录运行。`--language` 也会以退出码 1 结束，因为语言属于外部 store 的配置。请在 store 根目录运行 init，或直接编辑该配置。

**参数**

| 参数 | 说明 |
|---|---|
| `path` | 要初始化的项目目录。默认：当前目录。缺失时创建。 |

**选项**

| 标志 | 作用 |
|---|---|
| `--tools <tools>` | 逗号分隔的[工具 id](supported-tools.md)、`all` 或 `none`。跳过提示。没有 `--force` 时，若会丢弃编辑过的全局 skills，init 会以退出码 1 结束。 |
| `--language <language>` | 为新项目配置添加语言指令。当仓库的 `store:` 行指向外部 store 时会被拒绝。 |
| `--force` | 不询问就清理旧版布局文件，并丢弃受影响的、编辑过的全局 skills。 |
| `--profile <profile>` | 覆盖本次运行的全局配置 profile：`core`（标准工作流集合）或 `custom`（全局配置中保存的工作流）。 |
| `--no-animation` | 显示静态欢迎屏而不是动画版。 |
| `--copilot-cloud`, `--no-copilot-cloud` | 写入或不写入 GitHub 托管的 Copilot agent 所需的文件。它们要求 skills 放在项目中。参见 [GitHub Copilot](supported-tools.md#github-copilot)。 |
| `--scope <scope>` | 为这台机器（`global`）安装 skills，或把它们随仓库提交（`project`）。 |

已有自己的 skills 的项目会保留它们，除非你指定 `--scope global`。

切换到全局 skills 时，OpenSpec 会先安装它们，再移除项目中的副本。

对于新项目，OpenSpec 按以下顺序选择 skills 的安装位置。

1. `--scope`
2. `OPENSPEC_SKILLS_SCOPE`
3. 机器的 `skillsScope` 设置

默认全局安装 skills，除非你使用的工具要求项目 skills，或你启用了托管的 Copilot。

**输出**

在项目中使用 skills 时（`--scope project`），OpenSpec 只把 skills 写一份到 `.agents/skills/`；需要它们的工具会在自己的文件夹中得到链接。Windows 使用副本。MiniMax Code 例外，它会在 `~/.minimax/skills/` 中拥有自己的副本：

```
▌ OpenSpec 结构已创建
✔ Claude Code 安装完成

OpenSpec 设置完成

已创建：Claude Code
.agents/skills/ 中共有 7 个 skills（也在 .claude/skills/）
配置：openspec/config.yaml（schema: spec-driven）

开始使用：
  发起第一个变更：/openspec-propose "你的想法"
```

skills 在这台机器上时，摘要行显示 `7 skills in ~/.agents/skills/ for every project on this machine`，项目里只保留 `openspec/`。

`--tools none` 只创建 `openspec/` 文件夹，不设置任何工具。在已初始化的项目上，init 会在原地重写已安装的文件，摘要显示 `已刷新：Claude Code`，并有 `配置：openspec/config.yaml（已存在）`。

**退出码**

- `0`：设置完成。
- `1`：无效的 `--tools`、`--profile` 或 `--scope` 值（或 `OPENSPEC_SKILLS_SCOPE`）；非交互运行且未检测到任何工具、也没有 `--tools`；全局安装失败、或所选工具没有一个能使用它；或 store-only 调用无效。

<a id="openspec-update"></a>

## openspec-cn update

更新 OpenSpec 已安装的指令文件。

```bash
openspec-cn update           # 刷新文件版本早于 CLI 的工具
openspec-cn update --force   # 即使文件是最新的也重写
openspec-cn update --dry-run # 列出更新会改动什么，但不做任何改动
```

**哪些 skills 会被更新**

update 会安装与你当前 CLI 版本匹配的 skills。

| skills 安装在哪里 | 在哪里运行 `openspec-cn update` |
|---|---|
| 项目中 | 在该项目中 |
| 全局 | 项目之外，或在使用全局 skills 的项目中 |

更新项目 skills 不会改动全局 skills，除非你选择切换。

**切换到全局 skills**

用这个命令[把已有项目迁移到全局 skills](../help/upgrade-to-2-1.md#switch-to-global)，即使已经保存过项目偏好也可以。

```bash
openspec-cn init --scope global
```

如果项目有自己的 skills 且你还没有保存偏好，`openspec-cn update` 在终端中也会提供这个选择。按 Enter 让 skills 留在项目中。自动化更新会保持 skills 的位置不变。

**编辑过的全局 skills**

在替换或删除你编辑过的全局 skill 文件，或它无法验证的文件之前，OpenSpec 会先询问。

拒绝会让全局 skills 和项目 skills 都保持不变。使用 `--force` 可不询问地丢弃这些编辑内容，脚本中也是如此。

**参数**

| 参数 | 说明 |
|---|---|
| `path` | 要更新的项目目录。默认：当前目录。 |

**选项**

| 标志 | 作用 |
|---|---|
| `--force` | 即使 skills 已是最新也重写。不切换范围，丢弃受影响、编辑过的全局 skills。 |
| `--dry-run` | 显示将改动什么，不写入文件也不提问。跳过 CLI 升级检查。 |
| `--json` | 以 JSON 打印 dry-run 结果。需要搭配 `--dry-run`。 |

设置 `OPENSPEC_NO_UPDATE_CHECK=1` 可跳过 CLI 升级提议。

**预览更新**

查看 OpenSpec 会新增、更新或删除哪些文件。

```bash
openspec-cn update --dry-run
```

```
2 file(s) would change:
  update  .agents/skills/openspec-propose/SKILL.md  (openspec)
  add     ~/.config/openspec/config.json  (openspec)
```

预览还会显示在你选择切换时可能改动的全局 skills。使用 `--dry-run --force` 可预览强制更新。

**JSON 输出**

`--dry-run --json` 把计划打印为一个 JSON 文档。

```json
{
  "changes": [
    { "path": ".agents/skills/openspec-propose/SKILL.md", "action": "update", "tool": "openspec" },
    { "path": "~/.config/openspec/config.json", "action": "add", "tool": "openspec" }
  ],
  "notes": [],
  "failures": [],
  "asks": false
}
```

| 字段 | 内容 |
|---|---|
| `changes[].path` | 相对于项目的路径。项目之外的文件（例如全局配置）会以 `~/...` 显示，或显示为超出主目录的绝对路径。 |
| `changes[].action` | `add`、`update` 或 `delete`。新旧内容完全相同的文件不会被列出。 |
| `changes[].tool` | 文件所属的已配置工具，例如 `claude`。不属于任何单一工具的文件为 `openspec`：`.agents/skills/` 中的共享 skills、全局配置，以及旧版产物清理。 |
| `globalSkills` | 仅当全局 skills 可能改动时出现。见下面的示例。 |
| `notes[]` | `{ code, message }`，对应提示和警告。普通刷新时为空。 |
| `failures[]` | `{ tool, error }`，对应 OpenSpec 在写入前能发现的每个问题。其他工具仍会被规划。 |
| `asks` | 交互式 update 是否会向用户提问。使用 `--force` 时始终为 `false`。不含 CLI 升级提示。 |

即使 `asks` 为 `false`，也要检查退出码和 `failures`。

**全局 skill 改动**

这部分计划展示一次可能替换编辑过的全局 skill 的更新。

```json
{
  "globalSkills": {
    "write": "possible",
    "changes": [
      {
        "path": "~/.agents/skills/openspec-propose/SKILL.md",
        "action": "update",
        "edit": "edited"
      }
    ]
  }
}
```

| `globalSkills` 中的字段 | 内容 |
|---|---|
| `write` | 全局改动是自动发生，还是需要做出选择。 |
| `changes[]` | 每个受影响文件的 `path`、`action` 和 `edit` 状态。 |
| `toolSelectionPending` | 尚未选择工具时为 `true`。此时只显示共享 skill 文件。 |

| `write` | 含义 |
|---|---|
| `definite` | OpenSpec 计划自动执行这些改动。 |
| `possible` | 这些改动取决于你对提示的回答。 |

| `edit` | 含义 |
|---|---|
| `clean` | 未检测到编辑，或该文件是新增的。 |
| `edited` | 该文件与已知的安装版本不同。 |
| `unknown` | OpenSpec 无法验证该文件是否被编辑过。 |

使用 `--force` 时，`edited` 和 `unknown` 文件都可能出现在 `definite` 更新中。

**错误**

规划开始前的失败仍然只打印一个 JSON 文档：空计划加上一个 `status` 数组，其中包含 `severity`、`code`（`update_error`）和 `message`。退出码为 1。

**输出**

当每个工具的文件都与 CLI 版本一致时：

```
✓ All 1 tool(s) up to date (v1.7.0)
  Tools: claude

Use --force to refresh files anyway.
```

当某个工具的文件来自旧版 CLI 时（或使用 `--force`，此时会打印 `Force updating 1 tool(s): claude`）：

```
Updating 1 tool(s): claude (1.6.0 → 1.7.0)

✔ Updated Claude Code

✓ Updated: Claude Code (v1.7.0)
Tools: Claude Code
```

触及基于 IDE 的工具（如 Cursor 或 Kiro）的 update 会以 `Restart your IDE to refresh skills.` 结束。

没有 `openspec/` 目录且没有全局安装时，update 会失败。

```
✖ Error: No OpenSpec directory found. Run 'openspec-cn init' first.
```

**退出码**

| 退出码 | 含义 |
|---|---|
| `0` | 更新完成、无需更新，或生成了 dry-run 计划。 |
| `1` | 更新失败，或无法生成 dry-run 计划。 |

如果你拒绝了必需的替换，或 OpenSpec 无法提示你确认，update 会以 `1` 退出。

dry run 可以以 `0` 退出，同时仍在 `failures` 中报告问题。

## openspec-cn config

查看和修改全局配置。

```bash
openspec-cn config list                  # 查看当前设置
openspec-cn config set profile core      # 修改一个值
openspec-cn config profile               # 交互式工作流选择器
```

| 子命令 | 作用 |
|---|---|
| `path` | 打印配置文件位置。 |
| `list` | 显示所有当前设置。 |
| `get <key>` | 打印单个值，原始且可脚本化。 |
| `set <key> <value>` | 设置一个值，并强制其类型。 |
| `unset <key>` | 移除某个键，让默认值生效。 |
| `reset` | 将所有配置重置为默认值。 |
| `edit` | 在 `$EDITOR` 中打开配置文件。 |
| `profile [name]` | 配置安装哪些工作流。 |

配置对你的机器是全局的，以 JSON 存储在 `config path` 指向的位置：设置 `$XDG_CONFIG_HOME` 时为 `$XDG_CONFIG_HOME/openspec/config.json`，否则为 `~/.config/openspec/config.json`（macOS、Linux）或 `%APPDATA%\openspec\config.json`（Windows）。每个子命令都接受 `--scope <scope>`，但目前只有 `global` 可用。任何其他 scope 都会以 `Error: Project-local config is not yet implemented` 退出 1。

### openspec-cn config path

```bash
openspec-cn config path
```

```
/Users/you/.config/openspec/config.json
```

### openspec-cn config list

```bash
openspec-cn config list          # 可读的设置外加 profile 摘要
openspec-cn config list --json   # 原始配置，JSON 形式
```

**选项**

| 标志 | 作用 |
|---|---|
| `--json` | 以 JSON 打印配置对象。 |

**输出**

每个设置，然后是 profile 摘要。它会将 profile 标记为显式或默认，并把 `delivery` 标记为已弃用：

```
featureFlags: {}
profile: core
delivery: skills

Profile settings:
  profile: core (default)
  delivery: skills (retired in 2.0, ignored)
  workflows: propose, explore, apply, update, sync, archive (from core profile)
```

### openspec-cn config get

```bash
openspec-cn config get profile
```

**参数**

| 参数 | 说明 |
|---|---|
| `key` | 要读取的键。点号可到达嵌套值（`featureFlags.workspaces`）。 |

**输出**

裸值，可供脚本使用。对象以紧凑 JSON 打印：

```
core
```

**退出码**

- `0`：值已打印。
- `1`：键没有值，且未打印任何内容。

### openspec-cn config set

```bash
openspec-cn config set profile core
openspec-cn config set featureFlags.workspaces true
```

**参数**

| 参数 | 说明 |
|---|---|
| `key` | 要写入的键，嵌套值用点号。 |
| `value` | 新值。`true`/`false` 变为布尔值，数字字符串变为数字。 |

**选项**

| 标志 | 作用 |
|---|---|
| `--string` | 将值存为字符串，跳过类型强制转换。 |
| `--allow-unknown` | 允许 schema 不认识的键。 |

**输出**

```
已设置 featureFlags.workspaces = true
```

`delivery` 仍会被接受，因此旧脚本依然可用，但它不再影响任何行为（[升级到 2.0](../help/upgrade-to-2.md)）：

```
已设置 delivery = "skills"
注意：delivery 不再产生任何影响；OpenSpec 2.0 只安装 skills。
```

未知键和无效值会在保存任何内容前以退出码 1 失败：

```
Error: Invalid configuration key "bogus.key". Unknown top-level key "bogus".
Use "openspec-cn config list" to see available keys.
Pass --allow-unknown to bypass this check.
```

```
Error: Invalid configuration - profile: Invalid option: expected one of "core"|"custom"
```

如果配置文件存在但其内容不是 JSON 对象——无论是完全不是有效 JSON，还是其根是 `null`、数组之类的东西——`config set`、`config unset` 和 `config profile` 都会退出 1 并保持文件不变。用 `openspec-cn config edit` 修复它，或用 `openspec-cn config reset --all` 替换它：

```
Error: /home/you/.config/openspec/config.json could not be parsed, so it was left unchanged.
Fix it with "openspec-cn config edit", or reset it with "openspec-cn config reset --all".
```

在修复之前，遥测和 `openspec-cn update` 中的后台更新检查保持关闭。显式的 `openspec-cn version --check` 仍会运行。

### openspec-cn config unset

```bash
openspec-cn config unset profile
```

移除该键，让默认值再次生效。带内置默认值的键始终算作已设置，因此即使你从未设置过，它也会报告成功：

```
Unset profile (reverted to default)
```

完全没有任何值的键会打印 `Key "featureFlags.nothere" was not set`。两种情况都退出 0。无法解析的配置文件则退出 1，与 `config set` 相同。

### openspec-cn config reset

```bash
openspec-cn config reset --all      # 要求确认
openspec-cn config reset --all -y   # 无提示
```

**选项**

| 标志 | 作用 |
|---|---|
| `--all` | 必需。重置所有内容。 |
| `-y, --yes` | 跳过确认提示。 |

**输出**

```
Configuration reset to defaults
```

没有 `--all` 时它退出 1 并打印用法行。

**退出码**

- `0`：重置完成，或你在提示处回答了否。
- `1`：缺少 `--all`。
- `130`：提示被 Ctrl-C 取消。

### openspec-cn config edit

```bash
openspec-cn config edit
```

在 `$EDITOR`（回退到 `$VISUAL`）中打开配置文件，缺失时先用默认值创建。编辑器关闭后，文件会被校验。无效的 JSON 或无效的配置退出 1。

编辑器值可以携带参数和带引号的路径，例如 `code --wait` 或 `"/Applications/Sublime Text.app/Contents/SharedSupport/bin/subl" -w`。它会按词拆分而不经过 shell，因此 `$VAR`、`~` 和 `;` 都按字面传入。编辑器无法启动或非零退出时，会打印一行错误并退出 1。

未配置编辑器时退出 1：

```
Error: No editor configured
Set the EDITOR or VISUAL environment variable to your preferred editor
Example: export EDITOR=vim
```

### openspec-cn config profile

```bash
openspec-cn config profile        # 交互式选择器（需要终端）
openspec-cn config profile core   # 直接应用 core 配置
```

**参数**

| 参数 | 说明 |
|---|---|
| `name` | 可选的名称。目前只有 `core`。它选择 core 工作流。 |

没有名称时，交互式选择器会显示你当前的工作流，让你修改（复选框列表），打印差异，并在 OpenSpec 项目内提议为你运行 `openspec-cn update`。在非终端环境中它退出 1：

```
Interactive mode required. Use `openspec-cn config profile core` or set config via environment/flags.
```

**输出**

更改后的配置要等到项目更新后才会生效：

```
Config updated. Run `openspec-cn update` in your projects to apply.
```

**退出码**

- `0`：profile 已保存，或你保留了当前设置。
- `1`：名称未知、没有终端，或提议的 `openspec-cn update` 失败。
- `130`：选择器被 Ctrl-C 取消。

## openspec-cn list

列出变更，或配合 `--specs` 列出 specs。

```bash
openspec-cn list                    # 活跃变更，最近修改的在前
openspec-cn list --archived         # 已归档的变更
openspec-cn list --all              # 活跃与已归档的变更
openspec-cn list --specs            # specs 及需求数量
openspec-cn list --json             # 机器可读，包含已解析的根目录
```

行来自已解析根目录下的 `openspec/changes/` 和 `openspec/specs/`。默认的变更列表会跳过 `openspec/changes/archive/`。

**选项**

| 标志 | 作用 |
|---|---|
| `--specs` | 列出 specs 而不是变更。 |
| `--changes` | 列出变更。这是默认行为。 |
| `--archived` | 仅列出已归档的变更。不能与 `--specs` 组合。 |
| `--all` | 列出活跃和已归档的变更。不能与 `--specs` 组合。优先级高于 `--archived`。 |
| `--sort <order>` | `recent`（最后修改在前）或 `name`。默认：`recent`。specs 总是按名称排序。 |
| `--json` | 打印 JSON 而不是表格。 |
| `--store <id>` | 使用已注册的 store 作为 OpenSpec 根目录，而不是当前项目。 |

**输出**

每个变更一行：名称、任务状态、最后修改时间。状态列显示 `No tasks`、`2/5 tasks` 或 `✓ Complete`。

```
Changes:
  add-rate-limit     No tasks      just now
```

`--all` groups active and archived changes under separate headings. Each group uses the selected sort order:

```
Changes:
  add-rate-limit     No tasks      just now

Archived Changes:
  2026-08-10-add-login     ✓ Complete    2d ago
```

```
Specs:
  api     requirements 1
```

`--json` 增加任务计数和 `no-tasks`、`in-progress` 或 `complete` 的 `status`：

```json
{
  "changes": [
    {
      "name": "add-rate-limit",
      "completedTasks": 0,
      "totalTasks": 0,
      "lastModified": "2026-08-11T13:44:40.171Z",
      "status": "no-tasks"
    }
  ],
  "root": {
    "path": "/Users/you/projects/my-app",
    "source": "nearest"
  }
}
```

使用 `--archived` 或 `--all` 时，每个变更对象都包含一个 `archived` 布尔值。合并后的数组按所选排序方式排列。当某个已归档变更的被追踪任务文件中仍有未勾选任务时，其状态仍可为 `in-progress`。不带这两个标志时，JSON 形状保持不变。

空列表打印 `No active changes found.`、`No archived changes found.`、`No changes found.` 或 `No specs found.`，仍以 0 退出。

一个变更就是 `openspec/changes/` 直接下级的一个目录。与 spec 不同，变更不能嵌套在命名空间文件夹中。像 `changes/mobile/` 这样只包裹了一个变更（`changes/mobile/refresh-token/`）的文件夹会以 `not a change` 状态被列出，随后是一条点名这些嵌套目录的警告。`--json` 会给该条目标记一个 `nested` 数组，并添加顶层 `warnings` 数组。`show`、`status`、`validate` 和 `archive` 会用同样的消息拒绝该文件夹。要修复它，把变更上移，并把命名空间并入其名称：

```bash
mv openspec/changes/mobile/refresh-token openspec/changes/mobile-refresh-token
rmdir openspec/changes/mobile
```

**退出码**

- `0`：列表已打印，即使为空。
- `1`：找不到 OpenSpec 根目录（在项目外且没有 `--store`）。

## openspec-cn show

以 markdown 或 JSON 打印一个变更或 spec。

```bash
openspec-cn show add-rate-limit              # 变更：打印 proposal.md
openspec-cn show add-rate-limit --diff       # 变更：追加需求差异
openspec-cn show api                         # spec：打印 spec.md
openspec-cn show api --json --no-scenarios   # spec JSON，不含场景文本
```

没有名称时，show 会询问是变更还是 spec，然后列出可选项目。在非交互终端中它退出 1 并打印直接形式。

**参数**

| 参数 | 说明 |
|---|---|
| `item-name` | 要显示的变更或 spec，按目录名（`add-rate-limit`、`api`）。 |

**选项**

| 标志 | 作用 |
|---|---|
| `--json` | 打印结构化 JSON 而不是原始 markdown。 |
| `--type <change\|spec>` | 当变更和 spec 同名时选择类型。 |
| `--no-interactive` | 绝不提示：名称缺失即报错。 |
| `--deltas-only` | JSON、变更：将输出限制为增量。变更 JSON 本就是仅含增量，因此输出与普通 `--json` 相同。 |
| `--requirements-only` | `--deltas-only` 的已弃用别名。在 stderr 上警告。 |
| `--diff` | 变更：追加逐需求增量差异。对 specs 忽略并警告。 |
| `--requirements` | JSON、spec：保留需求文本，清空 `scenarios` 数组。 |
| `--no-scenarios` | JSON、spec：与 `--requirements` 输出相同。 |
| `-r, --requirement <id>` | JSON、spec：按从 1 开始的位置输出一个需求。不能与 `--requirements` 组合。 |
| `--store <id>` | 使用已注册的 store 作为 OpenSpec 根目录，而不是当前项目。 |

不适用于已解析类型的标志会在 stderr 上忽略并警告。

**输出**

文本模式是原始直通：变更打印其 `proposal.md`，spec 打印其 `spec.md`。

```
# Add rate limiting

## Why
Unauthenticated clients can exhaust the API.

## What Changes
- Add per-client rate limiting to the public API.
```

对于变更，`--diff` 先打印 proposal，然后是 `Specifications Changed (diffs)` 部分。ADDED 需求包含其完整文本。REMOVED 需求保留作者写的 Reason 和 Migration。RENAMED 需求显示 FROM 和 TO。MODIFIED 需求显示与匹配的主需求的统一差异。

如果 MODIFIED 标题仅在折叠大小写或空白后匹配，输出同时包含差异和一条警告：归档匹配是精确的。如果主 spec 或需求缺失，输出会警告并打印完整增量块。没有文本差异的 MODIFIED 块打印 `(no textual changes)`。

带 `--json` 的变更是增量形状：

```json
{
  "id": "add-rate-limit",
  "title": "Add rate limiting",
  "deltaCount": 1,
  "deltas": [
    {
      "spec": "api",
      "operation": "ADDED",
      "description": "Add requirement: The API SHALL limit each client to 100 requests per minute.",
      "requirement": {
        "name": "Rate limit",
        "text": "The API SHALL limit each client to 100 requests per minute.",
        "scenarios": [
          {
            "name": "Client exceeds the limit",
            "rawText": "- **WHEN** a client sends its 101st request within a minute\n- **THEN** the API responds 429"
          }
        ]
      },
      ...
    }
  ],
  "root": {
    "path": "/Users/you/projects/my-app",
    "source": "nearest"
  }
}
```

每条需求带有其 `name`，即 `Requirement:` 之后的标题文本。这是归档时用来匹配 MODIFIED、REMOVED 和 RENAMED 条目的名称。每个场景带有其 `name`，即 `Scenario:` 之后的标题文本。任一标题结尾的 `#` 序列不属于名称的一部分。

`--json --diff` 保持这个顶层形状。MODIFIED 增量会获得一个 `diff` 字符串、一个 `warning` 字符串，或两者。其他操作不变。空的 `diff` 字符串表示主块与增量块在文本上相同。

带 `--json` 的 spec 列出其需求及场景。需求和场景携带与变更 JSON 相同的 `name` 字段：

```json
{
  "id": "api",
  "title": "api",
  "overview": "Public HTTP API behavior.",
  "requirementCount": 1,
  "requirements": [
    {
      "name": "Health endpoint",
      "text": "The API SHALL expose a health endpoint.",
      "scenarios": [
        {
          "name": "Health check succeeds",
          "rawText": "- **WHEN** a client requests GET /health\n- **THEN** the API responds 200"
        }
      ]
    }
  ],
  "metadata": {
    "version": "1.0.0",
    "format": "openspec"
  },
  "root": {
    "path": "/Users/you/projects/my-app",
    "source": "nearest"
  }
}
```

未知名称会提示近似匹配：`Unknown item 'does-not-exist'. Did you mean: add-rate-limit, api?`。同时匹配变更和 spec 的名称会报错并请你指定 `--type`。

**退出码**

- `0`：项目已打印。
- `1`：名称未知或不明确、非终端下无名称、`-r` 索引越界、`--requirements` 与 `-r` 组合，或 `--diff` 无法读取增量或主 spec。

## openspec-cn view

打印 specs 和变更的单屏仪表盘。

```bash
openspec-cn view   # 单屏项目摘要
```

view 打印一次仪表盘后即退出。它不读取按键。变更按任务进度分组：草稿（还没有任务）、进行中（任务进行中，带进度条和百分比）、已完成（每个任务都已勾选）。specs 按需求数量列出，最多在前。

**选项**

| 标志 | 作用 |
|---|---|
| `--store <id>` | 使用已注册的 store 作为 OpenSpec 根目录，而不是当前项目。 |

**输出**

```
OpenSpec Dashboard

════════════════════════════════════════════════════════════
Summary:
  ● Specifications: 1 specs, 1 requirements
  ● Draft Changes: 1
  ● Active Changes: 0 in progress
  ● Completed Changes: 0

Draft Changes
────────────────────────────────────────────────────────────
  ○ add-rate-limit

Specifications
────────────────────────────────────────────────────────────
  ▪ api                            1 requirement

════════════════════════════════════════════════════════════

Use openspec-cn list --changes or openspec-cn list --specs for detailed views
```

当任何变更有任务进行中时，会出现一行 `Task Progress` 摘要。

每个活跃变更还会在其任务进度条下方显示其 schema 和制品状态：

```text
    └─ [spec-driven] proposal✓ specs→ design→ tasks✓
```

| 标记 | 制品状态 |
|---|---|
| `✓` | 其输出已存在。已有的 tasks 制品即使清单未完成也算完成。 |
| `→` | 它已就绪可创建。 |
| 无标记 | 它被缺失的依赖阻塞。 |
| `(skipped)` | 该变更跳过它。 |

若某个工作流无法加载，view 会打印警告并保留该变更的任务进度。运行 `openspec-cn status --change <name>` 单独查看该工作流。在 `openspec-cn view --store <id>` 之后，给 status 传递相同的 `--store <id>`。

**退出码**

- `0`：仪表盘已打印。
- `1`：找不到 OpenSpec 根目录（在项目外且没有 `--store`）。

## openspec-cn validate

检查变更和 specs 的结构问题。

```bash
openspec-cn validate add-rate-limit   # 一个变更或 spec，按名称
openspec-cn validate --all            # 每个变更和 spec
```

没有名称且没有批量标志时，validate 会提示你选择项目。在非交互终端中它退出 1 并打印批量标志。

**参数**

| 参数 | 说明 |
|---|---|
| `item-name` | 要校验的变更或 spec，按目录名（`add-rate-limit`、`api`）。 |

**选项**

| 标志 | 作用 |
|---|---|
| `--all` | 校验每个变更和 spec，以及在 `openspec/config.yaml` 存在 `lifecycle:` 块时校验该块。 |
| `--changes` | 校验每个变更。 |
| `--specs` | 校验每个 spec。 |
| `--archived` | 检查已归档变更中的任务完成情况，不校验其已应用的 spec 增量。 |
| `--strict` | 将警告视为失败。 |
| `--type <change\|spec>` | 当变更和 spec 同名时选择类型。 |
| `--json` | 打印结构化报告而不是文本。 |
| `--report <mode>` | 批量输出：`full`（默认）或 `findings`。需要显式的批量范围。 |
| `--concurrency <n>` | 批量运行中的最大并行校验数。默认：`OPENSPEC_CONCURRENCY`，否则 6。 |
| `--no-interactive` | 绝不提示：名称缺失或不明确即报错。 |
| `--store <id>` | 使用已注册的 store 作为 OpenSpec 根目录，而不是当前项目。 |

**输出**

批量运行会为每个项目打印一行状态，随后打印所有发现，最后以总计结尾：

```
✓ change/add-rate-limit
✓ spec/api
Totals: 2 passed, 0 failed (2 items)
```

使用 `--all` 且 config.yaml 中存在 `lifecycle:` 块时，运行会添加一个 `config/lifecycle` 项。在 `--json` 中它带有 `"id": "lifecycle"` 和 `"type": "config"`，且 `summary.byType` 会多出一个 `config` 条目。失败的块会逐条列出问题并指向解释它的命令：

```
✓ change/add-rate-limit
✗ config/lifecycle
  ✗ [ERROR] lifecycle: lifecycle.triggers[1] 设置了尚不支持的 'policy'。请将其移除：triggers 仅支持 'mode'（suggest 或 auto）。
汇总：通过 1 项，失败 1 项（共 2 项）
详情：openspec-cn lifecycle actions
```

`--changes`、`--specs` 和单项运行从不检查 `lifecycle:`。

**任务复选框发现**

进度只统计复选框，不统计其他任何东西，因此写成普通项目符号的任务文件会被读作零任务：`openspec-cn list` 和 `openspec-cn status` 报告没有工作，`openspec-cn archive` 也没有任何东西可标记为未完成。Validate 会在每个列出了工作但没有复选框的被跟踪任务文件上报告一条 `WARNING`：

```text
⚠ [WARNING] tasks.md: This change counts as 0 tasks: no line in its tracked task files is a checkbox, so "openspec-cn list" and "openspec-cn status" report no work and "openspec-cn archive" has nothing to flag as incomplete. Write each task as "- [ ] 1.1 Description".
```

该警告只在该变更的整个被跟踪集合中一个复选框都没有时才触发。真实清单旁边有一个纯文字文件不会被报告；一旦存在单个复选框，写作中的变更就会保留其进度。`--strict` 会把该警告变为失败。行号在 `--json` 报告中。

围栏代码块、HTML 注释、YAML front matter 和缩进代码不会被扫描，因此粘贴进来的终端示例绝不会被误认为任务清单。

**归档合并发现**

对于变更，validate 会针对当前主 specs 运行归档的合并构建器（不写任何文件）。它把合并冲突——例如缺少 `MODIFIED` 目标或存在冲突的 `ADDED` 需求——报告为 `INFO`：

```text
ℹ [INFO] api/spec.md: Archive would refuse this delta: api MODIFIED failed for header "### Requirement: Rate limiting" - not found
```

即使校验通过，这些发现也会出现，文本和 JSON 输出皆是如此。`INFO` 永远不会改变退出码，包括在 `--strict` 下也是如此：缺失的目标可能属于一个尚未归档的兄弟变更。已同步进主 specs 的增量遵循归档现有的合并规则。

此检查不会运行归档后续的合并后 spec 校验或退役检查。干净的报告不保证归档一定会成功。

若合并预检无法启动，一条 `INFO` 发现会解释原因。已有的校验发现和退出码保持不变。

失败的项目列出每个问题及修复方法：

```
Change 'add-rate-limit' has issues
✗ [ERROR] api/spec.md: ADDED "Rate limiting" must include at least one scenario
Next steps:
  - Ensure change has deltas in specs/: use headers ## ADDED/MODIFIED/REMOVED/RENAMED Requirements
  - Each requirement MUST include at least one #### Scenario: block
  - Debug parsed deltas: openspec-cn show add-rate-limit --json --deltas-only
```

`--json` 为本次运行打印一份报告：

```json
{
  "items": [
    {
      "id": "add-rate-limit",
      "type": "change",
      "valid": true,
      "issues": [],
      "durationMs": 2
    }
  ],
  "summary": {
    "totals": {
      "items": 1,
      "passed": 1,
      "failed": 0
    },
    "byType": {
      "change": {
        "items": 1,
        "passed": 1,
        "failed": 0
      }
    }
  },
  "version": "1.0",
  "root": {
    "path": "/Users/you/projects/my-app",
    "source": "nearest"
  }
}
```

`issues` 条目携带 `ERROR`、`WARNING` 或 `INFO` 级别的 `level`。

**退出码**

- `0`：每个已校验项目都通过，包括空的批量范围。
- `1`：某个项目失败、报告请求无效、`openspec/config.yaml` 无法读取或不是合法 YAML，或本次运行失败（例如名称未知或没有 OpenSpec 根目录）。无法读取或解析的配置会在检查任何项目之前中止运行；配合 `--json` 时，它会作为单条 `status` 条目报告，代码为 `unreadable_config` 或 `unparseable_config`。

### --report full|findings

为显式的批量校验范围选择输出：

- **`full`**：每个项目。这是默认值。显式的 `--report full` 保持现有输出形态，不添加报告元数据。
- **`findings`**：只输出有问题的项目，包括带警告或信息级发现的通过项目。每个项目仍会被校验。总计、严格模式行为和退出码均不变。

```bash
openspec-cn validate --all --report findings
openspec-cn validate --archived --report findings --json
```

**范围**

| 标志 | findings 的 `report.scope` |
|---|---|
| `--all` | `all` |
| `--changes` | `changes` |
| `--specs` | `specs` |
| `--changes --specs`，或与其他标志同用的 `--all` | `all` |
| `--archived` | `archived` |

两种显式报告模式都会拒绝：位置参数 item-name、缺少批量范围，以及 archive 范围与活跃范围组合使用。

#### findings 文本输出

**人类可读输出**：stdout 打印 `Scope: <scope> (<count> items)`，然后是总计。没有带问题的项目时：

```text
Scope: all (2 items)
No item findings.
Totals: 2 passed, 0 failed (2 items)
```

带问题项目的标签、严重级别标签、路径和消息打印到 stderr。活跃范围失败时在总计之后保留 `Details:` 重跑提示。现有的 root 横幅和进度输出可能出现在报告之前。

#### findings JSON 输出

`--report findings --json` 打印单个文档。本例中有两个干净的项目：

```json
{
  "report": {
    "kind": "validation-findings",
    "version": "1.0",
    "scope": "all",
    "returnedItems": 0,
    "totalItems": 2
  },
  "itemFindings": [],
  "summary": {
    "totals": { "items": 2, "passed": 2, "failed": 0 },
    "byType": {
      "change": { "items": 1, "passed": 1, "failed": 0 },
      "spec": { "items": 1, "passed": 1, "failed": 0 }
    }
  },
  "root": { "path": "/Users/you/projects/my-app", "source": "nearest" }
}
```

- **`report.kind` 与 `report.version`**：标识 `validation-findings` 形态，版本 `1.0`。没有顶层 `version` 或 `items`。
- **`report.returnedItems` 与 `report.totalItems`**：分别统计返回的记录数和所有已校验项目数。
- **`itemFindings`**：`issues` 数组非空的完整项目记录。包含 `ERROR`、`WARNING` 和 `INFO` 问题。每条记录保留 `id`、`type`、`valid`、`issues` 和 `durationMs`。已归档项目使用 `type: "change"`。
- **`summary`**：完整运行的总计与按类型计数，而不是返回子集的计数。空范围的总计为零并退出 0。
- **`root`**：与完整报告相同的已选根目录元数据。

**记录保真**：返回的项目保持其在完整报告中的顺序以及项目或问题上的任何附加字段。过滤不会改写消息或位置，包括可选的 `line` 和 `column` 字段。

**命令失败**：根目录选择或项目发现失败时保留现有 `status` 诊断并退出 1。它们不会返回已完成的 findings 报告或成功的空报告。

#### 无效的报告请求

两种显式报告模式都会在根目录选择或项目发现之前拒绝这些请求：

- 不支持的 report 值，包括空字符串。
- 位置参数 item-name，即使带有批量标志。
- 没有显式的批量范围。
- `--archived` 与 `--all`、`--changes` 或 `--specs` 组合。

在 JSON 模式下，被拒绝的请求以仅含单元素 `status` 数组的形式退出 1。没有 `root` 或报告载荷：

```bash
openspec-cn validate --all --report bogus --json
```

```json
{
  "status": [
    {
      "severity": "error",
      "code": "invalid_validation_report_request",
      "message": "Unknown validation report 'bogus'.",
      "fix": "Use --report full|findings with --all, --changes, --specs, or --archived, without an item name. Do not combine archived and active scopes."
    }
  ]
}
```

人类可读模式把错误打印到 stderr。不带值的裸 `--report` 是 Commander 在 stderr 上的语法错误，包括与 `--json` 同用；它不使用这个诊断信封。

#### 从外部过滤完整报告

对于自定义 JSON 视图，使用 `jq` 或 PowerShell 过滤完整报告。这些脚本示例保留校验退出码，并保持命令错误文档原样。

在 Bash 中配合 `jq`：

```bash
if validation_json=$(openspec-cn validate --all --json); then
  validation_exit=0
else
  validation_exit=$?
fi
printf '%s\n' "$validation_json" |
  jq 'if has("items") then .items |= map(select(.issues | length > 0)) else . end'
exit "$validation_exit"
```

在 PowerShell 中：

```powershell
$validationJson = openspec-cn validate --all --json
$validationExit = $LASTEXITCODE
$validationReport = $validationJson | ConvertFrom-Json
if ($validationReport.PSObject.Properties.Name -contains 'items') {
  $validationReport.items = @($validationReport.items | Where-Object { $_.issues.Count -gt 0 })
}
$validationReport | ConvertTo-Json -Depth 100
exit $validationExit
```

这些自定义视图保留完整报告的键，但省略干净的项目。它们既不是完整的 full-v1 报告，也不是版本化的 `--report findings` 形态。

## openspec-cn archive

把已完成的变更移入归档并更新主 specs。

与 AI Agent 协作时，请使用 [archive skill](skills.md#openspec-archive-change)。CLI 采用固定的合并规则，可能会拒绝那些 skill 能结合上下文协调处理的 spec 变更。

**维护模式：** 我们会修复确定性合并实现中的缺陷，但不打算新增合并功能。现有 CLI 工作流继续受支持。我们打算替换合并实现，并会在做出破坏性变更之前为脚本和 CI 提供迁移路径。见 [#2033](https://github.com/Fission-AI/OpenSpec/issues/2033)。

```bash
openspec-cn archive add-rate-limit -y                # 归档一个变更，合并其增量
openspec-cn archive add-rate-limit -y --skip-specs   # 归档而不改动 specs
```

没有名称时，archive 会提示你选择变更。在非交互终端中它退出 1 并打印重新运行的命令。

**参数**

| 参数 | 说明 |
|---|---|
| `change-name` | 要归档的变更，按目录名（`add-rate-limit`）。 |

**选项**

| 标志 | 作用 |
|---|---|
| `-y, --yes` | 对所有确认都回答是：spec 更新、未完成任务、跳过校验。 |
| `--skip-specs` | 归档而不改动主 specs（基础设施、工具或仅文档变更）。 |
| `--no-validate` | 跳过校验。archive 会先请你确认，`-y` 会替你做答。 |
| `--json` | 打印结构化结果而不是文本。需要 `--yes` 来确认 spec 更新。 |
| `--store <id>` | 使用已注册的 store 作为 OpenSpec 根目录，而不是当前项目。 |

**输出**

成功的运行会报告任务状态、预览 spec 更新、应用它们，并命名归档目录：

```
Task status: ✓ Complete

Specs to update:
  api: update
Applying changes to openspec/specs/api/spec.md:
  + 1 added
Totals: + 1, ~ 0, - 0, → 0
Specs updated successfully.
Change 'add-rate-limit' archived as '2026-08-11-add-rate-limit'.
```

变更目录整体移入 `openspec/changes/archive/2026-08-11-add-rate-limit/`，名称前加上今天的日期。每个增量合并到其主 spec：上面的 ADDED 需求被追加到 `openspec/specs/api/spec.md`。没有 `-y` 时，archive 会显示预览并在更新前询问。拒绝仍会归档变更并保持 specs 不变。

带 `--json --yes`：

```json
{
  "archive": {
    "change": "add-rate-limit",
    "archivedAs": "2026-08-11-add-rate-limit",
    "path": "/Users/you/projects/my-app/openspec/changes/archive/2026-08-11-add-rate-limit",
    "specsUpdated": true,
    "totals": {
      "added": 1,
      "modified": 0,
      "removed": 0,
      "renamed": 0
    }
  },
  "root": {
    "path": "/Users/you/projects/my-app",
    "source": "nearest"
  }
}
```

archive 会先校验变更并拒绝失败的变更：

```
Validation errors in change delta specs:
  ✗ ADDED "Rate limiting" must include at least one scenario

Validation failed. Please fix the errors before archiving.
To skip validation (not recommended), use --no-validate flag.
```

未完成任务会警告但不会阻止。交互式 archive 会询问是否继续，`-y` 自行继续：

```
Task status: 1/2 tasks
Warning: 1 incomplete task(s) found. Continuing due to --yes flag.
```

**退出码**

- `0`：变更已归档，无论是否更新了 specs。
- `1`：校验失败、变更名称未知，或需要确认却无法读取答案。

## openspec-cn new

创建新的变更目录。

```bash
openspec-cn new change add-caching                                # 仅元数据
openspec-cn new change add-search --goal "Users can search docs"  # 记录目标
```

`new` 有一个子命令：`new change <name>`。它创建 `openspec/changes/<name>/`，其中包含一个[`.openspec.yaml` 元数据文件](configuration/change-metadata.md)：

```yaml
schema: spec-driven
created: 2026-08-11
```

在链接了[预设](../customize/presets.md)的项目中，该文件用 `preset` 代替 `schema`。

制品（proposal、specs、design、tasks）不会在此搭脚手架。你稍后编写它们，`openspec-cn status` 会告诉你下一个是哪个。

**参数**

| 参数 | 说明 |
|---|---|
| `name` | 变更的目录名（`add-caching`）。 |

**选项**

| 标志 | 作用 |
|---|---|
| `--description <text>` | 同时在变更目录中创建带此文本的 `README.md`。 |
| `--goal <text>` | 在 `.openspec.yaml` 中存储一行 `goal:`。 |
| `--preset <name>` | 该变更使用的[预设](../customize/presets.md)。默认：`openspec/config.yaml` 中链接的第一个。 |
| `--schema <name>` | 不使用预设时该变更的工作流 schema。默认：`spec-driven`，唯一随附的 schema。不能与 `--preset` 组合。 |
| `--json` | 以 JSON 打印已创建的变更而不是文本。 |
| `--store <id>` | 使用已注册的 store 作为 OpenSpec 根目录，而不是当前项目。 |

**输出**

```
Created change 'add-caching' at openspec/changes/add-caching/
Schema: spec-driven
Next: openspec-cn status --change add-caching
```

若变更使用预设，`Schema:` 之后会有一行 `Preset:`，且下面的 JSON 在 `change` 中带有 `preset` 字段。

当没有找到 `openspec/` 目录时，`new change` 会在你当前所在的位置创建一个，并说明这一点：

```
Created change 'add-caching' at openspec/changes/add-caching/
Schema: spec-driven
Next: openspec-cn status --change add-caching

Note: no OpenSpec root was found here, so one was created at openspec/.
Run `openspec-cn init` to finish setting this project up, or delete that directory if you meant a different project.
```

该提示会与其他人类可读输出一起写入 stdout，且绝不会在 `--json` 时出现。

带 `--json`，在已存在 `openspec/` 的项目中：

```json
{
  "change": {
    "id": "add-caching",
    "path": "/Users/you/projects/my-app/openspec/changes/add-caching",
    "metadataPath": "/Users/you/projects/my-app/openspec/changes/add-caching/.openspec.yaml",
    "schema": "spec-driven"
  },
  "root": {
    "path": "/Users/you/projects/my-app",
    "source": "nearest"
  }
}
```

当没有找到 `openspec/` 目录且 `new change` 创建了一个时，JSON 结构相同。`root.path` 是你运行命令时所在的目录，`root.source` 读作 `implicit`：

```json
"root": {
  "path": "/Users/you/projects/my-app",
  "source": "implicit"
}
```

**退出码**

- `0`：变更已创建。
- `1`：变更已存在、schema 未知、预设未链接，或同时使用了 `--preset` 和 `--schema`。

## openspec-cn status

报告一个变更或每个活跃变更的制品完成状态。

```bash
openspec-cn status --change add-rate-limit          # 清单视图
openspec-cn status --change add-rate-limit --json   # 结构化报告
openspec-cn status --all                            # 每个活跃变更
openspec-cn status --all --json                     # 一份批量报告
```

当存在活跃变更时，必须恰好使用 `--change` 或 `--all` 之一。两者都不给时，status 退出 1 并列出可用的变更，即使只有一个：

```text
✖ Error: Missing required option --change (or --all for every active change). Available changes:
  add-rate-limit
```

当项目没有活跃变更时，status 打印 `No active changes. Create one with: openspec-cn new change <name>` 并以 0 退出，即使两个标志都不给。带 `--all --json` 时，同样的空状态是 `{ "changes": [], "message": "No active changes.", "root": ... }`。

**选项**

| 标志 | 作用 |
|---|---|
| `--change <id>` | 要报告的变更，按目录名。 |
| `--all` | 报告每个活跃变更，按名称排序。不能与 `--change` 组合。 |
| `--schema <name>` | 覆盖该变更的 schema。未知名称是错误。 |
| `--json` | 打印结构化报告而不是文本。 |
| `--store <id>` | 使用已注册的 store 作为 OpenSpec 根目录，而不是当前项目。 |

**输出**

schema 制品的清单：`[x]` 已完成，`[ ]` 可编写，`[-]` 受阻，直到其依赖的制品存在。

```
Change: add-rate-limit
Schema: spec-driven
Change root: /Users/you/projects/my-app
Progress: 2/4 artifacts complete

[x] proposal
[x] specs
[ ] design
[-] tasks (blocked by: design)

Next: openspec-cn instructions design --change "add-rate-limit" --json
```

若变更使用[预设](../customize/presets.md)，`Schema:` 之后会有一行 `Preset:`，且 JSON 带有 `preset` 字段。

`Next:` 行会点出唯一一个能推进该变更的命令，因此 `openspec-cn status` 足以在新会话中把某个变更重新拾起。规划尚未完成时，它点出下一个就绪的制品；当所有规划制品都存在后，则点出 `openspec-cn instructions apply`：

```
[x] proposal
[x] specs
[x] design
[x] tasks

All planning artifacts complete!
Next: openspec-cn instructions apply --change "add-rate-limit" --json
```

只要解析出的根是 store，它就会带上 `--store <id>`，并点出与 JSON `nextSteps` 句子相同的命令。

`--json` 增加逐制品依赖、解析后的文件路径，以及建议的下一步。已精简：

```json
{
  "changeName": "add-rate-limit",
  "schemaName": "spec-driven",
  "isComplete": false,
  "nextSteps": [
    "Run openspec-cn instructions design --change \"add-rate-limit\" --json before writing that artifact."
  ],
  "artifacts": [
    {
      "id": "proposal",
      "outputPath": "proposal.md",
      "status": "done",
      "requires": []
    },
    {
      "id": "design",
      "outputPath": "design.md",
      "status": "ready",
      "requires": [
        "proposal"
      ]
    },
    {
      "id": "tasks",
      "outputPath": "tasks.md",
      "status": "blocked",
      "requires": [
        "specs",
        "design"
      ],
      "missingDeps": [
        "design"
      ]
    }
  ]
}
```

带 `--all --json` 时，`changes` 为每个变更包含相同的状态对象，没有逐变更的 `root`。选定的根目录在信封上出现一次。此示例精简了上面展示的逐变更状态字段：

```json
{
  "changes": [
    {
      "changeName": "add-rate-limit",
      "schemaName": "spec-driven",
      "artifacts": []
    }
  ],
  "root": {
    "path": "/Users/you/projects/my-app",
    "source": "nearest"
  }
}
```

如果某个变更无法加载，批量会继续。它的条目包含 `changeName` 和一个 `status` 诊断，其余条目仍可用。命令以 1 退出，包括 JSON 模式，这样 CI 不会把不完整的报告当作成功。JSON 输出仍是一份可解析的文档。

**退出码**

- `0`：每个请求的状态都已打印；空的 `--all` 报告也以 0 退出。
- `1`：请求的变更加载失败、缺少 `--change` 或 `--all`、两个标志被组合、变更不存在，或 schema 覆盖未知。

<a id="openspec-instructions"></a>

## openspec-cn instructions

打印创建制品或变更、apply 或 archive 的指令。你的 Agent 会在工作流期间运行此命令，为下一步获取指令文本。

```bash
openspec-cn instructions create                             # 创建新变更的输入
openspec-cn instructions proposal --change add-rate-limit   # 如何编写一个制品
openspec-cn instructions apply --change add-rate-limit      # 如何实现该变更
openspec-cn instructions archive --change add-rate-limit    # 归档的输入
```

**参数**

| 参数 | 说明 |
|---|---|
| `artifact` | schema 中的制品 id（`spec-driven` 中为 `proposal`、`specs`、`design`、`tasks`），或保留字 `create`、`apply` 和 `archive`。带 `--change` 时，`create` 会改为读取 schema 中名为 `create` 的制品。 |

**选项**

| 标志 | 作用 |
|---|---|
| `--change <id>` | 为其生成指令的变更。必需，`create` 除外。 |
| `--schema <name>` | 覆盖该变更的 schema。使用 `create` 时不带预设。 |
| `--preset <name>` | 仅用于 `create`：该变更将使用的[预设](../customize/presets.md)。默认：`openspec/config.yaml` 中链接的第一个。不能与 `--schema` 组合。 |
| `--json` | 打印结构化对象而不是文本。 |
| `--store <id>` | 使用已注册的 store 作为 OpenSpec 根目录，而不是当前项目。 |

**输出**

制品形式打印一个指令块：任务、要写入的文件、如何编写、制品的模板，以及完成它会解锁什么。

```
<artifact id="proposal" change="add-rate-limit" schema="spec-driven">

<task>
Create the proposal artifact for change "add-rate-limit".
Initial proposal document outlining the change
</task>

<output>
Write to: /Users/you/projects/my-app/openspec/changes/add-rate-limit/proposal.md
</output>

<instruction>
Create the proposal document that establishes WHY this change is needed.
...
```

`apply` 打印上下文文件、任务进度和进行中的指令：

```
## Apply: add-rate-limit
Schema: spec-driven

### Context Files
- proposal: /Users/you/projects/my-app/openspec/changes/add-rate-limit/proposal.md
- specs: /Users/you/projects/my-app/openspec/changes/add-rate-limit/specs/api/spec.md
- tasks: /Users/you/projects/my-app/openspec/changes/add-rate-limit/tasks.md

### Progress
1/3 complete

### Tasks
- [x] 1.1 Add rate limit middleware
- [ ] 1.2 Return 429 with Retry-After header
- [ ] 1.3 Add tests for burst traffic

### Instruction
Read context files, work through pending tasks, mark complete as you go.
Pause if you hit blockers or need clarification.

No project context or operation guidance configured.
```

若变更使用[预设](../customize/presets.md)，每种形式都会包含预设的设置。它还会打印一行 `Preset:`，其 JSON 带有 `preset` 字段。

当必需制品缺失时，`apply` 会报告 `### ⚠️ 已阻塞` 并列出它们。`archive` 打印变更名称，外加来自配置的任何项目上下文和操作指引。未配置时它会说明，仅此而已。

带 `--json` 时，每种形式返回一个对象。制品形式以：

```json
{
  "changeName": "add-rate-limit",
  "artifactId": "proposal",
  "schemaName": "spec-driven",
  "changeDir": "/Users/you/projects/my-app/openspec/changes/add-rate-limit",
  ...
```

开头，并继续包含 `outputPath`、`existingOutputPaths`、完整的 `instruction` 和 `template` 字符串、`dependencies`、`unlocks` 和 `root`。`apply` 形式携带 `contextFiles`、`progress`、`trackingFiles`、`tasks`（已弃用）、`taskTrackingConfigured`、`state`（`blocked`、`ready`、`all_done`）和 `instruction`。

`create` 不需要变更。它打印项目上下文，带 `--json` 时返回 `context`（若有）、`root` 和下面的 lifecycle 字段。没有 OpenSpec 根目录时它以 1 退出，JSON 带有 `"root": null` 和一条 `status` 诊断。

`trackingFiles` 列出存放该变更任务的每个文件的绝对路径。在这些文件中读取并勾选任务，计数取自 `progress`（`total`、`complete`、`remaining`）。当 schema 不追踪任务或尚不存在被追踪文件时，该列表为空。

```json
"progress": { "total": 3, "complete": 1, "remaining": 2 },
"trackingFiles": [
  "/Users/you/projects/my-app/openspec/changes/add-rate-limit/tasks.md"
]
```

`tasks` 已弃用。它会保留到下一个主版本（[#2487](https://github.com/Fission-AI/OpenSpec/issues/2487)）；请改用 `trackingFiles` 和 `progress`。

每条 `tasks` 条目带有 `id`、`description`、`done`、`sourcePath` 和 `line`。`sourcePath` 是提供该任务的被追踪文件的绝对路径。`line` 是该任务复选框在文件中从 1 开始的行号。`description` 是任务的完整文本：换行到多行的任务会返回为一行，末尾的 `\` 换行符会被移除。

`taskTrackingConfigured` 始终是布尔值：当 schema 设置了非空的 [`apply.tracks`](schemas/schema-yaml.md#tracks) 时为 `true`（即使没有文件匹配），否则为 `false`。若某个匹配的追踪文件无法读取，`unavailableTrackingFiles` 会包含其绝对 `path` 和错误 `reason`，该文件仍会列在 `trackingFiles` 中。当所有匹配的文件都可读取时，省略该字段。可读取的文件仍会贡献到 `tasks` 和 `progress`，但在每个匹配的文件都被读取之前，`state` 不能为 `all_done`。

**退出码**

- `0`：指令已打印。
- `1`：制品未知、变更未知、schema 未知、预设未链接，或缺少 `--change`。每个错误都会列出有效值。没有 OpenSpec 根目录时 `create` 以 1 退出。

**生命周期字段**

当该步骤的 hooks 配置了[生命周期操作](../customize/lifecycle-actions.md)时，`create`、`apply` 和 `archive` 会带上一个可选的 `lifecycle` 字段：

| 字段 | 内容 |
|---|---|
| `before` | `change.<step>.before` 的操作，按 trigger 顺序。 |
| `completed` | `change.<step>.completed` 的操作，按 trigger 顺序。 |
| `handling` | 给 Agent 的指令：何时运行每个操作，以及如何遵守其 mode。措辞可能随版本变化。 |

每个操作带有 `id`、`mode`、`title`、`instructions`，以及设置过时的 `description`。没有操作的检查点会被省略；没有 trigger 匹配时整个 `lifecycle` 会被省略。

```json
"lifecycle": {
  "before": [
    {
      "id": "check-requirements",
      "mode": "suggest",
      "title": "Check linked requirements before implementation",
      "description": "Flag missing or conflicting requirements from the linked issue.",
      "instructions": "Read the change's planning artifacts and its linked issue.\n..."
    }
  ],
  "handling": "..."
}
```

当 `lifecycle:` 块无效时，输出改为携带 `lifecycleError`，含 `message`、`issues`（每个问题一个字符串）和 `fix`。其余输出不变，命令仍以 0 退出。文本输出把同样的信息打印在 `### 生命周期动作` 或 `### 生命周期配置错误` 下。

**内置工作流如何使用这些字段**

- Create hooks 作用于全部五个创建类工作流：New、Propose、Fast-forward、确认后的 Explore 捕获和 Onboard。创建失败会跳过 completed，恢复已有变更不会重放 Create 操作。
- 被阻塞的 Apply 跳过两个检查点。暂停的 Apply 跳过 completed。已完成的 Apply 只再运行 completed 一次。
- Archive 取消或 preflight 冲突会跳过两个检查点。Bulk Archive 逐个变更处理。即使没有 spec 同步，移动成功后仍会执行 completed。
- 初次 Archive 或 Bulk Archive 的 instructions 读取失败时，可以没有操作继续，但返回 `lifecycleError` 会停止相关写入。
- 内置工作流使用初始操作的操作列表。

<a id="openspec-lifecycle"></a>

## openspec-cn lifecycle

检查 `openspec/config.yaml` 中 `lifecycle:` 下配置的[生命周期操作](../customize/lifecycle-actions.md)。它有一个子命令。

<a id="openspec-lifecycle-actions"></a>

### openspec-cn lifecycle actions

按 hook 列出已配置的操作。它不执行任何操作，也不启动 Agent。

```bash
openspec-cn lifecycle actions                                    # 每个有 trigger 的 hook
openspec-cn lifecycle actions --at change.apply.before           # 一个 hook，带指令
openspec-cn lifecycle actions --at change.apply.before --json    # 一个 hook，供 skills 和脚本使用
```

**选项**

| 标志 | 作用 |
|---|---|
| `--at <hook>` | 显示一个 hook 的操作，按 trigger 顺序，并带其指令。接受内置 hook 或 `custom.` hook。 |
| `--json` | 打印结构化对象而不是文本。 |
| `--store <id>` | 使用已注册的 store 作为 OpenSpec 根目录，而不是当前项目。 |

**输出**

不带 `--at` 时，按其首个 trigger 出现的顺序打印每个有 trigger 的 hook，操作按 trigger 顺序编号：

```text
生命周期动作（/Users/you/projects/my-app）

change.apply.before
  1. check-requirements (suggest): Check linked requirements before implementation
     Flag missing or conflicting requirements from the linked issue.

查看单个钩子及其指令：openspec-cn lifecycle actions --at <hook>
```

没有配置时它打印 `未配置生命周期动作。` 并以 0 退出。带 `--json` 时返回 `root` 和 `hooks`，后者是 `{ hook, actions }` 的列表。

带 `--at` 时，文本形式把每个操作的指令加为 `|` 行。有效但没有 trigger 的 hook 会打印 `未为 <hook> 配置生命周期动作。`。JSON 形式返回 `hook`、`root` 和 `actions`：

```json
{
  "hook": "change.apply.before",
  "root": {
    "path": "/Users/you/projects/my-app",
    "source": "nearest"
  },
  "actions": [
    {
      "id": "check-requirements",
      "mode": "suggest",
      "title": "Check linked requirements before implementation",
      "description": "Flag missing or conflicting requirements from the linked issue.",
      "instructions": "Read the change's planning artifacts and its linked issue.\n..."
    }
  ]
}
```

在链接了[预设](../customize/presets.md)的项目中，每个预设的操作跟在项目自己的之后，位于一行 `Preset:` 下：

```text
Preset: strict-tdd

change.apply.completed
  1. verify-tests (auto): Run the whole test suite
```

带 `--json` 时，`presets` 列表保存每个预设的 `name` 及其 `hooks`，或带 `--at` 时的 `actions`。操作不可用的预设改为带上 `error`，命令仍以 0 退出。

有效但没有 trigger 的 hook，其 `actions` 为 `[]`。没有 `title` 的操作以其 id 作为标题。

无效的 hook 名称或无效的 `lifecycle:` 块会打印每个问题和修复方法：

```text
错误：lifecycle.triggers[1] 设置了尚不支持的 'policy'。请将其移除：triggers 仅支持 'mode'（suggest 或 auto）。
修复：修复 /Users/you/projects/my-app/openspec/config.yaml 中的 lifecycle:，然后用 openspec-cn lifecycle actions 检查。
```

带 `--json` 时，失败返回 `status` 列表代替 `actions`。每项带一个 `code`。hook 错误用 `invalid_lifecycle_hook`，配置错误用 `invalid_lifecycle_config`。根目录选择错误使用自己的代码，例如没有本地根目录但存在已注册 stores 时的 `no_root_with_registered_stores`。

**退出码**

- `0`：操作已列出，包括空列表。
- `1`：无效的 hook 名称、无效的 `lifecycle:` 块，或根目录选择错误。

## openspec-cn templates

打印 schema 制品解析后的模板路径。

```bash
openspec-cn templates          # 默认 schema：spec-driven
openspec-cn templates --json   # 制品 id 到路径的映射
```

**选项**

| 标志 | 作用 |
|---|---|
| `--schema <name>` | 要解析的 schema。默认：`spec-driven`。 |
| `--json` | 打印制品 id 到模板路径的 JSON 映射。 |

**输出**

```
Schema: spec-driven
Source: package

proposal:
  /usr/local/lib/node_modules/@fission-ai/openspec/schemas/spec-driven/templates/proposal.md
specs:
  /usr/local/lib/node_modules/@fission-ai/openspec/schemas/spec-driven/templates/spec.md
design:
  /usr/local/lib/node_modules/@fission-ai/openspec/schemas/spec-driven/templates/design.md
tasks:
  /usr/local/lib/node_modules/@fission-ai/openspec/schemas/spec-driven/templates/tasks.md
```

`Source` 说明 schema 从哪里解析：`project`（你项目中的 `openspec/schemas/`）、`user`（全局覆盖）或 `package`（内置于 CLI）。project 优先于 user，user 优先于 package。

```json
{
  "proposal": {
    "path": "/usr/local/lib/node_modules/@fission-ai/openspec/schemas/spec-driven/templates/proposal.md",
    "source": "package"
  },
  "specs": {
    "path": "/usr/local/lib/node_modules/@fission-ai/openspec/schemas/spec-driven/templates/spec.md",
    "source": "package"
  },
  "design": {
    "path": "/usr/local/lib/node_modules/@fission-ai/openspec/schemas/spec-driven/templates/design.md",
    "source": "package"
  },
  "tasks": {
    "path": "/usr/local/lib/node_modules/@fission-ai/openspec/schemas/spec-driven/templates/tasks.md",
    "source": "package"
  }
}
```

**退出码**

- `0`：路径已打印。
- `1`：schema 未知。错误会列出可用的 schemas。

<a id="openspec-schemas"></a>

## openspec-cn schemas

列出可用的工作流 schemas。

```bash
openspec-cn schemas          # 名称、描述、制品顺序
openspec-cn schemas --json   # 机器可读，供 Agent 使用
```

**选项**

| 标志 | 作用 |
|---|---|
| `--json` | 以 JSON 输出（供 Agent 使用）。 |

**输出**

```
Available schemas:

  spec-driven
    Default OpenSpec workflow - proposal → specs → design → tasks
    Artifacts: proposal → specs → design → tasks
```

来自你项目的 schemas 标记为 `(project)`，全局覆盖标记为 `(user override)`。

```json
[
  {
    "name": "spec-driven",
    "description": "Default OpenSpec workflow - proposal → specs → design → tasks",
    "artifacts": [
      "proposal",
      "specs",
      "design",
      "tasks"
    ],
    "source": "package"
  }
]
```

**退出码**

- `0`：schemas 已列出。
- `1`：无法读取 schema 列表。

## openspec-cn schema

检查、fork 或创建 schema（实验性）。每个子命令都先在 stderr 上打印 `Note: Schema commands are experimental and may change.`。

```bash
openspec-cn schema which spec-driven          # schema 从哪里解析
openspec-cn schema fork spec-driven my-flow   # 把 schema 复制进项目
openspec-cn schema init my-schema             # 从零创建 schema
```

| 子命令 | 作用 |
|---|---|
| `which` | 显示 schema 从哪里解析。 |
| `validate` | 检查 schema 的结构和模板。 |
| `fork` | 把现有 schema 复制进项目以便自定义。 |
| `init` | 创建新的项目本地 schema。 |

Schemas 从三个位置解析。第一个匹配生效：

| 来源 | 位置 |
|---|---|
| `project` | 当前项目中的 `openspec/schemas/`。 |
| `user` | `~/.local/share/openspec/schemas/`（尊重 `XDG_DATA_HOME` 和 Windows 的 `%LOCALAPPDATA%`）。 |
| `package` | 随 CLI 附带的 schemas。`spec-driven` 在这里。 |

<a id="openspec-schema-which"></a>

### openspec-cn schema which

显示 CLI 将使用哪份 schema 副本。

```bash
openspec-cn schema which spec-driven
openspec-cn schema which --all        # 每个 schema，按来源分组
```

**参数**

| 参数 | 说明 |
|---|---|
| `name` | 要查找的 schema。除 `--all` 外必需。两者都不给时，which 退出 1。 |

**选项**

| 标志 | 作用 |
|---|---|
| `--all` | 列出每个 schema 及其解析来源。 |
| `--json` | 以 JSON 打印解析结果。 |

**输出**

```
Schema: spec-driven
Source: package
Path: /usr/local/lib/node_modules/@fission-ai/openspec/schemas/spec-driven
```

当更高优先级的副本遮蔽另一个副本时，`Shadows:` 部分列出被遮蔽的副本。带 `--json`：

```json
{
  "name": "my-flow",
  "source": "project",
  "path": "/Users/you/projects/my-app/openspec/schemas/my-flow",
  "shadows": []
}
```

未知名称退出 1 并列出可用的 schemas。

<a id="openspec-schema-validate"></a>

### openspec-cn schema validate

检查 schema 的结构和模板。

```bash
openspec-cn schema validate spec-driven   # 一个 schema，来自任何来源
openspec-cn schema validate               # 每个项目本地 schema
```

它验证 `schema.yaml` 存在且能解析、结构符合 schema 格式、每个制品的模板文件都存在于 schema 的 `templates/` 目录内，以及依赖图没有环或未知引用，包括 `apply.requires` 中的引用。`apply.tracks` 的值若与某个制品的 `generates` 值不完全相等，会打印一行 `warning:` 但不会让校验失败，因为此时 OpenSpec 无法判断该文件属于哪个制品的进度。

**选项**

| 标志 | 作用 |
|---|---|
| `--json` | 打印结构化报告而不是文本。 |
| `--verbose` | 打印每个校验步骤。 |

**输出**

```
✓ Schema 'spec-driven' is valid
```

没有名称时，每个项目 schema 在 `Validation Results:` 标题下各占一行。失败的 schema 列出其问题并以 1 退出：

```
✗ Schema 'my-schema' has errors:
  error: Template file 'tasks.md' not found for artifact 'tasks'
```

### openspec-cn schema fork

把现有 schema 复制进项目，以便你可以自定义它。

```bash
openspec-cn schema fork spec-driven my-flow
```

**参数**

| 参数 | 说明 |
|---|---|
| `source` | 要复制的 schema，来自任何来源位置。 |
| `name` | 副本的名称。kebab-case（`my-workflow`）。默认：`<source>-custom`。 |

**选项**

| 标志 | 作用 |
|---|---|
| `--force` | 覆盖已存在的目标 schema。 |
| `--json` | 以 JSON 打印结果。 |

**输出**

```
✔ Forked 'spec-driven' to 'my-flow'

Source: /usr/local/lib/node_modules/@fission-ai/openspec/schemas/spec-driven (package)
Destination: /Users/you/projects/my-app/openspec/schemas/my-flow
```

fork 落在 `openspec/schemas/`，其 `schema.yaml` 中的 `name:` 字段会被重写为新名称：

```
openspec/schemas/my-flow/
├── schema.yaml
└── templates/
    ├── design.md
    ├── proposal.md
    ├── spec.md
    └── tasks.md
```

已存在的目标除非传入 `--force`，否则是错误。保留源名称的 fork 会遮蔽原版。

### openspec-cn schema init

用起始模板创建新的项目本地 schema。

```bash
openspec-cn schema init my-schema --description "Lightweight flow" --artifacts proposal,tasks
```

在交互式终端中，没有 `--description` 和 `--artifacts` 时，init 会提示输入描述、制品清单，以及是否让该 schema 成为项目默认。在终端外它使用下面的默认值。

**参数**

| 参数 | 说明 |
|---|---|
| `name` | 新 schema 的名称。kebab-case（`my-workflow`）。 |

**选项**

| 标志 | 作用 |
|---|---|
| `--description <text>` | Schema 描述。默认：`Custom workflow schema for <name>`。 |
| `--artifacts <list>` | 来自 `proposal`、`specs`、`design`、`tasks` 的逗号分隔制品 id。默认：全部四个。 |
| `--default` | 把 `schema: <name>` 写入现有的 `openspec/config.yaml` 或 `openspec/config.yml`。两者都不存在时创建 `openspec/config.yaml`。新的变更使用此 schema。 |
| `--no-default` | 跳过关于默认值的提示。 |
| `--force` | 覆盖同名现有 schema。 |
| `--json` | 以 JSON 打印结果。 |

schema 创建与 `--default` 配置更新是一次操作。如果 OpenSpec 无法校验或写入配置，它会让配置和任何现有 schema 都保持不变。

**输出**

```
✔ Created schema 'my-schema'

Schema created at: /Users/you/projects/my-app/openspec/schemas/my-schema

Artifacts: proposal, tasks
```

磁盘上的布局：

```
openspec/schemas/my-schema/
├── schema.yaml
└── templates/
    ├── proposal.md
    └── tasks.md
```

`schema.yaml` 把选中的制品及其依赖连接起来。包含 `tasks` 时，它还会获得跟踪 `tasks.md` 的 `apply` 阶段。用 `openspec-cn new --schema my-schema` 使用该 schema。

<a id="openspec-preset"></a>

## openspec-cn preset

把[预设](../customize/presets.md)链接到项目。

```bash
openspec-cn preset add strict-tdd https://github.com/acme/openspec-presets   # 链接一个预设
openspec-cn preset update                                                    # 更新到最新版本
openspec-cn preset extract strict-tdd ../openspec-presets                    # 从项目生成预设
```

| 子命令 | 作用 |
|---|---|
| `add <preset...> <repo-or-path>` | 链接来自仓库或本地文件夹的预设。 |
| `update [repo]` | 把已链接预设更新到其仓库的最新提交。 |
| `extract <preset> <path>` | 把项目的配置移入一个新预设。 |

在用 `store:` 选中 store 的仓库中，这些命令修改的是 store 的配置。

### openspec-cn preset add

在 `openspec/config.yaml` 中链接预设。

```bash
openspec-cn preset add strict-tdd lightweight-tdd https://github.com/acme/openspec-presets
```

**参数**

| 参数 | 说明 |
|---|---|
| `preset` | 预设的名称。可以给出一个或多个。 |
| `repo-or-path` | 预设集合：git 仓库的 URL，或本机上文件夹的路径。 |

仓库链接到其默认分支上的最新提交。若项目已链接该仓库，其提交保持不变。要链接比该提交更新的预设，先运行 [`openspec-cn preset update`](#openspec-preset-update)。

文件夹按你给出的路径类型链接。相对路径保存为该文件夹相对存放 `config.yaml` 的文件夹的路径，绝对路径原样保存。

若某个预设已从本地文件夹链接，从仓库添加它会替换该链接。除此之外，链接第二个同名预设会报错。

**输出**

```
Linked strict-tdd, lightweight-tdd from https://github.com/acme/openspec-presets at 3f9c2e1a7b5d4c0e9f8a1b2c3d4e5f6a7b8c9d0e.
New changes now use the preset strict-tdd instead of the schema spec-driven.
```

**退出码**

- `0`：预设已链接。
- `1`：预设无法下载或使用，或其名称已被占用。`config.yaml` 不变。

<a id="openspec-preset-update"></a>

### openspec-cn preset update

把已链接预设更新到其仓库默认分支上的最新提交。

```bash
openspec-cn preset update                                          # 每个已链接的仓库
openspec-cn preset update https://github.com/acme/openspec-presets # 一个仓库
```

从本地文件夹链接的预设保持原样。[`openspec-cn update`](#openspec-update) 不会更新预设。

**输出**

以 Markdown 展示已链接预设及其 schema 的变化。标题只列出发生变化的预设：

````
Updated https://github.com/acme/openspec-presets
from 3f9c2e1a7b5d4c0e9f8a1b2c3d4e5f6a7b8c9d0e
to b7d1f0c25e8a4936d0c1b2a3f4e5d6c7b8a90123

Changes to strict-tdd:

```diff
diff --git old/presets/strict-tdd.yaml new/presets/strict-tdd.yaml
index 0b9d9f4..0f1c7aa 100644
--- old/presets/strict-tdd.yaml
+++ new/presets/strict-tdd.yaml
@@ -2,4 +2,4 @@ schema: spec-driven
 
 rules:
   tasks:
-    - Write a failing test first
+    - Write a failing test before each implementation task
```
````

**退出码**

- `0`：预设已是最新。
- `1`：仓库无法访问，或其最新版本的预设无法使用。`config.yaml` 不变。

### openspec-cn preset extract

把项目的配置移入一个新预设，并链接该预设。

```bash
openspec-cn preset extract strict-tdd ../openspec-presets
```

**参数**

| 参数 | 说明 |
|---|---|
| `preset` | 预设名称，采用 kebab-case。 |
| `path` | 预设集合的文件夹。不存在时 OpenSpec 会创建它。 |

| 配置的一部分 | 会怎样 |
|---|---|
| `rules`、`operations`、`lifecycle` | 移入预设。 |
| 默认 schema | 位于 `openspec/schemas/` 时移入预设集合，位于机器级文件夹时复制。 |
| `context`、其他 schemas | 留在项目中。 |
| 进行中的变更 | 使用默认 schema 的那些切换到该预设。 |

**输出**

```
Created the preset strict-tdd: /Users/you/openspec-presets/presets/strict-tdd.yaml
Changes that now use it: add-login

The preset is linked by its path, which works only on this machine. Once you push /Users/you/openspec-presets to a git repo, link it from there:
  openspec-cn preset add strict-tdd <repo>
```

未切换的变更会失去被移走的设置。OpenSpec 会在一条警告中列出它们。

**退出码**

- `0`：预设已创建并链接。
- `1`：预设名称或 schema 已被占用，或项目配置无效。不改动任何内容。

<a id="openspec-store"></a>

## openspec-cn store

创建和管理 store：注册在你机器上的独立 OpenSpec 仓库。

```bash
openspec-cn store setup team-context --path ~/openspec/team-context   # 创建并注册
openspec-cn store register ~/stores/design-system                     # 注册现有检出
openspec-cn store list                                                # 查看已注册的内容
```

注册保存在每台机器的注册表中：`~/.local/share/openspec/stores/registry.yaml`，或设置 `XDG_DATA_HOME` 时的 `$XDG_DATA_HOME/openspec/stores/registry.yaml`。每个子命令都接受 `--json` 以打印结构化报告而不是文本。运行 `openspec-cn store` 时若子命令缺失或未知，会退出 1 并列出子命令。

| 子命令 | 作用 |
|---|---|
| `setup [id]` | 创建 store 目录并注册它。 |
| `register [path]` | 注册现有的 store 目录。 |
| `unregister <id>` | 遗忘注册。目录保留在磁盘上。 |
| `bind <path>` | 把 store 检出绑定到该项目。 |
| `unbind` | 解除 store 检出的绑定，不删除文件。 |
| `remove <id>` | 遗忘注册并删除目录。 |
| `list`（别名 `ls`） | 列出已注册的 stores。 |
| `doctor [id]` | 检查已注册 store 的注册、元数据和 Git 状态。 |

### openspec-cn store setup

创建 store 目录并注册它。

```bash
openspec-cn store setup team-context --path ~/openspec/team-context
```

在交互式终端中，setup 会提示缺失的名称和位置，并在创建任何内容前确认。在终端外，缺失名称或 `--path` 会以 1 退出并给出要传入的标志。对已注册的 store 重新运行 setup 会报告 `Registry: already registered`。

当 `--path` 位于另一个 Git 仓库内部时，setup 会以 `store_setup_inside_git_repo` 退出 1，因为在那里初始化 store 会让一个仓库嵌套在另一个仓库里。`--no-init-git` 不创建任何仓库，因此会跳过该检查。当你的主目录本身就是一个 Git 仓库（例如 dotfiles 仓库）时，用它来把 store 保持在 `~/openspec/<id>`。

**参数**

| 参数 | 说明 |
|---|---|
| `id` | store 名称。它成为你传给 `--store` 的 id。 |

**选项**

| 标志 | 作用 |
|---|---|
| `--path <path>` | store 应存放的目录（`~` 会展开）。 |
| `--init-git` | 初始化带初始提交的 Git 仓库。默认。 |
| `--no-init-git` | 跳过所有 Git 操作：不 init，不初始提交。 |
| `--remote <url>` | 记录在 `store.yaml` 中的规范克隆来源。 |

**输出**

```
Store ready: team-context
Location: /Users/you/stores/team-context
OpenSpec root: ready
Registry: registered

Next: run normal OpenSpec commands against this store, for example:
  openspec-cn new change <change-id> --store team-context
Share this store by committing and pushing it like any Git repo.
```

`--json` 报告创建了什么以及注册在哪里：

```json
{
  "store": {
    "id": "design-system",
    "root": "/Users/you/stores/design-system",
    "metadata_path": "/Users/you/stores/design-system/.openspec-store/store.yaml"
  },
  "registry": {
    "path": "/Users/you/.local/share/openspec/stores/registry.yaml",
    "registered": true,
    "already_registered": false
  },
  "git": {
    "is_repository": true,
    "initialized": true,
    "committed": true
  },
  "created_files": [
    "openspec/",
    "openspec/specs/",
    "openspec/changes/",
    "openspec/changes/archive/",
    "openspec/config.yaml",
    "openspec/specs/.gitkeep",
    "openspec/changes/archive/.gitkeep",
    ".openspec-store/store.yaml"
  ],
  "status": []
}
```

### openspec-cn store register

注册现有的 store 目录，例如你克隆的队友的 store。

```bash
openspec-cn store register ~/stores/design-system
```

该目录必须包含健康的 `openspec/` 根目录。存在 `.openspec-store/store.yaml` 时，register 会复用记录的 id。没有它时，register 会先询问是否创建该元数据。在非交互终端中，请改传 `--yes`。每台机器每个 store id 只能注册一个检出。同一 id 下的第二个路径，或第二个 id 下的同一路径，会以 1 退出。

**参数**

| 参数 | 说明 |
|---|---|
| `path` | 要注册的 store 目录（`~` 会展开）。必需。 |

**选项**

| 标志 | 作用 |
|---|---|
| `--id <id>` | Store id。默认为元数据或目录名。 |
| `--yes` | 确认为健康的 OpenSpec 根目录创建 store 身份元数据。 |

**输出**

```
Store registered: design-system
Location: /Users/you/stores/design-system
OpenSpec root: ready
Registry: registered
```

`--json` 打印与 `store setup --json` 相同的文档结构。

### openspec-cn store unregister

遗忘注册。目录保留在磁盘上。

```bash
openspec-cn store unregister design-system
```

```
Unregistered store: design-system
Files kept at: /Users/you/stores/design-system
```

<a id="openspec-store-bind"></a>

### openspec-cn store bind

记录该项目目录使用的 store 检出。

```bash
openspec-cn store bind openspec/.local/team-plans
```

项目的 `openspec/config.yaml` 必须用 [`checkout: dedicated`](configuration/config-yaml.md#store) 声明该 store。可在项目根目录或任意子目录中运行。

**参数**

| 参数 | 说明 |
|---|---|
| `path` | 所声明 store 的一个检出。相对路径从当前目录解析。 |

**选项**

| 标志 | 作用 |
|---|---|
| `--json` | 以 JSON 打印结果。 |

绑定保存在本地的 `openspec/.local/store-checkout.yaml` 中。

**输出**

```
Bound store 'team-plans' for /Users/you/work/web-app to /Users/you/work/web-app/openspec/.local/team-plans
Binding file: /Users/you/work/web-app/openspec/.local/store-checkout.yaml
```

```json
{
  "store": "team-plans",
  "project": "/Users/you/work/web-app",
  "path": "/Users/you/work/web-app/openspec/.local/team-plans",
  "binding": "/Users/you/work/web-app/openspec/.local/store-checkout.yaml",
  "changed": true,
  "status": []
}
```

再次绑定同一路径会以 0 退出，并返回 `"changed": false`。

**失败**

每种失败都以 1 退出，且不写入绑定。

| 代码 | 原因 |
|---|---|
| `store_bind_no_project` | 当前目录上方没有 `openspec/` 项目。 |
| `store_bind_not_dedicated` | 项目没有用 `checkout: dedicated` 声明 store。 |
| `store_bind_not_a_pointer_project` | 项目有自己的 `specs/` 或 `changes/` 文件夹。 |
| `store_bind_not_a_checkout` | `path` 不存在，或不是 `.openspec-store/store.yaml` 指名所声明 store 的健康 OpenSpec 根目录。 |
| `store_bind_registered_checkout` | `path` 是该 store 已注册的检出。 |
| `store_bind_already_bound` | 项目已绑定到另一个路径，或绑定无法读取。先运行 `openspec-cn store unbind`。 |
| `store_checkout_project_mismatch` | 命令在项目内嵌套的 Git 检出中运行。 |

<a id="openspec-store-unbind"></a>

### openspec-cn store unbind

解除该项目 store 检出的绑定，不删除任何文件。

```bash
openspec-cn store unbind
```

**选项**

| 标志 | 作用 |
|---|---|
| `--json` | 以 JSON 打印结果。 |

**输出**

```
Removed the store checkout binding for /Users/you/work/web-app. The checkout at /Users/you/work/web-app/openspec/.local/team-plans was not deleted.
```

```json
{
  "project": "/Users/you/work/web-app",
  "path": "/Users/you/work/web-app/openspec/.local/team-plans",
  "removed": true,
  "status": []
}
```

没有绑定时，它以 0 退出并打印 `No store checkout binding for <project>.`

<a id="openspec-store-remove"></a>

### openspec-cn store remove

遗忘注册并删除目录。

```bash
openspec-cn store remove design-system --yes
```

交互式 remove 会在删除前询问。带 `--json` 或在非交互终端中，删除需要 `--yes`：

```
Error: Pass --yes to delete store files non-interactively.
Fix: openspec-cn store remove design-system --yes
```

当文件夹缺少匹配的 store 元数据，或它包含另一个已注册的 store（例如作为 Git submodule vendor 进来的 store）时，remove 会退出 1 且不删除任何东西。此时错误是 `store_remove_contains_registered_store`：先运行 `openspec-cn store unregister <nested-id>`，或运行 `openspec-cn store unregister <id>` 来记住该 store 但不删除文件。

**选项**

| 标志 | 作用 |
|---|---|
| `--yes` | 确认删除本地 store 目录。 |

**输出**

```
Removed store: design-system
Deleted: /Users/you/stores/design-system
```

### openspec-cn store list

列出已注册的 stores。`ls` 是别名。

```bash
openspec-cn store list
```

```
OpenSpec stores (2)

ID              Location
design-system   /Users/you/stores/design-system
team-context    /Users/you/stores/team-context
```

没有任何注册时，list 打印 `No stores registered.` 以及接下来要运行的 setup 和 register 命令。

### openspec-cn store doctor

检查已注册 store 的注册、元数据和 Git 状态。

```bash
openspec-cn store doctor                # 每个已注册的 store
openspec-cn store doctor team-context  # 一个 store
```

**输出**

```
Store doctor

team-context
  Location: /Users/you/stores/team-context
  OpenSpec root: ok
  Metadata: ok
  Git: repository detected (commits: yes, uncommitted changes: no, remote: none)
  Issues: none
```

**退出码**

- `0`：报告已打印，即使某个 store 报告了问题。
- `1`：报告无法运行（例如未知的 store id）。

## openspec-cn doctor

报告已解析 OpenSpec 根目录的关系健康状况。

```bash
openspec-cn doctor                       # 你的 cwd 上方最近的 openspec/ 根目录
openspec-cn doctor --store team-context  # 以已注册 store 作为根目录
```

Doctor 是只读的：它从不克隆、同步或修复。它报告根目录是否健康，以及 `openspec/config.yaml` 中声明的每个引用是否在本机可解析。当你的 cwd 上方没有根目录且没有 `--store` 时，它退出 1 并列出你已注册的 stores。

**选项**

| 标志 | 作用 |
|---|---|
| `--store <id>` | 使用已注册的 store 作为 OpenSpec 根目录，而不是当前项目。 |
| `--json` | 以 JSON 打印健康报告。 |

**输出**

```
Doctor

Root
  Location: /Users/you/projects/my-app
  OpenSpec root: ok

References
  - team-context: ok (/Users/you/stores/team-context)
```

带 `--store` 时，根目录就是该 store，报告增加一行 store：

```
Using OpenSpec root: team-context (/Users/you/stores/team-context)
Doctor

Root
  Location: /Users/you/stores/team-context
  OpenSpec root: ok
  Store: team-context (metadata ok)

References
  (none declared)
```

```json
{
  "root": {
    "path": "/Users/you/projects/my-app",
    "source": "nearest",
    "healthy": true,
    "status": []
  },
  "store": null,
  "references": [
    {
      "store_id": "team-context",
      "root": "/Users/you/stores/team-context",
      "status": []
    }
  ],
  "status": []
}
```

在使用[独立 store 检出](../multi-repo/stores.md#using-stores-with-git-worktrees)的项目中，`doctor` 会显示该检出和绑定文件。JSON 的 `root` 带有 `binding`：

```
Root
  Location: /Users/you/work/web-app/openspec/.local/team-plans
  OpenSpec root: ok
  Store: team-plans (metadata ok)
  Bound checkout: /Users/you/work/web-app/openspec/.local/team-plans
  Binding file: /Users/you/work/web-app/openspec/.local/store-checkout.yaml
```

**退出码**

- `0`：报告已打印，包括列出问题的情况。
- `1`：没有解析到根目录（你的 cwd 上方没有 `openspec/` 且没有 `--store`）、`--store` id 未知，或使用独立检出但没有可用绑定的项目。

## openspec-cn context

打印已解析 OpenSpec 根目录的工作上下文：根目录加上 `openspec/config.yaml` 中声明的每个被引用 store，各带一个获取命令。

```bash
openspec-cn context                       # 你的 cwd 上方最近的 openspec/ 根目录
openspec-cn context --store team-context  # 以已注册 store 作为根目录
openspec-cn context --json                # Agent 简报
```

在本机无法解析的引用会落在 `Not available on this machine` 部分，各带一个修复方法。

**选项**

| 标志 | 作用 |
|---|---|
| `--store <id>` | 使用已注册的 store 作为 OpenSpec 根目录，而不是当前项目。 |
| `--json` | 以 JSON 打印 Agent 简报。 |
| `--code-workspace <path>` | 同时为这组内容写入一个 VS Code workspace 文件。 |
| `--force` | 覆盖现有的 `--code-workspace` 文件。 |

**输出**

```
Working context for my-app (/Users/you/projects/my-app)

OpenSpec root
  my-app  /Users/you/projects/my-app

Referenced stores
  team-context  /Users/you/stores/team-context
    Fetch: openspec-cn show <spec-id> --type spec --store team-context
```

带 `--store` 时，该 store 就是整个集合：

```
Using OpenSpec root: team-context (/Users/you/stores/team-context)
Working context for team-context (/Users/you/stores/team-context)

OpenSpec root
  team-context  /Users/you/stores/team-context

No references declared; the working set is this root alone.
```

```json
{
  "root": {
    "path": "/Users/you/projects/my-app",
    "source": "nearest",
    "role": "openspec_root"
  },
  "members": [
    {
      "role": "referenced_store",
      "id": "team-context",
      "path": "/Users/you/stores/team-context",
      "fetch": "openspec-cn show <spec-id> --type spec --store team-context",
      "status": []
    }
  ],
  "status": []
}
```

**写入 workspace 文件**

`--code-workspace` 在你给出的路径写入一个 VS Code workspace 文件：根目录一个文件夹，每个可用的被引用 store 一个 `ref:<id>` 文件夹。不可用的引用会被跳过，并在摘要行中列出：`Wrote /Users/you/projects/my-app/openspec.code-workspace (2 folders)`。摘要打印在 stderr 上，因此 `--json` 的 stdout 保持为一份 JSON 文档。现有文件以 1 退出，除非你传 `--force`。

```json
{
  "folders": [
    {
      "name": "my-app",
      "path": "/Users/you/projects/my-app"
    },
    {
      "name": "ref:team-context",
      "path": "/Users/you/stores/team-context"
    }
  ]
}
```

**退出码**

- `0`：报告已打印。
- `1`：没有解析到根目录（你的 cwd 上方没有 `openspec/` 且没有 `--store`），或 `--code-workspace` 写入被拒绝。

## openspec-cn workset

组合、保存并打开个人工作视图。workset 是你一起工作的文件夹的已保存命名列表。

```bash
openspec-cn workset create checkout --member ~/projects/checkout-api --member web=~/projects/checkout-web
openspec-cn workset list
openspec-cn workset remove checkout --yes
```

| 子命令 | 作用 |
|---|---|
| `create [name]` | 组合并保存你选择的文件夹的命名工作视图。 |
| `list`、`ls` | 显示已保存的 worksets 及其成员。 |
| `open <name>` | 在你的工具中打开已保存的 workset（编辑器窗口或 Agent 会话）。 |
| `remove <name>` | 删除已保存的 workset（成员目录绝不动）。 |

workset 完全是本地的：

- 它的状态存放在一个目录中：`~/.local/share/openspec/worksets/`（设置 `$XDG_DATA_HOME` 时为 `$XDG_DATA_HOME/openspec/worksets/`；Windows 上为 `%LOCALAPPDATA%\openspec\worksets\`）。
- 不会向成员目录写入任何内容，也不提交或共享任何内容。
- 删除那一个目录就会移除所有痕迹。

### openspec-cn workset create

保存文件夹的命名工作视图。

```bash
openspec-cn workset create checkout \
  --member ~/projects/checkout-api \
  --member web=~/projects/checkout-web
```

在交互式终端中，create 会提示标志未提供的任何内容：名称、逐个目录、工具，然后询问是否现在就打开该 workset。在终端外，缺少名称或成员是错误。已保存的名称总是错误。先移除它。

**参数**

| 参数 | 说明 |
|---|---|
| `name` | workset 名称。kebab-case：小写字母、数字、单个连字符。在非交互终端中必需。 |

**选项**

| 标志 | 作用 |
|---|---|
| `--member <member>` | 成员目录，格式为 `<path>` 或 `<name>=<path>`，可重复。第一个是主目录。路径必须是现有目录，标签默认取目录自身名称。 |
| `--tool <id>` | 用于打开此 workset 的首选工具。内置 id：`code`（VS Code）、`cursor`（Cursor）。`claude` 和 `codex` 暂时禁用。 |
| `--json` | 以 JSON 打印已保存的 workset。 |

**输出**

```
Saved workset 'checkout' (2 members) to your machine.
Open it any time with: openspec-cn workset open checkout
```

### openspec-cn workset list

显示已保存的 worksets 及其成员，按名称排序。

```bash
openspec-cn workset list   # 别名：ls
```

**选项**

| 标志 | 作用 |
|---|---|
| `--json` | 以 JSON 打印 worksets。 |

**输出**

每个 workset 一块：名称、有工具时的工具，然后是每个成员一行 `name  path`。没有任何保存内容时，list 打印 `No worksets saved. Create one with: openspec-cn workset create`。

```
checkout
  checkout-api  /Users/you/projects/checkout-api
  web           /Users/you/projects/checkout-web
checkout-tool  (opens in VS Code)
  checkout-api  /Users/you/projects/checkout-api
```

带 `--json`：

```json
{
  "worksets": [
    {
      "name": "checkout",
      "members": [
        {
          "name": "checkout-api",
          "path": "/Users/you/projects/checkout-api"
        },
        {
          "name": "web",
          "path": "/Users/you/projects/checkout-web"
        }
      ]
    }
  ],
  "status": []
}
```

### openspec-cn workset open

在你的工具中打开已保存的 workset。编辑器工具（`code`、`cursor`）会得到一个生成的 `.code-workspace` 文件。窗口打开后命令返回。CLI Agent 工具（`claude`、`codex`）会带着每个已附加成员接管这个终端。在重新设计该流程期间它们暂时禁用，因此目前 workset 在 IDE 中打开。

```bash
openspec-cn workset open checkout                # 已保存的工具，或提示
openspec-cn workset open checkout --tool cursor  # 仅本次使用此工具
```

**参数**

| 参数 | 说明 |
|---|---|
| `name` | 要打开的 workset。 |

**选项**

| 标志 | 作用 |
|---|---|
| `--tool <id>` | 仅本次用此工具打开。 |

没有 `--tool` 且没有已保存的工具时，open 会提示你选择已安装的工具。在非交互终端中它改为退出 1。

- 已不存在的成员目录会跳过并警告。主目录缺失时，下一个幸存的成员成为本次打开的主目录。没有任何成员目录存在时，打开失败。
- `--json` 会被拒绝：open 把终端交给工具，没有 JSON 模式。
- 启动失败时，错误以手动路径结尾：workspace 文件的路径和成员列表。

**退出码**

- 镜像工具：命令以工具自身的退出码退出，信号变为 `128+n`（Ctrl-C 后为 `130`）。
- `1`：workset 未知、没有可用成员目录，或没有可用工具。

### openspec-cn workset remove

删除已保存的 workset 及其生成的 `.code-workspace` 文件。成员目录绝不动。

```bash
openspec-cn workset remove checkout --yes
```

在交互式终端中，remove 会显示 workset 并请你确认。带 `--json` 或在终端外，它要求 `--yes`，没有则以 1 退出。

**选项**

| 标志 | 作用 |
|---|---|
| `--yes` | 非交互地确认移除。 |
| `--json` | 以 JSON 打印移除结果。 |

**输出**

```
Removed workset 'checkout'. Member folders were not touched.
```

<a id="openspec-cn-version"></a>

## openspec-cn version

报告正在运行的 OpenSpec 版本以及当前副本的安装方式。

```bash
openspec-cn version                 # 本地版本和安装详情
openspec-cn version --json          # 结构化的本地报告
openspec-cn version --check         # 同时检查是否有更新
openspec-cn version --check --json  # 结构化的本地与更新报告
```

不带 `--check` 时，此命令只在本地运行，不会发出网络请求。它可以在 OpenSpec 项目之外使用。现有的 `openspec-cn --version` 标志仍是最简形式，只打印纯粹的版本号。

**选项**

| 标志 | 作用 |
|---|---|
| `--json` | 打印一份带版本号的 JSON 文档而非文本。 |
| `--check` | 检查是否有更新的发布版。npm、项目和源码安装会查询所配置的 npm registry；独立安装则改为查询 GitHub releases（见下文）。 |

**输出**

对于 npm 全局安装：

```text
OpenSpec 1.13.2 (npm, global)
```

安装范围（scope）为 `global`（全局）、`project`（项目）、`temporary`（npx 等临时运行器）、`source`（源码检出），或 `standalone`（[独立安装](../start/installation.md#install)）。OpenSpec 会省略它无法识别的细节，而不是猜测。

`--json` 会把未知的细节保留为显式的 `null` 值：

```json
{
  "schemaVersion": 1,
  "version": "1.13.2",
  "install": {
    "location": "/opt/homebrew/lib/node_modules/@fission-ai/openspec",
    "packageManager": "npm",
    "scope": "global"
  }
}
```

带 `--check` 时，若有可用更新且 OpenSpec 能为该安装确定一条安全的命令，则会附加最新版本号和一条命令：

```text
OpenSpec 1.13.2 (npm, global)
有可用更新：1.14.0
  npm install -g @studyzy/openspec-cn@latest
```

```json
{
  "schemaVersion": 1,
  "version": "1.13.2",
  "install": {
    "location": "/opt/homebrew/lib/node_modules/@fission-ai/openspec",
    "packageManager": "npm",
    "scope": "global"
  },
  "update": {
    "status": "available",
    "latest": "1.14.0",
    "command": "npm install -g @studyzy/openspec-cn@latest",
    "canSelfUpgrade": true
  }
}
```

更新状态取值：

| 状态 | 含义 |
|---|---|
| `available` | 可以安装一个比当前运行版本更新的安全版本。 |
| `current` | 检查已完成，未发现更新的版本。 |
| `disabled` | 已设置 `OPENSPEC_NO_UPDATE_CHECK`，或（仅 npm 安装）所配置的 registry 覆盖被拒绝。`latest` 为 `null`。 |
| `offline` | registry 或 GitHub 不可用、拒绝了请求（例如触发速率限制），或返回了不可用的响应。`latest` 为 `null`。 |

对于独立安装，更新命令是 `openspec-cn install`，其检查与该命令能取到的内容一致：GitHub 上附带了 `SHA256SUMS` 的最新稳定发布版。几分钟前刚发布、文件尚未上传的版本不会被提示。npm registry 设置对此检查不适用。

由于 `--check` 是显式请求，即使遥测已关闭（`DO_NOT_TRACK`、`OPENSPEC_TELEMETRY=0`、`telemetry.enabled: false`）或在 CI 中，它也会运行。只有 `OPENSPEC_NO_UPDATE_CHECK`，或（对于 npm 安装）被拒绝的非 HTTPS registry 覆盖，才会关闭它。`openspec-cn update` 中的后台检查在上述所有情况下仍保持关闭。禁用和离线的检查仍以 0 退出，因为更新可用性只是建议性的。此命令绝不升级 OpenSpec；`canSelfUpgrade` 只报告现有的 `openspec-cn update` 路径能否安全升级当前副本。

**退出码**

- `0`：本地报告已打印，包括禁用或离线的更新检查。
- `1`：命令语法无效，例如不支持的 `--upgrade` 选项。

<a id="openspec-cn-install"></a>

## openspec-cn install

安装独立的 `openspec-cn`。在 npm 或 Homebrew 安装下运行它可切换安装方式；在独立安装下运行则原地升级。

```bash
openspec-cn install          # 最新发布版
openspec-cn install 1.15.0   # 指定某个发布版
```

它会运行[安装脚本](../start/installation.md#install)：挑选文件全部齐全的最新发布版和适合你机器的文件，并用该发布版的 `SHA256SUMS` 校验：

- **从包管理器安装时**：安装到 `~/.local/bin`（Windows：`%LOCALAPPDATA%\Programs\openspec-cn`），并打印用于移除旧副本的命令，例如 `npm uninstall -g @studyzy/openspec-cn`。它绝不自行移除旧副本。
- **从独立安装升级时**：在它现在所在的位置、以它自己的文件名替换正在运行的文件。

完成后它会说明 `openspec-cn` 现在运行的是哪一份副本，因为 PATH 上更靠前的包管理器副本在你移除它之前仍会继续运行。

**参数**

| 参数 | 说明 |
|---|---|
| `version` | 要安装的发布版，如 `1.15.0`。可选；默认最新。 |

`OPENSPEC_INSTALL_DIR` 与 `OPENSPEC_INSTALL_NAME` 可选择其他文件夹或文件名。

**退出码**

- `0`：已安装。
- `1`：版本不是发布版，或者下载/安装失败。你当前的副本保持原样。

## openspec-cn feedback

提交关于 OpenSpec 的反馈。

```bash
openspec-cn feedback "Validate output is hard to scan"
openspec-cn feedback "Archive fails on Windows" --body "Steps: init, propose, archive. Error: EPERM."
```

CLI 通过你的 `gh` CLI 把你的消息作为 GitHub issue 提交到 `studyzy/OpenSpec-cn` 仓库。标题变为 `Feedback: <message>`。正文沿用 bug 表单的标题：你的消息放在 `What happened` 下，`--body` 文本放在 `Details` 下，还有一个 `Minimal steps to reproduce` 小节请你补充复现步骤，因为 CLI 无法代填。页脚会附加 CLI 版本、平台和时间戳。该 issue 会获得 `feedback` 标签。如果仓库没有定义该标签，CLI 会去掉标签重试并说明。

**参数**

| 参数 | 说明 |
|---|---|
| `message` | 一行摘要。会成为 issue 标题。必需。 |

**选项**

| 标志 | 作用 |
|---|---|
| `--body <text>` | 添加到 issue 正文的更长的描述。 |

**输出**

成功时：

```
✓ Feedback submitted successfully!
Issue URL: https://github.com/studyzy/OpenSpec-cn/issues/1234
```

没有安装 `gh`，或 `gh` 未登录时，不会提交任何内容。CLI 在 `--- FORMATTED FEEDBACK ---` 标记之间打印你格式化后的反馈，然后打印一个链接，在浏览器中打开 bug 报告表单，并预填标题、what happened（你的消息和 `--body` 文本）、CLI 版本和环境（平台和 Node 版本）。你在浏览器中补完表单的其余部分。未登录的路径会追加 `To auto-submit in the future: gh auth login`。

**退出码**

- `0`：issue 已创建，或手动提交回退已运行（没有 `gh`，或 `gh` 未登录）。
- `1`：没有给出消息。
- `gh` 自身的代码：`gh` 在认证后失败（网络、限流、issue 被禁用）。CLI 会先重新打印你的反馈和手动提交 URL。

<a id="openspec-completion"></a>

## openspec-cn completion

安装或生成 shell 补全。

```bash
openspec-cn completion install        # 检测你的 shell，安装，配置好
openspec-cn completion generate zsh   # 把脚本打印到 stdout
```

支持的 shell：`zsh`、`bash`、`fish`、`powershell`。每个子命令都接受可选的 shell 参数。省略它时 CLI 会从环境检测你的 shell。

| 子命令 | 作用 |
|---|---|
| `generate [shell]` | 把补全脚本打印到 stdout。 |
| `install [shell]` | 写入脚本并配置你的 shell 启动文件。 |
| `uninstall [shell]` | 移除脚本和配置块。 |

用 Nix 安装时，补全已经就位：flake 包把 Bash、Fish 和 Zsh 脚本放在标准位置，因此无需 `install`（[安装](../start/installation.md#nix)）。

### openspec-cn completion generate

打印脚本，不写入任何内容。

```
#compdef openspec

# Zsh completion script for OpenSpec CLI
# Auto-generated - do not edit manually

_openspec() {
  local context state line
  typeset -A opt_args
...
```

### openspec-cn completion install

写入脚本并编辑你的 shell 配置。配置编辑位于 `# OPENSPEC:START` 和 `# OPENSPEC:END` 标记之间。现有脚本会先备份（`.backup-<timestamp>` 副本）。

| Shell | 脚本位置 | 编辑的配置 |
|---|---|---|
| zsh | `~/.zsh/completions/_openspec` | `ZDOTDIR` 为绝对路径时写 `$ZDOTDIR/.zshrc`，否则写 `~/.zshrc` |
| bash | `~/.local/share/bash-completion/completions/openspec` | `~/.bashrc` |
| fish | `~/.config/fish/completions/openspec.fish` | 无：fish 自动加载。 |
| powershell | 与你的 profile 同目录的 `OpenSpecCompletion.ps1` | `$PROFILE` |

安装了 Oh My Zsh 时，脚本落在 `$ZSH_CUSTOM/completions/_openspec`（默认 `~/.oh-my-zsh/custom/completions/_openspec`）。

相对路径或以 `~` 开头的 `ZDOTDIR` 会被忽略，改为编辑 `~/.zshrc`。当脚本已是最新时再次运行 install，仍会把配置块加入 zsh 实际读取的那个 `.zshrc`。

**选项**

| 标志 | 作用 |
|---|---|
| `--verbose` | 同时打印安装路径、任何备份路径，以及编辑了哪个配置文件。 |

**输出**

```
✓ Completion script installed and .zshrc configured successfully

Restart your shell or run: exec zsh
```

### openspec-cn completion uninstall

移除脚本和标记的配置块。它会在触碰你的配置前询问（默认：否）。

对 zsh，它会清理 install 所编辑的那个 `.zshrc`；如果较早的安装在 `ZDOTDIR` 下往 `~/.zshrc` 里留下过配置块，也会一并清理。如果某个配置块无法移除，uninstall 会指出该文件并以退出码 1 结束。

**选项**

| 标志 | 作用 |
|---|---|
| `-y, --yes` | 跳过确认提示。 |

**输出**

```
✓ Completion script removed from /Users/you/.zsh/completions/_openspec. Removed OpenSpec configuration from ~/.zshrc
```

**退出码**

- `0`：脚本已生成、安装或移除。取消卸载也以 0 退出。
- `1`：shell 不受支持或无法检测，或安装/卸载步骤失败。

## openspec-cn change

`show`、`list` 和 `validate` 的已弃用名词形式。每次运行都会警告并指向动词优先的命令，然后照常运行：

```
Warning: The "openspec-cn change ..." commands are deprecated. Prefer verb-first commands (e.g., "openspec-cn list", "openspec-cn validate --changes").
Warning: "openspec-cn change list" is deprecated. Use "openspec-cn list".
add-rate-limit
```

| 已弃用 | 请改用 |
|---|---|
| `openspec-cn change show <name>` | `openspec-cn show <name>` |
| `openspec-cn change list` | `openspec-cn list` |
| `openspec-cn change validate <name>` | `openspec-cn validate <name>`（全部变更：`openspec-cn validate --changes`） |

动词优先的小节记录了这些标志。

## openspec-cn spec

`show`、`list` 和 `validate` 的已弃用名词形式。每次运行都会警告并指向动词优先的命令，然后照常运行：

```
Warning: The "openspec-cn spec ..." commands are deprecated. Prefer verb-first commands (e.g., "openspec-cn show", "openspec-cn validate --specs").
api
```

| 已弃用 | 请改用 |
|---|---|
| `openspec-cn spec show <id>` | `openspec-cn show <id>` |
| `openspec-cn spec list` | `openspec-cn list --specs` |
| `openspec-cn spec validate <id>` | `openspec-cn validate <id>`（全部 specs：`openspec-cn validate --specs`） |

动词优先的小节记录了这些标志。
