"use server";

import { revalidatePath } from "next/cache";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";

import { api, ApiError, tokenMap } from "@/lib/api";
import { formatAmount, parseAmount } from "@/lib/format";
import { createThrottle } from "@/lib/throttle";
import { createSessionToken, passwordMatches, SESSION_COOKIE, SESSION_SECONDS, sessionConfigured, verifySessionToken } from "@/lib/session";
import type { BookTransfer, Customer, Payout } from "@/lib/types";

export interface ActionState {
  ok: boolean;
  message: string;
}

const field = (form: FormData, name: string) => String(form.get(name) ?? "").trim();

async function requireSession(): Promise<void> {
  const store = await cookies();
  if (!verifySessionToken(store.get(SESSION_COOKIE)?.value)) redirect("/login");
}

/** Runs `fn`, turning backend and validation errors into a form message. */
async function attempt(fn: () => Promise<ActionState>): Promise<ActionState> {
  try {
    return await fn();
  } catch (error) {
    if (error instanceof ApiError) return { ok: false, message: error.message };
    if (error instanceof Error && !("digest" in error)) return { ok: false, message: error.message };
    throw error; // redirect() and notFound() signal through thrown errors
  }
}

async function amountFor(token: string, input: string): Promise<{ amount: bigint; label: string }> {
  const tokens = await tokenMap();
  const info = tokens.get(token);
  if (!info) throw new Error("Choose a watched token");
  const amount = parseAmount(input, info.decimals);
  return { amount, label: `${formatAmount(amount, info.decimals)} ${info.symbol}` };
}

// ---------- sign-in ----------

/** Five wrong passwords per client, fifty overall, per 15 minutes. */
const signInThrottle = createThrottle({ perClient: 5, overall: 50, windowMs: 15 * 60 * 1000 });

async function clientAddress(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
}

export async function login(_state: ActionState, form: FormData): Promise<ActionState> {
  if (!sessionConfigured()) {
    return { ok: false, message: "Sign-in is not configured: set CONSOLE_PASSWORD and CONSOLE_SESSION_SECRET (32+ characters)." };
  }
  const client = await clientAddress();
  const blocked = signInThrottle.blockedFor(client);
  if (blocked > 0) {
    return { ok: false, message: `Too many wrong passwords. Try again in ${Math.ceil(blocked / 60)} min.` };
  }
  if (!passwordMatches(String(form.get("password") ?? ""))) {
    signInThrottle.fail(client);
    return { ok: false, message: "That password is not right." };
  }
  signInThrottle.succeed(client);
  const store = await cookies();
  store.set(SESSION_COOKIE, createSessionToken(), {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_SECONDS,
  });
  const next = field(form, "next");
  redirect(next.startsWith("/") && !next.startsWith("//") ? next : "/");
}

export async function logout(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
  redirect("/login");
}

// ---------- customers ----------

export async function createCustomer(_state: ActionState, form: FormData): Promise<ActionState> {
  await requireSession();
  const out: { customer?: Customer } = {};
  const result = await attempt(async () => {
    const label = field(form, "label");
    const externalRef = field(form, "externalRef");
    out.customer = await api<Customer>("/v1/customers", {
      method: "POST",
      body: { label: label || undefined, externalRef: externalRef || undefined },
    });
    return { ok: true, message: "Customer registered" };
  });
  if (!out.customer) return result;
  revalidatePath("/customers");
  // Outside `attempt`: redirect() works by throwing.
  redirect(`/customers/${out.customer.subId}`);
}

// ---------- payouts ----------

export async function createPayout(_state: ActionState, form: FormData): Promise<ActionState> {
  await requireSession();
  const result = await attempt(async () => {
    const subId = field(form, "subId");
    const token = field(form, "token");
    const destination = field(form, "destination");
    if (!/^\d+$/.test(subId)) throw new Error("Enter the sub-account number to pay from");
    if (!destination) throw new Error("Enter a destination address");
    const { amount, label } = await amountFor(token, field(form, "amount"));
    const payout = await api<Payout>("/v1/payouts", {
      method: "POST",
      idempotencyKey: field(form, "idempotencyKey"),
      body: { subId, token, destination, amount: amount.toString(), queue: form.get("queue") === "on" },
    });
    if (payout.state === "failed") return { ok: false, message: payout.error ?? "The payout failed" };
    const what = payout.mode === "queued" ? "queued behind the timelock" : "submitted";
    return { ok: true, message: `${label} ${what}. It settles when the chain event arrives.` };
  });
  revalidatePath("/payouts");
  revalidatePath(`/customers/${field(form, "subId")}`);
  return result;
}

export async function cancelPayout(id: string, _state: ActionState, _form: FormData): Promise<ActionState> {
  await requireSession();
  const result = await attempt(async () => {
    await api<Payout>(`/v1/payouts/${encodeURIComponent(id)}/cancel`, { method: "POST" });
    return { ok: true, message: "Cancellation submitted" };
  });
  revalidatePath("/payouts");
  return result;
}

export async function executePayout(id: string, _state: ActionState, _form: FormData): Promise<ActionState> {
  await requireSession();
  const result = await attempt(async () => {
    await api<Payout>(`/v1/payouts/${encodeURIComponent(id)}/execute`, { method: "POST" });
    return { ok: true, message: "Execution submitted" };
  });
  revalidatePath("/payouts");
  return result;
}

// ---------- book transfers ----------

export async function createBookTransfer(_state: ActionState, form: FormData): Promise<ActionState> {
  await requireSession();
  const result = await attempt(async () => {
    const fromSub = field(form, "fromSub");
    const toSub = field(form, "toSub");
    const token = field(form, "token");
    if (!/^\d+$/.test(fromSub) || !/^\d+$/.test(toSub)) throw new Error("Sub-account numbers are whole numbers");
    const { amount, label } = await amountFor(token, field(form, "amount"));
    const transfer = await api<BookTransfer>("/v1/book-transfers", {
      method: "POST",
      idempotencyKey: field(form, "idempotencyKey"),
      body: { fromSub, toSub, token, amount: amount.toString() },
    });
    if (transfer.state === "failed") return { ok: false, message: transfer.error ?? "The transfer failed" };
    const from = fromSub === "0" ? "suspense" : `#${fromSub}`;
    return { ok: true, message: `${label} moved from ${from} to #${toSub}.` };
  });
  revalidatePath("/book-transfers");
  revalidatePath("/suspense");
  return result;
}

// ---------- reconciliation ----------

export async function runReconciliation(_state: ActionState, _form: FormData): Promise<ActionState> {
  await requireSession();
  const result = await attempt(async () => {
    const { reconciliations } = await api<{ reconciliations: { status: string }[] }>("/v1/reconciliations/run", {
      method: "POST",
    });
    const statuses = reconciliations.map((r) => r.status.replace("_", " ")).join(", ");
    return { ok: reconciliations.every((r) => r.status === "matched"), message: `Reconciled: ${statuses}` };
  });
  revalidatePath("/reconciliations");
  revalidatePath("/");
  return result;
}

// ---------- webhooks ----------

export async function retryWebhook(id: string, _state: ActionState, _form: FormData): Promise<ActionState> {
  await requireSession();
  const result = await attempt(async () => {
    await api(`/v1/webhooks/${encodeURIComponent(id)}/retry`, { method: "POST" });
    return { ok: true, message: "Scheduled for another attempt" };
  });
  revalidatePath("/webhooks");
  return result;
}
