/**
 * Reads presets and the schemas they use from a preset collection: a folder
 * with presets in `presets/` and, optionally, schemas in `schemas/`.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';

import { getPackageSchemasDir, loadSchemaFromDir } from '../artifact-graph/resolver.js';
import { parseConfigYaml, parseSettings, type Settings } from '../project-config.js';
import { FileSystemUtils } from '../../utils/file-system.js';
import { PresetError } from './errors.js';

/** The fields a preset can set. The others in config.yaml belong to a project. */
const PRESET_FIELDS = ['schema', 'context', 'rules', 'operations', 'lifecycle'];

/** A preset collection on this machine. */
export interface PresetCollection {
  /** Its repo URL or path, for messages. */
  name: string;
  dir: string;
  /** Whether `dir` is a downloaded copy of a repo, rather than a local folder. */
  downloaded: boolean;
}

export interface Preset {
  name: string;
  filePath: string;
  collection: PresetCollection;
  schema: { name: string; dir: string };
  settings: Settings;
}

/**
 * How messages name a file in a preset collection. For a repo, it's the file's
 * path in the repo: editing the downloaded copy would change the preset on
 * this machine only.
 *
 * @param repo - What to call the repo
 */
export function shownPath(
  file: string,
  collection: PresetCollection,
  repo: string = collection.name
): string {
  return collection.downloaded
    ? `${path.relative(collection.dir, file).split(path.sep).join('/')}（位于 ${repo}）`
    : file;
}

/** Finishes the fix for a problem in a preset collection, which might need a new commit. */
export function withUpdateStep(fix: string, collection: PresetCollection): string {
  return collection.downloaded
    ? `${fix} 如果已链接该预设，请运行：openspec-cn preset update`
    : fix;
}

/**
 * Reads one preset, and finds the schema it uses.
 *
 * @throws PresetError if the preset is missing or invalid
 */
export function readPreset(name: string, collection: PresetCollection): Preset {
  const presetsDir = path.join(collection.dir, 'presets');
  const fileName = `${name}.yaml`;
  const invalid = (problem: string, fix: string): never => {
    throw new PresetError(
      `来自 ${collection.name} 的预设 '${name}' ${problem}`,
      'preset_invalid',
      { target: 'preset', fix: withUpdateStep(fix, collection) }
    );
  };

  // Listed rather than opened by name: macOS and Windows ignore capital
  // letters, so a name could work there and fail on Linux.
  if (!listNames(presetsDir).includes(fileName)) {
    throw new PresetError(
      `${collection.name} 中没有名为 '${name}' 的预设。`,
      'preset_not_found',
      { target: 'preset', fix: `请检查名称。预设是预设集合的 presets 文件夹中的一个文件，例如 presets/${fileName}。` }
    );
  }

  const filePath = path.join(presetsDir, fileName);
  const fileToFix = shownPath(filePath, collection, '该仓库');
  let raw: unknown;
  try {
    FileSystemUtils.assertPathWithin(collection.dir, filePath);
    raw = parseConfigYaml(fs.readFileSync(filePath, 'utf-8'));
  } catch (error) {
    return invalid(`无法读取：${reason(error, collection)}`, `修复 ${fileToFix}。`);
  }
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
    return invalid('必须设置 schema。', `在 ${fileToFix} 中添加 schema。`);
  }

  const fields = raw as Record<string, unknown>;
  const unsupported = Object.keys(fields).filter((field) => !PRESET_FIELDS.includes(field));
  if (unsupported.length > 0) {
    return invalid(
      `设置了 ${unsupported.join(', ')}，而预设不能设置这些字段。`,
      `请从 ${fileToFix} 中移除。预设可设置 ${PRESET_FIELDS.join(', ')}。`
    );
  }
  const schemaName = fields.schema;
  if (typeof schemaName !== 'string' || schemaName.trim().length === 0) {
    return invalid('必须设置 schema。', `在 ${fileToFix} 中添加 schema。`);
  }

  return {
    name,
    filePath,
    collection,
    schema: { name: schemaName, dir: findSchemaDir(schemaName, collection, invalid) },
    settings: parsePresetSettings(fields, (problem) =>
      invalid(`无效：${problem}`, `修复 ${fileToFix}。`)
    ),
  };
}

/**
 * Parses a preset's settings. Stops at a value that config.yaml would leave
 * out with a warning, because that would drop a team's rules from its changes.
 *
 * @param invalid - Called with the first problem
 */
export function parsePresetSettings(
  fields: Record<string, unknown>,
  invalid: (problem: string) => never
): Settings {
  // The messages are written for config.yaml, so they can say what's left out.
  return parseSettings(fields, (message) =>
    invalid(message.replace(/, ignoring [^.]*| in config\b/g, ''))
  );
}

/**
 * Finds a preset's schema in its own preset collection, then among the
 * built-in ones. The collection's comes first so that a new built-in schema
 * can't replace one that a preset already uses.
 */
function findSchemaDir(
  name: string,
  collection: PresetCollection,
  invalid: (problem: string, fix: string) => never
): string {
  if (name === '.' || name === '..' || /[\\/:]/.test(name)) {
    return invalid(
      `将 schema 设置为路径 ${name}。`,
      '请使用 schema 名称：即预设集合的 schemas 文件夹或内置 schema 中的文件夹名。'
    );
  }

  const schemasDir = path.join(collection.dir, 'schemas');
  const dir = path.join(schemasDir, name);
  const toFix = (file: string) => shownPath(file, collection, '该仓库');
  let schemaDir: string | undefined;
  if (listNames(schemasDir).includes(name)) {
    try {
      for (const target of [dir, path.join(dir, 'schema.yaml'), path.join(dir, 'templates')]) {
        FileSystemUtils.assertPathWithin(collection.dir, target);
      }
    } catch {
      return invalid(
        `使用了 schema '${name}'，它位于预设集合之外。`,
        `请用该 schema 的副本替换 ${toFix(dir)}。`
      );
    }
    if (fs.existsSync(path.join(dir, 'schema.yaml'))) {
      schemaDir = dir;
    }
  }
  if (!schemaDir && listNames(getPackageSchemasDir()).includes(name)) {
    schemaDir = path.join(getPackageSchemasDir(), name);
  }
  if (!schemaDir) {
    return invalid(
      `使用了 schema '${name}'，它既不在预设集合中，也不是内置 schema。`,
      `请将该 schema 添加为 ${toFix(dir)}，或改用内置 schema。`
    );
  }

  try {
    loadSchemaFromDir(schemaDir);
  } catch (error) {
    return invalid(
      `使用的 schema '${name}' 无效：${reason(error, collection)}`,
      `修复 ${toFix(path.join(dir, 'schema.yaml'))}。`
    );
  }
  return schemaDir;
}

/** The names in a folder, exactly as written. Empty if there's no such folder. */
function listNames(dir: string): string[] {
  try {
    return fs.readdirSync(dir);
  } catch {
    return [];
  }
}

/** What went wrong, on one line. */
function reason(error: unknown, { dir, downloaded }: PresetCollection): string {
  const line = error instanceof Error ? error.message.split('\n')[0] : String(error);
  return downloaded ? line.replaceAll(dir + path.sep, '') : line;
}
