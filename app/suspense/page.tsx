import type { Metadata } from "next";

import { createBookTransfer } from "@/app/actions";
import { BookTransferForm } from "@/components/forms";
import { Addr, Amount, Empty, PageHead, Panel, TxLink } from "@/components/ui";
import { api, getOverview, tokenMap } from "@/lib/api";
import { decimalsOf, formatAmount, formatDate } from "@/lib/format";
import type { ChainEvent, UnregisteredSub } from "@/lib/types";

export const metadata: Metadata = { title: "Suspense" };

export default async function SuspensePage() {
  const [suspense, { subAccounts: unregistered }, tokens, overview] = await Promise.all([
    api<{ balances: { token: string; balance: string; available: string }[]; deposits: ChainEvent[] }>("/v1/suspense?limit=50"),
    api<{ subAccounts: UnregisteredSub[] }>("/v1/sub-accounts/unregistered"),
    tokenMap(),
    getOverview(),
  ]);

  return (
    <>
      <PageHead
        eyebrow="Books"
        title="Suspense"
        lede={
          <>
            Deposits sent to the plain contract address <span className="mono">{overview.omnibus.slice(0, 6)}…</span> carry no
            sub-account id, so they are held here, as sub-account 0, until you assign them to a customer or refund them.
          </>
        }
      />

      <div className="grid grid-3" style={{ marginBottom: 28 }}>
        {suspense.balances.map((b) => {
          const info = tokens.get(b.token);
          return (
            <div key={b.token} className="panel stat">
              <div className="stat-label">In suspense · {info?.symbol}</div>
              <div className="stat-value">{formatAmount(b.balance, info?.decimals ?? 7)}</div>
              <div className="stat-note">
                {formatAmount(b.available, info?.decimals ?? 7)} available to assign
              </div>
            </div>
          );
        })}
      </div>

      <section>
        <h2 className="section-title">Deposits without a sub-account</h2>
        {suspense.deposits.length === 0 ? (
          <Panel>
            <Empty title="Nothing in suspense">Every deposit so far reached a customer&apos;s W… address.</Empty>
          </Panel>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Received</th>
                  <th>From</th>
                  <th className="right">Amount</th>
                  <th>Transaction</th>
                  <th>Assign to a customer</th>
                </tr>
              </thead>
              <tbody>
                {suspense.deposits.map((d) => {
                  const token = String(d.body.token ?? "");
                  const amount = String(d.body.amount ?? "0");
                  return (
                    <tr key={d.id}>
                      <td className="faint" style={{ whiteSpace: "nowrap" }}>
                        {formatDate(d.closedAt)}
                      </td>
                      <td>{d.body.from ? <Addr address={String(d.body.from)} network={overview.network} keep={5} /> : <span className="faint">Minted</span>}</td>
                      <td className="right">
                        <Amount value={amount} token={tokens.get(token)} />
                      </td>
                      <td>
                        <TxLink hash={d.txHash} network={overview.network} />
                      </td>
                      <td style={{ minWidth: 300 }}>
                        <BookTransferForm
                          action={createBookTransfer}
                          tokens={tokens.get(token) ? [tokens.get(token)!] : []}
                          fromSub="0"
                          amount={formatAmount(amount, decimalsOf(tokens, token), { minFraction: 0 })}
                          compact
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="faint" style={{ fontSize: 13 }}>
          The list shows every deposit that arrived without an id, including ones already assigned; the balance above is
          what is still unassigned. To refund one instead, send a payout from sub-account 0.
        </p>
      </section>

      {unregistered.length > 0 && (
        <section className="section">
          <h2 className="section-title">Funded sub-accounts with no customer</h2>
          <p className="soft" style={{ marginTop: 0 }}>
            Someone paid a W… address whose id was never issued. The funds are held under that id. Move them with a book
            transfer, or refund them with a payout from that sub-account.
          </p>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Sub-account</th>
                  <th>Address paid</th>
                  <th className="right">Held</th>
                </tr>
              </thead>
              <tbody>
                {unregistered.map((u) => (
                  <tr key={u.subId}>
                    <td className="num">#{u.subId}</td>
                    <td>
                      <Addr address={u.depositAddress} network={overview.network} keep={6} />
                    </td>
                    <td className="right">
                      {u.balances.map((b) => (
                        <div key={b.token}>
                          <Amount value={b.balance} token={tokens.get(b.token)} />
                        </div>
                      ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
}
