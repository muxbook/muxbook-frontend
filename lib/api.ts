import "server-only";

import { cache } from "react";

import type { Overview, TokenInfo, WebhookDelivery } from "./types";

/**
 * Talks to muxbook-backend from the server. The API key lives only in the
 * server environment; nothing here runs in the browser.
 */

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    /** Seconds the backend asked us to wait (a 429's Retry-After), if it said. */
    readonly retryAfter: number | null = null,
  ) {
    super(message);
  }
}

/** Builds the error for a non-2xx response from its body, which may not be JSON. */
function failure(response: Response, text: string): ApiError {
  let error: { code?: string; message?: string } | undefined;
  try {
    error = (JSON.parse(text) as { error?: { code?: string; message?: string } } | null)?.error;
  } catch {
    // not JSON; fall back to the generic message
  }
  const wait = Number(response.headers.get("retry-after"));
  const retryAfter = Number.isFinite(wait) && wait > 0 ? wait : null;
  return new ApiError(response.status, error?.code ?? "error", error?.message ?? `HTTP ${response.status}`, retryAfter);
}

function config(): { url: string; key: string } {
  const url = process.env.MUXBOOK_API_URL;
  const key = process.env.MUXBOOK_API_KEY;
  if (!url || !key) throw new ApiError(500, "not_configured", "MUXBOOK_API_URL and MUXBOOK_API_KEY must be set");
  return { url: url.replace(/\/$/, ""), key };
}

export async function api<T>(path: string, init: { method?: string; body?: unknown; idempotencyKey?: string } = {}): Promise<T> {
  const { url, key } = config();
  const headers: Record<string, string> = { authorization: `Bearer ${key}` };
  if (init.body !== undefined) headers["content-type"] = "application/json";
  if (init.idempotencyKey) headers["idempotency-key"] = init.idempotencyKey;

  let response: Response;
  try {
    response = await fetch(`${url}${path}`, {
      method: init.method ?? "GET",
      headers,
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      cache: "no-store",
    });
  } catch {
    throw new ApiError(503, "unreachable", `The Muxbook backend at ${url} is not answering.`);
  }
  const text = await response.text();
  if (!response.ok) throw failure(response, text);
  return (text ? JSON.parse(text) : null) as T;
}

/** Fetched once per request, shared by the layout and pages. */
export const getOverview = cache(() => api<Overview>("/v1/overview"));

export const getTokens = cache(async () => {
  const { tokens } = await api<{ tokens: TokenInfo[] }>("/v1/tokens");
  return tokens;
});

/** Notifications that used every attempt; zero when none (or when the backend can't say). */
export const getFailedWebhookCount = cache(async (): Promise<number> => {
  try {
    const { deliveries } = await api<{ deliveries: WebhookDelivery[] }>("/v1/webhooks?status=failed&limit=100");
    return deliveries.length;
  } catch {
    return 0;
  }
});

/** Token metadata by contract id. */
export async function tokenMap(): Promise<Map<string, TokenInfo>> {
  return new Map((await getTokens()).map((t) => [t.token, t]));
}

/** Fetches a non-JSON body (a CSV export) from the backend. */
export async function apiText(path: string): Promise<{ text: string; contentType: string; disposition: string | null }> {
  const { url, key } = config();
  let response: Response;
  try {
    response = await fetch(`${url}${path}`, { headers: { authorization: `Bearer ${key}` }, cache: "no-store" });
  } catch {
    throw new ApiError(503, "unreachable", `The Muxbook backend at ${url} is not answering.`);
  }
  const text = await response.text();
  if (!response.ok) throw failure(response, text);
  return {
    text,
    contentType: response.headers.get("content-type") ?? "text/csv; charset=utf-8",
    disposition: response.headers.get("content-disposition"),
  };
}
