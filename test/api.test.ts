import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// `server-only` throws outside a server build; the tests run in plain Node.
vi.mock("server-only", () => ({}));

import { api, ApiError, apiText } from "../lib/api";

const original = { ...process.env };
const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  process.env.MUXBOOK_API_URL = "http://backend.test:4000/";
  process.env.MUXBOOK_API_KEY = "key-123456789012345";
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockReset();
});
afterEach(() => {
  process.env = { ...original };
  vi.unstubAllGlobals();
});

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

describe("api", () => {
  it("keeps how long the backend asked us to wait after a 429", async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ error: { code: "too_many_attempts", message: "slow down" } }), {
        status: 429,
        headers: { "retry-after": "120" },
      }),
    );
    await expect(api("/v1/overview")).rejects.toMatchObject({ status: 429, code: "too_many_attempts", retryAfter: 120 });
  });

  it("has no retryAfter when the header is missing or not a number", async () => {
    fetchMock.mockResolvedValueOnce(json({ error: { code: "x", message: "m" } }, 500));
    await expect(api("/v1/overview")).rejects.toMatchObject({ retryAfter: null });
    fetchMock.mockResolvedValueOnce(new Response("{}", { status: 429, headers: { "retry-after": "soon" } }));
    await expect(api("/v1/overview")).rejects.toMatchObject({ retryAfter: null });
  });

  it("sends the key as a bearer token to the configured URL, without a double slash", async () => {
    fetchMock.mockResolvedValue(json({ ok: true }));
    expect(await api("/v1/overview")).toEqual({ ok: true });
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("http://backend.test:4000/v1/overview");
    expect((init!.headers as Record<string, string>).authorization).toBe("Bearer key-123456789012345");
    expect(init!.cache).toBe("no-store");
    expect(init!.method).toBe("GET");
  });

  it("posts a JSON body with the idempotency key header", async () => {
    fetchMock.mockResolvedValue(json({ id: "p1" }, 201));
    await api("/v1/payouts", { method: "POST", body: { amount: "5" }, idempotencyKey: "k-1" });
    const [, init] = fetchMock.mock.calls[0]!;
    const headers = init!.headers as Record<string, string>;
    expect(init!.method).toBe("POST");
    expect(init!.body).toBe('{"amount":"5"}');
    expect(headers["content-type"]).toBe("application/json");
    expect(headers["idempotency-key"]).toBe("k-1");
  });

  it("turns a backend error into an ApiError with its status and code", async () => {
    fetchMock.mockResolvedValue(json({ error: { code: "insufficient_balance", message: "sub-account 1 has 0 available" } }, 422));
    await expect(api("/v1/payouts")).rejects.toMatchObject({ name: "Error", status: 422, code: "insufficient_balance", message: "sub-account 1 has 0 available" });
  });

  it("falls back to the HTTP status when the error has no body", async () => {
    fetchMock.mockResolvedValue(new Response("", { status: 502 }));
    const error = (await api("/v1/overview").catch((e: unknown) => e)) as Error;
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 502, code: "error", message: "HTTP 502" });
  });

  it("explains an unreachable backend without leaking the key", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));
    const error = (await api("/v1/overview").catch((e: unknown) => e)) as Error;
    expect(error).toMatchObject({ status: 503, code: "unreachable" });
    expect(error.message).toContain("backend.test:4000");
    expect(error.message).not.toContain("key-123456789012345");
  });

  it("refuses to run without configuration", async () => {
    delete process.env.MUXBOOK_API_KEY;
    await expect(api("/v1/overview")).rejects.toMatchObject({ code: "not_configured" });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("apiText", () => {
  it("returns the body and the headers needed to pass a download on", async () => {
    fetchMock.mockResolvedValue(
      new Response("a,b\r\n1,2\r\n", { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": 'attachment; filename="x.csv"' } }),
    );
    expect(await apiText("/v1/customers/1/entries.csv")).toEqual({
      text: "a,b\r\n1,2\r\n",
      contentType: "text/csv; charset=utf-8",
      disposition: 'attachment; filename="x.csv"',
    });
  });

  it("reads the JSON error of a failed download", async () => {
    fetchMock.mockResolvedValue(json({ error: { code: "not_found", message: "customer 9 not found" } }, 404));
    await expect(apiText("/v1/customers/9/entries.csv")).rejects.toMatchObject({ status: 404, code: "not_found", message: "customer 9 not found" });
  });

  it("copes with a failure that is not JSON", async () => {
    fetchMock.mockResolvedValue(new Response("Bad gateway", { status: 502 }));
    await expect(apiText("/x")).rejects.toMatchObject({ status: 502, message: "HTTP 502" });
  });
});
