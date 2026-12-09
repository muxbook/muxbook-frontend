import type { Metadata } from "next";
import Link from "next/link";

import { retryWebhook } from "@/app/actions";
import { ActionButton } from "@/components/forms";
import { Empty, PageHead, Panel, StateBadge } from "@/components/ui";
import { api } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { parseChoice } from "@/lib/params";
import type { WebhookDelivery } from "@/lib/types";

export const metadata: Metadata = { title: "Webhooks" };

const STATUSES = [
  { value: "", label: "All" },
  { value: "failed", label: "Failed" },
  { value: "pending", label: "Retrying" },
  { value: "delivered", label: "Delivered" },
];

export default async function WebhooksPage(props: PageProps<"/webhooks">) {
  const params = await props.searchParams;
  const status = parseChoice(params.status, STATUSES.map((s) => s.value));
  const query = new URLSearchParams({ limit: "100" });
  if (status) query.set("status", status);
  const { deliveries } = await api<{ deliveries: WebhookDelivery[] }>(`/v1/webhooks?${query}`);

  return (
    <>
      <PageHead
        eyebrow="Audit"
        title="Webhooks"
        lede="Notifications to your systems are written in the same transaction as the ledger change they describe, then delivered with retries. A failed one has used every attempt; send it again once your receiver is fixed."
      />

      <nav className="tabs" aria-label="Filter by status">
        {STATUSES.map((s) => (
          <Link key={s.value} href={s.value ? `/webhooks?status=${s.value}` : "/webhooks"} className="tab" aria-current={s.value === status ? "true" : undefined}>
            {s.label}
          </Link>
        ))}
      </nav>

      {deliveries.length === 0 ? (
        <Panel>
          <Empty title="No notifications here">
            Deposits, payouts, book transfers and reconciliation mismatches create one each, once WEBHOOK_URL is set on the backend.
          </Empty>
        </Panel>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Created</th>
                <th>Event</th>
                <th>Status</th>
                <th className="right">Attempts</th>
                <th>Last error</th>
                <th>
                  <span className="visually-hidden">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {deliveries.map((d) => (
                <tr key={d.id}>
                  <td className="faint">{formatDate(d.createdAt)}</td>
                  <td className="mono">{d.type}</td>
                  <td>
                    <StateBadge state={d.status} />
                    {d.status === "pending" && d.nextAttemptAt && (
                      <div className="faint" style={{ fontSize: 12, marginTop: 3 }}>
                        Next try {formatDate(d.nextAttemptAt)}
                      </div>
                    )}
                    {d.status === "delivered" && d.deliveredAt && (
                      <div className="faint" style={{ fontSize: 12, marginTop: 3 }}>
                        {formatDate(d.deliveredAt)}
                      </div>
                    )}
                  </td>
                  <td className="right num">{d.attempts}</td>
                  <td className="debit" style={{ maxWidth: 260 }}>
                    {d.lastError}
                  </td>
                  <td>
                    {d.status !== "delivered" && (
                      <ActionButton action={retryWebhook.bind(null, d.id)} label="Send again" pending="Scheduling…" />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
