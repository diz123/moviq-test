import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="wrap">
      <div className="narrow">
        <Link className="back" href="/">
          <span aria-hidden="true">←</span>All events
        </Link>
        <div className="gone">
          <h1>Link not found</h1>
          <p className="muted">Check that the whole link was copied.</p>
        </div>
      </div>
    </main>
  );
}
