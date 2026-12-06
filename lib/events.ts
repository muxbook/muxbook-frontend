import { decimalsOf, formatAmount, shortAddress, subLabel, symbolOf } from "./format";
import type { ChainEvent, TokenInfo } from "./types";

export const EVENT_KINDS: { value: string; label: string }[] = [
  { value: "deposit", label: "Deposits" },
  { value: "payout_sent", label: "Payouts sent" },
  { value: "payout_queued", label: "Payouts queued" },
  { value: "payout_cancelled", label: "Cancellations" },
  { value: "book_transfer", label: "Book transfers" },
  { value: "clawback", label: "Clawbacks" },
  { value: "config", label: "Rule changes" },
];

export const KIND_LABEL: Record<string, string> = {
  deposit: "Deposit",
  payout_sent: "Payout sent",
  payout_queued: "Payout queued",
  payout_cancelled: "Payout cancelled",
  book_transfer: "Book transfer",
  clawback: "Clawback",
  config: "Rule change",
};

const str = (v: unknown) => (typeof v === "string" ? v : v === undefined || v === null ? "" : String(v));

/** A one-line, human description of an indexed event. */
export function describeEvent(event: ChainEvent, tokens: Map<string, TokenInfo>): { text: string; amount: string | null; sign: 1 | -1 | 0 } {
  const b = event.body;
  const token = str(b.token);
  const money = (v: unknown) => `${formatAmount(str(v) || "0", decimalsOf(tokens, token))} ${symbolOf(tokens, token)}`;
  switch (event.kind) {
    case "deposit": {
      const to = str(b.subId) === "0" ? "suspense (no sub-account id)" : `customer #${str(b.subId)}`;
      const from = b.from ? ` from ${shortAddress(str(b.from), 5)}` : " (minted)";
      return { text: `To ${to}${from}`, amount: money(b.amount), sign: 1 };
    }
    case "payout_sent": {
      const muxed = b.toMuxedId ? ` (id ${str(b.toMuxedId)})` : "";
      return { text: `From ${subLabel(str(b.subId))} to ${shortAddress(str(b.to), 5)}${muxed} · payout ${str(b.payoutId)}`, amount: money(b.amount), sign: -1 };
    }
    case "payout_queued":
      return { text: `From ${subLabel(str(b.subId))} to ${shortAddress(str(b.to), 5)} · payout ${str(b.payoutId)}`, amount: money(b.amount), sign: 0 };
    case "payout_cancelled":
      return { text: `Payout ${str(b.payoutId)} returned to ${subLabel(str(b.subId))}`, amount: money(b.amount), sign: 0 };
    case "book_transfer":
      return { text: `${subLabel(str(b.fromSub))} → ${subLabel(str(b.toSub))}`, amount: money(b.amount), sign: 0 };
    case "clawback":
      return { text: "Taken back by the asset issuer", amount: money(b.amount), sign: -1 };
    case "config":
      return { text: str(b.name).replace(/_/g, " "), amount: null, sign: 0 };
    default:
      return { text: event.kind, amount: null, sign: 0 };
  }
}
