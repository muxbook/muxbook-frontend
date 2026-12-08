import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { createPayout } from "@/app/actions";
import { CopyButton } from "@/components/client";
import { PayoutForm } from "@/components/forms";
import { Addr, Amount, Empty, PageHead, Panel, PayoutTxs, StateBadge, TxLink } from "@/components/ui";
import { api, ApiError, getOverview, tokenMap } from "@/lib/api";
import { formatDate } from "@/lib/format";
import type { CustomerDetail, EntryLine, Payout } from "@/lib/types";

const ENTRIES_PER_PAGE = 25;

export async function generateMetadata(props: PageProps<"/customers/[subId]">): Promise<Metadata> {
  const { subId } = await props.params;
  return { title: `Customer #${subId}` };
}

export default async function CustomerPage(props: PageProps<"/customers/[subId]">) {
  const { subId } = await props.params;
  if (!/^\d{1,20}$/.test(subId) || subId === "0") notFound();
  const search = await props.searchParams;
  const before = typeof search.before === "string" && /^\d{1,18}$/.test(search.before) ? search.before : "";

  let customer: CustomerDetail;
  try {
    customer = await api<CustomerDetail>(`/v1/customers/${subId}`);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
  const [{ entries }, { payouts }, tokens, overview] = await Promise.all([
    api<{ entries: EntryLine[] }>(`/v1/customers/${subId}/entries?limit=${ENTRIES_PER_PAGE}${before ? `&before=${before}` : ""}`),
    api<{ payouts: Payout[] }>(`/v1/payouts?subId=${subId}&limit=20`),
    tokenMap(),
    getOverview(),
  ]);

  return (
    <>
      <PageHead
        eyebrow={`Customer · sub-account #${customer.subId}`}
        title={customer.label ?? `Customer #${customer.subId}`}
        lede={
          customer.externalRef ? (
            <>
              Your reference <span className="mono">{customer.externalRef}</span> · registered {formatDate(customer.createdAt)}
            </>
          ) : (
            `Registered ${formatDate(customer.createdAt)}`
          )
        }
      >
        <div className="inline-actions">
          <a href={`/customers/${customer.subId}/journal`} className="button secondary" download>
            Download journal (CSV)
          </a>
          <Link href="/customers" className="button secondary">
            All customers
          </Link>
        </div>
      </PageHead>

      <section style={{ marginBottom: 28 }}>
        <div className="eyebrow">Deposit address</div>
        <div className="deposit-address">
          <code>{customer.depositAddress}</code>
          <CopyButton value={customer.depositAddress} label="Copy deposit address" />
        </div>
        <p className="faint" style={{ fontSize: 13, margin: "8px 0 0" }}>
          Payments of any watched token to this address are credited to this customer. It is the omnibus account{" "}
          <span className="mono">{overview.omnibus.slice(0, 6)}…</span> with sub-account id {customer.subId} (CAP-84).
        </p>
      </section>

      <div className="grid grid-main">
        <div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Token</th>
                  <th className="right">Balance</th>
                  <th className="right">Leaving now</th>
                  <th className="right">Available</th>
                </tr>
              </thead>
              <tbody>
                {customer.balances.map((b) => {
                  const info = tokens.get(b.token);
                  return (
                    <tr key={b.token}>
                      <td style={{ fontWeight: 500 }}>{info?.symbol ?? b.token}</td>
                      <td className="right">
                        <Amount value={b.balance} token={info} symbol={false} />
                      </td>
                      <td className="right">
                        <Amount value={b.inFlight} token={info} symbol={false} />
                      </td>
                      <td className="right" style={{ fontWeight: 600 }}>
                        <Amount value={b.available} token={info} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <section className="section">
            <h2 className="section-title">Account history</h2>
            {entries.length === 0 ? (
              <Panel>
                <Empty title="No entries yet">The first deposit to the address above will show here.</Empty>
              </Panel>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>When</th>
                      <th>Entry</th>
                      <th className="right">Change</th>
                      <th>Transaction</th>
                    </tr>
                  </thead>
                  <tbody>
                    {entries.map((e) => (
                      <tr key={e.entryId}>
                        <td className="faint" style={{ whiteSpace: "nowrap" }}>
                          {formatDate(e.closedAt)}
                        </td>
                        <td className="wrap">{e.description}</td>
                        <td className="right">
                          <Amount value={e.change} token={tokens.get(e.token)} signed />
                        </td>
                        <td>
                          <TxLink hash={e.txHash} network={overview.network} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {(before || entries.length === ENTRIES_PER_PAGE) && (
              <nav className="pager" aria-label="Account history pages">
                {before ? <Link href={`/customers/${customer.subId}`}>← Newest</Link> : <span />}
                {entries.length === ENTRIES_PER_PAGE && (
                  <Link href={`/customers/${customer.subId}?before=${entries[entries.length - 1]!.entryId}`}>Older entries →</Link>
                )}
              </nav>
            )}
          </section>

          <section className="section">
            <div className="section-head">
              <h2 className="section-title">Payouts</h2>
              <Link href={`/payouts?subId=${customer.subId}`} className="soft">
                Open in payouts →
              </Link>
            </div>
            {payouts.length === 0 ? (
              <Panel>
                <Empty title="No payouts requested" />
              </Panel>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Requested</th>
                      <th>To</th>
                      <th className="right">Amount</th>
                      <th>State</th>
                      <th>Transaction</th>
                    </tr>
                  </thead>
                  <tbody>
                    {payouts.map((p) => (
                      <tr key={p.id}>
                        <td className="faint" style={{ whiteSpace: "nowrap" }}>
                          {formatDate(p.createdAt)}
                        </td>
                        <td>
                          <Addr address={p.destination} network={overview.network} keep={5} />
                        </td>
                        <td className="right">
                          <Amount value={p.amount} token={tokens.get(p.token)} />
                        </td>
                        <td>
                          <StateBadge state={p.state} />
                          {p.error && (p.state === "failed" || p.state === "submitted") && (
                            <div className="debit" style={{ fontSize: 12, marginTop: 3, maxWidth: 280 }}>
                              {p.error}
                            </div>
                          )}
                        </td>
                        <td>
                          <PayoutTxs payout={p} network={overview.network} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>

        <Panel title="Pay out from this customer">
          <p className="soft" style={{ marginTop: 0, fontSize: 14 }}>
            Checked against the available balance above, then signed with the operator keys. Amounts above the
            account&apos;s queue threshold wait out the timelock and can be cancelled until then.
          </p>
          <PayoutForm action={createPayout} tokens={[...tokens.values()]} subId={customer.subId} />
        </Panel>
      </div>
    </>
  );
}
