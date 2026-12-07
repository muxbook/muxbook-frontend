/**
 * Limits failed sign-in attempts. Kept in memory, so it is per server
 * process and resets on restart: enough to stop guessing at the console
 * password, not a replacement for network-level protection.
 *
 * Failures are counted per client and across all clients. The overall cap
 * covers a client that changes its apparent address on every attempt, which
 * a spoofed forwarding header makes possible.
 */
export interface Throttle {
  /** Seconds until another attempt is allowed, or 0 if one is. */
  blockedFor(client: string, now?: number): number;
  fail(client: string, now?: number): void;
  succeed(client: string): void;
}

export function createThrottle(options: { perClient: number; overall: number; windowMs: number }): Throttle {
  const perClient = new Map<string, number[]>();
  let overall: number[] = [];

  const recent = (times: number[], now: number) => times.filter((t) => now - t < options.windowMs);
  const wait = (times: number, limit: number, list: number[], now: number) =>
    times >= limit ? Math.max(1, Math.ceil((list[0]! + options.windowMs - now) / 1000)) : 0;

  return {
    blockedFor(client, now = Date.now()) {
      const mine = recent(perClient.get(client) ?? [], now);
      overall = recent(overall, now);
      return Math.max(wait(mine.length, options.perClient, mine, now), wait(overall.length, options.overall, overall, now));
    },
    fail(client, now = Date.now()) {
      perClient.set(client, [...recent(perClient.get(client) ?? [], now), now]);
      overall = [...recent(overall, now), now];
      // Forget clients whose failures have all expired.
      if (perClient.size > 1000) {
        for (const [key, times] of perClient) if (recent(times, now).length === 0) perClient.delete(key);
      }
    },
    succeed(client) {
      perClient.delete(client);
    },
  };
}
