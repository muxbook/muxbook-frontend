import { createHash, createHmac, timingSafeEqual } from "node:crypto";

/**
 * Console sign-in. The session cookie is `<expiry>.<HMAC-SHA256(expiry)>`,
 * keyed with CONSOLE_SESSION_SECRET: the server can check it without storing
 * anything, and nobody can forge or extend one without the secret.
 */

export const SESSION_COOKIE = "muxbook_session";
export const SESSION_SECONDS = 12 * 60 * 60;

function secret(): string | null {
  const value = process.env.CONSOLE_SESSION_SECRET;
  return value && value.length >= 32 ? value : null;
}

export function sessionConfigured(): boolean {
  return Boolean(secret() && process.env.CONSOLE_PASSWORD);
}

function mac(payload: string, key: string): string {
  return createHmac("sha256", key).update(payload).digest("hex");
}

export function createSessionToken(now = Date.now()): string {
  const key = secret();
  if (!key) throw new Error("CONSOLE_SESSION_SECRET must be at least 32 characters");
  const expires = String(Math.floor(now / 1000) + SESSION_SECONDS);
  return `${expires}.${mac(expires, key)}`;
}

export function verifySessionToken(token: string | undefined, now = Date.now()): boolean {
  const key = secret();
  if (!key || !token) return false;
  const [expires, signature] = token.split(".");
  if (!expires || !signature || !/^\d+$/.test(expires)) return false;
  if (Number(expires) * 1000 < now) return false;
  const expected = Buffer.from(mac(expires, key), "hex");
  const given = Buffer.from(signature, "hex");
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/** Constant-time password check (hashing first makes the lengths equal). */
export function passwordMatches(input: string): boolean {
  const expected = process.env.CONSOLE_PASSWORD;
  if (!expected) return false;
  const a = createHash("sha256").update(input).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}
