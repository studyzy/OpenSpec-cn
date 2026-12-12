/** The presets a project links. */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { isMap, parseDocument } from 'yaml';

import { isKebabId } from '../id.js';
import { resolveConfigFilePath } from '../project-config.js';
import { sanitizeInline } from '../references.js';
import { getPresetCollection, presetCollectionDir } from './download.js';
import { PresetError } from './errors.js';
import { isRepoLink, readPresetLinks, type PresetLink } from './links.js';
import { readPreset, type Preset, type PresetCollection } from './preset.js';

/**
 * Gets a project's linked presets ready, and stops if one can't be used.
 * Commands call this once, before they start, and it's the only time they go
 * online. After that, reading a linked preset is synchronous and offline.
 *
 * @param onDownload - Called before each download
 */
export async function prepareLinkedPresets(
  projectRoot: string,
  onDownload?: (repo: string) => void
): Promise<void> {
  for (const link of readPresetLinks(projectRoot)) {
    if (isRepoLink(link)) {
      await getPresetCollection(link.repo, link.sha, {
        onDownload: () => onDownload?.(link.repo),
      });
    }
    const collection = findPresetCollection(link);
    for (const name of link.use) {
      readPreset(name, collection);
    }
  }
}

/** The names of the presets a project links. The first is the default for new changes. */
export function linkedPresetNames(projectRoot: string): string[] {
  return readPresetLinks(projectRoot).flatMap((link) => link.use);
}

/**
 * Loads a preset that a project links.
 *
 * @param changeName - The change that uses the preset, for messages
 * @throws PresetError if the preset isn't linked or can't be used
 */
export function loadLinkedPreset(
  name: string,
  projectRoot: string,
  changeName?: string
): Preset {
  const links = readPresetLinks(projectRoot);
  const link = links.find(({ use }) => use.includes(name));
  if (!link) {
    const linked = links.flatMap(({ use }) => use);
    const shownName = sanitizeInline(name, 100);
    throw new PresetError(
      (changeName === undefined
        ? `没有名为 '${shownName}' 的已链接预设。`
        : `变更 '${sanitizeInline(changeName, 100)}' 使用了预设 '${shownName}'，但该预设未链接。`) +
        (linked.length > 0
          ? `已链接的预设：${linked.join(', ')}。`
          : '本项目未链接任何预设。'),
      'preset_not_linked',
      {
        target: 'preset',
        fix: `${changeName === undefined ? '链接该预设' : '重新链接该预设'}：openspec-cn preset add ${isKebabId(name) ? name : '<preset>'} <repo-or-path>`,
      }
    );
  }
  return readPreset(name, findPresetCollection(link));
}

/** Loads every preset that a project links, in order. */
export function loadLinkedPresets(projectRoot: string): Preset[] {
  return readPresetLinks(projectRoot).flatMap((link) => {
    const collection = findPresetCollection(link);
    return link.use.map((name) => readPreset(name, collection));
  });
}

/**
 * Stops if a repo that only points to a store links presets itself. The
 * store's config.yaml decides which presets are linked, so these would be
 * ignored.
 */
export function assertPointerLinksNoPresets(pointerRoot: string, storeId: string): void {
  const filePath = resolveConfigFilePath(pointerRoot);
  if (filePath === null) {
    return;
  }
  let config;
  try {
    config = parseDocument(fs.readFileSync(filePath, 'utf-8')).contents;
  } catch {
    return;
  }
  if (isMap(config) && config.has('presets')) {
    throw new PresetError(
      `${filePath} 仅指向 store '${storeId}'，因此其 presets 会被忽略。`,
      'preset_link_invalid',
      { target: 'config.presets', fix: '将 presets 移入该 store 的 openspec/config.yaml。' }
    );
  }
}

/** Finds a link's preset collection on this machine. */
export function findPresetCollection(link: PresetLink): PresetCollection {
  if (isRepoLink(link)) {
    const dir = presetCollectionDir(link.repo, link.sha);
    if (!isDirectory(dir)) {
      throw new PresetError(
        `预设集合 ${link.repo} 尚未下载。`,
        'preset_collection_missing',
        { target: 'config.presets', fix: '用 openspec-cn list 下载它' }
      );
    }
    return { name: link.repo, dir, downloaded: true };
  }
  if (!path.isAbsolute(link.path) || !isDirectory(link.path)) {
    throw new PresetError(
      `位于 ${link.path} 的预设集合不在本机上。`,
      'preset_collection_missing',
      {
        target: 'config.presets',
        fix: `要改为从 git 仓库链接其预设，请运行：openspec-cn preset add ${link.use.join(' ')} <repo>`,
      }
    );
  }
  return { name: link.path, dir: link.path, downloaded: false };
}

/** Whether there's a folder there that this user can see. */
export function isDirectory(dir: string): boolean {
  try {
    return fs.statSync(dir).isDirectory();
  } catch {
    return false;
  }
}
