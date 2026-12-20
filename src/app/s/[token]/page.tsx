import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getSpot, type SpotStatus } from '../../../seats/index.ts';
import { LocalTime } from '../../ui/LocalTime.tsx';
import { PageUrl } from '../../ui/PageUrl.tsx';

export const dynamic = 'force-dynamic';
// The URL is the cancel key: keep it out of search engines and tab titles shared elsewhere.
export const metadata: Metadata = { robots: { index: false, follow: false }, title: 'Your spot · Seats' };

export default async function StatusPage({
  params,
}: {
  params: Promise<{ token: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { token } = await params;
  const spot = await getSpot(token);
  if (!spot) notFound();

  return (
    <main className="wrap">
      <div className="narrow">
        <Link className="back" href="/">
          <span aria-hidden="true">←</span>All events
        </Link>
        <header className="status-head">
          <Heading status={spot.status} position={spot.position} />
          <div className="event">
            <p className="event-name">
              <Link href={`/events/${spot.event.id}`}>{spot.event.title}</Link>
            </p>
            <p className="when num">
              <LocalTime iso={spot.event.startsAt.toISOString()} />
            </p>
          </div>
        </header>
        {spot.status !== 'cancelled' && (
          <section className="warn" aria-labelledby="save-h">
            <p className="lead" id="save-h">
              Save this link — it’s the only way to cancel.
            </p>
            <div className="linkbox">
              <PageUrl id="link" path={`/s/${token}`} />
            </div>
          </section>
        )}
      </div>
    </main>
  );
}

function Heading({ status, position }: { status: SpotStatus; position: number | null }) {
  switch (status) {
    case 'confirmed':
      return <h1>You’re confirmed</h1>;
    case 'waitlisted':
      return (
        <h1>
          You’re on the waitlist — position <span className="num">{position}</span>
        </h1>
      );
    case 'cancelled':
      return (
        <>
          <h1>Your spot is cancelled</h1>
          <p className="muted">This spot was cancelled earlier.</p>
        </>
      );
    default: {
      const unknown: never = status;
      throw new Error(`unknown spot status ${String(unknown)}`);
    }
  }
}
