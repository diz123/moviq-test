import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getSpot, type SpotStatus, type SpotView } from '../../../seats/index.ts';
import { cancelAction } from '../../actions.ts';
import { CancelButtons } from '../../ui/CancelButtons.tsx';
import { LocalTime } from '../../ui/LocalTime.tsx';
import { PageUrl } from '../../ui/PageUrl.tsx';

export const dynamic = 'force-dynamic';
// The URL is the cancel key: keep it out of search engines and tab titles shared elsewhere.
export const metadata: Metadata = { robots: { index: false, follow: false }, title: 'Your spot · Seats' };

export default async function StatusPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { token } = await params;
  const spot = await getSpot(token);
  if (!spot) notFound();
  const query = (await searchParams) ?? {};
  // Cancelling is possible only for an active spot before the start (V10, V12); the save-link box shows only then (brief Q5).
  const canCancel = isActive(spot.status) && !spot.event.started;
  const self = `/s/${token}`;

  return (
    <main className="wrap">
      <div className="narrow">
        <Link className="back" href="/">
          <span aria-hidden="true">←</span>All events
        </Link>
        <header className="status-head">
          <Heading spot={spot} justCancelled={query.cancelled === '1'} />
          <div className="event">
            <p className="event-name">
              <Link href={`/events/${spot.event.id}`}>{spot.event.title}</Link>
            </p>
            <p className="when num">
              <LocalTime iso={spot.event.startsAt.toISOString()} />
            </p>
          </div>
        </header>
        {canCancel && (
          <section className="warn" aria-labelledby="save-h">
            <p className="lead" id="save-h">
              Save this link — it’s the only way to cancel.
            </p>
            <div className="linkbox">
              <PageUrl id="link" path={self} />
            </div>
          </section>
        )}
        {canCancel &&
          (query.step === 'cancel' ? (
            <section className="cancel-zone" aria-labelledby="cc-h">
              <div className="confirm">
                <p className="lead" id="cc-h" tabIndex={-1}>
                  Cancel your spot? This can’t be undone.
                </p>
                <form action={cancelAction}>
                  <input type="hidden" name="token" value={token} />
                  <CancelButtons backHref={self} questionId="cc-h" />
                </form>
              </div>
            </section>
          ) : (
            <section className="cancel-zone" aria-label="Cancel">
              <Link className="btn btn-danger" href={`${self}?step=cancel`}>
                Cancel my spot
              </Link>
            </section>
          ))}
      </div>
    </main>
  );
}

/** Confirmed and Waitlisted spots hold a place in line; every status is listed so a new one must be placed here. */
function isActive(status: SpotStatus): boolean {
  switch (status) {
    case 'confirmed':
    case 'waitlisted':
      return true;
    case 'cancelled':
      return false;
    default: {
      const unknown: never = status;
      throw new Error(`unknown spot status ${String(unknown)}`);
    }
  }
}

function Heading({ spot, justCancelled }: { spot: SpotView; justCancelled: boolean }) {
  const { status, position } = spot;
  const started = spot.event.started;
  switch (status) {
    case 'confirmed':
      return (
        <>
          <h1>You’re confirmed</h1>
          {started && <p className="muted">This event has started, so the spot can no longer be cancelled.</p>}
        </>
      );
    case 'waitlisted':
      return started ? (
        <>
          <h1>You’re still on the waitlist</h1>
          <p className="muted">The event started before a seat opened.</p>
        </>
      ) : (
        <h1>
          You’re on the waitlist — position <span className="num">{position}</span>
        </h1>
      );
    case 'cancelled':
      return (
        <>
          <h1>Your spot is cancelled</h1>
          <p className="muted">{justCancelled ? 'Cancelled just now.' : 'This spot was cancelled earlier.'}</p>
        </>
      );
    default: {
      const unknown: never = status;
      throw new Error(`unknown spot status ${String(unknown)}`);
    }
  }
}
