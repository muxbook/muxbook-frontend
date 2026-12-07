import { describe, expect, it } from "vitest";

import { createThrottle } from "../lib/throttle";

const options = { perClient: 3, overall: 5, windowMs: 60_000 };

describe("sign-in throttle", () => {
  it("allows attempts until the per-client limit of failures", () => {
    const t = createThrottle(options);
    for (let i = 0; i < 3; i++) {
      expect(t.blockedFor("a", 1000)).toBe(0);
      t.fail("a", 1000);
    }
    expect(t.blockedFor("a", 1000)).toBe(60);
  });

  it("blocks only the client that failed", () => {
    const t = createThrottle(options);
    for (let i = 0; i < 3; i++) t.fail("a", 0);
    expect(t.blockedFor("a", 1)).toBeGreaterThan(0);
    expect(t.blockedFor("b", 1)).toBe(0);
  });

  it("lets a client back in once its failures age out", () => {
    const t = createThrottle(options);
    for (let i = 0; i < 3; i++) t.fail("a", 0);
    expect(t.blockedFor("a", 59_000)).toBe(1);
    expect(t.blockedFor("a", 60_000)).toBe(0);
  });

  it("clears a client's failures after a successful sign-in", () => {
    const t = createThrottle(options);
    t.fail("a", 0);
    t.fail("a", 0);
    t.succeed("a");
    t.fail("a", 0);
    t.fail("a", 0);
    expect(t.blockedFor("a", 1)).toBe(0);
  });

  it("caps failures across clients that keep changing address", () => {
    const t = createThrottle(options);
    for (let i = 0; i < 5; i++) t.fail(`client-${i}`, 0);
    expect(t.blockedFor("a-new-client", 1)).toBeGreaterThan(0);
    expect(t.blockedFor("a-new-client", 60_000)).toBe(0);
  });
});
