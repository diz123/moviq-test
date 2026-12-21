// The demo seed: written only into an empty database, and its public cancel link promotes the first waitlisted person.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { DEMO_TOKEN, seed, seedIfDemo } from '../scripts/seed.ts';
import Home from '../src/app/(home)/page.tsx';
import StatusPage from '../src/app/s/[token]/page.tsx';
import { cancel, createEvent, getEventPage, getSpot } from '../src/seats/index.ts';
import { pool } from './helpers/db.ts';
import { text } from './helpers/next.ts';

const now = new Date('2026-12-18T03:20:45.000Z');

async function snapshot() {
  const events = await pool.query('select * from event order by id');
  const spots = await pool.query('select * from spot order by id');
  return { events: events.rows, spots: spots.rows };
}

async function at<T>(fn: () => Promise<T>): Promise<T> {
  vi.useFakeTimers({ toFake: ['Date'], now });
  try {
    return await fn();
  } finally {
    vi.useRealTimers();
  }
}

describe('the demo seed (V17)', () => {
  it('S1: on an empty database — one full event with a waitlist, the demo attendee Confirmed first, the token stored only as its hash', async () => {
    expect(await seed({ now })).toBe('seeded');
    const { rows: events } = await pool.query<{ title: string; capacity: number; starts_at: Date }>('select * from event');
    expect(events).toHaveLength(1);
    expect(events[0].title).toBe('Team lunch at Quán Hiên Nhà');
    expect(events[0].capacity).toBe(3);
    expect(events[0].starts_at.toISOString()).toBe('2026-12-25T03:00:00.000Z');

    const { rows: spots } = await pool.query<Record<string, unknown>>('select * from spot order by seq');
    expect(spots.map((s) => [s.first_name, s.last_name, s.status])).toEqual([
      ['Anna', 'Kim', 'confirmed'],
      ['An', 'Nguyễn', 'confirmed'],
      ['Carlos', 'Rivera', 'confirmed'],
      ['Bích Ngọc', 'Trần', 'waitlisted'],
      ['Minh Khôi', 'Lê', 'waitlisted'],
    ]);
    const hash = createHash('sha256').update(DEMO_TOKEN).digest('hex');
    expect(spots[0].token_hash).toBe(hash);
    for (const s of spots) for (const v of Object.values(s)) expect(v).not.toBe(DEMO_TOKEN);
    expect(DEMO_TOKEN).toBe('demo-only-cancel-link-not-a-secret-00000000');
  });

  it('S2: when any event exists, and on a second run, nothing is added', async () => {
    expect(await seed({ now })).toBe('seeded');
    const before = await snapshot();
    expect(await seed({ now })).toBe('skipped');
    expect(await snapshot()).toEqual(before);
  });

  it('S2: when an organizer already created an event, nothing is added', async () => {
    const r = await createEvent({ title: 'Organizer retro', startsAt: '2026-12-19T05:00:00.000Z', capacity: '4' }, { now });
    expect(r.ok).toBe(true);
    const before = await snapshot();
    expect(await seed({ now })).toBe('skipped');
    expect(await snapshot()).toEqual(before);
  });

  it('S3: the demo link cancels the demo attendee and promotes the first waitlisted', async () => {
    await seed({ now });
    expect(await cancel(DEMO_TOKEN, { now })).toEqual({ ok: true, status: 'cancelled', promoted: true });
    const { rows } = await pool.query<{ first_name: string; status: string }>('select first_name, status from spot order by seq');
    expect(rows.map((r) => [r.first_name, r.status])).toEqual([
      ['Anna', 'cancelled'],
      ['An', 'confirmed'],
      ['Carlos', 'confirmed'],
      ['Bích Ngọc', 'confirmed'],
      ['Minh Khôi', 'waitlisted'],
    ]);
    const { rows: ev } = await pool.query<{ id: string }>('select id from event');
    expect((await getEventPage(ev[0].id, { now }))?.waitlist).toEqual([{ name: 'Minh Khôi L.', position: 1 }]);
  });

  it('S4: the home page lists the seeded event as full; the demo link says Confirmed', async () => {
    await seed({ now });
    const page = text(await at(async () => renderToString(await Home())));
    expect(page).toContain('Team lunch at Quán Hiên Nhà');
    expect(page).toContain('0 seats left');
    expect(page).toContain('of 3, waitlist open');
    expect((await getSpot(DEMO_TOKEN, { now }))?.status).toBe('confirmed');
    const status = text(
      await at(async () => renderToString(await StatusPage({ params: Promise.resolve({ token: DEMO_TOKEN }) }))),
    );
    expect(status).toContain('You’re confirmed');
  });

  it.each([[undefined], ['0'], ['true'], ['yes']])('S5: SEED_DEMO=%j writes nothing, even on an empty database', async (value) => {
    expect(await seedIfDemo({ SEED_DEMO: value }, { now })).toBe('skipped');
    const { rows } = await pool.query<{ n: number }>('select count(*)::int as n from event');
    expect(rows[0].n).toBe(0);
  });

  it('S5: SEED_DEMO="1" seeds; only the compose app service sets it', async () => {
    expect(await seedIfDemo({ SEED_DEMO: '1' }, { now })).toBe('seeded');
    const compose = readFileSync('compose.yaml', 'utf8');
    const app = compose.slice(compose.indexOf('\n  app:'), compose.indexOf('\n  test:'));
    const testService = compose.slice(compose.indexOf('\n  test:'));
    expect(app).toMatch(/SEED_DEMO: "1"/);
    expect(testService).not.toContain('SEED_DEMO');
    expect(readFileSync('Dockerfile', 'utf8')).not.toContain('SEED_DEMO');
  });
});
