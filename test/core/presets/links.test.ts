import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

import { PresetError } from '../../../src/core/presets/errors.js';
import { folderLinkPath, parsePresetLinks, readPresetLinks } from '../../../src/core/presets/links.js';

const SHA = '3f9c2e1a7b5d4c0e9f8a1b2c3d4e5f6a7b8c9d0e';
const REPO = 'https://github.com/acme/presets';
const CONFIG = path.join('openspec', 'config.yaml');

function problem(entries: unknown): PresetError {
  try {
    parsePresetLinks(entries, CONFIG);
  } catch (error) {
    expect(error).toBeInstanceOf(PresetError);
    return error as PresetError;
  }
  throw new Error('Expected an error');
}

describe('parsePresetLinks', () => {
  it('links presets from a git repo', () => {
    expect(
      parsePresetLinks([{ repo: REPO, sha: SHA, use: ['strict-tdd', 'lightweight-tdd'] }], CONFIG)
    ).toEqual([{ repo: REPO, sha: SHA, use: ['strict-tdd', 'lightweight-tdd'] }]);
  });

  it.each([
    ['a Unix path', '/Users/you/presets'],
    ['a Windows path', 'C:\\Users\\you\\presets'],
    ['a Windows path with forward slashes', 'C:/Users/you/presets'],
    ['a Windows network path', '\\\\server\\share\\presets'],
  ])('links presets from %s, on every platform', (_, folder) => {
    expect(parsePresetLinks([{ path: folder, use: ['experimental'] }], CONFIG)).toEqual([
      { path: folder, use: ['experimental'] },
    ]);
  });

  it.each([undefined, null, []])('links nothing when presets is %j', (value) => {
    expect(parsePresetLinks(value, CONFIG)).toEqual([]);
  });

  it.each(['../presets', './presets', 'presets', '..\\presets'])(
    'links presets from the relative path %s',
    (folder) => {
      expect(parsePresetLinks([{ path: folder, use: ['a'] }], CONFIG)).toEqual([
        { path: folder, use: ['a'] },
      ]);
    }
  );

  it.each(['~/presets', '~', 'C:presets', 'c:..\\presets'])(
    "rejects %s, which isn't relative to config.yaml",
    (folder) => {
      const error = problem([{ path: folder, use: ['a'] }]);
      expect(error.message).toContain('无法使用的路径');
      expect(error.message).toContain(folder);
    }
  );

  it.each<[string, unknown, string]>([
    ['repo without sha', { repo: REPO, use: ['a'] }, 'sha 中需要提交的完整哈希值'],
    ['a short sha', { repo: REPO, sha: SHA.slice(0, 7), use: ['a'] }, 'sha 中需要提交的完整哈希值'],
    ['a branch as sha', { repo: REPO, sha: 'main', use: ['a'] }, 'sha 中需要提交的完整哈希值'],
    ['both repo and path', { repo: REPO, sha: SHA, path: '/p', use: ['a'] }, '同时设置了 repo 和 path'],
    ['sha with path', { path: '/p', sha: SHA, use: ['a'] }, '在 path 旁设置了 sha'],
    ['neither repo nor path', { use: ['a'] }, '没有指明其预设所在位置'],
    ['no use', { path: '/p' }, 'use 中没有列出任何预设'],
    ['an empty use', { path: '/p', use: [] }, 'use 中没有列出任何预设'],
    ['use as a string', { path: '/p', use: 'a' }, 'use 中没有列出任何预设'],
    ['a name that is not kebab-case', { path: '/p', use: ['Strict'] }, 'kebab-case'],
    ['a name that is a path', { path: '/p', use: ['../a'] }, 'kebab-case'],
    ['a preset listed twice', { path: '/p', use: ['a', 'a'] }, '重复列出'],
    ['an unknown field', { path: '/p', use: ['a'], branch: 'main' }, '包含一个未知字段：branch'],
    ['a string', '/p', '不是预设集合'],
  ])('rejects an entry with %s', (_, entry, expected) => {
    const error = problem([{ path: '/first', use: ['other'] }, entry]);
    expect(error.message).toContain('presets[1]');
    expect(error.message).toContain(expected);
    expect(error.diagnostic.fix).toBeTruthy();
    expect(error.diagnostic.code).toBe('preset_link_invalid');
  });

  it('rejects a value that is not a list', () => {
    expect(problem({ repo: REPO }).message).toContain('中的 presets 必须是列表');
  });

  it('rejects two presets with the same name, and names both preset collections', () => {
    const error = problem([
      { repo: REPO, sha: SHA, use: ['strict-tdd'] },
      { path: '/drafts', use: ['strict-tdd'] },
    ]);
    expect(error.diagnostic.code).toBe('preset_name_conflict');
    expect(error.message).toContain('strict-tdd');
    expect(error.message).toContain(REPO);
    expect(error.message).toContain('/drafts');
  });

  it('gives a sha in lowercase', () => {
    const [link] = parsePresetLinks([{ repo: REPO, sha: SHA.toUpperCase(), use: ['a'] }], CONFIG);
    expect(link).toMatchObject({ sha: SHA });
  });
});

describe('readPresetLinks', () => {
  let root: string;

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'openspec-preset-links-'));
    fs.mkdirSync(path.join(root, 'openspec'));
  });

  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true });
  });

  const write = (content: string) => fs.writeFileSync(path.join(root, CONFIG), content);

  it('reads entries in order', () => {
    write(`schema: spec-driven
presets:
  - repo: ${REPO}
    sha: ${SHA}
    use: [strict-tdd]
  - path: C:\\Users\\you\\presets
    use: [experimental]
`);
    expect(readPresetLinks(root)).toEqual([
      { repo: REPO, sha: SHA, use: ['strict-tdd'] },
      { path: 'C:\\Users\\you\\presets', use: ['experimental'] },
    ]);
  });

  it.each([
    ['../../presets', ['..', 'presets']],
    ['./presets', ['openspec', 'presets']],
    ['presets/team', ['openspec', 'presets', 'team']],
    // A teammate on Windows might write backslashes.
    ['..\\..\\presets', ['..', 'presets']],
  ])("reads the relative path %s from config.yaml's folder", (folder, parts) => {
    write(`presets:\n  - path: ${folder}\n    use: [experimental]\n`);
    expect(readPresetLinks(root)).toEqual([
      { path: path.resolve(root, ...parts), use: ['experimental'] },
    ]);
  });

  it.each([
    ['without a presets list', 'schema: spec-driven\n'],
    ['that is empty', ''],
    ['that is not a mapping', '- a\n'],
    ['with invalid YAML and no presets list', 'schema: [\n'],
  ])('finds no presets in a config %s', (_, content) => {
    write(content);
    expect(readPresetLinks(root)).toEqual([]);
  });

  it('finds no presets without a config file', () => {
    expect(readPresetLinks(root)).toEqual([]);
  });

  it('stops when invalid YAML would hide a presets list', () => {
    write(`presets:\n  - path: /p\n    use: [a]\ncontext: [\n`);
    expect(() => readPresetLinks(root)).toThrow(/无法从 .* 读取 presets/);
  });

  it('stops when presets is listed twice', () => {
    write(`presets:\n  - path: /p\n    use: [a]\npresets:\n  - path: /q\n    use: [b]\n`);
    expect(() => readPresetLinks(root)).toThrow(/无法从 .* 读取 presets/);
  });

  it('reads presets when the lifecycle block is broken', () => {
    write(`lifecycle:\n  actions: *missing\npresets:\n  - path: /p\n    use: [a]\n`);
    expect(readPresetLinks(root)).toEqual([{ path: '/p', use: ['a'] }]);
  });
});

describe('folderLinkPath', () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'openspec-link-path-')));
  });

  afterEach(() => {
    vi.restoreAllMocks();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  // On Windows, the current folder can be a junction or a short name, while
  // the path of config.yaml is always the real one.
  it("doesn't depend on how the user got to the current folder", () => {
    const project = path.join(tempDir, 'work', 'app');
    const alias = path.join(tempDir, 'alias');
    fs.mkdirSync(path.join(project, 'presets'), { recursive: true });
    fs.symlinkSync(project, alias, 'junction');
    vi.spyOn(process, 'cwd').mockReturnValue(alias);
    expect(folderLinkPath(path.join(project, 'openspec', 'config.yaml'), 'presets')).toBe('../presets');
  });
});
