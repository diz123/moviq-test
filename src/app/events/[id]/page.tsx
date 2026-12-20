import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getEventPage } from '../../../seats/index.ts';
import { LocalTime } from '../../ui/LocalTime.tsx';

export const dynamic = 'force-dynamic';

export default async function EventPageRoute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ev = await getEventPage(id);
  if (!ev) notFound();

  const taken = ev.capacity - ev.seatsLeft;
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

        <section className="box" aria-label="Seats">
          <div className="count">
            <strong>{`${ev.seatsLeft} seats left`}</strong>
            <div className="meter" role="img" aria-label={`${taken} of ${ev.capacity} seats taken`}>
              <span style={{ width: `${pct}%`, ['--meter-track' as string]: `${pct ? (100 / pct) * 100 : 100}%` }} />
            </div>
            <p className="small muted num">
              {taken} of {ev.capacity} taken
            </p>
          </div>
        </section>

        <div className="roster">
          <section aria-labelledby="att-h">
            <div className="list-head">
              <h2 id="att-h">
                Attending ({ev.attending.length} of {ev.capacity})
              </h2>
            </div>
            <ul className="list">
              <li className="row empty">No one has signed up yet</li>
            </ul>
          </section>
          <section id="waitlist" aria-labelledby="wl-h">
            <div className="list-head">
              <h2 id="wl-h">Waitlist ({ev.waitlist.length})</h2>
            </div>
            <ul className="list">
              <li className="row empty">No one waiting</li>
            </ul>
          </section>
        </div>
      </div>
    </main>
  );
}
