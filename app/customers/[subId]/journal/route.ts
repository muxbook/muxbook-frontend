import { cookies } from "next/headers";

import { apiText, ApiError } from "@/lib/api";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/session";

/**
 * Streams a customer's journal as CSV. The browser never sees the backend's
 * API key: this route checks the session, then fetches on the server.
 */
export async function GET(_request: Request, ctx: RouteContext<"/customers/[subId]/journal">) {
  const store = await cookies();
  if (!verifySessionToken(store.get(SESSION_COOKIE)?.value)) {
    return new Response("Sign in first", { status: 401 });
  }
  const { subId } = await ctx.params;
  if (!/^\d{1,20}$/.test(subId) || subId === "0") return new Response("No such customer", { status: 404 });

  try {
    const csv = await apiText(`/v1/customers/${subId}/entries.csv`);
    return new Response(csv.text, {
      headers: {
        "content-type": csv.contentType,
        "content-disposition": csv.disposition ?? `attachment; filename="customer-${subId}-journal.csv"`,
        "cache-control": "no-store",
      },
    });
  } catch (error) {
    if (error instanceof ApiError) return new Response(error.message, { status: error.status === 404 ? 404 : 502 });
    throw error;
  }
}
