import type { Metadata } from "next";
import Link from "next/link";

import { Empty, PageHead, Panel } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { subLabel } from "@/lib/format";
import type { Customer } from "@/lib/types";

export const metadata: Metadata = { title: "Address lookup" };

interface Lookup {
  belongsToOmnibus: boolean;
  subId: string | null;
  suspense: boolean;
  customer: Customer | null;
}

export default async function LookupPage(props: PageProps<"/lookup">) {
  const params = await props.searchParams;
  const address = typeof params.address === "string" ? params.address.trim() : "";

  let result: Lookup | null = null;
  let problem: string | null = null;
  if (address) {
    try {
      result = await api<Lookup>(`/v1/addresses/${encodeURIComponent(address)}`);
    } catch (error) {
      if (error instanceof ApiError && error.status === 400) problem = "That is not a Stellar address.";
      else throw error;
    }
  }

  return (
    <>
      <PageHead
        eyebrow="Books"
        title="Address lookup"
        lede="Paste a G…, M…, C… or W… address from a transaction or a support ticket to see whether it is one of your customers' deposit addresses."
      />
      <div className="toolbar">
        <form action="/lookup" role="search">
          <label htmlFor="address" className="visually-hidden">
            Stellar address
          </label>
          <input id="address" name="address" type="search" placeholder="W… or any Stellar address" defaultValue={address} required />
          <button type="submit" className="button secondary">
            Look up
          </button>
        </form>
      </div>

      {problem && <div className="notice error">{problem}</div>}
      {result && (
        <Panel title="Result">
          {!result.belongsToOmnibus ? (
            <Empty title="Not one of your deposit addresses">
              This address is not a sub-account of the omnibus account, so a payment to it would not be credited to a customer.
            </Empty>
          ) : result.suspense ? (
            <p style={{ margin: 0 }}>
              This is the omnibus account itself or sub-account 0. Payments here land in <Link href="/suspense">suspense</Link> until they
              are assigned to a customer.
            </p>
          ) : result.customer ? (
            <p style={{ margin: 0 }}>
              Deposit address of{" "}
              <Link href={`/customers/${result.customer.subId}`}>
                {result.customer.label ?? `customer ${subLabel(result.customer.subId)}`} ({subLabel(result.customer.subId)})
              </Link>
              .
            </p>
          ) : (
            <p style={{ margin: 0 }}>
              Sub-account {subLabel(result.subId ?? "0")} of the omnibus account, with no registered customer. Funds sent here are still
              credited to that sub-account.
            </p>
          )}
        </Panel>
      )}
    </>
  );
}
