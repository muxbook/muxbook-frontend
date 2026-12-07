import Link from "next/link";
import type { ReactNode } from "react";

import { logout } from "@/app/actions";
import { getFailedWebhookCount, getOverview } from "@/lib/api";
import { explorer, formatLedger, shortAddress } from "@/lib/format";
import type { Overview } from "@/lib/types";

import { CopyButton, NavLink } from "./client";
import { BrandMark } from "./ui";

/** Sidebar, top bar, and the page. Used by every signed-in page, including 404. */
export async function Shell({ children }: { children: ReactNode }) {
  let overview: Overview | null = null;
  try {
    overview = await getOverview();
  } catch {
    overview = null;
  }
  const failedWebhooks = overview ? await getFailedWebhookCount() : 0;
  const lag = overview?.indexer.lagLedgers;
  const indexerTone = !overview ? "red" : overview.indexer.lastError ? "red" : lag !== null && lag !== undefined && lag <= 5 ? "green" : "amber";
  const indexerText = !overview
    ? "Backend unreachable"
    : overview.indexer.lastError
      ? "Indexer error"
      : lag === null || lag === undefined
        ? "Indexer starting"
        : lag <= 5
          ? `Indexed to ${formatLedger(overview.indexer.lastLedger)}`
          : `${lag} ledgers behind`;

  return (
    <div className="shell">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <aside className="sidebar">
        <Link href="/" className="brand" aria-label="Muxbook overview">
          <BrandMark />
          <span>
            <span className="brand-name">muxbook</span>
            <span className="brand-sub">Operations</span>
          </span>
        </Link>
        <nav className="nav" aria-label="Main">
          <div className="nav-group">
            <span className="nav-label">Books</span>
            <NavLink href="/">Overview</NavLink>
            <NavLink href="/customers" count={overview?.customers}>
              Customers
            </NavLink>
            <NavLink href="/suspense">Suspense</NavLink>
            <NavLink href="/lookup">Address lookup</NavLink>
          </div>
          <div className="nav-group">
            <span className="nav-label">Money out</span>
            <NavLink href="/payouts">Payouts</NavLink>
            <NavLink href="/book-transfers">Book transfers</NavLink>
          </div>
          <div className="nav-group">
            <span className="nav-label">Audit</span>
            <NavLink href="/events">Chain events</NavLink>
            <NavLink href="/reconciliations">Reconciliation</NavLink>
            <NavLink href="/webhooks" count={failedWebhooks > 0 ? `${failedWebhooks >= 100 ? "99+" : failedWebhooks} failed` : undefined}>
              Webhooks
            </NavLink>
            <NavLink href="/config">Account rules</NavLink>
          </div>
        </nav>
        <div className="sidebar-foot">
          <span className="faint-note">Every balance here is rebuilt from public Stellar events.</span>
          <form action={logout}>
            <button type="submit" className="link-button">
              Sign out
            </button>
          </form>
        </div>
      </aside>
      <div className="main">
        <div className="topbar">
          {overview && (
            <>
              <span className={`badge ${overview.network === "mainnet" ? "red" : "blue"} plain`}>{overview.network}</span>
              <span className="topbar-account">
                <span className="faint">Omnibus</span>
                <a className="mono" href={explorer(overview.network, "contract", overview.omnibus)} target="_blank" rel="noreferrer" title={overview.omnibus}>
                  {shortAddress(overview.omnibus, 6)}
                </a>
                <CopyButton value={overview.omnibus} label="Copy contract id" />
              </span>
            </>
          )}
          <span className="topbar-spacer" />
          <span className={`badge ${indexerTone}`}>{indexerText}</span>
        </div>
        <main className="content" id="main" tabIndex={-1}>
          {children}
        </main>
      </div>
    </div>
  );
}
