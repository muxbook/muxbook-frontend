import { describe, expect, it } from "vitest";

import { describeEvent } from "../lib/events";
import type { ChainEvent, TokenInfo } from "../lib/types";

const TOKEN = "C".padEnd(56, "A");
const tokens = new Map<string, TokenInfo>([[TOKEN, { token: TOKEN, symbol: "XLM", name: "Stellar Lumens", decimals: 7 }]]);

const event = (kind: string, body: Record<string, unknown>): ChainEvent => ({
  id: "1",
  ledger: 1,
  closedAt: "2026-12-06T00:00:00Z",
  txHash: "ab".repeat(32),
  contractId: TOKEN,
  kind,
  body: { token: TOKEN, ...body },
});

describe("describeEvent", () => {
  it("describes a deposit to a customer as money in", () => {
    const d = describeEvent(event("deposit", { subId: "7", amount: "50000000", from: "G".padEnd(56, "B") }), tokens);
    expect(d).toMatchObject({ text: expect.stringContaining("customer #7"), amount: "5.00 XLM", sign: 1 });
  });

  it("sends a deposit without a sub-account id to suspense", () => {
    const d = describeEvent(event("deposit", { subId: "0", amount: "10000000" }), tokens);
    expect(d.text).toContain("suspense");
    expect(d.text).toContain("(minted)");
  });

  it("shows payouts as money out and queued payouts as neutral", () => {
    const sent = describeEvent(event("payout_sent", { subId: "1", to: "G".padEnd(56, "D"), payoutId: "4", amount: "20000000" }), tokens);
    expect(sent).toMatchObject({ amount: "2.00 XLM", sign: -1 });
    expect(sent.text).toContain("payout 4");
    const queued = describeEvent(event("payout_queued", { subId: "1", to: "G".padEnd(56, "D"), payoutId: "5", amount: "20000000" }), tokens);
    expect(queued.sign).toBe(0);
  });

  it("mentions the muxed id of a payout destination", () => {
    const d = describeEvent(event("payout_sent", { subId: "1", to: "G".padEnd(56, "D"), toMuxedId: "4242", payoutId: "1", amount: "1" }), tokens);
    expect(d.text).toContain("id 4242");
  });

  it("names suspense and both sides of a book transfer", () => {
    const d = describeEvent(event("book_transfer", { fromSub: "0", toSub: "3", amount: "1000000000" }), tokens);
    expect(d).toMatchObject({ text: "Suspense → #3", amount: "100.00 XLM", sign: 0 });
  });

  it("describes rule changes without an amount", () => {
    expect(describeEvent(event("config", { name: "thresholds_changed" }), tokens)).toEqual({ text: "thresholds changed", amount: null, sign: 0 });
  });

  it("falls back to the kind for events it does not know", () => {
    expect(describeEvent(event("something_new", {}), tokens)).toEqual({ text: "something_new", amount: null, sign: 0 });
  });

  it("uses 7 decimals and a short token name when the token is unknown", () => {
    const d = describeEvent(event("clawback", { amount: "15000000" }), new Map());
    expect(d.amount).toMatch(/^1\.50 /);
    expect(d.sign).toBe(-1);
  });
});
