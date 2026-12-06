import Link from "next/link";

export default function NotFound() {
  return (
    <div className="folio">
      <div className="folio-number" aria-hidden="true">
        404
      </div>
      <h1>No such page in the books</h1>
      <p>
        The page or record you asked for isn&apos;t here. A customer number that was never registered, or a link from an
        old export, usually ends up on this page.
      </p>
      <div className="actions">
        <Link href="/" className="button">
          Back to the overview
        </Link>
        <Link href="/customers" className="button secondary">
          Find a customer
        </Link>
      </div>
    </div>
  );
}
