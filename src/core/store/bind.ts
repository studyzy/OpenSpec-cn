/**
 * `openspec store bind` and `openspec store unbind`.
 *
 * OpenSpec validates and records which checkout a project directory uses. It
 * never creates, moves, or deletes the checkout: the agent or other tooling
 * does all Git work.
 */
import * as path from 'node:path';

import { classifyOpenSpecDir } from '../project-config.js';
import {
  assertNotNestedGitCheckout,
  checkStoreCheckout,
  findQualifyingRootSync,
  readRegisteredCheckout,
} from '../root-selection.js';
import {
  readStoreCheckoutBindingSync,
  removeStoreCheckoutBinding,
  writeStoreCheckoutBinding,
} from './binding.js';
import { StoreError } from './errors.js';
import type { StorePathOptions } from './foundation.js';

const TARGET = 'store.checkout';

export interface BindStoreCheckoutInput extends StorePathOptions {
  targetPath: string;
  cwd?: string;
}

export interface BindStoreCheckoutResult {
  store: string;
  project: string;
  path: string;
  binding: string;
  changed: boolean;
}

function findProject(cwd: string): string {
  const project = findQualifyingRootSync(cwd);
  if (!project) {
    throw new StoreError(
      '从当前目录未找到声明了 store 的项目。',
      'store_bind_no_project',
      {
        target: TARGET,
        fix: '请在 openspec/config.yaml 中声明了 store 的项目内运行此命令。',
      }
    );
  }
  return project;
}

/** The project that declares a dedicated store, found from any subfolder. */
function requireDedicatedProject(cwd: string): { root: string; storeId: string } {
  const root = findProject(cwd);
  const { hasPlanningShape, pointer } = classifyOpenSpecDir(root);
  if (hasPlanningShape) {
    throw new StoreError(
      `${root} 本身就是一个 OpenSpec 根目录，没有可绑定的 store 检出。`,
      'store_bind_not_a_pointer_project',
      {
        target: TARGET,
        fix: '请在 openspec/config.yaml 中声明了 store 的项目内运行此命令。',
      }
    );
  }
  if (pointer.value === undefined || pointer.checkout !== 'dedicated') {
    const configPath = pointer.filePath ?? path.join(root, 'openspec', 'config.yaml');
    throw new StoreError(
      `${configPath} 未声明 checkout: dedicated 的 store，因此没有可绑定的内容。`,
      'store_bind_not_dedicated',
      {
        target: TARGET,
        fix: `在 ${configPath} 中将 store 声明为包含 "checkout: dedicated" 的映射，或继续使用已注册的检出。`,
      }
    );
  }
  return { root, storeId: pointer.value };
}

export async function bindStoreCheckout(
  input: BindStoreCheckoutInput
): Promise<BindStoreCheckoutResult> {
  const cwd = input.cwd ?? process.cwd();
  const project = requireDedicatedProject(cwd);
  assertNotNestedGitCheckout(cwd, project.root);

  // A relative path is relative to where the command ran, not the project root.
  const checkout = await checkStoreCheckout(
    project.storeId,
    path.resolve(cwd, input.targetPath)
  );
  if ('problem' in checkout) {
    throw new StoreError(checkout.problem, 'store_bind_not_a_checkout', {
      target: TARGET,
      fix: `绑定 ${project.storeId} 仓库的一个现有检出。`,
    });
  }
  const target = checkout.root;

  // The registered checkout is the shared one this setting exists to keep
  // project directories out of. Registration itself is optional.
  const registered = await readRegisteredCheckout(project.storeId, input.globalDataDir);
  if (registered?.path === target) {
    throw new StoreError(
      `${target} 是 '${project.storeId}' 已注册的（共享）检出。声明了 checkout: dedicated 的项目不能绑定它。`,
      'store_bind_registered_checkout',
      {
        target: TARGET,
        fix: '基于它创建一个新的独立检出并绑定该检出。如果无法做到，请停止并告知用户。',
      }
    );
  }

  const wanted = { store: project.storeId, path: target, project: project.root };
  const result = { ...wanted, binding: '', changed: false };

  // Two project directories may bind one checkout: sharing on purpose is the
  // user's call, so nothing tracks who else bound it.
  let existing = readStoreCheckoutBindingSync(project.root);
  if (existing.kind === 'none') {
    try {
      return { ...result, binding: await writeStoreCheckoutBinding(project.root, wanted), changed: true };
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') {
        throw error;
      }
      // Another bind wrote first. Judge its binding like any existing one.
      existing = readStoreCheckoutBindingSync(project.root);
    }
  }
  if (
    existing.kind === 'ok' &&
    existing.binding.path === wanted.path &&
    existing.binding.project === wanted.project &&
    existing.binding.store === wanted.store
  ) {
    return { ...result, binding: existing.filePath };
  }
  const current = existing.kind === 'ok' ? existing.binding.path : existing.filePath;
  throw new StoreError(
    `此目录已有 store 检出绑定（${current}）。`,
    'store_bind_already_bound',
    {
      target: TARGET,
      fix: '请停止并告知用户。若确需切换检出，请先运行 openspec-cn store unbind。',
    }
  );
}

export interface UnbindStoreCheckoutResult {
  project: string;
  /** The checkout the removed binding named, when it could be read. */
  path: string | null;
  removed: boolean;
}

/**
 * Forgets the binding. Never deletes the checkout or anything in it. Works
 * whatever the config now says, so a project that went back to the shared
 * checkout can still clean up.
 */
export async function unbindStoreCheckout(
  input: { cwd?: string } = {}
): Promise<UnbindStoreCheckoutResult> {
  const cwd = input.cwd ?? process.cwd();
  const project = findProject(cwd);
  assertNotNestedGitCheckout(cwd, project);
  const existing = readStoreCheckoutBindingSync(project);
  const removed = await removeStoreCheckoutBinding(project);
  return {
    project,
    path: existing.kind === 'ok' ? existing.binding.path : null,
    removed,
  };
}
