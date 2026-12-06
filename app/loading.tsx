/** Shown inside the shell while a page fetches from the backend. */
export default function Loading() {
  return (
    <div className="loading" role="status" aria-live="polite">
      <span className="loading-rule" aria-hidden="true" />
      <span className="faint">Reading the books…</span>
    </div>
  );
}
