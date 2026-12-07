# Contributing to muxbook-frontend

This console signs nothing itself: it calls [muxbook-backend](https://github.com/muxbook/muxbook-backend), which holds the keys and the ledger. Changes here are reviewed for what they let an operator do, and for what they might show wrongly.

## Set up

- Node 22 or later and a running muxbook-backend
- Copy `.env.example` to `.env`: backend URL and API key, a console password and a session secret

```bash
npm install
npx next typegen          # generates the PageProps types
npm run dev               # http://localhost:3000
npm run typecheck && npm test && npm run build
```

Read the Next.js guides in `node_modules/next/dist/docs/` before changing routing or rendering: this version differs from older releases (`proxy.ts` replaces middleware, `params` and `searchParams` are Promises).

## Rules

- **The API key stays on the server.** Only `lib/api.ts` reads it, and it imports `server-only`. Never pass it to a client component.
- **Every action checks the session.** Server Actions call `requireSession` first; `proxy.ts` is not a security boundary on its own.
- **Money-moving forms carry an idempotency key**, created once per form instance, so a double click can't pay twice.
- **Amounts are base-unit strings.** Convert with `parseAmount` and `formatAmount`; never go through `Number`.
- **Pages and routes are covered by the proxy.** `test/proxy.test.ts` checks the matcher; a new public route needs an entry there on purpose.
- **Show what the chain says.** Don't invent balances or states the backend didn't return, and don't use placeholder data.
- **One theme everywhere.** Use the tokens in `app/globals.css`; new pages, error pages and loading states must match the rest in light and dark.

## Tests

Pure helpers in `lib/` get unit tests in `test/`. For UI changes, run the app against the backend and check the page in a browser at desktop and phone width.

## Commits and pull requests

One-line commit messages in the imperative. Keep pull requests focused and include a screenshot for visible changes.

## Security

Please don't open public issues for vulnerabilities. Use GitHub's private vulnerability reporting on this repo.
