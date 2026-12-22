/**
 * Replace the contents of `process.env` in place.
 *
 * On newer Node versions assigning `process.env = next` leaves the environment
 * that child processes inherit unchanged, so tests restoring the environment
 * that way leak into every process they spawn afterwards. Mutating the original
 * object keeps reads and spawned children in agreement.
 */
export function replaceProcessEnv(next: NodeJS.ProcessEnv): void {
  for (const key of Object.keys(process.env)) {
    if (!(key in next)) delete process.env[key];
  }
  for (const [key, value] of Object.entries(next)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
}