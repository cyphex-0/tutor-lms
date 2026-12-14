import { randomUUID } from "node:crypto";

const MAX_LOCAL_STORE_SIZE = 10_000;
const localSlidingStore = new Map<string, number[]>();

export interface RateLimitCheckOptions {
  key: string;
  limit: number;
  windowMs: number;
  /** When true (default), records this attempt if within the limit. */
  consume?: boolean;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAtMs: number;
}

function getUpstashConfig(): { url: string; token: string } | null {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (!url || !token) return null;
  return { url: url.replace(/\/+$/, ""), token };
}

function pruneLocalStore(now: number, windowMs: number): void {
  if (localSlidingStore.size < MAX_LOCAL_STORE_SIZE) return;
  const cutoff = now - windowMs;
  for (const [entryKey, timestamps] of localSlidingStore.entries()) {
    const active = timestamps.filter((ts) => ts > cutoff);
    if (active.length === 0) {
      localSlidingStore.delete(entryKey);
    } else {
      localSlidingStore.set(entryKey, active);
    }
  }
}

function checkLocalSlidingWindow({
  key,
  limit,
  windowMs,
  consume = true,
}: RateLimitCheckOptions): RateLimitResult {
  const now = Date.now();
  const cutoff = now - windowMs;
  pruneLocalStore(now, windowMs);

  const existing = localSlidingStore.get(key) ?? [];
  const active = existing.filter((ts) => ts > cutoff);

  if (active.length >= limit) {
    localSlidingStore.set(key, active);
    const oldest = active[0] ?? now;
    return {
      allowed: false,
      remaining: 0,
      resetAtMs: oldest + windowMs,
    };
  }

  if (consume) {
    active.push(now);
  }
  localSlidingStore.set(key, active);

  const oldest = active[0] ?? now;
  return {
    allowed: true,
    remaining: Math.max(0, limit - active.length),
    resetAtMs: oldest + windowMs,
  };
}

async function checkUpstashSlidingWindow(
  config: { url: string; token: string },
  { key, limit, windowMs, consume = true }: RateLimitCheckOptions,
): Promise<RateLimitResult | null> {
  const now = Date.now();
  const cutoff = now - windowMs;
  const redisKey = `rl:${key}`;

  const commands: (string | number)[][] = [
    ["ZREMRANGEBYSCORE", redisKey, "-inf", cutoff],
  ];

  if (consume) {
    const member = `${now}:${randomUUID()}`;
    commands.push(["ZADD", redisKey, now, member]);
  }

  commands.push(["ZCARD", redisKey]);
  commands.push(["PEXPIRE", redisKey, windowMs]);

  try {
    const response = await fetch(`${config.url}/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(commands),
      cache: "no-store",
    });

    if (!response.ok) {
      return null;
    }

    const payload = (await response.json()) as Array<{
      result?: unknown;
      error?: string;
    }>;

    const cardIndex = consume ? 2 : 1;
    const countRaw = payload[cardIndex]?.result;
    const count = typeof countRaw === "number" ? countRaw : Number(countRaw);
    if (!Number.isFinite(count)) {
      return null;
    }

    if (count > limit) {
      return {
        allowed: false,
        remaining: 0,
        resetAtMs: now + windowMs,
      };
    }

    return {
      allowed: true,
      remaining: Math.max(0, limit - count),
      resetAtMs: now + windowMs,
    };
  } catch {
    return null;
  }
}

/**
 * Sliding-window rate limiter backed by Upstash Redis REST API when
 * `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` are set,
 * with a clean in-memory sliding-window fallback for local development.
 */
export async function checkRateLimit(
  options: RateLimitCheckOptions,
): Promise<RateLimitResult> {
  const upstash = getUpstashConfig();
  if (upstash) {
    const remote = await checkUpstashSlidingWindow(upstash, options);
    if (remote) {
      return remote;
    }
  }
  return checkLocalSlidingWindow(options);
}

/**
 * Consumes 1 token from the sliding-window rate limit for `key`.
 */
export async function consumeRateLimit(
  key: string,
  limit: number,
  windowMs: number,
): Promise<RateLimitResult> {
  return checkRateLimit({ key, limit, windowMs, consume: true });
}

/**
 * Clears rate-limit state for an identifier (e.g., after successful login).
 */
export async function clearRateLimit(key: string): Promise<void> {
  localSlidingStore.delete(key);

  const upstash = getUpstashConfig();
  if (!upstash) return;

  try {
    await fetch(`${upstash.url}/del/${encodeURIComponent(`rl:${key}`)}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${upstash.token}`,
      },
      cache: "no-store",
    });
  } catch {
    // Ignore transient Redis cleanup errors
  }
}
