import type { Metadata } from "next";
import Link from "next/link";

import { Empty, PageHead, Panel, TxLink } from "@/components/ui";
import { api, getOverview, tokenMap } from "@/lib/api";
import { describeEvent, EVENT_KINDS, KIND_LABEL } from "@/lib/events";
import { formatDate, formatLedger, shortAddress } from "@/lib/format";
import { parseChoice } from "@/lib/params";
import type { ChainEvent } from "@/lib/types";

export const metadata: Metadata = { title: "Chain events" };

const PAGE = 50;

export default async function EventsPage(props: PageProps<"/events">) {
  const params = await props.searchParams;
  const kind = parseChoice(params.kind, EVENT_KINDS.map((k) => k.value));
  const before = typeof params.before === "string" && /^[0-9-]{1,64}$/.test(params.before) ? params.before : "";

  const query = new URLSearchParams({ limit: String(PAGE) });
  if (kind) query.set("kind", kind);
  if (before) query.set("before", before);
  const [{ events }, tokens, overview] = await Promise.all([
    api<{ events: ChainEvent[] }>(`/v1/events?${query}`),
    tokenMap(),
    getOverview(),
  ]);
  const last = events.at(-1);
  const link = (k: string, b?: string) => {
    const q = new URLSearchParams();
    if (k) q.set("kind", k);
    if (b) q.set("before", b);
    return `/events${q.size ? `?${q}` : ""}`;
  };

  return (
    <>
      <PageHead
        eyebrow="Audit"
        title="Chain events"
        lede="The raw record the ledger is built from: token deposits to the omnibus account, and every payout, queue, cancellation, book transfer and rule change the account emitted."
      />

      <nav className="tabs" aria-label="Filter by kind">
        <Link href={link("")} className="tab" aria-current={kind === "" ? "true" : undefined}>
          All
        </Link>
        {EVENT_KINDS.map((k) => (
          <Link key={k.value} href={link(k.value)} className="tab" aria-current={kind === k.value ? "true" : undefined}>
            {k.label}
          </Link>
        ))}
      </nav>

      {events.length === 0 ? (
        <Panel>
          <Empty title="No events">{before ? "There is nothing older." : "Nothing of this kind has been indexed yet."}</Empty>
        </Panel>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Ledger</th>
                <th>Closed</th>
                <th>Event</th>
                <th>Detail</th>
                <th className="right">Amount</th>
                <th>Emitted by</th>
                <th>Transaction</th>
              </tr>
            </thead>
            <tbody>
              {events.map((e) => {
                const d = describeEvent(e, tokens);
                return (
                  <tr key={e.id}>
                    <td className="num faint">{formatLedger(e.ledger)}</td>
                    <td className="faint" style={{ whiteSpace: "nowrap" }}>
                      {formatDate(e.closedAt)}
                    </td>
                    <td style={{ whiteSpace: "nowrap", fontWeight: 500 }}>{KIND_LABEL[e.kind] ?? e.kind}</td>
                    <td className="wrap soft">{d.text}</td>
                    <td className={`right num ${d.sign > 0 ? "credit" : d.sign < 0 ? "debit" : ""}`}>{d.amount ?? "—"}</td>
                    <td className="mono faint" title={e.contractId}>
                      {e.contractId === overview.omnibus ? "omnibus" : (tokens.get(e.contractId)?.symbol ?? shortAddress(e.contractId, 4))}
                    </td>
                    <td>
                      <TxLink hash={e.txHash} network={overview.network} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className="pager">
        <span>{before ? "Older events" : "Newest first"}</span>
        <span className="inline-actions">
          {before && (
            <Link className="button secondary small" href={link(kind)}>
              Newest
            </Link>
          )}
          {last && events.length === PAGE && (
            <Link className="button secondary small" href={link(kind, last.id)}>
              Older
            </Link>
          )}
        </span>
      </div>
    </>
  );
}
