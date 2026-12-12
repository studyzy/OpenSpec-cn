/**
 * Downloaded preset collections. Each commit is a folder in OpenSpec's global
 * data directory. The folder only exists once its download is complete, so
 * commands can use it as soon as they see it.
 */

import { createHash } from 'node:crypto';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

import { getGlobalDataDir } from '../global-config.js';
import { repoNameFromGitUrl } from '../store/git.js';
import { PresetError } from './errors.js';
import { downloadCommit, findLatestCommit, GIT_TIME_LIMIT_MS, GitError } from './git.js';

/** Where a commit of a preset collection is, once it's downloaded. */
export function presetCollectionDir(repo: string, sha: string): string {
  const name = (repoNameFromGitUrl(repo) ?? 'presets').replace(/[^\w.-]/g, '-').slice(0, 40);
  const hash = createHash('sha256').update(repo).digest('hex').slice(0, 12);
  return path.join(getGlobalDataDir(), 'presets', `${name}-${hash}`, sha);
}

/**
 * Gets a commit of a preset collection, and returns its folder. Goes online
 * only if it isn't on this machine yet.
 *
 * @throws PresetError
 */
export async function getPresetCollection(
  repo: string,
  sha: string,
  options: { onDownload?: () => void; download?: typeof downloadCommit } = {}
): Promise<string> {
  const dir = presetCollectionDir(repo, sha);
  if (fs.existsSync(dir)) {
    return dir;
  }

  options.onDownload?.();
  const temp = await makeTempDir(path.dirname(dir), repo);
  try {
    await (options.download ?? downloadCommit)(repo, sha, temp);
    await fs.promises.rm(path.join(temp, '.git'), REMOVE);
    await moveIntoPlace(temp, dir);
  } catch (error) {
    throw toPresetError(error, repo, sha);
  } finally {
    await fs.promises.rm(temp, REMOVE).catch(() => undefined);
  }
  return dir;
}

/**
 * Looks up the latest commit on a preset collection's default branch.
 *
 * @throws PresetError
 */
export async function getLatestCommit(repo: string): Promise<string> {
  const temp = await makeTempDir(path.join(getGlobalDataDir(), 'presets'), repo);
  try {
    return await findLatestCommit(repo, temp);
  } catch (error) {
    throw toPresetError(error, repo);
  } finally {
    await fs.promises.rm(temp, REMOVE).catch(() => undefined);
  }
}

/** Retried, because antivirus software on Windows can briefly lock new files. */
const REMOVE = { recursive: true, force: true, maxRetries: 5, retryDelay: 100 };

/**
 * Renames a finished download into place. If another command got there first,
 * its copy is used: both are of the same commit.
 */
export async function moveIntoPlace(
  temp: string,
  dir: string,
  rename: (from: string, to: string) => Promise<void> = fs.promises.rename
): Promise<void> {
  for (let attempt = 1; ; attempt++) {
    try {
      await rename(temp, dir);
      return;
    } catch (error) {
      if (fs.existsSync(dir)) {
        return;
      }
      // Windows reports these while antivirus software has a file open.
      const code = (error as NodeJS.ErrnoException).code ?? '';
      if (attempt === 10 || !['EPERM', 'EACCES', 'EBUSY'].includes(code)) {
        throw error;
      }
      await sleep(50 * attempt);
    }
  }
}

async function makeTempDir(parent: string, repo: string): Promise<string> {
  try {
    await fs.promises.mkdir(parent, { recursive: true });
    return await fs.promises.mkdtemp(path.join(parent, '.tmp-'));
  } catch (error) {
    throw toPresetError(error, repo);
  }
}

function toPresetError(error: unknown, repo: string, sha?: string): PresetError {
  const couldNot = `无法下载预设集合 ${repo}`;
  const elsewhere =
    sha === undefined
      ? '请在可联网的环境（例如你自己的终端）中运行本命令。'
      : '请在可联网的环境（例如你自己的终端）中运行 openspec-cn list。' +
        '或者自行克隆该仓库，并在 openspec/config.yaml 中把 repo 和 sha 换成 path。';
  const failed = (reason: string, fix: string) =>
    new PresetError(`${couldNot}：${reason}`, 'preset_download_failed', { target: 'preset', fix });

  if (!(error instanceof GitError)) {
    const { code, message } = error as NodeJS.ErrnoException;
    return ['EPERM', 'EACCES', 'EROFS'].includes(code ?? '')
      ? failed(`无法写入 ${path.join(getGlobalDataDir(), 'presets')}。`, elsewhere)
      : failed(message, '请重试。');
  }
  switch (error.failure) {
    case 'not-installed':
      return failed('未安装 Git。', '安装 Git：https://git-scm.com/downloads');
    case 'timed-out':
      return failed(
        `在 ${GIT_TIME_LIMIT_MS / 60_000} 分钟后超时。`,
        `请重试。${elsewhere}`
      );
    case 'offline':
      return failed(`本机无法访问其 git 主机（${error.message}）。`, elsewhere);
    case 'no-such-commit':
      return new PresetError(
        `预设集合 ${repo} 中没有提交 ${sha}。`,
        'preset_commit_missing',
        { target: 'preset', fix: '使用 openspec-cn preset update 移动到其最新提交' }
      );
    case 'other':
      return failed(
        `${error.message}.`,
        '请检查 URL，并确认可以在本机用 Git 克隆该仓库。'
      );
  }
}
