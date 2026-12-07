import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { createSessionToken, passwordMatches, SESSION_SECONDS, sessionConfigured, verifySessionToken } from "../lib/session";

const SECRET = "s".repeat(32);
const original = { ...process.env };

beforeEach(() => {
  process.env.CONSOLE_SESSION_SECRET = SECRET;
  process.env.CONSOLE_PASSWORD = "correct horse battery";
});
afterEach(() => {
  process.env = { ...original };
});

describe("session tokens", () => {
  const now = 1_800_000_000_000;

  it("accepts a token it just issued", () => {
    expect(verifySessionToken(createSessionToken(now), now)).toBe(true);
  });

  it("expires after the session length", () => {
    const token = createSessionToken(now);
    expect(verifySessionToken(token, now + (SESSION_SECONDS - 1) * 1000)).toBe(true);
    expect(verifySessionToken(token, now + (SESSION_SECONDS + 1) * 1000)).toBe(false);
  });

  it("rejects a token whose expiry was extended", () => {
    const [, signature] = createSessionToken(now).split(".");
    const later = String(Math.floor(now / 1000) + SESSION_SECONDS * 10);
    expect(verifySessionToken(`${later}.${signature}`, now)).toBe(false);
  });

  it("rejects a token signed with another secret", () => {
    const token = createSessionToken(now);
    process.env.CONSOLE_SESSION_SECRET = "x".repeat(32);
    expect(verifySessionToken(token, now)).toBe(false);
  });

  it("rejects missing and malformed tokens", () => {
    for (const bad of [undefined, "", "abc", "123.", ".abc", "12x.00", "123.zz", `${Math.floor(now / 1000) + 100}.${"0".repeat(64)}`]) {
      expect(verifySessionToken(bad, now)).toBe(false);
    }
  });

  it("refuses to issue or accept tokens without a long enough secret", () => {
    const token = createSessionToken(now);
    process.env.CONSOLE_SESSION_SECRET = "short";
    expect(() => createSessionToken(now)).toThrow("32 characters");
    expect(verifySessionToken(token, now)).toBe(false);
  });
});

describe("password and configuration", () => {
  it("matches only the exact password", () => {
    expect(passwordMatches("correct horse battery")).toBe(true);
    expect(passwordMatches("correct horse batter")).toBe(false);
    expect(passwordMatches("")).toBe(false);
  });

  it("matches nothing when no password is configured", () => {
    delete process.env.CONSOLE_PASSWORD;
    expect(passwordMatches("")).toBe(false);
    expect(passwordMatches("anything")).toBe(false);
  });

  it("reports whether sign-in is configured", () => {
    expect(sessionConfigured()).toBe(true);
    delete process.env.CONSOLE_PASSWORD;
    expect(sessionConfigured()).toBe(false);
  });
});
