# 预设

> 在多个项目中使用同一套 OpenSpec 配置。

预设是一个 YAML 文件，保存一套 OpenSpec 配置：一个 schema，以及任意的 context、rules、操作指引和生命周期操作。你把预设集中放在一处，称为预设集合，再从每个使用它们的项目中链接过去。

> [!IMPORTANT]
> 在链接预设之前，项目中所有协作的人都必须先[更新 OpenSpec](../start/installation.md)，CI 也一样。旧版本会不加警告地忽略该链接。

## 创建预设

如果项目里已经有你想要的配置，就把它转成预设。否则，自己写一个。

### 用项目现有配置生成

在你的项目中运行下面的命令，参数分别是预设名称和预设集合的文件夹：

```bash
openspec-cn preset extract strict-tdd ../openspec-presets
```

OpenSpec 会做三件事：

- 把你的 `rules`、`operations`、`lifecycle` 和默认 schema 移入预设。
- 把该预设链接到你的项目。
- 若进行中的变更使用该 schema，则把它们切换到该预设。

你的 `context` 留在项目中。

### 自己写一个

**1. 创建预设集合。** 它是一个文件夹，预设放在 `presets/` 下：

```
openspec-presets/
├── presets/
│   └── strict-tdd.yaml
└── schemas/
    └── tdd/
        ├── schema.yaml
        └── templates/
            └── ...
```

只有当预设使用你[自己的 schema](schemas.md)时，才需要 `schemas/`。

**2. 编写预设。** 格式与 `config.yaml` 相同：

```yaml
schema: spec-driven

rules:
  tasks:
    - Write a failing test before each implementation task
```

文件名就是预设名称，使用 kebab-case。每个预设都必须设置 `schema`。

## 链接预设

> [!WARNING]
> 链接之前先读一遍预设。你的 Agent 会遵循它的指令，并且不经询问就运行其中 `auto` 模式的生命周期操作。

在你的项目中运行下面的命令，参数分别是预设名称和预设集合的仓库：

```bash
openspec-cn preset add strict-tdd https://github.com/acme/openspec-presets
```

这会把预设按该仓库的最新 commit 加入 `openspec/config.yaml`：

```yaml
presets:
  - repo: https://github.com/acme/openspec-presets
    sha: 3f9c2e1a7b5d4c0e9f8a1b2c3d4e5f6a7b8c9d0e
    use: [strict-tdd]
```

提交这个文件。项目中所有协作的人都会拿到同一版本的预设。

各字段的含义见[配置参考](../reference/configuration/config-yaml.md#presets)。

### 分享前先试用

从本机的一个文件夹链接它：

```bash
openspec-cn preset add strict-tdd ../openspec-presets
```

对预设的编辑会在下一次命令时生效。

`config.yaml` 中会记下该文件夹相对自身文件夹的路径，例如 `../../openspec-presets`。如果给出绝对路径，就记下该绝对路径。

预设就绪后，把预设集合推送到 git 仓库。然后用仓库 URL 再运行一次 `openspec-cn preset add`，让链接对同事同样可用。

## 更新预设

把项目移到其预设的最新版本：

```bash
openspec-cn preset update
```

这会更新 `openspec/config.yaml`，并打印改动内容，方便你放进 pull request。进行中的变更也会使用新版本。

在链接「链接预设之后才加入预设集合」的预设前，先更新。`openspec-cn preset add` 会在项目当前链接的 commit 上查找预设。

## 在另一台机器上获取预设

OpenSpec 会替你下载预设。同事拉取项目后，他们的下一条 OpenSpec 命令就会下载项目链接的预设集合。

- **私有仓库**：OpenSpec 使用你已有的 Git 凭据。
- **CI**：如果预设集合是私有的，给任务读取权限，例如用 deploy key。
- **沙箱中的 Agent**：如果 Agent 无法联网，在你自己的终端运行 `openspec-cn list` 下载预设。
- **无网络连接**：改为把该仓库的克隆作为本地文件夹链接。

<a id="choose-a-preset-for-a-change"></a>

## 为变更选择预设

新变更使用你链接的第一个预设：

```bash
openspec-cn new change add-login
```

要用另一个，就指定名称：

```bash
openspec-cn new change add-login --preset lightweight-tdd
```

要不用预设，就指定 schema：

```bash
openspec-cn new change add-login --schema spec-driven
```

变更会一直保留其预设，直到归档。运行 `openspec-cn status --change add-login` 查看它用的是哪一个：

```
Change: add-login
Schema: spec-driven
Preset: strict-tdd
```

变更还在用某个预设时，不要解除链接。针对该变更的命令会停摆，直到你重新链接该预设。

<a id="combine-a-preset-with-your-projects-settings"></a>

## 把预设与项目设置合并

变更同时使用其预设的设置和项目的设置：

| 设置项 | 变更得到什么 |
| --- | --- |
| `schema` | 预设的 |
| `context` | 预设的，然后项目的 |
| `rules` | 预设的，然后项目的 |
| `operations` | 预设的，然后项目的 |
| `lifecycle` | 预设的操作，然后项目的 |

没有预设的变更只使用项目的设置。

给每个生命周期操作起独立的名字。若预设和项目用了同一个，Agent 会停下来告诉你。运行 `openspec-cn lifecycle actions` 查看全部操作。

## 停止使用预设

**1. 保留 schema。** 如果进行中的变更使用预设集合里的 schema，把该 schema 的文件夹复制到项目中的 `openspec/schemas/`。

**2. 切换你的变更。** 在每个进行中变更的 `.openspec.yaml` 里，把 `preset` 换成 `schema`：

```yaml
schema: spec-driven
```

**3. 解除预设链接。** 从 `openspec/config.yaml` 中移除 `presets`。要保留预设的其它设置，就把它们复制进该文件。
