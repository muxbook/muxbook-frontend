import type { TokenInfo } from "./types";

/** Base units to a decimal string with thousands separators: 4250000000n, 7 → "425.00". */
export function formatAmount(value: string | bigint, decimals: number, options: { minFraction?: number } = {}): string {
  const big = typeof value === "bigint" ? value : BigInt(value);
  const negative = big < 0n;
  const digits = (negative ? -big : big).toString().padStart(decimals + 1, "0");
  const whole = digits.slice(0, digits.length - decimals).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  let fraction = digits.slice(digits.length - decimals).replace(/0+$/, "");
  const min = options.minFraction ?? 2;
  if (fraction.length < min) fraction = fraction.padEnd(Math.min(min, decimals), "0");
  return `${negative ? "−" : ""}${whole}${fraction ? `.${fraction}` : ""}`;
}

/** "425.5" with 7 decimals → 4255000000n. */
export function parseAmount(input: string, decimals: number): bigint {
  const text = input.trim().replace(/,/g, "");
  const match = /^(\d+)(?:\.(\d+))?$/.exec(text);
  if (!match) throw new Error("Enter an amount like 125 or 125.5");
  const [, whole, fraction = ""] = match;
  if (fraction.length > decimals) throw new Error(`At most ${decimals} decimal places`);
  const value = BigInt(whole! + fraction.padEnd(decimals, "0"));
  if (value <= 0n) throw new Error("The amount must be more than zero");
  return value;
}

export function symbolOf(tokens: Map<string, TokenInfo>, token: string): string {
  return tokens.get(token)?.symbol ?? shortAddress(token, 4);
}

export function decimalsOf(tokens: Map<string, TokenInfo>, token: string): number {
  return tokens.get(token)?.decimals ?? 7;
}

export function shortAddress(address: string, keep = 6): string {
  return address.length <= keep * 2 + 1 ? address : `${address.slice(0, keep)}…${address.slice(-keep)}`;
}

export function shortHash(hash: string): string {
  return `${hash.slice(0, 8)}…${hash.slice(-4)}`;
}

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "UTC",
});

export function formatDate(iso: string): string {
  return `${dateFormat.format(new Date(iso))} UTC`;
}

export function formatLedger(ledger: number | null | undefined): string {
  return ledger === null || ledger === undefined ? "—" : ledger.toLocaleString("en-US");
}

export function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) return `${Math.round(seconds / 60)} min`;
  if (seconds < 86400) return `${(seconds / 3600).toFixed(seconds % 3600 ? 1 : 0)} h`;
  return `${(seconds / 86400).toFixed(seconds % 86400 ? 1 : 0)} days`;
}

/** stellar.expert links. Muxed addresses link to the address that holds the balance. */
export function explorer(network: string, kind: "tx" | "contract" | "account", id: string): string {
  return `https://stellar.expert/explorer/${network === "mainnet" ? "public" : "testnet"}/${kind}/${id}`;
}

export function explorerForAddress(network: string, address: string): string | null {
  if (address.startsWith("G")) return explorer(network, "account", address);
  if (address.startsWith("C")) return explorer(network, "contract", address);
  return null;
}

export function subLabel(subId: string): string {
  return subId === "0" ? "Suspense" : `#${subId}`;
}
