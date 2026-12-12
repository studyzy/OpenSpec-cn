/**
 * Shared OpenSpec root resolution for normal commands.
 *
 * Normal commands (`new change`, `status`, `instructions`, `list`, `show`,
 * `validate`, `archive`) resolve one OpenSpec root through this module:
 *
 * - `--store <id>` selects a store's root: the checkout the command is
 *   standing in, else the checkout bound to a dedicated project that declares
 *   the store, else the registered checkout.
 * - Without `--store`, the nearest ancestor containing `openspec/` wins.
 *   Leftover workspace view state is never considered a root here.
 * - With no nearest root, a global `defaultStore` (if set) is the last
 *   machine-level fallback before the selection hint error.
 * - With no nearest root and no default, registered stores produce a
 *   selection hint error; otherwise commands may treat the current
 *   directory as an implicit root.
 *
 * Diagnostic codes reuse the store taxonomy where an error passes
 * through unchanged (`invalid_store_id`, metadata parse failures);
 * resolver-specific failures use the normal-command codes below
 * (`unknown_store`, `no_registered_stores`, `store_identity_mismatch`,
 * `unhealthy_store_root`, `store_path_not_supported`,
 * `invalid_store_pointer`, `no_root_with_registered_stores`,
 * `no_openspec_root`), plus the dedicated checkout codes
 * (`store_checkout_unbound`, `store_checkout_binding_invalid`,
 * `store_checkout_project_mismatch`).
 */

import * as fs from 'node:fs';
import * as path from 'node:path';

import { StoreError } from './store/errors.js';
import {
  getStoreMetadataPath,
  listStoreRegistryEntries,
  readStoreRegistryState,
  readOptionalStoreMetadataState,
  validateStoreId,
} from './store/foundation.js';
import { getStoreRootForBackend } from './store/registry.js';
import {
  findNestedGitCheckoutSync,
  getLocalStateDir,
  readStoreCheckoutBindingSync,
} from './store/binding.js';
import { gitOriginUrl, repoNameFromGitUrl } from './store/git.js';
import { toKebabCase, isKebabId } from './id.js';
import { inspectOpenSpecRoot } from './openspec-root.js';
import { findRepoPlanningRootSync, type PlanningHome } from './planning-home.js';
import {
  classifyOpenSpecDir,
  storePointerFix,
  storePointerProblem,
  type StorePointerMalformed,
  type StorePointerRead,
} from './project-config.js';
import { getGlobalConfig } from './global-config.js';
import { isPresetError } from './presets/errors.js';
import { assertPointerLinksNoPresets, prepareLinkedPresets } from './presets/project.js';
import { FileSystemUtils } from '../utils/file-system.js';

export type OpenSpecRootSource =
  | 'store'
  | 'declared'
  | 'global_default'
  | 'nearest'
  | 'implicit';

export interface StoreSelectorOptions {
  store?: string;
  storePath?: string;
}

export interface ResolveOpenSpecRootOptions extends StoreSelectorOptions {
  startPath?: string;
  allowImplicitRoot?: boolean;
  globalDataDir?: string;
}

export interface ResolvedOpenSpecRoot {
  path: string;
  changesDir: string;
  specsDir: string;
  archiveDir: string;
  defaultSchema: 'spec-driven';
  source: OpenSpecRootSource;
  storeId?: string;
  /** Set when the root is a dedicated checkout: the binding file that named it. */
  bindingPath?: string;
}

export type RootSelectionRecovery = 'agent' | 'user';

export interface RootSelectionDiagnostic {
  severity: 'error';
  code: string;
  message: string;
  target?: string;
  fix?: string;
  /**
   * Who carries out `fix`: `agent` means an agent may do it unasked and retry,
   * `user` means stop and report. Absent means no permission to act.
   */
  recovery?: RootSelectionRecovery;
}

export class RootSelectionError extends Error {
  readonly diagnostic: RootSelectionDiagnostic;

  constructor(
    message: string,
    code: string,
    options: {
      target?: string;
      fix?: string;
      recovery?: RootSelectionRecovery;
    } = {}
  ) {
    super(message);
    this.name = 'RootSelectionError';
    this.diagnostic = {
      severity: 'error',
      code,
      message,
      ...options,
    };
  }
}

export function isRootSelectionError(error: unknown): error is RootSelectionError {
  return error instanceof RootSelectionError;
}

function fromStoreError(error: unknown): never {
  if (error instanceof StoreError) {
    throw new RootSelectionError(error.message, error.diagnostic.code, {
      ...(error.diagnostic.target ? { target: error.diagnostic.target } : {}),
      ...(error.diagnostic.fix ? { fix: error.diagnostic.fix } : {}),
    });
  }

  throw error;
}

function doctorFix(id: string): string {
  return `运行 openspec-cn store doctor ${id} 检查它。`;
}

function makeRoot(
  rootPath: string,
  source: OpenSpecRootSource,
  storeId?: string
): ResolvedOpenSpecRoot {
  return {
    path: rootPath,
    changesDir: path.join(rootPath, 'openspec', 'changes'),
    specsDir: path.join(rootPath, 'openspec', 'specs'),
    archiveDir: path.join(rootPath, 'openspec', 'changes', 'archive'),
    defaultSchema: 'spec-driven',
    source,
    ...(storeId ? { storeId } : {}),
  };
}

export function canonicalDirectory(startPath: string): string {
  const resolved = path.resolve(startPath);

  try {
    const stats = fs.statSync(resolved);
    const dir = stats.isDirectory() ? resolved : path.dirname(resolved);
    return FileSystemUtils.canonicalizeExistingPath(dir);
  } catch {
    return resolved;
  }
}

async function resolveStoreRoot(
  id: string,
  globalDataDir?: string,
  source: OpenSpecRootSource = 'store'
): Promise<ResolvedOpenSpecRoot> {
  try {
    validateStoreId(id);
  } catch (error) {
    fromStoreError(error);
  }

  let registry;
  try {
    registry = await readStoreRegistryState(globalDataDir ? { globalDataDir } : {});
  } catch (error) {
    fromStoreError(error);
  }
  const entries = registry ? listStoreRegistryEntries(registry) : [];
  const entry = entries.find((candidate) => candidate.id === id);

  if (!entry) {
    if (entries.length === 0) {
      throw new RootSelectionError(
        `未知的 store '${id}'。没有注册任何 store。`,
        'no_registered_stores',
        {
          target: 'store.id',
          fix: `先运行 openspec-cn store setup ${id} 或 openspec-cn store register <path>。`,
        }
      );
    }

    throw new RootSelectionError(
      `未知的 store '${id}'。已注册的 store: ${entries
        .map((candidate) => candidate.id)
        .join(', ')}。`,
      'unknown_store',
      {
        target: 'store.id',
        fix: '传入已注册的 store id，或运行 openspec-cn store list。',
      }
    );
  }

  const storeRoot = getStoreRootForBackend(entry.backend);
  const inspection = await inspectRegisteredStore(id, storeRoot);

  switch (inspection.kind) {
    case 'metadata_error':
      return fromStoreError(inspection.error);
    case 'metadata_missing':
      // The doctor pointer lives in the message because human-mode command
      // wrappers print only the message, not the fix field.
      throw new RootSelectionError(
        `Store '${id}' 缺少身份元数据，位于 ${inspection.metadataPath}。${doctorFix(id)}`,
        'store_identity_mismatch',
        { target: 'store.metadata', fix: doctorFix(id) }
      );
    case 'metadata_id_mismatch':
      throw new RootSelectionError(
        `Store '${id}' 元数据 id '${inspection.actualId}' 与其注册 id 不匹配。${doctorFix(id)}`,
        'store_identity_mismatch',
        { target: 'store.metadata', fix: doctorFix(id) }
      );
    case 'unhealthy_root':
      throw new RootSelectionError(
        `Store '${id}' 在 ${storeRoot} 没有健康的 OpenSpec 根目录: ${inspection.problems} ${doctorFix(id)}`,
        'unhealthy_store_root',
        { target: 'openspec.root', fix: doctorFix(id) }
      );
    case 'ok':
      return makeRoot(inspection.canonicalRoot, source, id);
    default: {
      // Exhaustiveness guard: a new inspection kind must be handled
      // here explicitly, not fall through to an undefined root.
      const unhandled: never = inspection;
      throw new Error(`未处理的 store 检查类型: ${JSON.stringify(unhandled)}`);
    }
  }
}

/**
 * The metadata-identity and root-health stages of registered-store
 * resolution, as a non-throwing result. `resolveStoreRoot` maps each
 * failure kind to its established error; the reference index assembler
 * maps them to warnings. One shared inspection path — never fork it.
 */
export type RegisteredStoreInspection =
  | { kind: 'ok'; canonicalRoot: string }
  | { kind: 'metadata_error'; error: unknown }
  | { kind: 'metadata_missing'; metadataPath: string }
  | { kind: 'metadata_id_mismatch'; actualId: string }
  | { kind: 'unhealthy_root'; problems: string };

export async function inspectRegisteredStore(
  id: string,
  storeRoot: string
): Promise<RegisteredStoreInspection> {
  // Identity (metadata) failures win before root-health diagnostics.
  let metadata;
  try {
    metadata = await readOptionalStoreMetadataState(storeRoot);
  } catch (error) {
    return { kind: 'metadata_error', error };
  }

  if (!metadata) {
    return { kind: 'metadata_missing', metadataPath: getStoreMetadataPath(storeRoot) };
  }

  if (metadata.id !== id) {
    return { kind: 'metadata_id_mismatch', actualId: metadata.id };
  }

  const inspection = await inspectOpenSpecRoot(storeRoot);
  if (!inspection.healthy) {
    const problems =
      inspection.diagnostics.map((diagnostic) => diagnostic.message).join(' ') ||
      'OpenSpec 根目录缺失或不完整。';
    return { kind: 'unhealthy_root', problems };
  }

  return { kind: 'ok', canonicalRoot: FileSystemUtils.canonicalizeExistingPath(storeRoot) };
}

/**
 * Classifies the nearest `openspec/` directory (slice 3.2): a planning
 * shape (specs/ or changes/ directories) is a real root and wins —
 * fallback never override. A config-only directory with a `store:`
 * pointer resolves the declared store; without one, it stays a root
 * (today's behavior for freshly initialized minimal roots).
 */
/**
 * The nearest-root walk, qualified: an `openspec/` DIRECTORY alone is
 * not a root — it must carry a planning shape or a config file.
 * Without this, the recommended `~/openspec/<id>` store layout would
 * make $HOME a phantom root that captures every command under the
 * home tree.
 */
export function findQualifyingRootSync(startPath: string): string | null {
  let candidate = findRepoPlanningRootSync(startPath);
  while (candidate) {
    const { hasPlanningShape, pointer } = classifyOpenSpecDir(candidate);
    if (hasPlanningShape || pointer.filePath) {
      return candidate;
    }
    const parent = path.dirname(candidate);
    if (parent === candidate) {
      return null;
    }
    candidate = findRepoPlanningRootSync(parent);
  }
  return null;
}

/**
 * The registered checkout of a store and its remote, or null when the store
 * is not registered (registration is optional for dedicated checkouts). A
 * registry that cannot be read throws: bind uses this to refuse the shared
 * checkout, and a failed check is not an absent registration.
 */
export async function readRegisteredCheckout(
  id: string,
  globalDataDir?: string
): Promise<{ path: string; remote?: string } | null> {
  let registry;
  try {
    registry = await readStoreRegistryState(globalDataDir ? { globalDataDir } : {});
  } catch (error) {
    fromStoreError(error);
  }
  const entry = registry
    ? listStoreRegistryEntries(registry).find((candidate) => candidate.id === id)
    : undefined;
  if (!entry) {
    return null;
  }
  const registeredPath = FileSystemUtils.canonicalizeExistingPath(
    getStoreRootForBackend(entry.backend)
  );
  const remote =
    entry.backend.remote ??
    (await readOptionalStoreMetadataState(registeredPath).catch(() => null))?.remote;
  return { path: registeredPath, ...(remote ? { remote } : {}) };
}

/**
 * A command that runs in a nested Git checkout (worktree, clone, submodule)
 * with no openspec/ of its own must not use the enclosing project's binding:
 * that binding belongs to a different checkout of the code.
 */
export function assertNotNestedGitCheckout(startPath: string, projectRoot: string): void {
  const nested = findNestedGitCheckoutSync(canonicalDirectory(startPath), projectRoot);
  if (nested) {
    throw new RootSelectionError(
      `${nested} 是 ${projectRoot} 内独立的 Git 检出，且没有自己的 openspec/config.yaml。绑定到 ${projectRoot} 的 store 检出属于该目录，不属于当前目录。`,
      'store_checkout_project_mismatch',
      {
        target: 'store.checkout',
        fix: '把 openspec/config.yaml 带入此检出（例如更新其分支），然后重新运行。',
        recovery: 'user',
      }
    );
  }
}

/**
 * `store: { id, checkout: dedicated }`: the store resolves to the checkout
 * bound to this project directory, never to the registered one. No binding
 * and a broken binding are different failures: an agent may create a checkout
 * for the first, but must stop on the second, because the old checkout may
 * hold uncommitted planning work.
 */
async function resolveDedicatedStoreRoot(
  projectRoot: string,
  id: string,
  startPath: string,
  globalDataDir?: string
): Promise<ResolvedOpenSpecRoot> {
  try {
    validateStoreId(id);
  } catch (error) {
    fromStoreError(error);
  }

  assertNotNestedGitCheckout(startPath, projectRoot);

  const read = readStoreCheckoutBindingSync(projectRoot);
  if (read.kind === 'none') {
    // The registered checkout is only a hint for the fix here.
    const registered = await readRegisteredCheckout(id, globalDataDir).catch(() => null);
    const base = registered
      ? `可以以 ${registered.path} 处的已注册检出为基础${
          registered.remote ? `（remote: ${registered.remote}）` : ''
        }，但该检出本身不能被绑定。`
      : '';
    throw new RootSelectionError(
      `此项目需要 '${id}' 的独立检出。`,
      'store_checkout_unbound',
      {
        target: 'store.checkout',
        fix: `为此目录新建一份独立的 ${id} 仓库检出。${base}除非用户明确指定，否则不要复用已存在的检出。若用户或项目未说明放置位置，或你无法在项目之外写入，请把它克隆到 ${path.join(getLocalStateDir(projectRoot), id)}（绑定后 Git 会忽略该文件夹）。然后运行：openspec-cn store bind <new-path>。如果无法创建，停下并告知用户。`,
        recovery: 'agent',
      }
    );
  }

  let problem: string;
  if (read.kind === 'unreadable') {
    problem = `绑定文件 ${read.filePath} 无法读取（${read.problem}）。`;
  } else if (read.binding.store !== id) {
    problem = `绑定属于 store '${read.binding.store}'，但此项目声明的是 '${id}'。`;
  } else if (read.binding.project !== projectRoot) {
    problem = `绑定是为 ${read.binding.project} 创建的。此目录看起来是复制或移动过来的。`;
  } else {
    const checkout = await checkStoreCheckout(id, read.binding.path);
    if ('root' in checkout) {
      return { ...makeRoot(checkout.root, 'declared', id), bindingPath: read.filePath };
    }
    problem = checkout.problem;
  }
  throw new RootSelectionError(
    `此项目的 store 检出不可用：${problem}`,
    'store_checkout_binding_invalid',
    {
      target: 'store.checkout',
      fix: '停下并告知用户。不要创建替代检出：旧检出可能还有未提交的规划工作。待用户确认后，运行 openspec-cn store unbind，再运行 openspec-cn store bind <path>。',
      recovery: 'user',
    }
  );
}

/**
 * Whether `checkoutPath` is a healthy checkout of store `id`. Bind and
 * resolution share this, so a path bind accepts is one resolution accepts.
 */
export async function checkStoreCheckout(
  id: string,
  checkoutPath: string
): Promise<{ root: string } | { problem: string }> {
  if (!fs.existsSync(checkoutPath)) {
    return { problem: `${checkoutPath} 不存在。` };
  }
  const inspection = await inspectRegisteredStore(id, checkoutPath);
  switch (inspection.kind) {
    case 'ok':
      return { root: inspection.canonicalRoot };
    case 'metadata_missing':
      return { problem: `${checkoutPath} 不是 store 检出（缺少 ${inspection.metadataPath}）。` };
    case 'metadata_id_mismatch':
      return { problem: `${checkoutPath} 是 store '${inspection.actualId}' 的检出。` };
    case 'unhealthy_root':
      return { problem: `${checkoutPath} 不是健康的 OpenSpec 根目录：${inspection.problems}` };
    case 'metadata_error':
      return {
        problem: `${checkoutPath} 的 store 元数据无法读取：${(inspection.error as Error).message}`,
      };
    default: {
      const unhandled: never = inspection;
      throw new Error(`未处理的 store 检查类型：${JSON.stringify(unhandled)}`);
    }
  }
}

/**
 * The store checkout a command is standing in: the nearest ancestor carrying
 * store metadata, when it is a healthy checkout of this store. `--store <id>`
 * must use it rather than jump to the registered checkout (#2336), because
 * skills keep the flag on every follow-up command and sometimes run those
 * from inside the store.
 */
async function findEnclosingStoreCheckout(startPath: string, id: string): Promise<string | null> {
  let current = canonicalDirectory(startPath);
  while (true) {
    if (fs.existsSync(getStoreMetadataPath(current))) {
      const inspection = await inspectRegisteredStore(id, current);
      return inspection.kind === 'ok' ? inspection.canonicalRoot : null;
    }
    const parent = path.dirname(current);
    if (parent === current) {
      return null;
    }
    current = parent;
  }
}

/**
 * Resolves the store a config-only project declares. Failures are rewrapped
 * with the declaration origin so the user knows which file asked for it.
 * Dedicated checkout failures pass through: they are about this directory's
 * checkout, not the declaration, and carry their own recovery.
 */
async function resolveDeclaredStoreRoot(
  projectRoot: string,
  pointer: StorePointerRead & { value: string },
  startPath: string,
  globalDataDir?: string
): Promise<ResolvedOpenSpecRoot> {
  try {
    if (pointer.checkout === 'dedicated') {
      return await resolveDedicatedStoreRoot(projectRoot, pointer.value, startPath, globalDataDir);
    }
    return await resolveStoreRoot(pointer.value, globalDataDir, 'declared');
  } catch (error) {
    if (error instanceof RootSelectionError && !error.diagnostic.recovery) {
      // The unknown-store fix is reshaped for the actual mistake: the user
      // declared a pointer, they did not pass --store.
      const declarationFix =
        error.diagnostic.code === 'unknown_store'
          ? `注册 store (openspec-cn store register <path> --id ${pointer.value}) 或编辑 ${pointer.filePath} 来命名一个已注册的 store。`
          : error.diagnostic.fix;
      throw new RootSelectionError(
        `${pointer.filePath} 中声明: ${error.message}`,
        error.diagnostic.code,
        {
          ...(error.diagnostic.target ? { target: error.diagnostic.target } : {}),
          ...(declarationFix ? { fix: declarationFix } : {}),
        }
      );
    }
    throw error;
  }
}

function invalidStorePointerError(
  reason: StorePointerMalformed,
  filePath: string | null
): RootSelectionError {
  return new RootSelectionError(
    `${filePath} 中的 store 声明无效: ${storePointerProblem(reason)}。`,
    'invalid_store_pointer',
    {
      target: 'store.pointer',
      fix: storePointerFix(reason, filePath ?? 'openspec/config.yaml'),
    }
  );
}

async function resolveNearestOrDeclaredRoot(
  nearestRoot: string,
  startPath: string,
  globalDataDir?: string
): Promise<ResolvedOpenSpecRoot> {
  const { hasPlanningShape, pointer } = classifyOpenSpecDir(nearestRoot);

  if (hasPlanningShape) {
    if (pointer.value !== undefined) {
      console.error(
        `警告: ${pointer.filePath} 声明了 store '${pointer.value}'，但此目录是真正的 OpenSpec 根目录；该声明将被忽略。`
      );
    }
    return makeRoot(nearestRoot, 'nearest');
  }

  if (pointer.malformed) {
    throw invalidStorePointerError(pointer.malformed, pointer.filePath);
  }

  if (pointer.value === undefined) {
    return makeRoot(nearestRoot, 'nearest');
  }

  return resolveDeclaredStoreRoot(
    nearestRoot,
    { ...pointer, value: pointer.value },
    startPath,
    globalDataDir
  );
}

/**
 * The machine-level fallback: the global `defaultStore` resolved as a root,
 * with its own provenance (`global_default`) so JSON surfaces can tell a
 * machine-wide default from a repo's `store:` pointer. Mirrors the
 * declared-pointer catch — a stale or unregistered id degrades to the
 * underlying error, reshaped to point at clearing the global default
 * rather than passing --store.
 */
async function resolveDefaultStoreRoot(
  id: string,
  globalDataDir?: string
): Promise<ResolvedOpenSpecRoot> {
  try {
    return await resolveStoreRoot(id, globalDataDir, 'global_default');
  } catch (error) {
    if (error instanceof RootSelectionError) {
      const staleFix =
        error.diagnostic.code === 'unknown_store' ||
        error.diagnostic.code === 'no_registered_stores'
          ? `请注册该存储（openspec-cn store register <path> --id ${id}），或清除过时的全局默认值（openspec-cn config unset defaultStore）。`
          : error.diagnostic.fix;
      throw new RootSelectionError(
        `全局 defaultStore '${id}'：${error.message}`,
        error.diagnostic.code,
        {
          ...(error.diagnostic.target ? { target: error.diagnostic.target } : {}),
          ...(staleFix ? { fix: staleFix } : {}),
        }
      );
    }
    throw error;
  }
}

/**
 * Git-remote store suggestion (#2076): the registered store whose id matches
 * this repo's origin name, or null. Only ever named in the no-root error, never
 * selected: a basename is not enough authority to redirect writes, because
 * `company-a/api` and `company-b/api` both match a store called `api`.
 */
async function suggestStoreFromGitRemote(
  startPath: string,
  registeredIds: string[]
): Promise<string | null> {
  // `git -C <path>` needs a directory; a file entry path would make the probe
  // fail. canonicalDirectory resolves that.
  const url = await gitOriginUrl(canonicalDirectory(startPath));
  if (!url) return null;

  const repoName = repoNameFromGitUrl(url);
  if (!repoName) return null;

  const candidateId = toKebabCase(repoName);
  if (!candidateId || !isKebabId(candidateId)) return null;

  return registeredIds.includes(candidateId) ? candidateId : null;
}

/**
 * Resolve the OpenSpec root for a command, in precedence order: `--store <id>`,
 * the nearest local `openspec/` directory, the global `defaultStore`, then the
 * registered-store hint (which names a store matching the repo's origin, if
 * any) or an implicit root.
 */
export async function resolveOpenSpecRoot(
  options: ResolveOpenSpecRootOptions = {}
): Promise<ResolvedOpenSpecRoot> {
  if (options.storePath !== undefined) {
    throw new RootSelectionError(
      '不支持 --store-path。使用 openspec-cn store register <path> 注册路径，然后使用 --store <id> 选择它。',
      'store_path_not_supported',
      {
        target: 'store.id',
        fix: 'openspec-cn store register <path>，然后使用 --store <id> 重新运行。',
      }
    );
  }

  const startPath = options.startPath ?? process.cwd();

  if (options.store !== undefined) {
    // The flag names a store, not a checkout. Which checkout it means depends
    // on where the command runs: inside a checkout of that store, or inside a
    // project that requires a dedicated one. Only then the registered checkout.
    const enclosing = await findEnclosingStoreCheckout(startPath, options.store);
    if (enclosing) {
      return makeRoot(enclosing, 'store', options.store);
    }
    const project = findQualifyingRootSync(startPath);
    if (project) {
      const { hasPlanningShape, pointer } = classifyOpenSpecDir(project);
      if (!hasPlanningShape) {
        // A store declaration that cannot be read may have asked for a
        // dedicated checkout, so the flag must not reach the shared one past it.
        if (pointer.malformed) {
          throw invalidStorePointerError(pointer.malformed, pointer.filePath);
        }
        if (pointer.value === options.store && pointer.checkout === 'dedicated') {
          return resolveDeclaredStoreRoot(
            project,
            { ...pointer, value: pointer.value },
            startPath,
            options.globalDataDir
          );
        }
      }
    }
    return resolveStoreRoot(options.store, options.globalDataDir);
  }

  const nearestRoot = findQualifyingRootSync(startPath);
  if (nearestRoot) {
    return resolveNearestOrDeclaredRoot(nearestRoot, startPath, options.globalDataDir);
  }

  // Machine-level fallback: a global defaultStore is consulted only after
  // --store, the nearest local root, and project-level pointers have all
  // failed to resolve — it changes the failure path, never the precedence.
  const defaultStore = getGlobalConfig().defaultStore;
  if (defaultStore) {
    return resolveDefaultStoreRoot(defaultStore, options.globalDataDir);
  }

  let registry;
  try {
    registry = await readStoreRegistryState(
      options.globalDataDir ? { globalDataDir: options.globalDataDir } : {}
    );
  } catch (error) {
    fromStoreError(error);
  }
  const registeredIds = registry
    ? listStoreRegistryEntries(registry).map((entry) => entry.id)
    : [];

  if (registeredIds.length > 0) {
    // Only spawn git on this failure path: a repo whose origin name matches a
    // registered store gets that store suggested, never selected.
    const suggested = await suggestStoreFromGitRemote(startPath, registeredIds);
    if (suggested) {
      throw new RootSelectionError(
        `在当前目录或其祖先目录中未找到 OpenSpec 根目录。此仓库的 origin 名称与已注册的 store "${suggested}" 匹配。要使用它，请用 --store ${suggested} 重新运行，或在 openspec/config.yaml 中添加 "store: ${suggested}"，让此处的每个命令都使用它。`,
        'no_root_with_registered_stores',
        {
          target: 'openspec.root',
          fix: `用 --store ${suggested} 重新运行，或在 openspec/config.yaml 中添加 "store: ${suggested}"。`,
        }
      );
    }
    throw new RootSelectionError(
      `在当前目录或其祖先目录中未找到 OpenSpec 根目录。已注册的 store: ${registeredIds.join(', ')}。使用 --store <id> 选择一个，或运行 openspec-cn init 创建本地根目录。`,
      'no_root_with_registered_stores',
      {
        target: 'openspec.root',
        fix: `使用 --store <id> 重新运行（已注册: ${registeredIds.join(', ')}) 或运行 openspec-cn init。`,
      }
    );
  }

  if (options.allowImplicitRoot === false) {
    throw new RootSelectionError(
      '在当前目录中未找到 OpenSpec 根目录。',
      'no_openspec_root',
      { target: 'openspec.root', fix: '运行 openspec-cn init 在此创建根目录。' }
    );
  }

  return makeRoot(canonicalDirectory(startPath), 'implicit');
}

// -----------------------------------------------------------------------------
// Output helpers
// -----------------------------------------------------------------------------

export interface RootOutput {
  path: string;
  source: OpenSpecRootSource;
  store_id?: string;
  /** Present when the root is a dedicated checkout: the binding file used. */
  binding?: string;
}

export function toRootOutput(root: ResolvedOpenSpecRoot): RootOutput {
  return {
    path: root.path,
    source: root.source,
    ...(root.storeId ? { store_id: root.storeId } : {}),
    ...(root.bindingPath ? { binding: root.bindingPath } : {}),
  };
}

/**
 * A store-selected root — explicit `--store`, a declared pointer, or the
 * global default. Cross-root behavior (absolute paths, --store hints,
 * suppressed noun-form suggestions) keys on this, never on `source` directly.
 */
export function isStoreSelectedRoot(
  root: ResolvedOpenSpecRoot
): root is ResolvedOpenSpecRoot & { storeId: string } {
  return root.storeId !== undefined;
}

/**
 * The project on the current path whose `store:` pointer names `storeId`,
 * as a canonical path (the root walk resolves aliases). Null when the
 * nearest root is a real planning root or points at a different store.
 */
export function findDeclaringProjectRoot(
  storeId: string,
  startPath: string = process.cwd()
): string | null {
  const nearestRoot = findQualifyingRootSync(startPath);
  if (!nearestRoot) {
    return null;
  }
  const { hasPlanningShape, pointer } = classifyOpenSpecDir(nearestRoot);
  if (hasPlanningShape || pointer.value !== storeId) {
    return null;
  }
  return nearestRoot;
}

/**
 * Human-mode verification signal for a selected store. Written to stderr so
 * raw-Markdown and agent-consumed stdout payloads stay clean.
 */
export function emitStoreRootBanner(root: ResolvedOpenSpecRoot): void {
  if (isStoreSelectedRoot(root)) {
    console.error(`使用 OpenSpec 根目录: ${root.storeId} (${root.path})`);
    if (root.bindingPath) {
      console.error(`绑定文件：${root.bindingPath}`);
    }
  }
}

/**
 * Keeps follow-up command hints inside the selected store: a hint a user can
 * paste verbatim must carry `--store <id>` when a store was selected.
 */
export function withStoreFlag(root: ResolvedOpenSpecRoot, command: string): string {
  return isStoreSelectedRoot(root)
    ? `${command} --store ${root.storeId}`
    : command;
}

/**
 * Compatibility bridge for workflow code that still expects a PlanningHome.
 * The planning home is always repo-shaped.
 */
export function toPlanningHome(root: ResolvedOpenSpecRoot): PlanningHome {
  return {
    kind: 'repo',
    root: root.path,
    changesDir: root.changesDir,
    defaultSchema: root.defaultSchema,
  };
}

/**
 * Gets the presets linked from a root ready, and stops if one can't be used.
 * A store's own config.yaml decides which presets are linked.
 */
export async function preparePresetsForRoot(
  root: ResolvedOpenSpecRoot,
  output: { json?: boolean } = {}
): Promise<void> {
  if (isStoreSelectedRoot(root)) {
    const pointerRoot = findDeclaringProjectRoot(root.storeId, process.cwd());
    if (pointerRoot) {
      assertPointerLinksNoPresets(pointerRoot, root.storeId);
    }
  }
  await prepareLinkedPresets(root.path, (repo) => {
    if (!output.json) {
      console.error(`正在下载预设集合 ${repo}...`);
    }
  });
}

/**
 * CLI adapter shared by the supported commands. In JSON mode a resolution
 * failure is reported as a machine-readable payload on stdout (no human prose
 * or blank lines) with a non-zero exit code; the caller must return when this
 * resolves to null. In human mode the error propagates to the command's
 * standard error handling so message text and exit behavior stay consistent.
 */
export async function resolveRootForCommand(
  selector: StoreSelectorOptions,
  output: {
    json?: boolean;
    failurePayload?: Record<string, unknown>;
    /** Commands that require an existing root set this to false. */
    allowImplicitRoot?: boolean;
    /** Commands that don't use presets, or that fix links to them, set this to false. */
    preparePresets?: boolean;
  } = {}
): Promise<ResolvedOpenSpecRoot | null> {
  let root: ResolvedOpenSpecRoot | undefined;
  try {
    root = await resolveOpenSpecRoot({
      ...(selector.store !== undefined ? { store: selector.store } : {}),
      ...(selector.storePath !== undefined ? { storePath: selector.storePath } : {}),
      ...(output.allowImplicitRoot !== undefined
        ? { allowImplicitRoot: output.allowImplicitRoot }
        : {}),
    });

    // Emitted at resolution time so the banner survives command failures
    // that happen after the root was successfully selected.
    if (!output.json) {
      emitStoreRootBanner(root);
    }

    if (output.preparePresets !== false) {
      await preparePresetsForRoot(root, output);
    }

    return root;
  } catch (error) {
    if (output.json && (isRootSelectionError(error) || isPresetError(error))) {
      const payload = output.failurePayload ?? {};
      console.log(
        JSON.stringify(
          {
            ...payload,
            // `root: null` tells agents that a project doesn't use OpenSpec,
            // so a preset error must not say it.
            ...(root && 'root' in payload ? { root: toRootOutput(root) } : {}),
            status: [error.diagnostic],
          },
          null,
          2
        )
      );
      process.exitCode = 1;
      return null;
    }

    throw error;
  }
}
