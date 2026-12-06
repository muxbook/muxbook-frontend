import type { Metadata } from "next";
import Link from "next/link";

import { createCustomer } from "@/app/actions";
import { CustomerForm } from "@/components/forms";
import { Addr, Amount, Empty, PageHead, Panel } from "@/components/ui";
import { api, getOverview, tokenMap } from "@/lib/api";
import { formatDate } from "@/lib/format";
import type { Balance, Customer } from "@/lib/types";

export const metadata: Metadata = { title: "Customers" };

const PAGE = 25;

export default async function CustomersPage(props: PageProps<"/customers">) {
  const params = await props.searchParams;
  const q = typeof params.q === "string" ? params.q.trim() : "";
  const offset = Math.max(0, Number(typeof params.offset === "string" ? params.offset : 0) || 0);

  const query = new URLSearchParams({ limit: String(PAGE), offset: String(offset) });
  if (q) query.set("q", q);
  const [{ customers, total }, tokens, overview] = await Promise.all([
    api<{ customers: (Customer & { balances: Balance[] })[]; total: number }>(`/v1/customers?${query}`),
    tokenMap(),
    getOverview(),
  ]);
  const tokenList = [...tokens.values()];
  const pageLink = (o: number) => `/customers?${new URLSearchParams({ ...(q ? { q } : {}), offset: String(o) })}`;

  return (
    <>
      <PageHead
        eyebrow="Books"
        title="Customers"
        lede="Each customer is a sub-account of the omnibus account with its own W… deposit address. Anyone can pay that address from any Stellar wallet; no memo is needed."
      />

      <div className="grid grid-main">
        <div>
          <div className="toolbar">
            <form action="/customers" role="search">
              <label htmlFor="q" className="visually-hidden">
                Search customers
              </label>
              <input id="q" name="q" type="search" placeholder="Name, reference or sub-account no." defaultValue={q} />
              <button type="submit" className="button secondary">
                Search
              </button>
            </form>
            {q && (
              <Link href="/customers" className="soft">
                Clear
              </Link>
            )}
          </div>

          {customers.length === 0 ? (
            <Panel>
              <Empty title={q ? "No customer matches" : "No customers yet"}>
                {q ? "Try a sub-account number or part of a name." : "Register the first one to issue a deposit address."}
              </Empty>
            </Panel>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>No.</th>
                    <th>Customer</th>
                    <th>Deposit address</th>
                    {tokenList.map((t) => (
                      <th key={t.token} className="right">
                        {t.symbol}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {customers.map((c) => (
                    <tr key={c.subId}>
                      <td className="num">
                        <Link href={`/customers/${c.subId}`}>#{c.subId}</Link>
                      </td>
                      <td>
                        <Link href={`/customers/${c.subId}`} style={{ fontWeight: 500 }}>
                          {c.label ?? <span className="faint">Unnamed</span>}
                        </Link>
                        <div className="faint" style={{ fontSize: 12.5 }}>
                          {c.externalRef ? <span className="mono">{c.externalRef}</span> : "No reference"} · {formatDate(c.createdAt)}
                        </div>
                      </td>
                      <td>
                        <Addr address={c.depositAddress} network={overview.network} keep={5} />
                      </td>
                      {tokenList.map((t) => (
                        <td key={t.token} className="right">
                          <Amount value={c.balances.find((b) => b.token === t.token)?.balance ?? "0"} token={t} symbol={false} />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="pager">
            <span>
              {total === 0 ? "0" : `${offset + 1}–${Math.min(offset + PAGE, total)}`} of {total.toLocaleString("en-US")}
            </span>
            <span className="inline-actions">
              {offset > 0 && (
                <Link className="button secondary small" href={pageLink(Math.max(0, offset - PAGE))}>
                  Newer
                </Link>
              )}
              {offset + PAGE < total && (
                <Link className="button secondary small" href={pageLink(offset + PAGE)}>
                  Older
                </Link>
              )}
            </span>
          </div>
        </div>

        <Panel title="Register a customer">
          <p className="soft" style={{ marginTop: 0, fontSize: 14 }}>
            Muxbook assigns the next free sub-account number and derives the W… address from it. Numbers that already
            received funds are skipped.
          </p>
          <CustomerForm action={createCustomer} />
        </Panel>
      </div>
    </>
  );
}
