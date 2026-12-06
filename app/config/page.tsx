import type { Metadata } from "next";

import { Addr, Amount, PageHead, Panel } from "@/components/ui";
import { api, getOverview, tokenMap } from "@/lib/api";
import { formatDate, formatDuration } from "@/lib/format";
import type { ChainConfig } from "@/lib/types";

export const metadata: Metadata = { title: "Account rules" };

const DAY = 86_400;

export default async function ConfigPage() {
  const [config, tokens, overview] = await Promise.all([api<ChainConfig>("/v1/config"), tokenMap(), getOverview()]);
  const admins = config.signers.filter((s) => s.role === "admin");
  const operators = config.signers.filter((s) => s.role === "operator");
  const nowSeconds = Math.floor(Date.now() / 1000);

  return (
    <>
      <PageHead
        eyebrow="Audit"
        title="Account rules"
        lede="What the omnibus contract itself enforces, read live from the chain. These rules hold even if this console or its keys are misused."
      />

      {config.paused && (
        <div className="notice error" style={{ marginBottom: 20 }}>
          Payouts are paused. Queued payouts and book transfers are also stopped until an admin unpauses the account.
        </div>
      )}

      <div className="grid grid-3">
        <div className="panel stat">
          <div className="stat-label">Outflows</div>
          <div className="stat-value">{config.paused ? "Paused" : "Running"}</div>
          <div className="stat-note">Any operator can pause; only admins can unpause</div>
        </div>
        <div className="panel stat">
          <div className="stat-label">Operator threshold</div>
          <div className="stat-value">
            {config.thresholds.operator} <span className="faint" style={{ fontSize: 18 }}>of {config.signers.length}</span>
          </div>
          <div className="stat-note">Signatures to pay out, queue, cancel or book</div>
        </div>
        <div className="panel stat">
          <div className="stat-label">Admin threshold</div>
          <div className="stat-value">
            {config.thresholds.admin} <span className="faint" style={{ fontSize: 18 }}>of {admins.length}</span>
          </div>
          <div className="stat-note">Admin signatures to change any rule</div>
        </div>
      </div>

      <section className="section">
        <h2 className="section-title">Token policies</h2>
        <div className="grid grid-2">
          {config.policies.map((p) => {
            const info = tokens.get(p.token);
            if (!p.policy) {
              return (
                <Panel key={p.token} title={info?.symbol ?? p.token}>
                  <p className="soft" style={{ margin: 0 }}>
                    No policy: this token can be received but not paid out until an admin sets one.
                  </p>
                </Panel>
              );
            }
            const windowActive = nowSeconds - Number(p.window.startedAt) < DAY;
            const spent = windowActive ? BigInt(p.window.spent) : 0n;
            const daily = BigInt(p.policy.dailyLimit);
            const pct = daily > 0n ? Number((spent * 1000n) / daily) / 10 : 0;
            return (
              <Panel key={p.token} title={info?.symbol ?? p.token}>
                <dl className="kv">
                  <dt>Largest payout</dt>
                  <dd>
                    <Amount value={p.policy.maxPerPayout} token={info} />
                  </dd>
                  <dt>Daily limit</dt>
                  <dd>
                    <Amount value={p.policy.dailyLimit} token={info} />
                  </dd>
                  <dt>Queue above</dt>
                  <dd>
                    <Amount value={p.policy.delayAbove} token={info} />
                  </dd>
                  <dt>Timelock</dt>
                  <dd>{formatDuration(Number(p.policy.delaySeconds))}</dd>
                </dl>
                <div style={{ marginTop: 16 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 6 }}>
                    <span className="soft">Spent in the current 24 h window</span>
                    <Amount value={spent} token={info} />
                  </div>
                  <div className="meter" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label="Daily limit used">
                    <span style={{ width: `${Math.min(100, pct)}%` }} />
                  </div>
                  <div className="faint" style={{ fontSize: 12, marginTop: 6 }}>
                    {windowActive
                      ? `${pct}% used · window opened ${formatDate(new Date(Number(p.window.startedAt) * 1000).toISOString())}`
                      : "No payouts in the last 24 hours"}
                  </div>
                </div>
              </Panel>
            );
          })}
        </div>
      </section>

      <section className="section">
        <h2 className="section-title">Signers</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Role</th>
                <th>Account</th>
                <th>Public key (as stored)</th>
              </tr>
            </thead>
            <tbody>
              {[...admins, ...operators].map((s) => (
                <tr key={s.publicKey}>
                  <td>
                    <span className={`badge plain ${s.role === "admin" ? "amber" : "blue"}`}>{s.role}</span>
                  </td>
                  <td>
                    <Addr address={s.account} network={overview.network} keep={6} />
                  </td>
                  <td className="mono faint" style={{ fontSize: 12 }}>
                    {s.publicKey.slice(0, 16)}…{s.publicKey.slice(-8)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="faint" style={{ fontSize: 13 }}>
          Rules change only through the backend&apos;s admin CLI, signed with admin keys that are never given to this
          console. Every change is emitted on chain and listed under Chain events.
        </p>
      </section>
    </>
  );
}
