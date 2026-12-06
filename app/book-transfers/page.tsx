import type { Metadata } from "next";
import Link from "next/link";

import { createBookTransfer } from "@/app/actions";
import { BookTransferForm } from "@/components/forms";
import { Amount, Empty, PageHead, Panel, StateBadge, TxLink } from "@/components/ui";
import { api, getOverview, tokenMap } from "@/lib/api";
import { formatDate, subLabel } from "@/lib/format";
import type { BookTransfer } from "@/lib/types";

export const metadata: Metadata = { title: "Book transfers" };

function SubCell({ subId }: { subId: string }) {
  return subId === "0" ? <Link href="/suspense">{subLabel(subId)}</Link> : <Link href={`/customers/${subId}`}>#{subId}</Link>;
}

export default async function BookTransfersPage() {
  const [{ bookTransfers }, tokens, overview] = await Promise.all([
    api<{ bookTransfers: BookTransfer[] }>("/v1/book-transfers?limit=100"),
    tokenMap(),
    getOverview(),
  ]);

  return (
    <>
      <PageHead
        eyebrow="Money out"
        title="Book transfers"
        lede="Moves between two sub-accounts. No tokens leave the omnibus account; the contract emits a book_transfer event so the move is still on the public record."
      />

      <div className="grid grid-main">
        <div>
          {bookTransfers.length === 0 ? (
            <Panel>
              <Empty title="No book transfers yet">Use one to pay between customers, or to assign a suspense deposit.</Empty>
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
                  </tr>
                </thead>
                <tbody>
                  {bookTransfers.map((t) => (
                    <tr key={t.id}>
                      <td className="faint" style={{ whiteSpace: "nowrap" }}>
                        {formatDate(t.createdAt)}
                      </td>
                      <td className="num">
                        <SubCell subId={t.fromSub} />
                      </td>
                      <td className="num">
                        <SubCell subId={t.toSub} />
                      </td>
                      <td className="right">
                        <Amount value={t.amount} token={tokens.get(t.token)} />
                      </td>
                      <td>
                        <StateBadge state={t.state} />
                        {t.error && t.state === "failed" && (
                          <div className="debit" style={{ fontSize: 12, marginTop: 3, maxWidth: 280 }}>
                            {t.error}
                          </div>
                        )}
                      </td>
                      <td>
                        <TxLink hash={t.txHash} network={overview.network} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <Panel title="New book transfer">
          <p className="soft" style={{ marginTop: 0, fontSize: 14 }}>
            The receiving sub-account must be a registered customer. Sub-account 0 is suspense.
          </p>
          <BookTransferForm action={createBookTransfer} tokens={[...tokens.values()]} />
        </Panel>
      </div>
    </>
  );
}
