import Link from 'next/link';

// home-loading: shown on / only (route group), while the list loads.
const BONES = [0, 1, 2];

export default function Loading() {
  return (
    <main className="wrap">
      <header className="page-head">
        <h1>Upcoming events</h1>
        <Link className="btn btn-primary" href="/events/new">
          Create event
        </Link>
      </header>
      <div role="status" aria-live="polite">
        <span className="sr-only">Loading events</span>
      </div>
      <ul className="events" aria-busy="true" aria-label="Upcoming events">
        {BONES.map((i) => (
          <li key={i} aria-hidden="true">
            <div className="card event-card skeleton">
              <span className="bone" style={{ width: '80%', height: '1.5rem' }} />
              <span className="bone" style={{ width: '55%' }} />
              <span className="bone" style={{ width: '40%', height: '1.75rem', marginTop: 'var(--space-4)' }} />
              <span className="bone" style={{ height: '6px' }} />
            </div>
          </li>
        ))}
      </ul>
    </main>
  );
}
