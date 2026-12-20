// Ticket 004 (lane L, locked): the seeded event is labelled "Demo data" on screen (review F4; case table S6, S6b).
import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { seed } from '../scripts/seed.ts';
import Home from '../src/app/(home)/page.tsx';
import EventPageRoute from '../src/app/events/[id]/page.tsx';
import { createEvent, DEMO_EVENT_ID } from '../src/seats/index.ts';
import { pool } from './helpers/db.ts';
import { text } from './helpers/next.ts';

const now = new Date('2026-12-18T03:20:45.000Z');

async function at(fn: () => Promise<React.ReactElement>): Promise<string> {
  vi.useFakeTimers({ toFake: ['Date'], now });
  try {
    return text(renderToString(await fn()));
  } finally {
    vi.useRealTimers();
  }
}

describe('demo data is labelled on screen', () => {
  it('S6: the seeded event has DEMO_EVENT_ID; its home card and event page say "Demo data"', async () => {
    await seed({ now });
    const { rows } = await pool.query<{ id: string }>('select id from event');
    expect(rows.map((r) => r.id)).toEqual([DEMO_EVENT_ID]);
    expect(await at(() => Home())).toContain('Demo data');
    expect(await at(() => EventPageRoute({ params: Promise.resolve({ id: DEMO_EVENT_ID }) }))).toContain('Demo data');
  });

  it('S6b: an organizer event with the same title is not labelled', async () => {
    const r = await createEvent({ title: 'Team lunch at Quán Hiên Nhà', startsAt: '2026-12-25T03:00:00.000Z', capacity: '3' }, { now });
    if (!r.ok) throw new Error('create failed');
    expect(r.id).not.toBe(DEMO_EVENT_ID);
    const home = await at(() => Home());
    expect(home).toContain('Team lunch at Quán Hiên Nhà');
    expect(home).not.toContain('Demo data');
    expect(await at(() => EventPageRoute({ params: Promise.resolve({ id: r.id }) }))).not.toContain('Demo data');
  });
});
