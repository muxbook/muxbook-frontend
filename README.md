# muxbook-frontend

The operations console for a **Muxbook** omnibus account: one Stellar smart account that holds funds for many customers, each paid at their own `W…` address ([CAP-84](https://github.com/stellar/stellar-protocol/blob/master/core/cap-0084.md)).

Operations staff use it to issue deposit addresses, follow each customer's balance, send and cancel payouts, assign unattributed deposits, and check that the books match the chain.

| Repo | What it is |
|---|---|
| [muxbook-contracts](https://github.com/muxbook/muxbook-contracts) | The omnibus smart account |
| [muxbook-backend](https://github.com/muxbook/muxbook-backend) | Indexer, double-entry ledger, reconciliation, REST API, webhooks, payout signer |
| **muxbook-frontend** (this repo) | Operations console |

![Overview: the ledger proof and reconciliation stamp](docs/overview-light.png)

## Pages

| Page | What it shows |
|---|---|
| **Overview** | What the account holds on chain against what it owes customers, suspense and the payout queue; the latest reconciliation; indexer progress; recent chain activity |
| **Customers** | Search, register (issues the `W…` address), balances per token |
| **Customer** | Deposit address with copy, balance / in flight / available, full account history with transactions (downloadable as CSV), payouts with their queue, send and cancel transactions, and a payout form |
| **Address lookup** | Paste any `G…`, `M…`, `C…` or `W…` address to see whether it is a customer's deposit address |
| **Suspense** | Deposits that arrived at the plain `C…` address, each with an assign form; funded sub-accounts nobody was issued |
| **Payouts** | Every payout request and its chain state; cancel or execute queued payouts; new payout |
| **Book transfers** | Moves between sub-accounts, recorded on chain as events |
| **Chain events** | The indexed record the ledger is built from, filterable by kind |
| **Reconciliation** | Token balance against ledger balance, read at the same ledger; run one on demand |
| **Webhooks** | Notification deliveries with attempts and last error; send an abandoned one again |
| **Account rules** | Live from the contract: pause state, thresholds, signers, per-token limits and today's spend |

Light and dark themes follow the system setting. The layout works down to phone width.

<img src="docs/rules-dark.png" alt="Account rules in the dark theme" width="720"> <img src="docs/overview-mobile.png" alt="Overview at phone width" width="220">

## Security model

- **The backend API key never reaches the browser.** Pages are React Server Components and mutations are Server Actions; both call `muxbook-backend` from the server (`lib/api.ts` is `server-only`).
- **Sign-in.** One console password (`CONSOLE_PASSWORD`). The session is an HttpOnly, SameSite=Strict cookie holding an expiry and its HMAC-SHA256 under `CONSOLE_SESSION_SECRET`, valid for 12 hours. `proxy.ts` turns away requests without a valid session, and every Server Action checks the session again.
- **No open redirect.** After signing in you return to the page you asked for, but only if the `next` value is a plain path on this site (`safeNext` in `lib/params.ts`); `//host`, `/\\host`, control characters and the sign-in page itself fall back to the overview.
- **Guessing is throttled.** Five wrong passwords lock a client out for 15 minutes, and fifty wrong passwords across all clients lock everyone out for the same time. The count is kept in memory (it resets on restart) and the client is read from `X-Forwarded-For`, so run the console behind a proxy you control.
- **The backend throttles too.** After ten wrong API keys from one address in 15 minutes the backend answers `429` with `Retry-After`. A correctly configured console never sends a wrong key, so a 429 here means `MUXBOOK_API_KEY` is wrong; `ApiError.retryAfter` carries the wait.
- **No admin powers.** The console can pay out, queue, cancel and record book transfers, all within the limits the contract enforces. Signer, threshold, policy and unpause changes need the admin keys, which stay with the backend's admin CLI.
- **Idempotent payouts.** Each payout form carries a fresh idempotency key. A double click or a retry sends the same key, and the backend returns the first request instead of paying twice.

Run it on a private network next to the backend. For more than one operator, put it behind your SSO proxy.

## Run it

Requires Node 22+ and a running [muxbook-backend](https://github.com/muxbook/muxbook-backend).

```bash
npm install
cp .env.example .env    # backend URL and API key, console password, session secret
npm run dev             # http://localhost:3000
```

| Variable | |
|---|---|
| `MUXBOOK_API_URL` | Backend base URL, e.g. `http://127.0.0.1:4000` |
| `MUXBOOK_API_KEY` | The backend's `API_KEY` |
| `CONSOLE_PASSWORD` | Password for the sign-in page |
| `CONSOLE_SESSION_SECRET` | 32+ random characters (`openssl rand -hex 32`) |

Production: `npm run build && npm start`.

Built with Next.js 16 (App Router, Server Actions, `proxy.ts`) and plain CSS; no UI framework.

## License

[Apache-2.0](LICENSE)
