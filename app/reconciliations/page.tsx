import type { Metadata } from "next";
import Link from "next/link";

import { runReconciliation } from "@/app/actions";
import { ActionButton } from "@/components/forms";
import { Amount, Empty, PageHead, Panel, StateBadge } from "@/components/ui";
import { api, tokenMap } from "@/lib/api";
import { formatDate, formatLedger } from "@/lib/format";
import type { Reconciliation } from "@/lib/types";

export const metadata: Metadata = { title: "Reconciliation" };

export default async function ReconciliationsPage(props: PageProps<"/reconciliations">) {
  const params = await props.searchParams;
  const exceptionsOnly = params.show === "exceptions";
  const [{ reconciliations: recent }, tokens] = await Promise.all([
    api<{ reconciliations: Reconciliation[] }>("/v1/reconciliations?limit=200"),
    tokenMap(),
  ]);
  // Checks run every minute, so most rows are routine. "Exceptions" keeps the
  // ones that found a difference or could not read the chain.
  const problems = recent.filter((r) => r.status === "mismatch" || r.status === "error");
  const reconciliations = exceptionsOnly ? problems : recent;
  const lastMismatch = recent.find((r) => r.status === "mismatch");

  return (
    <>
      <PageHead
        eyebrow="Audit"
        title="Reconciliation"
        lede="Each check compares what the token contract says the omnibus account holds with what the ledger has booked, read at the same ledger. Anything else is reported, never smoothed over."
      >
        <ActionButton action={runReconciliation} label="Reconcile now" pending="Reading the chain…" variant="primary" />
      </PageHead>

      {recent.length > 0 && (
        <>
          <p className="soft" style={{ marginTop: 0 }}>
            {recent.length} recent checks.{" "}
            {lastMismatch
              ? `The last mismatch was ${formatDate(lastMismatch.createdAt)}.`
              : "None of them found a mismatch."}
          </p>
          <nav className="tabs" aria-label="Filter checks">
            <Link href="/reconciliations" className="tab" aria-current={exceptionsOnly ? undefined : "true"}>
              All checks
            </Link>
            <Link href="/reconciliations?show=exceptions" className="tab" aria-current={exceptionsOnly ? "true" : undefined}>
              Exceptions{problems.length > 0 ? ` (${problems.length})` : ""}
            </Link>
          </nav>
        </>
      )}

      {reconciliations.length === 0 ? (
        <Panel>
          {recent.length === 0 ? (
            <Empty title="No checks yet">The backend reconciles every minute once the indexer has caught up.</Empty>
          ) : (
            <Empty title="No exceptions">Every recent check matched.</Empty>
          )}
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
