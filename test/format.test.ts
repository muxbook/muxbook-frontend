import { describe, expect, it } from "vitest";

import { explorer, explorerForAddress, formatAmount, formatDuration, parseAmount, shortAddress, subLabel } from "../lib/format";

describe("formatAmount", () => {
  it("formats base units with separators and at least two decimals", () => {
    expect(formatAmount("4250000000", 7)).toBe("425.00");
    expect(formatAmount(12345678901234n, 7)).toBe("1,234,567.8901234");
    expect(formatAmount("0", 7)).toBe("0.00");
  });
  it("keeps the sign of negative amounts", () => {
    expect(formatAmount("-5000000", 7)).toBe("−0.50");
  });
  it("handles tokens with no decimals", () => {
    expect(formatAmount("1500", 0)).toBe("1,500");
  });
});

describe("parseAmount", () => {
  it("converts decimal text to base units", () => {
    expect(parseAmount("425.5", 7)).toBe(4255000000n);
    expect(parseAmount("1,000", 7)).toBe(10000000000n);
    expect(parseAmount("0.0000001", 7)).toBe(1n);
  });
  it("rejects bad input", () => {
    expect(() => parseAmount("abc", 7)).toThrow();
    expect(() => parseAmount("-1", 7)).toThrow();
    expect(() => parseAmount("0", 7)).toThrow("more than zero");
    expect(() => parseAmount("1.00000001", 7)).toThrow("decimal places");
  });
  it("round-trips with formatAmount", () => {
    expect(formatAmount(parseAmount("12.3456789", 7), 7)).toBe("12.3456789");
  });
});

describe("addresses and links", () => {
  it("shortens long addresses only", () => {
    expect(shortAddress("GABCDEFGHIJKLMNOP", 4)).toBe("GABC…MNOP");
    expect(shortAddress("GABC", 4)).toBe("GABC");
  });
  it("links accounts and contracts but not muxed addresses", () => {
    expect(explorerForAddress("testnet", "GABC")).toBe(explorer("testnet", "account", "GABC"));
    expect(explorerForAddress("testnet", "CABC")).toBe(explorer("testnet", "contract", "CABC"));
    expect(explorerForAddress("testnet", "WABC")).toBeNull();
  });
  it("uses the public explorer path on mainnet", () => {
    expect(explorer("mainnet", "tx", "ab")).toBe("https://stellar.expert/explorer/public/tx/ab");
  });
  it("labels suspense", () => {
    expect(subLabel("0")).toBe("Suspense");
    expect(subLabel("7")).toBe("#7");
  });
});

describe("formatDuration", () => {
  it("picks a readable unit", () => {
    expect(formatDuration(45)).toBe("45s");
    expect(formatDuration(300)).toBe("5 min");
    expect(formatDuration(5400)).toBe("1.5 h");
    expect(formatDuration(172800)).toBe("2 days");
  });
});
