import { describe, expect, it } from 'vitest';
// @ts-expect-error standalone script that runs before dependencies are installed
import { rerunDecision } from '../scripts/ci/rerun-unacquired.mjs';

// scripts/ci/rerun-unacquired.mjs decides whether a failed CI run is worth
// retrying. Retrying a real failure must never happen, so only jobs GitHub
// cancelled before a runner picked them up make a run eligible.
function started(name: string, overrides: Record<string, unknown> = {}) {
  return {
    name,
    conclusion: 'success',
    runner_id: 1,
    steps: [{ name: 'Checkout code', conclusion: 'success' }],
    ...overrides,
  };
}

const neverStarted = (name: string) => ({
  name,
  conclusion: 'cancelled',
  runner_id: 0,
  steps: [],
});

const gate = started('All checks passed', { conclusion: 'failure' });
const unacquiredMac = neverStarted('Test (macos-bash 1/2)');

describe('rerunDecision', () => {
  it('retries when only jobs without a runner failed', () => {
    const jobs = [started('Lint & Type Check'), unacquiredMac, neverStarted('Test (macos-bash 2/2)'), gate];
    expect(rerunDecision(jobs)).toEqual({
      rerun: true,
      reason: 'Retrying jobs GitHub never started: Test (macos-bash 1/2), Test (macos-bash 2/2)',
    });
  });

  it('ignores skipped jobs and passing jobs that ran', () => {
    const jobs = [started('Test (linux-bash)'), started('Docs checks', { conclusion: 'skipped' }), unacquiredMac, gate];
    expect(rerunDecision(jobs).rerun).toBe(true);
  });

  it('does not retry a failure that started, even next to an unacquired job', () => {
    const jobs = [unacquiredMac, started('Test (linux-bash)', { conclusion: 'failure' }), gate];
    expect(rerunDecision(jobs)).toEqual({
      rerun: false,
      reason: 'Not retrying: Test (linux-bash) failed after starting.',
    });
  });

  it.each(['failure', 'cancelled', 'timed_out'])('does not retry a job that ran and concluded %s', (conclusion) => {
    expect(rerunDecision([started('Test (linux-bash)', { conclusion }), gate]).rerun).toBe(false);
  });

  it('does not retry a job that started and was cancelled', () => {
    const jobs = [{ name: 'Test (linux-bash)', conclusion: 'cancelled', runner_id: 1, steps: [{ name: 'Checkout code' }] }, gate];
    expect(rerunDecision(jobs).rerun).toBe(false);
  });

  it('does not retry when nothing was left without a runner', () => {
    expect(rerunDecision([started('Test (linux-bash)'), gate])).toEqual({
      rerun: false,
      reason: 'Not retrying: no job was left without a runner.',
    });
  });

  it('does not retry when the reporting job failed without an unacquired job', () => {
    const jobs = [started('Test (linux-bash)'), gate, started('Test', { conclusion: 'failure' })];
    expect(rerunDecision(jobs).rerun).toBe(false);
  });
});
