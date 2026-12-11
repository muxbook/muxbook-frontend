import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { config, proxy } from "../proxy";
import { safeNext } from "../lib/params";
import { createSessionToken, SESSION_COOKIE } from "../lib/session";

const original = { ...process.env };
beforeEach(() => {
  process.env.CONSOLE_SESSION_SECRET = "k".repeat(32);
  process.env.CONSOLE_PASSWORD = "pw";
});
afterEach(() => {
  process.env = { ...original };
});

const request = (path: string, cookie?: string) =>
  new NextRequest(`http://console.test${path}`, cookie ? { headers: { cookie: `${SESSION_COOKIE}=${cookie}` } } : undefined);

describe("proxy", () => {
  it("lets a request with a valid session through", () => {
    const response = proxy(request("/payouts", createSessionToken()));
    expect(response.status).toBe(200);
    expect(response.headers.get("location")).toBeNull();
  });

  it("sends everyone else to sign in, remembering where they were going", () => {
    const response = proxy(request("/customers/7?before=3"));
    expect(response.status).toBe(307);
    const target = new URL(response.headers.get("location")!);
    expect(target.pathname).toBe("/login");
    expect(target.searchParams.get("next")).toBe("/customers/7?before=3");
  });

  it("writes a next value the sign-in page will accept", () => {
    for (const path of ["/payouts?state=failed&subId=7", "/customers/12?before=99", "/events?kind=deposit"]) {
      const target = new URL(proxy(request(path)).headers.get("location")!);
      expect(safeNext(target.searchParams.get("next"))).toBe(path);
    }
  });

  it("does not add a next parameter for the home page", () => {
    const target = new URL(proxy(request("/")).headers.get("location")!);
    expect(target.searchParams.has("next")).toBe(false);
  });

  it("rejects a forged or expired cookie", () => {
    for (const cookie of ["forged.value", `${Math.floor(Date.now() / 1000) - 10}.${"0".repeat(64)}`]) {
      expect(proxy(request("/payouts", cookie)).status).toBe(307);
    }
  });
});

describe("proxy matcher", () => {
  const pattern = new RegExp(`^${config.matcher[0]!}$`);
  it("covers every page except sign-in and static assets", () => {
    for (const path of ["/", "/payouts", "/customers/1/journal", "/webhooks", "/lookup"]) expect(pattern.test(path), path).toBe(true);
    for (const path of ["/login", "/_next/static/chunk.js", "/_next/image", "/favicon.ico", "/icon.svg"]) {
      expect(pattern.test(path), path).toBe(false);
    }
  });
});
