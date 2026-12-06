"use client";

import Link from "next/link";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="folio">
      <div className="folio-number" aria-hidden="true">
        ∅
      </div>
      <h1>The books couldn&apos;t be opened</h1>
      <p>
        The console couldn&apos;t load this page from the Muxbook backend. Check that the backend is running and that{" "}
        <span className="mono">MUXBOOK_API_URL</span> and <span className="mono">MUXBOOK_API_KEY</span> are set.
      </p>
      {error.digest && <p className="faint mono">Reference {error.digest}</p>}
      <div className="actions">
        <button type="button" className="button" onClick={reset}>
          Try again
        </button>
        <Link href="/" className="button secondary">
          Back to the overview
        </Link>
      </div>
    </div>
  );
}
