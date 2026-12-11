/**
 * Reading query-string values from the address bar. People edit URLs and old
 * links go stale, so every reader here falls back to a safe default instead of
 * passing odd input on to the backend, where it would become an error page.
 */

type Param = string | string[] | null | undefined;

/** A page offset: a whole number from 0 up to a sane ceiling, otherwise 0. */
export function parseOffset(value: Param, max = 1_000_000): number {
  if (typeof value !== "string" || !/^\d{1,9}$/.test(value)) return 0;
  const offset = Number(value);
  return offset <= max ? offset : 0;
}

/** An unsigned whole number kept as text (ids can exceed what a JS number holds); otherwise "". */
export function parseDigits(value: Param, maxLength = 20): string {
  return typeof value === "string" && value.length <= maxLength && /^\d+$/.test(value) ? value : "";
}

/** One of the allowed values, otherwise "" (meaning no filter). */
export function parseChoice(value: Param, allowed: readonly string[]): string {
  return typeof value === "string" && allowed.includes(value) ? value : "";
}

/** Trimmed search text, cut to a length the backend accepts. */
export function parseSearch(value: Param, maxLength = 100): string {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

/**
 * Where to go after signing in. Only a path on this site is allowed: a value
 * like `//evil.example` or `/\evil.example` is read by browsers as another
 * host, so anything that is not a plain absolute path becomes "/".
 */
export function safeNext(value: Param): string {
  if (typeof value !== "string" || value.length > 2000) return "/";
  if (!value.startsWith("/") || value.startsWith("//")) return "/";
  // Backslashes and control characters (tabs and newlines are stripped by browsers).
  if (/[\\\u0000-\u001f\u007f]/.test(value)) return "/";
  // Signing in just to land on the sign-in page again is a loop.
  if (value === "/login" || value.startsWith("/login?") || value.startsWith("/login/")) return "/";
  return value;
}
