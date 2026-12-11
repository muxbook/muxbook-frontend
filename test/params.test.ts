import { describe, expect, it } from "vitest";

import { parseChoice, parseDigits, parseOffset, parseSearch, safeNext } from "../lib/params";

describe("parseOffset", () => {
  it("accepts whole numbers", () => {
    expect(parseOffset("0")).toBe(0);
    expect(parseOffset("50")).toBe(50);
  });

  it("falls back to 0 for anything else", () => {
    for (const bad of [undefined, "", "-5", "2.5", "1e9", "abc", "0x10", " 5", "5 ", ["5", "6"], "99999999999999999999"]) {
      expect(parseOffset(bad as string)).toBe(0);
    }
  });

  it("refuses offsets above the ceiling", () => {
    expect(parseOffset("1000000")).toBe(1_000_000);
    expect(parseOffset("1000001")).toBe(0);
    expect(parseOffset("500", 100)).toBe(0);
  });
});

describe("parseDigits", () => {
  it("keeps long ids as text", () => {
    expect(parseDigits("18446744073709551615")).toBe("18446744073709551615");
  });

  it("rejects signs, decimals, empty text, too many digits and arrays", () => {
    for (const bad of [undefined, "", "-1", "1.5", "12a", "123456789012345678901", ["1"]]) {
      expect(parseDigits(bad as string)).toBe("");
    }
  });
});

describe("parseChoice", () => {
  const allowed = ["failed", "sent"];

  it("passes through an allowed value", () => {
    expect(parseChoice("sent", allowed)).toBe("sent");
  });

  it("returns no filter for unknown values, case changes and repeated parameters", () => {
    for (const bad of [undefined, "", "SENT", "sent ", "delete", ["sent", "failed"]]) {
      expect(parseChoice(bad as string, allowed)).toBe("");
    }
  });
});

describe("parseSearch", () => {
  it("trims and limits the length", () => {
    expect(parseSearch("  Ada  ")).toBe("Ada");
    expect(parseSearch("x".repeat(500))).toHaveLength(100);
  });

  it("ignores missing and repeated values", () => {
    expect(parseSearch(undefined)).toBe("");
    expect(parseSearch(["a", "b"])).toBe("");
  });
});

describe("safeNext", () => {
  it("keeps paths on this site, with their query", () => {
    expect(safeNext("/payouts?state=failed")).toBe("/payouts?state=failed");
    expect(safeNext("/customers/12")).toBe("/customers/12");
  });

  it("sends anything that could leave the site to the overview", () => {
    for (const bad of [
      "//evil.example",
      "/\\evil.example",
      "https://evil.example",
      "javascript:alert(1)",
      "evil",
      "/\t/evil.example",
      "/a\nb",
      "",
      undefined,
      ["/ok"],
    ]) {
      expect(safeNext(bad as string)).toBe("/");
    }
  });

  it("does not loop back to the sign-in page", () => {
    expect(safeNext("/login")).toBe("/");
    expect(safeNext("/login?next=/payouts")).toBe("/");
    expect(safeNext("/loginfo")).toBe("/loginfo");
  });

  it("refuses very long values", () => {
    expect(safeNext("/" + "a".repeat(2000))).toBe("/");
  });
});
