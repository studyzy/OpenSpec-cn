/**
 * Strict reader for the `presets` list in openspec/config.yaml.
 *
 * `readProjectConfig` ignores fields it can't understand, with a warning.
 * Ignoring a bad entry here would drop a team's rules from every change, so
 * this reader stops with an error instead.
 */

import { readFileSync } from 'node:fs';
import * as path from 'node:path';

import { FileSystemUtils } from '../../utils/file-system.js';
import { isKebabId, KEBAB_ID_DESCRIPTION } from '../id.js';
import { parseConfigYaml, resolveConfigFilePath } from '../project-config.js';
import { PresetError } from './errors.js';
import { repoUrlProblem } from './git.js';

/** Presets linked from a git repo, at one commit. */
export interface RepoPresetLink {
  repo: string;
  sha: string;
  use: string[];
}

/** Presets linked from a folder on this machine. */
export interface FolderPresetLink {
  /** As config.yaml has it, until `readPresetLinks` makes it absolute. */
  path: string;
  use: string[];
}

/** One entry in the `presets` list: one preset collection, and the presets used from it. */
export type PresetLink = RepoPresetLink | FolderPresetLink;

const LINK_KEYS = ['repo', 'sha', 'path', 'use'];
const FULL_SHA = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/i;
/** Finds a top-level `presets` key in a file that isn't valid YAML. */
const PRESETS_KEY = /^(['"]?)presets\1\s*:/m;

export function isRepoLink(link: PresetLink): link is RepoPresetLink {
  return 'repo' in link;
}

/** How messages name a link's preset collection. */
export function presetCollectionName(link: PresetLink): string {
  return isRepoLink(link) ? link.repo : link.path;
}

/** The presets a project links, in the order config.yaml lists them. */
export function readPresetLinks(projectRoot: string): PresetLink[] {
  const filePath = resolveConfigFilePath(projectRoot);
  if (filePath === null) {
    return [];
  }

  let content: string;
  try {
    content = readFileSync(filePath, 'utf-8');
  } catch {
    return []; // readProjectConfig warns about a file it can't read.
  }

  let raw: unknown;
  try {
    raw = parseConfigYaml(content);
  } catch (error) {
    // readProjectConfig warns and carries on, which would drop the presets.
    if (!PRESETS_KEY.test(content)) {
      return [];
    }
    const reason = error instanceof Error ? error.message.split('\n')[0] : String(error);
    throw new PresetError(
      `无法从 ${filePath} 读取 presets：${reason}`,
      'preset_link_invalid',
      { target: 'config.presets', fix: `修复 ${filePath} 中的 YAML。` }
    );
  }

  if (!isPlainObject(raw)) {
    return [];
  }
  return resolvePresetLinks(raw.presets, filePath);
}

/** Checks the value of `presets`, and makes each folder's path absolute. */
export function resolvePresetLinks(raw: unknown, filePath: string): PresetLink[] {
  return parsePresetLinks(raw, filePath).map((link) =>
    isRepoLink(link) ? link : { ...link, path: resolveFolder(filePath, link.path) }
  );
}

/**
 * The `path` to write in config.yaml for a folder: relative to config.yaml's
 * folder if the user gave a relative path, and absolute otherwise.
 *
 * @param configPath - Where config.yaml is, or would be
 * @param given - The path as the user typed it
 */
export function folderLinkPath(configPath: string, given: string): string {
  const folder = path.resolve(given);
  if (path.isAbsolute(given)) {
    return folder;
  }
  // The reader starts from config.yaml's folder as written, even if openspec/ is
  // a symlink, so that isn't resolved here. The given folder is, since the
  // current folder might be an alias, such as a Windows junction.
  const relative = path.relative(
    path.dirname(configPath),
    FileSystemUtils.canonicalizeExistingPath(folder)
  );
  // On Windows, a folder on another drive has no relative path.
  if (path.isAbsolute(relative)) {
    return folder;
  }
  // Forward slashes work on every platform.
  return relative.split(path.sep).join('/') || '.';
}

/** A relative path is relative to config.yaml's folder, not to the current one. */
function resolveFolder(configPath: string, folder: string): string {
  // An absolute path from the other platform stays as it is, so that a
  // teammate's Windows path reads as missing on a Mac, rather than as relative.
  if (path.posix.isAbsolute(folder) || path.win32.isAbsolute(folder)) {
    return folder;
  }
  return path.resolve(path.dirname(configPath), folder.replace(/\\/g, '/'));
}

/** Checks the value of `presets`. `filePath` is only for messages. */
export function parsePresetLinks(raw: unknown, filePath: string): PresetLink[] {
  if (raw === undefined || raw === null) {
    return [];
  }
  if (!Array.isArray(raw)) {
    throw new PresetError(`${filePath} 中的 presets 必须是列表。`, 'preset_link_invalid', {
      target: 'config.presets',
      fix: 'presets 下的每一项请以 "- repo:" 或 "- path:" 开头。',
    });
  }

  const links = raw.map((entry, index) => parsePresetLink(entry, index, filePath));

  const linkedFrom = new Map<string, PresetLink>();
  for (const link of links) {
    for (const name of link.use) {
      const other = linkedFrom.get(name);
      if (other) {
        throw new PresetError(
          `${filePath} 链接了两个名为 '${name}' 的预设：一个来自 ${presetCollectionName(other)}，另一个来自 ${presetCollectionName(link)}。`,
          'preset_name_conflict',
          { target: 'config.presets', fix: `从其中一处移除 '${name}'。` }
        );
      }
      linkedFrom.set(name, link);
    }
  }
  return links;
}

function parsePresetLink(entry: unknown, index: number, filePath: string): PresetLink {
  const at = `${filePath} 中的 presets[${index}]`;
  const fail = (problem: string, fix: string): never => {
    throw new PresetError(`${at} ${problem}`, 'preset_link_invalid', {
      target: `config.presets[${index}]`,
      fix,
    });
  };

  if (!isPlainObject(entry)) {
    return fail(
      '不是预设集合。',
      '请设置 repo 和 sha，或设置 path，并在 use 中列出要链接的预设。'
    );
  }

  const { repo, sha, path: folder } = entry;
  if (repo !== undefined && folder !== undefined) {
    return fail(
      '同时设置了 repo 和 path。',
      '从 git 仓库链接请保留 repo 和 sha，从本地文件夹链接请保留 path。'
    );
  }
  const unknownKeys = Object.keys(entry).filter((key) => !LINK_KEYS.includes(key));
  if (unknownKeys.length > 0) {
    return fail(
      `包含${unknownKeys.length === 1 ? '一个未知字段' : '多个未知字段'}：${unknownKeys.join(', ')}。`,
      `只使用 ${LINK_KEYS.join(', ')}。`
    );
  }

  if (repo !== undefined) {
    if (typeof repo !== 'string' || repo.trim().length === 0) {
      return fail('repo 中需要 git 仓库 URL。', '将 repo 设置为 HTTPS 或 SSH URL。');
    }
    // Checked first, because other errors can name the URL.
    const urlProblem = repoUrlProblem(repo.trim());
    if (urlProblem) {
      return fail(urlProblem.problem, urlProblem.fix);
    }
    if (typeof sha !== 'string' || !FULL_SHA.test(sha)) {
      return fail(
        'sha 中需要提交的完整哈希值。',
        '将 sha 设置为提交哈希的全部 40 个字符；若全是数字，请加引号。'
      );
    }
    return { repo: repo.trim(), sha: sha.toLowerCase(), use: parseUse(entry.use, fail) };
  }

  if (folder !== undefined) {
    if (typeof folder !== 'string' || folder.trim().length === 0) {
      return fail('path 中需要文件夹。', '将 path 设置为该文件夹的路径。');
    }
    if (sha !== undefined) {
      return fail('在 path 旁设置了 sha。', '移除 sha。它只能与 repo 一起使用。');
    }
    // Neither is relative to config.yaml: ~ needs a shell, and C:presets is
    // relative to the current folder on that drive.
    if (/^~|^[A-Za-z]:(?![\\/])/.test(folder)) {
      return fail(
        `包含 OpenSpec 无法使用的路径：${folder}。`,
        '将 path 设置为该文件夹的绝对路径，或相对于本文件所在文件夹的路径。'
      );
    }
    return { path: folder, use: parseUse(entry.use, fail) };
  }

  return fail(
    '没有指明其预设所在位置。',
    '从 git 仓库链接请设置 repo 和 sha，从本地文件夹链接请设置 path。'
  );
}

function parseUse(use: unknown, fail: (problem: string, fix: string) => never): string[] {
  if (!Array.isArray(use) || use.length === 0) {
    return fail('use 中没有列出任何预设。', '至少列出一个预设，例如 use: [my-preset]。');
  }
  const names: string[] = [];
  for (const name of use) {
    if (typeof name !== 'string' || !isKebabId(name)) {
      return fail(
        `use 中列出了 '${String(name)}'。预设名称${KEBAB_ID_DESCRIPTION}。`,
        '请使用预设集合的 presets 文件夹中某个文件的名称，不带 ".yaml"。'
      );
    }
    if (names.includes(name)) {
      return fail(`use 中重复列出了 '${name}'。`, '每个预设只列出一次。');
    }
    names.push(name);
  }
  return names;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
