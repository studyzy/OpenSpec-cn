/** `openspec preset`: links presets to a project. */

import { addPresets } from '../core/presets/add.js';
import { PresetError } from '../core/presets/errors.js';
import { planExtract, runExtract } from '../core/presets/extract.js';
import { updatePresets, type UpdatedPresets } from '../core/presets/update.js';
import { resolveRootForCommand } from '../core/root-selection.js';
import { emitFailure } from './shared-output.js';

export async function presetAddCommand(args: string[]): Promise<void> {
  await report(async () => {
    const presets = args.slice(0, -1);
    const repoOrPath = args.at(-1);
    if (presets.length === 0 || repoOrPath === undefined) {
      throw new PresetError(
        '请至少指定一个预设，并随后给出链接它的仓库或路径。',
        'preset_arguments_missing',
        { fix: '使用：openspec-cn preset add <preset...> <repo-or-path>' }
      );
    }

    const result = await addPresets(await findProject(), presets, repoOrPath, sayDownloading);
    const from = result.sha ? `${result.from} 的提交 ${result.sha}` : result.from;
    if (result.added.length > 0) {
      console.log(`已从 ${from} 链接 ${result.added.join(', ')}。`);
    }
    if (result.alreadyLinked.length > 0) {
      console.log(`已从 ${from} 链接过：${result.alreadyLinked.join(', ')}。`);
    }
    for (const { name, path } of result.replaced) {
      console.log(`已替换 ${path} 中指向 ${name} 的链接。`);
    }
    if (result.newDefault) {
      const { preset, insteadOf } = result.newDefault;
      console.log(`新建变更现在使用预设 ${preset}，而不再使用 schema ${insteadOf}。`);
    }
  });
}

export async function presetUpdateCommand(repo?: string): Promise<void> {
  await report(async () => {
    const updates = await updatePresets(await findProject(), repo, sayDownloading);
    console.log(
      updates.length > 0
        ? updates.map(describeUpdate).join('\n\n')
        : '没有需要更新的内容。本项目没有从仓库链接任何预设。'
    );
  });
}

export async function presetExtractCommand(name: string, folder: string): Promise<void> {
  await report(async () => {
    const root = await resolveRootForCommand({}, { allowImplicitRoot: false });
    const plan = await planExtract(root!, name, folder);
    runExtract(plan);

    console.log(`已创建预设 ${name}：${plan.presetPath}`);
    if (plan.updatedChanges.length > 0) {
      console.log(`现在使用它的变更：${plan.updatedChanges.join(', ')}`);
    }
    if (plan.changesLosingSettings.length > 0) {
      console.error(
        `警告：以下变更不再获取项目的 ${plan.movedSettings.join(', ')}：${plan.changesLosingSettings.join(', ')}`
      );
    }
    console.log(
      `\n该预设按路径链接，仅在本机有效。` +
        `把 ${plan.folder} 推送到 git 仓库后，请从仓库链接：\n` +
        `  openspec-cn preset add ${name} <repo>`
    );
  });
}

/** Describes an update in Markdown, so that it can go in a pull request description. */
function describeUpdate({ repo, from, to, presets, changes }: UpdatedPresets): string {
  if (from === to) {
    return `${repo} 已是最新。`;
  }
  const moved = `已更新 ${repo}\n从 ${from}\n到 ${to}`;
  const names = presets.join(', ');
  if ('unknown' in changes) {
    return `${moved}\n\n无法显示 ${names} 中发生了什么变化。${changes.unknown}`;
  }
  if (changes.diff === '') {
    return `${moved}\n\n${names} 没有变化。`;
  }
  // Longer than any fence in the diff, because templates are Markdown too.
  const longest = Math.max(2, ...[...changes.diff.matchAll(/`+/g)].map(([run]) => run.length));
  const fence = '`'.repeat(longest + 1);
  // The diff can have a change that leaves content the same, such as a file's mode.
  const changed = changes.changed.length > 0 ? changes.changed.join(', ') : names;
  return `${moved}\n\n${changed} 的变化：\n\n${fence}diff\n${changes.diff.trimEnd()}\n${fence}`;
}

/** Finds the project, even if it has broken links that these commands can fix. */
async function findProject(): Promise<string> {
  const root = await resolveRootForCommand({}, { allowImplicitRoot: false, preparePresets: false });
  return root!.path; // Null only in JSON output.
}

function sayDownloading(repo: string): void {
  console.error(`正在下载预设集合 ${repo}...`);
}

async function report(command: () => Promise<void>): Promise<void> {
  try {
    await command();
  } catch (error) {
    emitFailure(false, {}, error, 'preset_error');
  }
}
