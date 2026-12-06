"use client";

import { useActionState, useEffect, useRef, useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";

import type { ActionState } from "@/app/actions";
import type { TokenInfo } from "@/lib/types";

type Action = (state: ActionState, form: FormData) => Promise<ActionState>;

const initial: ActionState = { ok: false, message: "" };

function Submit({ children, pending: pendingLabel, className = "button" }: { children: ReactNode; pending: string; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={pending}>
      {pending ? pendingLabel : children}
    </button>
  );
}

function Notice({ state }: { state: ActionState }) {
  if (!state.message) return null;
  return (
    <div className={`notice ${state.ok ? "ok" : "error"}`} role={state.ok ? "status" : "alert"}>
      {state.message}
    </div>
  );
}

/**
 * A fresh idempotency key for each form instance. A double click or a
 * retry after a network error resends the same key, so the backend returns
 * the first request instead of paying twice. After a successful submission
 * the key changes, so the next payout is a new one.
 */
function useIdempotencyKey(state: ActionState): string {
  const [key, setKey] = useState(() => crypto.randomUUID());
  const last = useRef(state);
  useEffect(() => {
    if (state !== last.current && state.ok) setKey(crypto.randomUUID());
    last.current = state;
  }, [state]);
  return key;
}

function TokenSelect({ tokens }: { tokens: TokenInfo[] }) {
  if (tokens.length === 1) {
    const only = tokens[0]!;
    return (
      <div className="field">
        <span className="label">Token</span>
        <input type="hidden" name="token" value={only.token} />
        <input type="text" value={only.symbol} readOnly aria-label="Token" />
      </div>
    );
  }
  return (
    <div className="field">
      <label htmlFor="token">Token</label>
      <select id="token" name="token" defaultValue={tokens[0]?.token}>
        {tokens.map((t) => (
          <option key={t.token} value={t.token}>
            {t.symbol}
          </option>
        ))}
      </select>
    </div>
  );
}

export function LoginForm({ action, next }: { action: Action; next: string }) {
  const [state, formAction] = useActionState(action, initial);
  return (
    <form action={formAction} className="form">
      <input type="hidden" name="next" value={next} />
      <div className="field">
        <label htmlFor="password">Console password</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required autoFocus />
      </div>
      <Notice state={state} />
      <Submit pending="Signing in…">Sign in</Submit>
    </form>
  );
}

export function CustomerForm({ action }: { action: Action }) {
  const [state, formAction] = useActionState(action, initial);
  return (
    <form action={formAction} className="form">
      <div className="form-row">
        <div className="field">
          <label htmlFor="label">Name or label</label>
          <input id="label" name="label" type="text" maxLength={200} placeholder="e.g. a customer's name" />
        </div>
        <div className="field">
          <label htmlFor="externalRef">Your reference</label>
          <input id="externalRef" name="externalRef" type="text" maxLength={200} placeholder="Your system's user id" />
        </div>
      </div>
      <Notice state={state} />
      <div>
        <Submit pending="Registering…">Register and issue address</Submit>
      </div>
    </form>
  );
}

export function PayoutForm({ action, tokens, subId }: { action: Action; tokens: TokenInfo[]; subId?: string }) {
  const [state, formAction] = useActionState(action, initial);
  const key = useIdempotencyKey(state);
  return (
    <form action={formAction} className="form">
      <input type="hidden" name="idempotencyKey" value={key} />
      <div className="form-row">
        {subId === undefined ? (
          <div className="field">
            <label htmlFor="subId">From sub-account</label>
            <input id="subId" name="subId" type="text" inputMode="numeric" className="mono-input" placeholder="42" required />
          </div>
        ) : (
          <input type="hidden" name="subId" value={subId} />
        )}
        <TokenSelect tokens={tokens} />
        <div className="field">
          <label htmlFor="amount">Amount</label>
          <input id="amount" name="amount" type="text" inputMode="decimal" className="mono-input" placeholder="0.00" required />
        </div>
      </div>
      <div className="field">
        <label htmlFor="destination">Destination</label>
        <input
          id="destination"
          name="destination"
          type="text"
          className="mono-input"
          placeholder="G…, M…, C… or W… address"
          autoComplete="off"
          spellCheck={false}
          required
        />
      </div>
      <label className="check">
        <input type="checkbox" name="queue" />
        <span>Queue behind the timelock even if the amount is under the threshold</span>
      </label>
      <Notice state={state} />
      <div>
        <Submit pending="Signing and submitting…">Send payout</Submit>
      </div>
    </form>
  );
}

export function BookTransferForm({
  action,
  tokens,
  fromSub,
  toSub,
  amount,
  compact = false,
}: {
  action: Action;
  tokens: TokenInfo[];
  fromSub?: string;
  toSub?: string;
  amount?: string;
  compact?: boolean;
}) {
  const [state, formAction] = useActionState(action, initial);
  const key = useIdempotencyKey(state);
  return (
    <form action={formAction} className="form">
      <input type="hidden" name="idempotencyKey" value={key} />
      <div className="form-row">
        {fromSub === undefined ? (
          <div className="field">
            <label htmlFor="fromSub">From sub-account</label>
            <input id="fromSub" name="fromSub" type="text" inputMode="numeric" className="mono-input" placeholder="0 for suspense" required />
          </div>
        ) : (
          <input type="hidden" name="fromSub" value={fromSub} />
        )}
        <div className="field">
          <label htmlFor={`toSub-${key}`}>To customer</label>
          <input
            id={`toSub-${key}`}
            name="toSub"
            type="text"
            inputMode="numeric"
            className="mono-input"
            placeholder="Sub-account no."
            defaultValue={toSub}
            required
          />
        </div>
        {!compact && <TokenSelect tokens={tokens} />}
        {compact && <input type="hidden" name="token" value={tokens[0]?.token ?? ""} />}
        <div className="field">
          <label htmlFor={`amount-${key}`}>Amount</label>
          <input
            id={`amount-${key}`}
            name="amount"
            type="text"
            inputMode="decimal"
            className="mono-input"
            defaultValue={amount}
            required
          />
        </div>
      </div>
      <Notice state={state} />
      <div>
        <Submit pending="Recording…" className={compact ? "button small" : "button"}>
          {compact ? "Assign" : "Record transfer"}
        </Submit>
      </div>
    </form>
  );
}

/** A one-button form (cancel, execute, reconcile) with its result shown inline. */
export function ActionButton({
  action,
  label,
  pending,
  variant = "secondary",
  confirm,
}: {
  action: Action;
  label: string;
  pending: string;
  variant?: "secondary" | "danger" | "primary";
  confirm?: string;
}) {
  const [state, formAction] = useActionState(action, initial);
  const className = `button small ${variant === "primary" ? "" : variant}`.trim();
  return (
    <form
      action={formAction}
      className="inline-actions"
      onSubmit={(event) => {
        if (confirm && !window.confirm(confirm)) event.preventDefault();
      }}
    >
      <Submit pending={pending} className={className}>
        {label}
      </Submit>
      {state.message && (
        <span className={`inline-message ${state.ok ? "credit" : "debit"}`} role="status">
          {state.message}
        </span>
      )}
    </form>
  );
}
