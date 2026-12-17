#!/usr/bin/env node
// Decides whether a failed CI run failed only because GitHub never gave some
// jobs a runner. GitHub cancels a job it cannot place after about 15 minutes
// (macOS arm64 capacity, for example); that job ran no steps and has
// runner_id 0, so nothing about the code was tested and it is worth running
// again. Every other failure is a real result and is not retried here.
//
//   node scripts/ci/rerun-unacquired.mjs <jobs.json>
//
// Exits 0 when the run should be retried, 1 when it must not, and says why.

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// These jobs only report the result of the jobs they need; they are expected
// to fail when one of those was never started.
const REPORTING_JOBS = new Set(['All checks passed', 'Test']);
const NOT_PASSED = new Set(['failure', 'cancelled', 'timed_out']);

function neverStarted(job) {
  return job.runner_id === 0 && !job.steps?.length;
}

export function rerunDecision(jobs) {
  const failed = jobs.filter((job) => NOT_PASSED.has(job.conclusion));
  const unacquired = failed.filter(neverStarted);
  const real = failed.filter((job) => !neverStarted(job) && !REPORTING_JOBS.has(job.name));

  if (real.length) {
    return { rerun: false, reason: `Not retrying: ${real.map((job) => job.name).join(', ')} failed after starting.` };
  }
  if (!unacquired.length) {
    return { rerun: false, reason: 'Not retrying: no job was left without a runner.' };
  }
  return {
    rerun: true,
    reason: `Retrying jobs GitHub never started: ${unacquired.map((job) => job.name).join(', ')}`,
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const payload = JSON.parse(readFileSync(process.argv[2], 'utf8'));
  const { rerun, reason } = rerunDecision(payload.jobs ?? payload);
  console.log(reason);
  process.exitCode = rerun ? 0 : 1;
}
