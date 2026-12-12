/**
 * Lifecycle actions: named agent instructions a project attaches to workflow
 * hooks under `lifecycle:` in openspec/config.yaml.
 *
 * OpenSpec only resolves which actions are configured for a hook. It runs
 * nothing: the calling agent or orchestrator handles each action itself.
 *
 * The reader here is strict on purpose (unknown keys fail closed), and it is
 * separate from the forgiving `readProjectConfig`, so an invalid `lifecycle:`
 * block never affects commands that do not use it.
 */

import { readFileSync } from 'fs';
import { isMap, isScalar, isSeq, parseDocument } from 'yaml';

import { isKebabId } from './id.js';
import { resolveConfigFilePath, topLevelLifecyclePairs } from './project-config.js';
import {
  findDeclaringProjectRoot,
  isStoreSelectedRoot,
  withStoreFlag,
  type ResolvedOpenSpecRoot,
} from './root-selection.js';
import { shownPath, withUpdateStep, type Preset } from './presets/preset.js';
import { loadLinkedPresets } from './presets/project.js';

/** The built-in hooks OpenSpec's own skills invoke. Tracked by name. */
export const LIFECYCLE_HOOKS = [
  'change.create.before',
  'change.create.completed',
  'change.apply.before',
  'change.apply.completed',
  'change.archive.before',
  'change.archive.completed',
] as const;

export const LIFECYCLE_MODES = ['suggest', 'auto'] as const;
export type LifecycleMode = (typeof LIFECYCLE_MODES)[number];

const CUSTOM_HOOK_PREFIX = 'custom.';
const LIFECYCLE_KEYS = ['actions', 'triggers'];
const ACTION_KEYS = ['instructions', 'title', 'description'];
const TRIGGER_KEYS = ['on', 'action', 'mode'];

export interface LifecycleActionConfig {
  instructions: string;
  title?: string;
  description?: string;
}

export interface LifecycleTriggerConfig {
  on: string;
  action: string;
  mode: LifecycleMode;
}

export interface LifecycleConfig {
  actions: Record<string, LifecycleActionConfig>;
  triggers: LifecycleTriggerConfig[];
}

/** One resolved action, as callers receive it. */
export interface LifecycleActionItem {
  id: string;
  mode: LifecycleMode;
  title: string;
  description?: string;
  instructions: string;
}

export type LifecycleConfigRead =
  | { status: 'unconfigured' }
  | { status: 'ok'; config: LifecycleConfig; filePath: string }
  | { status: 'invalid'; issues: string[]; filePath: string; fix?: string };

/** The `lifecycleError` payload attached to instruction reads. */
export interface LifecycleError {
  message: string;
  issues: string[];
  fix: string;
}

/**
 * Returns a problem description for a hook name, or null when it is valid.
 * Valid names are the built-in hooks and `custom.<segment>(.<segment>)*`
 * with kebab-case segments.
 */
export function lifecycleHookProblem(hook: string): string | null {
  if ((LIFECYCLE_HOOKS as readonly string[]).includes(hook)) {
    return null;
  }
  if (hook.startsWith(CUSTOM_HOOK_PREFIX)) {
    const segments = hook.slice(CUSTOM_HOOK_PREFIX.length).split('.');
    if (segments.every((segment) => isKebabId(segment))) {
      return null;
    }
    return `无效的自定义钩子 '${hook}'：'custom.' 之后的每一段都必须使用 kebab-case（例如 custom.security-review.completed）。`;
  }
  return `未知的钩子 '${hook}'。请使用内置钩子（${LIFECYCLE_HOOKS.join(', ')}）或以 'custom.' 开头的自定义钩子。`;
}

/**
 * Strict reader for the `lifecycle:` block of one root's config file.
 * A file without `lifecycle:` (or no file at all) is unconfigured.
 */
export function readLifecycleConfig(projectRoot: string): LifecycleConfigRead {
  const filePath = resolveConfigFilePath(projectRoot);
  return filePath === null ? { status: 'unconfigured' } : readLifecycleFile(filePath);
}

/** Strict reader for the `lifecycle:` block of a config or preset file. */
function readLifecycleFile(filePath: string): LifecycleConfigRead {
  let doc;
  try {
    doc = parseDocument(readFileSync(filePath, 'utf-8'), { uniqueKeys: false });
  } catch (error) {
    return {
      status: 'invalid',
      issues: [`无法读取 ${filePath}（${error instanceof Error ? error.message : String(error)}）。`],
      filePath,
    };
  }
  if (doc.errors.length > 0) {
    return {
      status: 'invalid',
      issues: [`无法解析 ${filePath}（${doc.errors[0].message.split('\n')[0]}）。`],
      filePath,
    };
  }

  const lifecyclePairs = topLevelLifecyclePairs(doc);
  if (lifecyclePairs.length === 0) {
    return { status: 'unconfigured' };
  }
  if (lifecyclePairs.length > 1) {
    return {
      status: 'invalid',
      issues: [
        `顶层 'lifecycle' 键在 ${filePath} 中重复。请将所有 actions 和 triggers 合并到一个 'lifecycle:' 块下。`,
      ],
      filePath,
    };
  }

  let raw: Record<string, unknown>;
  try {
    raw = doc.toJS() as Record<string, unknown>;
  } catch (error) {
    // Unresolved aliases and alias bombs only fail here, not at parse time.
    return {
      status: 'invalid',
      issues: [`无法加载 ${filePath}（${error instanceof Error ? error.message.split('\n')[0] : String(error)}）。`],
      filePath,
    };
  }

  const issues: string[] = [];
  collectDuplicateKeys(lifecyclePairs[0].value, 'lifecycle', issues);

  const lifecycle = raw.lifecycle;
  let config: LifecycleConfig = { actions: Object.create(null), triggers: [] };
  if (lifecycle !== null && !isPlainObject(lifecycle)) {
    issues.push(`lifecycle 必须是包含 'actions' 和 'triggers' 的映射。`);
  } else if (isPlainObject(lifecycle)) {
    const extra = unknownKeys(lifecycle, LIFECYCLE_KEYS);
    if (extra.length > 0) {
      issues.push(`lifecycle 中存在未知键：${extra.join(', ')}。支持的键：${LIFECYCLE_KEYS.join(', ')}。`);
    }
    const actions = validateActions(lifecycle.actions, issues);
    const triggers = validateTriggers(lifecycle.triggers, new Set(Object.keys(actions)), issues);
    config = { actions, triggers };
  }

  return issues.length > 0
    ? { status: 'invalid', issues, filePath }
    : { status: 'ok', config, filePath };
}

/**
 * Lifecycle config for a resolved root. A Store root's own config decides,
 * with no repo-plus-store merging. A `lifecycle:` block in the pointer-only
 * repo config that selected the Store would otherwise be silently ignored,
 * so it is reported as invalid instead.
 */
export function readLifecycleConfigForRoot(
  root: ResolvedOpenSpecRoot,
  startPath: string = process.cwd()
): LifecycleConfigRead {
  if (isStoreSelectedRoot(root)) {
    const pointerRepo = findDeclaringProjectRoot(root.storeId, startPath);
    const filePath = pointerRepo ? resolveConfigFilePath(pointerRepo) : null;
    if (filePath && hasLifecycleKey(filePath)) {
      return {
        status: 'invalid',
        issues: [
          `${filePath} 仅指向 store '${root.storeId}'，因此其 lifecycle: 块会被忽略。请将 lifecycle: 移入该 store 的 openspec/config.yaml（${root.path}）。`,
        ],
        filePath,
      };
    }
  }
  return readLifecycleConfig(root.path);
}

/** Strict reader for the `lifecycle:` block of a preset. */
export function readPresetLifecycle(preset: Preset): LifecycleConfigRead {
  const { collection } = preset;
  const read = readLifecycleFile(preset.filePath);
  if (read.status === 'unconfigured' || !collection.downloaded) {
    return read;
  }
  const filePath = shownPath(preset.filePath, collection);
  return read.status === 'ok'
    ? { ...read, filePath }
    : { ...read, filePath, fix: withUpdateStep(`修复 ${filePath} 中的 lifecycle 配置。`, collection) };
}

/**
 * Lifecycle config for a change that uses a preset: the preset's actions and
 * triggers, followed by the project's.
 *
 * @param read - The preset's lifecycle config
 */
export function combineLifecycleConfigs(
  preset: Preset,
  read: LifecycleConfigRead,
  project: LifecycleConfigRead
): LifecycleConfigRead {
  if (read.status === 'invalid' || project.status === 'unconfigured') {
    return read;
  }
  if (project.status === 'invalid' || read.status === 'unconfigured') {
    return project;
  }

  const shared = Object.keys(read.config.actions).filter((id) => id in project.config.actions);
  if (shared.length > 0) {
    const names = shared.map((id) => `'${id}'`).join(', ');
    return {
      status: 'invalid',
      issues: shared.map(
        (id) => `动作 '${id}' 同时存在于 ${read.filePath} 和 ${project.filePath}。`
      ),
      filePath: project.filePath,
      fix:
        `请在以下文件之一中重命名或移除 ${names}：${read.filePath}、${project.filePath}。` +
        (preset.collection.downloaded
          ? " 如果修改了已链接的预设，请运行：openspec-cn preset update"
          : ''),
    };
  }
  return {
    status: 'ok',
    config: {
      actions: Object.assign(Object.create(null), read.config.actions, project.config.actions),
      triggers: [...read.config.triggers, ...project.config.triggers],
    },
    filePath: project.filePath,
  };
}

/**
 * Checks the lifecycle config of a project and every preset it links. Returns
 * the problems it finds, or null if there's no lifecycle config to check.
 */
export function checkLifecycleConfigs(
  root: ResolvedOpenSpecRoot,
  startPath: string = process.cwd()
): string[] | null {
  const project = readLifecycleConfigForRoot(root, startPath);
  const issues = project.status === 'invalid' ? [...project.issues] : [];
  let configured = project.status !== 'unconfigured';

  for (const preset of loadLinkedPresets(root.path)) {
    const read = readPresetLifecycle(preset);
    configured ||= read.status !== 'unconfigured';
    const combined = project.status === 'ok' ? combineLifecycleConfigs(preset, read, project) : read;
    if (read.status === 'invalid') {
      issues.push(...read.issues.map((issue) => `预设 '${preset.name}'（${read.filePath}）：${issue}`));
    } else if (combined.status === 'invalid') {
      issues.push(...combined.issues);
    }
  }
  return configured ? issues : null;
}

/** Actions configured for one hook, in trigger order. Empty when none match. */
export function resolveLifecycleActions(
  config: LifecycleConfig,
  hook: string
): LifecycleActionItem[] {
  return config.triggers
    .filter((trigger) => trigger.on === hook)
    .map((trigger) => {
      const action = config.actions[trigger.action];
      return {
        id: trigger.action,
        mode: trigger.mode,
        title: action.title ?? trigger.action,
        ...(action.description !== undefined ? { description: action.description } : {}),
        instructions: action.instructions,
      };
    });
}

export function toLifecycleError(
  read: Extract<LifecycleConfigRead, { status: 'invalid' }>,
  root: ResolvedOpenSpecRoot
): LifecycleError {
  return {
    message: `生命周期配置无效：${read.filePath}（共 ${read.issues.length} 处问题）。未加载生命周期动作。`,
    issues: read.issues,
    fix:
      read.fix ??
      `修复 ${read.filePath} 中的 lifecycle:，然后用 ${withStoreFlag(root, 'openspec-cn lifecycle actions')} 检查。`,
  };
}

// -----------------------------------------------------------------------------
// Delivery on built-in operation reads (openspec instructions <operation>)
// -----------------------------------------------------------------------------

export type LifecycleOperation = 'create' | 'apply' | 'archive';
const CHECKPOINTS = ['before', 'completed'] as const;

export interface OperationLifecycle {
  before?: LifecycleActionItem[];
  completed?: LifecycleActionItem[];
  handling: string;
}

export interface OperationLifecycleFields {
  lifecycle?: OperationLifecycle;
  lifecycleError?: LifecycleError;
}

function describeHandling(
  operation: LifecycleOperation,
  { before, completed }: Omit<OperationLifecycle, 'handling'>
): string {
  const parts: string[] = [];
  if (before) {
    parts.push('在此操作更改任何文件之前，处理一次 `before` 动作。');
  }
  if (completed) {
    parts.push(
      operation === 'create'
        ? '在 `openspec-cn new change` 成功后、写入任何规划制品之前，处理一次 `completed` 动作。'
        : '在操作完成后，处理一次 `completed` 动作。'
    );
  }
  parts.push('保持所列顺序。');
  const modes = new Set([...(before ?? []), ...(completed ?? [])].map((action) => action.mode));
  if (modes.has('suggest')) {
    parts.push(
      '`suggest`：按其 title 和 description 提供该动作，然后停下来等待用户回答，在此之前不要做任何其他事，包括后续动作和任何文件更改。仅在用户接受后才遵循其 instructions。'
    );
  }
  if (modes.has('auto')) {
    parts.push(
      '`auto`：无需先询问即遵循其 instructions。你通常的工具权限仍然适用。'
    );
  }
  return parts.join(' ');
}

/**
 * The optional `lifecycle` / `lifecycleError` fields for an operation read
 * against a resolved root, for a change that uses `preset`, if any. Both are
 * omitted when no trigger matches the operation's hooks.
 */
export function loadOperationLifecycle(
  root: ResolvedOpenSpecRoot,
  operation: LifecycleOperation,
  startPath: string = process.cwd(),
  preset?: Preset
): OperationLifecycleFields {
  const project = readLifecycleConfigForRoot(root, startPath);
  const read = preset
    ? combineLifecycleConfigs(preset, readPresetLifecycle(preset), project)
    : project;
  if (read.status === 'unconfigured') {
    return {};
  }
  if (read.status === 'invalid') {
    return { lifecycleError: toLifecycleError(read, root) };
  }

  const lifecycle: Omit<OperationLifecycle, 'handling'> = {};
  for (const checkpoint of CHECKPOINTS) {
    const actions = resolveLifecycleActions(read.config, `change.${operation}.${checkpoint}`);
    if (actions.length > 0) {
      lifecycle[checkpoint] = actions;
    }
  }
  if (Object.keys(lifecycle).length === 0) {
    return {};
  }
  return { lifecycle: { ...lifecycle, handling: describeHandling(operation, lifecycle) } };
}

// -----------------------------------------------------------------------------
// Validation helpers
// -----------------------------------------------------------------------------

/** Checks the AST, not toJS(), so a broken alias inside lifecycle: still counts. */
function hasLifecycleKey(filePath: string): boolean {
  let content: string;
  try {
    content = readFileSync(filePath, 'utf-8');
  } catch {
    return false;
  }
  return topLevelLifecyclePairs(parseDocument(content, { uniqueKeys: false })).length > 0;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function unknownKeys(value: Record<string, unknown>, allowed: string[]): string[] {
  return Object.keys(value).filter((key) => !allowed.includes(key));
}

/** Names every key that appears twice in one mapping inside `node`. */
function collectDuplicateKeys(node: unknown, at: string, issues: string[]): void {
  if (isMap(node)) {
    const seen = new Set<string>();
    for (const pair of node.items) {
      const key = isScalar(pair.key) ? String(pair.key.value) : String(pair.key);
      if (seen.has(key)) {
        issues.push(
          at === 'lifecycle.actions'
            ? `lifecycle.actions 中重复的动作 id '${key}'。`
            : `${at} 中重复的键 '${key}'。`
        );
      }
      seen.add(key);
      collectDuplicateKeys(pair.value, `${at}.${key}`, issues);
    }
  } else if (isSeq(node)) {
    node.items.forEach((item, index) => collectDuplicateKeys(item, `${at}[${index}]`, issues));
  }
}

function validateActions(raw: unknown, issues: string[]): Record<string, LifecycleActionConfig> {
  const actions: Record<string, LifecycleActionConfig> = Object.create(null);
  if (raw === undefined || raw === null) {
    return actions;
  }
  if (!isPlainObject(raw)) {
    issues.push(`lifecycle.actions 必须是动作 id 到动作的映射。`);
    return actions;
  }

  for (const [id, value] of Object.entries(raw)) {
    const at = `lifecycle.actions.${id}`;
    if (!isKebabId(id)) {
      issues.push(`无效的动作 id '${id}'：动作 id 必须使用 kebab-case（例如 requirements-review）。`);
    }
    if (!isPlainObject(value)) {
      issues.push(`${at} 必须是包含 'instructions' 字段的映射。`);
      continue;
    }
    const extra = unknownKeys(value, ACTION_KEYS);
    if (extra.length > 0) {
      issues.push(`${at} 中存在未知键：${extra.join(', ')}。支持的键：${ACTION_KEYS.join(', ')}。`);
    }
    const { instructions, title, description } = value;
    if (typeof instructions !== 'string' || instructions.trim().length === 0) {
      issues.push(`${at}.instructions 为必填项，且必须是非空字符串。`);
    }
    for (const [field, fieldValue] of [['title', title], ['description', description]] as const) {
      if (fieldValue !== undefined && (typeof fieldValue !== 'string' || fieldValue.trim().length === 0)) {
        issues.push(`${at}.${field} 设置时必须为非空字符串。`);
      }
    }
    if (typeof instructions === 'string') {
      actions[id] = {
        instructions: instructions.trim(),
        ...(typeof title === 'string' && title.trim() ? { title: title.trim() } : {}),
        ...(typeof description === 'string' && description.trim()
          ? { description: description.trim() }
          : {}),
      };
    }
  }
  return actions;
}

function validateTriggers(
  raw: unknown,
  actionIds: Set<string>,
  issues: string[]
): LifecycleTriggerConfig[] {
  const triggers: LifecycleTriggerConfig[] = [];
  if (raw === undefined || raw === null) {
    return triggers;
  }
  if (!Array.isArray(raw)) {
    issues.push(`lifecycle.triggers 必须是触发器列表。`);
    return triggers;
  }

  const seenPairs = new Set<string>();
  raw.forEach((value, index) => {
    const at = `lifecycle.triggers[${index}]`;
    if (!isPlainObject(value)) {
      issues.push(`${at} 必须是包含 'on'、'action' 和 'mode' 的映射。`);
      return;
    }
    if ('policy' in value) {
      issues.push(
        `${at} 设置了尚不支持的 'policy'。请将其移除：triggers 仅支持 'mode'（suggest 或 auto）。`
      );
    }
    const extra = unknownKeys(value, TRIGGER_KEYS).filter((key) => key !== 'policy');
    if (extra.length > 0) {
      issues.push(`${at} 中存在未知键：${extra.join(', ')}。支持的键：${TRIGGER_KEYS.join(', ')}。`);
    }

    const { on, action, mode } = value;
    let valid = true;
    if (typeof on !== 'string') {
      issues.push(`${at}.on 为必填项，且必须是钩子名称。`);
      valid = false;
    } else {
      const problem = lifecycleHookProblem(on);
      if (problem) {
        issues.push(`${at}.on: ${problem}`);
        valid = false;
      }
    }
    if (typeof action !== 'string') {
      issues.push(`${at}.action 为必填项，且必须是动作 id。`);
      valid = false;
    } else if (!actionIds.has(action)) {
      issues.push(`${at}.action '${action}' 与 lifecycle.actions 中的任何动作都不匹配。`);
      valid = false;
    }
    if (typeof mode !== 'string' || !(LIFECYCLE_MODES as readonly string[]).includes(mode)) {
      issues.push(
        mode === undefined
          ? `${at}.mode 为必填项：请使用 suggest 或 auto。`
          : `${at}.mode '${String(mode)}' 不受支持：请使用 suggest 或 auto。`
      );
      valid = false;
    }
    if (!valid) {
      return;
    }

    const pair = `${on}\u0000${action}`;
    if (seenPairs.has(pair)) {
      issues.push(`${at} 与动作 '${action}' 在 '${on}' 上的更早触发器重复。`);
      return;
    }
    seenPairs.add(pair);
    triggers.push({ on: on as string, action: action as string, mode: mode as LifecycleMode });
  });
  return triggers;
}
