import type { Metadata } from "next";

import { runReconciliation } from "@/app/actions";
import { ActionButton } from "@/components/forms";
import { Amount, Empty, PageHead, Panel, StateBadge } from "@/components/ui";
import { api, tokenMap } from "@/lib/api";
import { formatDate, formatLedger } from "@/lib/format";
import type { Reconciliation } from "@/lib/types";

export const metadata: Metadata = { title: "Reconciliation" };

export default async function ReconciliationsPage() {
  const [{ reconciliations }, tokens] = await Promise.all([
    api<{ reconciliations: Reconciliation[] }>("/v1/reconciliations?limit=100"),
    tokenMap(),
  ]);

  return (
    <>
      <PageHead
        eyebrow="Audit"
        title="Reconciliation"
        lede="Each check compares what the token contract says the omnibus account holds with what the ledger has booked, read at the same ledger. Anything else is reported, never smoothed over."
      >
        <ActionButton action={runReconciliation} label="Reconcile now" pending="Reading the chain…" variant="primary" />
      </PageHead>

      {reconciliations.length === 0 ? (
        <Panel>
          <Empty title="No checks yet">The backend reconciles every minute once the indexer has caught up.</Empty>
        </Panel>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Checked</th>
                <th>Token</th>
                <th className="right">Token contract</th>
                <th className="right">Ledger</th>
                <th className="right">Difference</th>
                <th>Result</th>
                <th>At ledger</th>
                <th>Note</th>
              </tr>
            </thead>
            <tbody>
              {reconciliations.map((r) => {
                const info = tokens.get(r.token);
                return (
                  <tr key={r.id}>
                    <td className="faint" style={{ whiteSpace: "nowrap" }}>
                      {formatDate(r.createdAt)}
                    </td>
                    <td style={{ fontWeight: 500 }}>{info?.symbol ?? r.token}</td>
                    <td className="right">{r.chainBalance === null ? <span className="faint">—</span> : <Amount value={r.chainBalance} token={info} symbol={false} />}</td>
                    <td className="right">
                      <Amount value={r.ledgerBalance} token={info} symbol={false} />
                    </td>
                    <td className="right">{r.difference === null ? <span className="faint">—</span> : <Amount value={r.difference} token={info} symbol={false} signed />}</td>
                    <td>
                      <StateBadge state={r.status} />
                    </td>
                    <td className="num faint">{formatLedger(r.indexedLedger)}</td>
                    <td className="soft" style={{ fontSize: 13, minWidth: 180 }}>
                      {r.detail ?? ""}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
