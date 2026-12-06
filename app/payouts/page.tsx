import type { Metadata } from "next";
import Link from "next/link";

import { cancelPayout, createPayout, executePayout } from "@/app/actions";
import { ActionButton, PayoutForm } from "@/components/forms";
import { Addr, Amount, Empty, PageHead, Panel, StateBadge, TxLink } from "@/components/ui";
import { api, getOverview, tokenMap } from "@/lib/api";
import { formatDate, subLabel } from "@/lib/format";
import type { Payout, PayoutState } from "@/lib/types";

export const metadata: Metadata = { title: "Payouts" };

const STATES: { value: PayoutState | ""; label: string }[] = [
  { value: "", label: "All" },
  { value: "queued", label: "Queued" },
  { value: "submitted", label: "Awaiting chain" },
  { value: "sent", label: "Sent" },
  { value: "cancelled", label: "Cancelled" },
  { value: "failed", label: "Failed" },
];

export default async function PayoutsPage(props: PageProps<"/payouts">) {
  const params = await props.searchParams;
  const state = STATES.some((s) => s.value === params.state) ? String(params.state) : "";
  const subId = typeof params.subId === "string" && /^\d+$/.test(params.subId) ? params.subId : "";

  const query = new URLSearchParams({ limit: "100" });
  if (state) query.set("state", state);
  if (subId) query.set("subId", subId);
  const [{ payouts }, tokens, overview] = await Promise.all([
    api<{ payouts: Payout[] }>(`/v1/payouts?${query}`),
    tokenMap(),
    getOverview(),
  ]);
  const now = Date.now();
  const tabLink = (value: string) => {
    const q = new URLSearchParams();
    if (value) q.set("state", value);
    if (subId) q.set("subId", subId);
    return `/payouts${q.size ? `?${q}` : ""}`;
  };

  return (
    <>
      <PageHead
        eyebrow="Money out"
        title="Payouts"
        lede="Every payout names the sub-account it is paid from, so the public record shows whose money left. Large payouts wait in a timelocked queue and can be cancelled until they are released."
      />

      <div className="grid grid-main">
        <div>
          <nav className="tabs" aria-label="Filter by state">
            {STATES.map((s) => (
              <Link key={s.value} href={tabLink(s.value)} className="tab" aria-current={s.value === state ? "true" : undefined}>
                {s.label}
              </Link>
            ))}
            {subId && (
              <Link href={state ? `/payouts?state=${state}` : "/payouts"} className="tab">
                Customer #{subId} ✕
              </Link>
            )}
          </nav>

          {payouts.length === 0 ? (
            <Panel>
              <Empty title="No payouts here">Payouts you send from this console or the API are listed with their chain state.</Empty>
            </Panel>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Requested</th>
                    <th>From</th>
                    <th>To</th>
                    <th className="right">Amount</th>
                    <th>State</th>
                    <th>Transaction</th>
                    <th>
                      <span className="visually-hidden">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {payouts.map((p) => {
                    const released = p.releaseAt ? new Date(p.releaseAt).getTime() <= now : false;
                    return (
                      <tr key={p.id}>
                        <td className="faint" style={{ whiteSpace: "nowrap" }}>
                          {formatDate(p.createdAt)}
                        </td>
                        <td className="num">
                          {p.subId === "0" ? subLabel(p.subId) : <Link href={`/customers/${p.subId}`}>#{p.subId}</Link>}
                        </td>
                        <td>
                          <Addr address={p.destination} network={overview.network} keep={5} />
                        </td>
                        <td className="right">
                          <Amount value={p.amount} token={tokens.get(p.token)} />
                        </td>
                        <td>
                          <StateBadge state={p.state} />
                          {p.state === "queued" && p.releaseAt && (
                            <div className="faint" style={{ fontSize: 12, marginTop: 3 }}>
                              {released ? "Released, executing" : `Releases ${formatDate(p.releaseAt)}`}
                            </div>
                          )}
                          {p.error && (p.state === "failed" || p.state === "submitted") && (
                            <div className="debit" style={{ fontSize: 12, marginTop: 3, maxWidth: 280 }}>
                              {p.error}
                            </div>
                          )}
                        </td>
                        <td>
                          <TxLink hash={p.txHash} network={overview.network} />
                        </td>
                        <td>
                          {p.state === "queued" && (
                            <div className="inline-actions">
                              {released && (
                                <ActionButton action={executePayout.bind(null, p.id)} label="Execute" pending="Executing…" />
                              )}
                              <ActionButton
                                action={cancelPayout.bind(null, p.id)}
                                label="Cancel"
                                pending="Cancelling…"
                                variant="danger"
                                confirm="Cancel this payout? The funds go back to the customer's sub-account."
                              />
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <Panel title="New payout">
          <p className="soft" style={{ marginTop: 0, fontSize: 14 }}>
            The backend checks the sub-account&apos;s available balance under a lock, then signs with the operator keys.
            Use sub-account 0 to refund a deposit that landed in suspense.
          </p>
          <PayoutForm action={createPayout} tokens={[...tokens.values()]} />
        </Panel>
      </div>
    </>
  );
}
