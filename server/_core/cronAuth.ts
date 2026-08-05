import { timingSafeEqual } from "crypto";
import type { Request } from "express";
import { sdk } from "./sdk";
import { ENV } from "./env";

/**
 * Authorizes a POST to /api/scheduled/* via either path:
 *
 * 1. Manus's own Heartbeat cron session (existing behavior, untouched) —
 *    `sdk.authenticateRequest` resolves a session whose openId carries the
 *    `cron_` prefix and returns `isCron`/`taskUid`.
 * 2. A shared secret, for schedulers outside Manus (GitHub Actions `schedule:`,
 *    Vercel Cron, a plain crontab curl) — set CRON_SECRET and have the caller
 *    send it back as the `x-cron-secret` header. See docs/decoupling.md.
 *
 * Path 2 is checked first and is fully independent of path 1 — a request
 * with the right secret needs no Manus session cookie at all.
 */
export async function authorizeCronRequest(req: Request): Promise<boolean> {
  if (ENV.cronSecret && secretMatches(req.headers["x-cron-secret"], ENV.cronSecret)) {
    return true;
  }

  try {
    const user = await sdk.authenticateRequest(req);
    return Boolean(user.isCron && user.taskUid);
  } catch {
    return false;
  }
}

function secretMatches(provided: unknown, expected: string): boolean {
  if (typeof provided !== "string" || provided.length === 0) return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  // timingSafeEqual throws on length mismatch — compare lengths first. That
  // comparison itself isn't constant-time, but leaking the secret's length
  // is an accepted, standard tradeoff (this is how most such checks are done).
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}
