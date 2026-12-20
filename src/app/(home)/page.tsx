import Link from 'next/link';

// shortcut: a bare entry point until the home page lists upcoming events (ticket 004).
export default async function Home() {
  return (
    <main className="wrap">
      <header className="page-head">
        <h1>Events</h1>
      </header>
      <Link className="btn btn-primary" href="/events/new">
        Create event
      </Link>
    </main>
  );
}
