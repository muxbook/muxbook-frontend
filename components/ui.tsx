import type { ReactNode } from "react";

import { explorer, explorerForAddress, formatAmount, formatLedger, shortAddress, shortHash } from "@/lib/format";
import type { Payout, Reconciliation, TokenInfo } from "@/lib/types";

import { CopyButton } from "./client";

export function PageHead({ eyebrow, title, lede, children }: { eyebrow: string; title: ReactNode; lede?: ReactNode; children?: ReactNode }) {
  return (
    <header className="page-head">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="page-title">{title}</h1>
        {lede && <p className="page-lede">{lede}</p>}
      </div>
      {children}
    </header>
  );
}

export function Amount({
  value,
  token,
  signed = false,
  symbol = true,
}: {
  value: string | bigint;
  token: TokenInfo | undefined;
  signed?: boolean;
  symbol?: boolean;
}) {
  const decimals = token?.decimals ?? 7;
  const big = typeof value === "bigint" ? value : BigInt(value);
  const text = formatAmount(big, decimals);
  const tone = signed ? (big > 0n ? "credit" : big < 0n ? "debit" : "") : "";
  return (
    <span className={`num ${tone}`.trim()}>
      {signed && big > 0n ? "+" : ""}
      {text}
      {symbol && token && <span className="faint"> {token.symbol}</span>}
    </span>
  );
}

export function Addr({ address, network, keep = 6, copy = true }: { address: string; network: string; keep?: number; copy?: boolean }) {
  const link = explorerForAddress(network, address);
  const text = shortAddress(address, keep);
  return (
    <span className="addr">
      {link ? (
        <a className="addr-text" href={link} target="_blank" rel="noreferrer" title={address}>
          {text}
        </a>
      ) : (
        <span className="addr-text" title={address}>
          {text}
        </span>
      )}
      {copy && <CopyButton value={address} label="Copy address" />}
    </span>
  );
}

export function TxLink({ hash, network }: { hash: string | null; network: string }) {
  if (!hash) return <span className="faint">—</span>;
  return (
    <a className="mono" href={explorer(network, "tx", hash)} target="_blank" rel="noreferrer" title={hash}>
      {shortHash(hash)}
    </a>
  );
}

/**
 * A payout's transactions. Immediate payouts have one; queued payouts have
 * the queue transaction plus the one that sent or cancelled them.
 */
export function PayoutTxs({ payout, network }: { payout: Payout; network: string }) {
  if (!payout.queueTxHash) return <TxLink hash={payout.txHash} network={network} />;
  const steps: [string, string][] = [["Queued", payout.queueTxHash]];
  if (payout.state === "sent" && payout.txHash && payout.txHash !== payout.queueTxHash) steps.push(["Sent", payout.txHash]);
  if (payout.cancelTxHash) steps.push(["Cancelled", payout.cancelTxHash]);
  return (
    <ul className="tx-steps">
      {steps.map(([label, hash]) => (
        <li key={label}>
          <span className="faint">{label}</span>
          <TxLink hash={hash} network={network} />
        </li>
      ))}
    </ul>
  );
}

const STATE_TONE: Record<string, string> = {
  sent: "green",
  recorded: "green",
  matched: "green",
  delivered: "green",
  pending: "amber",
  queued: "amber",
  submitting: "blue",
  submitted: "blue",
  indexer_behind: "amber",
  cancelled: "",
  failed: "red",
  mismatch: "red",
  error: "red",
};

export function StateBadge({ state }: { state: string }) {
  return <span className={`badge ${STATE_TONE[state] ?? ""}`}>{state.replace("_", " ")}</span>;
}

export function Stamp({ reconciliation, token }: { reconciliation: Reconciliation | null; token: TokenInfo | undefined }) {
  if (!reconciliation) {
    return (
      <div className="stamp none" role="img" aria-label="Not reconciled yet">
        <span className="stamp-word">Unchecked</span>
        <span className="stamp-meta">no reconciliation yet</span>
      </div>
    );
  }
  const words: Record<Reconciliation["status"], string> = {
    matched: "Balanced",
    mismatch: "Mismatch",
    indexer_behind: "Catching up",
    error: "Not checked",
  };
  const meta =
    reconciliation.status === "mismatch" && reconciliation.difference
      ? `off by ${formatAmount(reconciliation.difference, token?.decimals ?? 7)}`
      : `ledger ${formatLedger(reconciliation.indexedLedger)}`;
  return (
    <div className={`stamp ${reconciliation.status}`} role="img" aria-label={`${words[reconciliation.status]}, ${meta}`}>
      <span className="stamp-word">{words[reconciliation.status]}</span>
      <span className="stamp-meta">{meta}</span>
    </div>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <strong>{title}</strong>
      {children}
    </div>
  );
}

export function Panel({ title, action, children, flush = false }: { title?: string; action?: ReactNode; children: ReactNode; flush?: boolean }) {
  return (
    <section className="panel">
      {title && (
        <div className="panel-head">
          <h3>{title}</h3>
          {action}
        </div>
      )}
      {flush ? children : <div className="panel-body">{children}</div>}
    </section>
  );
}

export function BrandMark() {
  // An open ledger: two pages, a spine, and ruled lines.
  return (
    <svg className="brand-mark" viewBox="0 0 32 32" aria-hidden="true">
      <path d="M3 7.5C7 6 11.5 6 16 8.5v18C11.5 24 7 24 3 25.5z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M29 7.5C25 6 20.5 6 16 8.5v18c4.5-2.5 9-2.5 13-1z" fill="currentColor" opacity="0.14" />
      <path d="M29 7.5C25 6 20.5 6 16 8.5v18c4.5-2.5 9-2.5 13-1z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M6.5 12.5c2.5-.6 4.8-.4 6.5.6M6.5 16.5c2.5-.6 4.8-.4 6.5.6M19 13.1c1.7-1 4-1.2 6.5-.6M19 17.1c1.7-1 4-1.2 6.5-.6" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}
