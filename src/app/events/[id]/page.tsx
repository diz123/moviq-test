import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getEventPage } from '../../../seats/index.ts';
import { LocalTime } from '../../ui/LocalTime.tsx';
import { SignupForm } from '../../ui/SignupForm.tsx';

export const dynamic = 'force-dynamic';

export default async function EventPageRoute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ev = await getEventPage(id);
  if (!ev) notFound();

  const taken = ev.capacity - ev.seatsLeft;
  const full = ev.seatsLeft === 0;
  const waiting = ev.waitlist.length;
  const pct = Math.round((taken / ev.capacity) * 100);

  return (
    <main className="wrap">
      <Link className="back" href="/">
        <span aria-hidden="true">←</span>All events
      </Link>
      <div className="layout">
        <header className="top">
          <h1>{ev.title}</h1>
          <p className="when num">
            <LocalTime iso={ev.startsAt.toISOString()} />
          </p>
        </header>

        <section className="box" aria-label={ev.started ? 'Seats' : undefined} aria-labelledby={ev.started ? undefined : 'su-h'}>
          <div className={full ? 'count is-full' : 'count'}>
            <strong>{`${ev.seatsLeft} ${ev.seatsLeft === 1 ? 'seat' : 'seats'} left`}</strong>
            <div className="meter" role="img" aria-label={`${taken} of ${ev.capacity} seats taken`}>
              <span style={{ width: `${pct}%`, ['--meter-track' as string]: `${pct ? (100 / pct) * 100 : 100}%` }} />
            </div>
            <p className="small muted num">{`${taken} of ${ev.capacity} taken${waiting ? `, ${waiting} waiting` : ''}`}</p>
          </div>
          {ev.started ? (
            <p className="closed">Signup closed — this event has started.</p>
          ) : (
            <SignupForm eventId={ev.id} nextPosition={full ? waiting + 1 : null} />
          )}
        </section>

        <div className="roster">
          <section aria-labelledby="att-h">
            <div className="list-head">
              <h2 id="att-h">{`Attending (${ev.attending.length} of ${ev.capacity})`}</h2>
              {waiting > 0 && <a className="jump" href="#waitlist">{`Jump to waitlist (${waiting})`}</a>}
            </div>
            <ul className="list">
              {ev.attending.length === 0 && <li className="row empty">No one has signed up yet</li>}
              {ev.attending.map((p, i) => (
                <li className="row" key={i}>
                  <span className="name">{p.name}</span>
                  <span className="badge badge-confirmed">Confirmed</span>
                </li>
              ))}
            </ul>
          </section>
          <section id="waitlist" aria-labelledby="wl-h">
            <div className="list-head">
              <h2 id="wl-h">{`Waitlist (${ev.waitlist.length})`}</h2>
            </div>
            <ul className="list">
              {waiting === 0 && <li className="row empty">No one waiting</li>}
              {ev.waitlist.map((p) => (
                <li className="row" key={p.position}>
                  <span className="name">{p.name}</span>
                  <span className="badge badge-waitlist">{`Waitlisted #${p.position}`}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </main>
  );
}
