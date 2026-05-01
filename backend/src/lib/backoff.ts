/**
 * Compute the next backoff delay (in milliseconds) for the given
 * attempt count, doubling from a base of 1s and capping at 60s.
 *
 * Encodes `backend.md §Verhalten bei Nichterreichbarkeit der Datenbank`:
 *  - first retry waits 1 s,
 *  - then 2 s, 4 s, 8 s, …,
 *  - never longer than 60 s between attempts.
 *
 * `attempt` is 1-based; values < 1 yield the base delay.
 */
export function computeBackoffMs(attempt: number, baseMs = 1000, capMs = 60_000): number {
  const safeAttempt = Math.max(1, Math.floor(attempt));
  const exponent = safeAttempt - 1;
  // Math.pow(2, 31) = 2_147_483_648 — well past 60s × baseMs already, but
  // we still clamp to avoid pathological values for very high attempt
  // counts.
  const naive = baseMs * 2 ** Math.min(exponent, 30);
  return Math.min(naive, capMs);
}
