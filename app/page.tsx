import Link from "next/link";

import { Addr, Amount, Empty, PageHead, Panel, Stamp, TxLink } from "@/components/ui";
import { api, getFailedWebhookCount, getOverview, tokenMap } from "@/lib/api";
import { describeEvent, KIND_LABEL } from "@/lib/events";
import { formatAmount, formatDate, formatLedger, shortAddress } from "@/lib/format";
import type { ChainEvent, UnregisteredSub } from "@/lib/types";

export default async function OverviewPage() {
  const [overview, tokens, { events }, { subAccounts: unregistered }, failedWebhooks] = await Promise.all([
    getOverview(),
    tokenMap(),
    api<{ events: ChainEvent[] }>("/v1/events?limit=8"),
    api<{ subAccounts: UnregisteredSub[] }>("/v1/sub-accounts/unregistered"),
    getFailedWebhookCount(),
  ]);

  return (
    <>
      <PageHead
        eyebrow={`Omnibus account · ${overview.network}`}
        title="The books"
        lede="What the account holds on chain, who it is owed to, and whether the two agree. Every figure comes from indexed Stellar events."
      />

      {failedWebhooks > 0 && (
        <div className="notice error" style={{ marginBottom: 20 }} role="alert">
          {failedWebhooks >= 100 ? "100 or more" : failedWebhooks} webhook notification{failedWebhooks === 1 ? " has" : "s have"} used every
          attempt and will not be retried by themselves. <Link href="/webhooks?status=failed">Review and send again →</Link>
        </div>
      )}

      {unregistered.length > 0 && (
        <div className="notice warn" style={{ marginBottom: 20 }}>
          {unregistered.length} sub-account{unregistered.length > 1 ? "s hold" : " holds"} funds sent to a deposit address that was never
          issued ({unregistered.map((u) => `#${u.subId}`).join(", ")}). Refund them or move them with a book transfer.
        </div>
      )}

      <div className="grid">
        {overview.tokens.map((t) => {
          const info = tokens.get(t.token) ?? t.metadata ?? undefined;
          const obligations = BigInt(t.subAccounts) + BigInt(t.suspense) + BigInt(t.pending) - BigInt(t.clawback);
          const r = t.reconciliation;
          return (
            <section key={t.token} className="panel grid-main grid" style={{ gap: 0 }}>
              <div className="proof">
                <h2 className="proof-token">
                  {info?.symbol ?? shortAddress(t.token, 4)}
                  <span className="faint mono" style={{ fontSize: 12 }}>
                    {shortAddress(t.token, 5)}
                  </span>
                </h2>
                <div className="proof-row lead">
                  <span>Held on chain, per the ledger</span>
                  <Amount value={t.onchain} token={info} />
                </div>
                <div className="proof-row indent">
                  <span>Owed to customers</span>
                  <Amount value={t.subAccounts} token={info} symbol={false} />
                </div>
                <div className="proof-row indent">
                  <span>
                    <Link href="/suspense">Suspense</Link> (deposits with no sub-account)
                  </span>
                  <Amount value={t.suspense} token={info} symbol={false} />
                </div>
                <div className="proof-row indent">
                  <span>Queued payouts</span>
                  <Amount value={t.pending} token={info} symbol={false} />
                </div>
                <div className="proof-row indent">
                  <span>Less clawbacks to attribute</span>
                  <span className="num">({formatAmount(t.clawback, info?.decimals ?? 7)})</span>
                </div>
                <div className="proof-row total">
                  <span>Total owed</span>
                  <Amount value={obligations} token={info} />
                </div>
              </div>
              <div className="panel-body proof-side">
                <div>
                  <Stamp reconciliation={r} token={info} />
                </div>
                {r ? (
                  <dl className="kv">
                    <dt>Token says</dt>
                    <dd>{r.chainBalance === null ? <span className="faint">not read</span> : <Amount value={r.chainBalance} token={info} />}</dd>
                    <dt>Ledger says</dt>
                    <dd>
                      <Amount value={r.ledgerBalance} token={info} />
                    </dd>
                    <dt>At ledger</dt>
                    <dd className="num">{formatLedger(r.indexedLedger)}</dd>
                    <dt>Checked</dt>
                    <dd>{formatDate(r.createdAt)}</dd>
                  </dl>
                ) : (
                  <p className="soft" style={{ margin: 0 }}>
                    The reconciler runs every minute once the indexer has caught up.
                  </p>
                )}
                <Link href="/reconciliations" className="soft" style={{ fontSize: 13 }}>
                  Reconciliation history →
                </Link>
              </div>
            </section>
          );
        })}
      </div>

      <div className="grid grid-3 section">
        <div className="panel stat">
          <div className="stat-label">Customers</div>
          <div className="stat-value">{overview.customers.toLocaleString("en-US")}</div>
          <div className="stat-note">
            <Link href="/customers">Each has their own W… address</Link>
          </div>
        </div>
        <div className="panel stat">
          <div className="stat-label">Indexed to ledger</div>
          <div className="stat-value">{formatLedger(overview.indexer.lastLedger)}</div>
          <div className="stat-note">
            {overview.indexer.lastError
              ? `Error: ${overview.indexer.lastError}`
              : overview.indexer.lagLedgers === null
                ? "Starting"
                : overview.indexer.lagLedgers === 0
                  ? "Up to date with the network"
                  : `${overview.indexer.lagLedgers} ledgers behind the network`}
          </div>
        </div>
        <div className="panel stat">
          <div className="stat-label">Omnibus account</div>
          <div className="stat-value" style={{ fontSize: 18, paddingTop: 8 }}>
            <Addr address={overview.omnibus} network={overview.network} keep={8} />
          </div>
          <div className="stat-note">One balance, many customers</div>
        </div>
      </div>

      <section className="section">
        <div className="section-head">
          <h2 className="section-title">Latest on chain</h2>
          <Link href="/events" className="soft">
            All events →
          </Link>
        </div>
        {events.length === 0 ? (
          <Panel>
            <Empty title="Nothing indexed yet">Deposits to any customer&apos;s W… address appear here within seconds.</Empty>
          </Panel>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>When</th>
                  <th>What</th>
                  <th>Detail</th>
                  <th className="right">Amount</th>
                  <th>Transaction</th>
                </tr>
              </thead>
              <tbody>
                {events.map((e) => {
                  const d = describeEvent(e, tokens);
                  return (
                    <tr key={e.id}>
                      <td className="faint" style={{ whiteSpace: "nowrap" }}>
                        {formatDate(e.closedAt)}
                      </td>
                      <td style={{ whiteSpace: "nowrap" }}>{KIND_LABEL[e.kind] ?? e.kind}</td>
                      <td className="wrap soft">{d.text}</td>
                      <td className={`right num ${d.sign > 0 ? "credit" : d.sign < 0 ? "debit" : ""}`}>
                        {d.amount ? `${d.sign > 0 ? "+" : d.sign < 0 ? "−" : ""}${d.amount}` : "—"}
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
      </section>
    </>
  );
}
