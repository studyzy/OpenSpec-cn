import {
  combineLifecycleConfigs,
  lifecycleHookProblem,
  readLifecycleConfigForRoot,
  readPresetLifecycle,
  resolveLifecycleActions,
  toLifecycleError,
  type LifecycleActionItem,
  type LifecycleConfig,
  type LifecycleConfigRead,
  type LifecycleError,
} from '../core/lifecycle.js';
import { linkedPresetNames, loadLinkedPresets } from '../core/presets/project.js';
import {
  resolveRootForCommand,
  toRootOutput,
  withStoreFlag,
  type ResolvedOpenSpecRoot,
} from '../core/root-selection.js';

export interface LifecycleActionsOptions {
  at?: string;
  store?: string;
  storePath?: string;
  json?: boolean;
}

interface StatusEntry {
  severity: 'error';
  code: string;
  message: string;
  target: string;
  fix: string;
}

function fail(options: LifecycleActionsOptions, status: StatusEntry[]): void {
  if (options.json) {
    const payload = options.at !== undefined ? { hook: options.at, status } : { status };
    console.log(JSON.stringify(payload, null, 2));
  } else {
    for (const entry of status) {
      console.error(`错误：${entry.message}`);
    }
    console.error(`修复：${status[0].fix}`);
  }
  process.exitCode = 1;
}

function printAction(action: LifecycleActionItem, index: number, withInstructions: boolean): void {
  console.log(`  ${index + 1}. ${action.id} (${action.mode}): ${action.title}`);
  if (action.description) {
    console.log(`     ${action.description}`);
  }
  if (withInstructions) {
    for (const line of action.instructions.split('\n')) {
      console.log(`     | ${line}`);
    }
  }
}

interface HookActions {
  hook: string;
  actions: LifecycleActionItem[];
}

interface PresetActions {
  name: string;
  hooks: HookActions[];
  error?: LifecycleError;
}

/** Hooks in the order their first trigger appears; actions in trigger order. */
function listHooks(config: LifecycleConfig): HookActions[] {
  return [...new Set(config.triggers.map((trigger) => trigger.on))].map((hook) => ({
    hook,
    actions: resolveLifecycleActions(config, hook),
  }));
}

/**
 * The actions of each linked preset, in the order they're linked. A preset
 * whose actions can't be used has an error instead, and one with none is left out.
 */
function listPresetActions(root: ResolvedOpenSpecRoot, project: LifecycleConfigRead): PresetActions[] {
  return loadLinkedPresets(root.path).flatMap((preset): PresetActions[] => {
    const read = readPresetLifecycle(preset);
    const { name } = preset;
    if (read.status === 'unconfigured') {
      return [];
    }
    const combined = combineLifecycleConfigs(preset, read, project);
    if (combined.status === 'invalid') {
      return [{ name, hooks: [], error: toLifecycleError(combined, root) }];
    }
    const hooks = read.status === 'ok' ? listHooks(read.config) : [];
    return hooks.length > 0 ? [{ name, hooks }] : [];
  });
}

function printPresetActions(presets: PresetActions[], atHook: boolean): void {
  for (const { name, hooks, error } of presets) {
    console.log();
    console.log(`Preset: ${name}`);
    if (error) {
      for (const issue of error.issues) {
        console.log(`  Error: ${issue}`);
      }
      console.log(`  Fix: ${error.fix}`);
    }
    for (const { hook, actions } of hooks) {
      if (!atHook) {
        console.log();
        console.log(hook);
      }
      actions.forEach((action, index) => printAction(action, index, atHook));
    }
  }
}

/**
 * `openspec-cn lifecycle actions [--at <hook>]`: read-only lookup of the actions
 * configured for each hook. Runs nothing and launches no agent.
 */
export async function lifecycleActionsCommand(options: LifecycleActionsOptions): Promise<void> {
  if (options.at !== undefined) {
    const problem = lifecycleHookProblem(options.at);
    if (problem) {
      fail(options, [
        {
          severity: 'error',
          code: 'invalid_lifecycle_hook',
          message: problem,
          target: 'hook',
          fix: '请传入内置钩子（例如 change.apply.before），或自定义钩子（例如 custom.security-review.completed）。',
        },
      ]);
      return;
    }
  }

  const root = await resolveRootForCommand(options, {
    json: options.json,
    ...(options.at !== undefined ? { failurePayload: { hook: options.at } } : {}),
  });
  if (!root) {
    return;
  }

  const read = readLifecycleConfigForRoot(root);
  if (read.status === 'invalid') {
    const { issues, fix } = toLifecycleError(read, root);
    fail(
      options,
      issues.map((message) => ({
        severity: 'error',
        code: 'invalid_lifecycle_config',
        message,
        target: 'lifecycle',
        fix,
      }))
    );
    return;
  }
  const config = read.status === 'ok' ? read.config : { actions: {}, triggers: [] };
  const presets = listPresetActions(root, read);
  const linksPresets = linkedPresetNames(root.path).length > 0;

  const { at } = options;
  if (at !== undefined) {
    const actions = resolveLifecycleActions(config, at);
    const presetsAtHook = presets
      .map((preset) => ({ ...preset, hooks: preset.hooks.filter(({ hook }) => hook === at) }))
      .filter(({ hooks, error }) => hooks.length > 0 || error);
    if (options.json) {
      const payload = {
        hook: at,
        root: toRootOutput(root),
        actions,
        ...(linksPresets
          ? {
              presets: presetsAtHook.map(({ name, hooks, error }) =>
                error ? { name, error } : { name, actions: hooks[0].actions }
              ),
            }
          : {}),
      };
      console.log(JSON.stringify(payload, null, 2));
      return;
    }
    if (actions.length === 0 && presetsAtHook.length === 0) {
      console.log(`未为 ${at} 配置生命周期动作。`);
      return;
    }
    console.log(at);
    actions.forEach((action, index) => printAction(action, index, true));
    printPresetActions(presetsAtHook, true);
    return;
  }

  const hooks = listHooks(config);

  if (options.json) {
    const payload = {
      root: toRootOutput(root),
      hooks,
      ...(linksPresets
        ? {
            presets: presets.map(({ name, hooks, error }) =>
              error ? { name, error } : { name, hooks }
            ),
          }
        : {}),
    };
    console.log(JSON.stringify(payload, null, 2));
    return;
  }
  if (hooks.length === 0 && presets.length === 0) {
    console.log('未配置生命周期动作。');
    console.log(
      '请在 openspec/config.yaml 的 lifecycle: 下添加 actions 和 triggers，以便将 Agent 指令附加到工作流钩子。'
    );
    return;
  }
  console.log(`生命周期动作（${root.path}）`);
  for (const { hook, actions } of hooks) {
    console.log();
    console.log(hook);
    actions.forEach((action, index) => printAction(action, index, false));
  }
  printPresetActions(presets, false);
  console.log();
  console.log(
    `查看单个钩子及其指令：${withStoreFlag(root, 'openspec-cn lifecycle actions --at <hook>')}`
  );
}
