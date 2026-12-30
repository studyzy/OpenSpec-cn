/**
 * The team's choice to keep OpenSpec's skills in the repository, recorded as
 * `skillsScope: project` in `openspec/config.yaml`. It sits with the project's
 * other settings, so it is reviewed and committed like them, and a teammate
 * who pulls it is not asked again.
 */

import { promises as fs } from 'node:fs';
import path from 'node:path';
import { type Document, isAlias, isMap, isNode, isScalar, parseDocument } from 'yaml';
import { FileSystemUtils } from '../utils/file-system.js';
import { YamlEditError, changeSettings, replaceSetting } from '../utils/edit-yaml.js';
import { writeFileAtomically } from './file-state.js';
import { readProjectConfig, resolveConfigFilePath } from './project-config.js';

const KEY = 'skillsScope';

async function replaceConfig(projectPath: string, configPath: string, content: string): Promise<string> {
  // Replace the file behind an in-project symlink and name that file in the commit hint.
  const root = await fs.realpath(projectPath);
  const target = await fs.realpath(configPath);
  FileSystemUtils.assertProjectArtifactPath(root, target);
  // Rename alone would allow replacing a read-only file in a writable directory.
  if (!(await FileSystemUtils.canWriteFile(target))) throw new Error('配置文件不可写。');
  const { mode, gid } = await fs.stat(target);
  await writeFileAtomically(target, content, { mode: mode & 0o777, gid });
  return path.join(projectPath, path.relative(root, target));
}

/** Whether the project recorded that its skills stay in the repository. */
export function keepsProjectSkills(projectPath: string): boolean {
  return readProjectConfig(projectPath)?.skillsScope === 'project';
}

/**
 * Return the file to commit, or undefined if the choice was already saved.
 * Throw before writing when the config can't be edited safely.
 */
export async function rememberProjectSkills(projectPath: string): Promise<string | undefined> {
  const configPath = resolveConfigFilePath(projectPath);
  if (!configPath) {
    const file = FileSystemUtils.resolveProjectArtifactPath(projectPath, 'openspec/config.yaml');
    await writeFileAtomically(file, `schema: spec-driven\n${KEY}: project\n`, { mode: 0o666 & ~process.umask() });
    return file;
  }
  FileSystemUtils.assertProjectArtifactPath(projectPath, configPath);
  const source = await FileSystemUtils.readFile(configPath);
  const doc: Document = parseDocument(source);
  if (doc.errors.length > 0 || (doc.contents !== null && !isMap(doc.contents))) {
    throw new Error('配置文件必须是有效的 YAML 映射。');
  }
  const scope = doc.get(KEY, true);
  const value = isAlias(scope) ? scope.resolve(doc) : scope;
  if (isScalar(value) && value.value === 'project') return;
  // Updating an anchor changes its aliases. Replacing an alias drops the link and its comments.
  if (isAlias(scope) || (isNode(scope) && scope.anchor)) {
    throw new Error('skillsScope 设置使用了 YAML 锚点或别名。请先将其与任何关联设置分离。');
  }
  let content: string;
  try {
    // A new setting goes after the last one, above the example comments.
    content = isScalar(scope)
      ? replaceSetting(configPath, source, KEY, KEY, 'project')
      : changeSettings(configPath, source, { [KEY]: `${KEY}: project\n` }, { add: 'after-last' });
  } catch (error) {
    if (!(error instanceof YamlEditError)) throw error;
    doc.set(KEY, 'project'); // For example, the config is written in braces.
    content = doc.toString();
  }
  return replaceConfig(projectPath, configPath, content);
}

/** A failed config edit should not undo a successful install or stop an update. */
export async function rememberProjectSkillsAndReport(projectPath: string): Promise<void> {
  try {
    const saved = await rememberProjectSkills(projectPath);
    if (!saved) return;
    const file = FileSystemUtils.toPosixPath(path.relative(projectPath, saved));
    console.log(`已保存 "skillsScope: project"。请提交 ${file}，以便与团队共享此选择。`);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    const config = resolveConfigFilePath(projectPath);
    const file = config ? FileSystemUtils.toPosixPath(path.relative(projectPath, config)) : 'openspec/config.yaml';
    console.log(
      `无法将 skills 位置保存到 ${file}。${reason}\n` +
      '更新时可能会再次询问。如需将 skills 保留在此仓库，请手动设置 "skillsScope: project"。'
    );
  }
}

/** A switch to global skills must clear the saved choice before removing the project copies. */
export async function forgetProjectSkills(projectPath: string): Promise<void> {
  const configPath = resolveConfigFilePath(projectPath);
  if (!configPath) return;
  try {
    FileSystemUtils.assertProjectArtifactPath(projectPath, configPath);
    const source = await FileSystemUtils.readFile(configPath);
    const doc = parseDocument(source);
    if (!isMap(doc.contents) || !doc.has(KEY)) return;
    if (doc.errors.length) throw new Error('请修复无效的 YAML。');
    let content: string;
    try {
      content = changeSettings(configPath, source, { [KEY]: null });
    } catch (error) {
      if (!(error instanceof YamlEditError)) throw error;
      doc.delete(KEY); // For example, the config is written in braces.
      content = doc.toString();
    }
    await replaceConfig(projectPath, configPath, content);
  } catch (error) {
    const file = FileSystemUtils.toPosixPath(path.relative(projectPath, configPath));
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(
      `无法清除 ${file} 中的 skillsScope。${reason}\n` +
      '已保留项目 skills。请检查文件权限和锁，然后重试切换。'
    );
  }
}
