import Link from 'next/link';
import { DEMO_EVENT_ID, listUpcoming, type EventSummary } from '../../seats/index.ts';
import { LocalTime } from '../ui/LocalTime.tsx';
import { Meter } from '../ui/Meter.tsx';

export const dynamic = 'force-dynamic';

export default async function Home() {
  let events: EventSummary[];
  try {
    events = await listUpcoming();
  } catch (err) {
    // home-error: the page says what to do; the error goes to the server log (the query holds no personal data).
    console.error('home: listUpcoming failed', err);
    return (
      <main className="wrap">
        <header className="page-head">
          <h1>Upcoming events</h1>
          <Link className="btn btn-secondary" href="/events/new">
            Create event
          </Link>
        </header>
        <section className="card notice" role="alert" aria-labelledby="er-h">
          <h2 id="er-h">Couldn’t load events. Refresh to try again.</h2>
          <a className="btn btn-primary" href="/">
            Refresh
          </a>
        </section>
      </main>
    );
  }

  if (events.length === 0) {
    return (
      <main className="wrap">
        <header className="page-head">
          <h1>Upcoming events</h1>
        </header>
        <section className="empty-panel" aria-labelledby="em-h">
          <h2 id="em-h">No upcoming events</h2>
          <p className="muted">Events you create show up here, soonest first.</p>
          <Link className="btn btn-primary" href="/events/new">
            Create event
          </Link>
        </section>
      </main>
    );
  }

  return (
    <main className="wrap">
      <header className="page-head">
        <h1>Upcoming events</h1>
        <Link className="btn btn-primary" href="/events/new">
          Create event
        </Link>
      </header>
      <ul className="events" aria-label="Upcoming events, soonest first">
        {events.map((ev) => {
          const full = ev.seatsLeft === 0;
          return (
            <li key={ev.id}>
              <Link className={full ? 'card event-card is-full' : 'card event-card'} href={`/events/${ev.id}`}>
                <h2>{ev.title}</h2>
                <p className="when num">
                  <LocalTime iso={ev.startsAt.toISOString()} />
                </p>
                {ev.id === DEMO_EVENT_ID && <p className="small muted">Demo data</p>}
                <div className="seats">
                  <strong>{`${ev.seatsLeft} ${ev.seatsLeft === 1 ? 'seat' : 'seats'} left`}</strong>
                  <span className="small muted num">{full ? `of ${ev.capacity}, waitlist open` : `of ${ev.capacity}`}</span>
                </div>
                <Meter taken={ev.capacity - ev.seatsLeft} capacity={ev.capacity} />
              </Link>
            </li>
          );
        })}
      </ul>
    </main>
  );
}
