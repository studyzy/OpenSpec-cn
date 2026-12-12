# 跨仓库使用预设

> 在多个仓库中运行同一套 OpenSpec 配置：预设集合里放什么、如何推广，以及日后如何修改。

预设集合是一个 git 仓库，存放团队的预设。每个代码仓库在自己选定的 commit 上链接它所用的预设。

[预设](../customize/presets.md)页介绍如何创建和链接预设；本页讲的是围绕它的取舍。

## 选择预设、store，还是两者都用

| 你的需求 | 使用 |
| --- | --- |
| 每个仓库都以同样的方式规划变更 | 预设集合 |
| 为跨多个仓库的一个功能制定一份计划 | [store](../multi-repo/stores.md) |
| 两者都要 | 链接预设的 store |

可以在 store 的 `openspec/config.yaml` 中添加预设。指向该 store 的仓库不能在自己的 `config.yaml` 中链接预设。

## 决定预设里放什么

变更会拿到预设的设置，然后才是仓库自己的设置。按下面这样拆分：

- **放在预设里**：每个仓库都要遵循的 schema、rules、操作指引和生命周期操作。
- **放在各仓库的 `openspec/config.yaml` 里**：描述该仓库的 `context`，以及只有该仓库需要的 rules。

给预设的生命周期操作起一个仓库不会用到的名字，例如 `acme-run-tests`。若预设和仓库用了同一个名字，Agent 会停下来告诉你。

[把预设与项目设置合并](../customize/presets.md#combine-a-preset-with-your-projects-settings)列出了每项设置如何合并。

## 每种工作方式写一个预设

一个变更只用一个预设。如果团队规划功能和修复的方式不同，就各写一个预设，并把两个都链接上：

```yaml
presets:
  - repo: https://github.com/acme/openspec-presets
    sha: 3f9c2e1a7b5d4c0e9f8a1b2c3d4e5f6a7b8c9d0e
    use: [strict-tdd, lightweight-tdd]
```

把多数变更使用的预设放在最前面。新变更默认用它，除非你[指定另一个](../customize/presets.md#choose-a-preset-for-a-change)。

把预设放在同一个预设集合里。这样每个仓库只需跟踪一个 commit 就能覆盖全部预设。

要链接「之后才加入预设集合」的预设，先在该仓库运行 `openspec-cn preset update`，再运行 `openspec-cn preset add`。

## 推广到某个仓库

**1. 更新 OpenSpec。** 在该仓库协作的每个人都必须更新，CI 也一样。旧版本会不加警告地忽略该链接。

**2. 授予权限。** 如果预设集合是私有的，每位开发者都需要用自己的 Git 凭据获得读取权限。CI 也需要，例如用 deploy key。

**3. 从克隆试用。** 从本机的一个文件夹链接预设，然后创建一个变更：

```bash
openspec-cn preset add strict-tdd ../openspec-presets
openspec-cn new change try-preset
```

输出里会有一行 `Preset:` 指出所用预设。

**4. 链接该仓库。** 用预设集合的 URL 再运行一次该命令，并提交 `openspec/config.yaml`：

```bash
openspec-cn preset add strict-tdd https://github.com/acme/openspec-presets
```

已经进行中的变更保持原样。只有新变更才使用预设。

## 修改预设

仓库会一直保留它链接的 commit，直到有人更新。对预设的改动通过各自的 pull request 到达每个仓库。

**1. 修改预设集合。** 像评审代码一样评审这个 pull request。Agent 会遵循预设的指令，并不经询问就运行其中 `auto` 模式的生命周期操作。

**2. 更新每个仓库。** 在该仓库运行下面的命令，并提交 `openspec/config.yaml`：

```bash
openspec-cn preset update
```

它会打印预设中的改动。把这些内容放进 pull request。

**3. 合并。** 该仓库中进行中的变更从此使用新版本。

不要重命名或删除仓库正在链接的预设。那些仓库里的 `openspec-cn preset update` 会停下，并保持 `openspec/config.yaml` 不变。
