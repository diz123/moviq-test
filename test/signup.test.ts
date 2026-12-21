// Signup: input limits, confirmed or waitlisted with a position, one active spot per email, races for the last seat.
import { createHash } from 'node:crypto';
import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { signupAction } from '../src/app/actions.ts';
import StatusPage from '../src/app/s/[token]/page.tsx';
import { createEvent, getEventPage, getSpot, signup } from '../src/seats/index.ts';
import { barrier } from './helpers/barrier.ts';
import { countEvents, pool } from './helpers/db.ts';
import { text, thrownBy } from './helpers/next.ts';

const now = new Date('2026-12-18T03:00:00.000Z');
const startsAt = '2026-12-19T05:00:00.000Z';

/** The form action reads the real clock: run it at the tests' `now`, as pages.test.ts does. */
async function atNow<T>(fn: () => Promise<T>): Promise<T> {
  vi.useFakeTimers({ toFake: ['Date'], now });
  try {
    return await fn();
  } finally {
    vi.useRealTimers();
  }
}

async function newEvent(capacity: number): Promise<string> {
  const r = await createEvent({ title: 'Team lunch', startsAt, capacity: String(capacity) }, { now });
  if (!r.ok) throw new Error('create failed');
  return r.id;
}

const person = (first: string, email: string) => ({ firstName: first, lastName: 'Lee', email });

async function join(eventId: string, first: string, email = `${first.toLowerCase()}@example.com`) {
  const r = await signup(eventId, person(first, email), { now });
  if (!r.ok) throw new Error(`signup failed: ${JSON.stringify(r)}`);
  return r;
}

async function countSpots(): Promise<number> {
  const { rows } = await pool.query<{ n: number }>('select count(*)::int as n from spot');
  return rows[0].n;
}

async function statusText(token: string): Promise<string> {
  return atNow(async () => text(renderToString(await StatusPage({ params: Promise.resolve({ token }) }))));
}

describe('T4 (V3) every input outside its limit is rejected, nothing stored', () => {
  const ok = { firstName: 'Anna', lastName: 'Kim', email: 'anna@example.com' };
  it.each([
    ['firstName', '', 'Enter your first name'],
    ['firstName', '   ', 'Enter your first name'],
    ['firstName', 'a'.repeat(81), 'Use 80 characters or fewer'],
    ['lastName', '', 'Enter your last name'],
    ['lastName', '   ', 'Enter your last name'],
    ['lastName', 'a'.repeat(81), 'Use 80 characters or fewer'],
    ['email', 'anna@', 'Enter a valid email'],
    ['email', 'a b@x.io', 'Enter a valid email'],
  ])('signup %s = %j → %s', async (field, value, message) => {
    const id = await newEvent(3);
    const r = await signup(id, { ...ok, [field]: value }, { now });
    expect(r).toEqual({ ok: false, error: 'invalid', fields: { [field]: message } });
    expect(await countSpots()).toBe(0);
  });

  it.each([
    ['capacity', '0', 'Enter a number from 1 to 1000'],
    ['capacity', '-1', 'Enter a number from 1 to 1000'],
    ['capacity', '1001', 'Enter a number from 1 to 1000'],
    ['capacity', '2.5', 'Enter a number from 1 to 1000'],
    ['capacity', 'abc', 'Enter a number from 1 to 1000'],
    ['title', '', 'Enter a title'],
    ['title', 'a'.repeat(101), 'Use 100 characters or fewer'],
  ])('create %s = %j → %s', async (field, value, message) => {
    const r = await createEvent({ title: 'Team lunch', startsAt, capacity: '3', [field]: value }, { now });
    expect(r).toEqual({ ok: false, error: 'invalid', fields: { [field]: message } });
    expect(await countEvents()).toBe(0);
  });

  it('accepts capacity 1 and 1000, a 100-character title and 80-character names', async () => {
    for (const capacity of ['1', '1000']) {
      expect((await createEvent({ title: 'a'.repeat(100), startsAt, capacity }, { now })).ok).toBe(true);
    }
    const id = await newEvent(1);
    const r = await signup(id, { firstName: 'a'.repeat(80), lastName: 'b'.repeat(80), email: 'anna@example.com' }, { now });
    expect(r).toMatchObject({ ok: true, status: 'confirmed' });
  });
});

describe('sign up', () => {
  it('T5 (V4): capacity 2 with 1 confirmed — Anna Kim is Confirmed, 0 seats left, lands on her status page', async () => {
    const id = await newEvent(2);
    await join(id, 'Bo');
    const form = new FormData();
    for (const [k, v] of Object.entries({ eventId: id, firstName: 'Anna', lastName: 'Kim', email: 'anna@example.com' })) form.set(k, v);

    const to = await atNow(() => thrownBy(() => signupAction(null, form)));
    expect(to).toMatch(/^\/s\/[A-Za-z0-9_-]{43}$/);
    const token = to.slice(3);
    expect(await getSpot(token, { now })).toMatchObject({ firstName: 'Anna', status: 'confirmed', position: null });
    expect((await getEventPage(id, { now }))!.seatsLeft).toBe(0);
    expect(await statusText(token)).toContain('You’re confirmed');
  });

  it('T6 (V5): capacity 1, A confirmed, B and C waitlisted — D is Waitlisted and her page shows "position 3"', async () => {
    const id = await newEvent(1);
    await join(id, 'A');
    await join(id, 'B');
    await join(id, 'C');
    const d = await join(id, 'D');
    expect(d.status).toBe('waitlisted');
    expect(await getSpot(d.token, { now })).toMatchObject({ status: 'waitlisted', position: 3 });
    expect(await statusText(d.token)).toContain('position 3');
  });

  it.each([['confirmed', false], ['waitlisted', true]] as const)(
    'T7 (V6): Anna %s — " ANNA@Example.com " is refused, no spot created',
    async (_status, boFirst) => {
      const id = await newEvent(1);
      if (boFirst) await join(id, 'Bo');
      await join(id, 'Anna', 'anna@example.com');
      const before = await countSpots();

      const r = await signup(id, { firstName: 'Anna', lastName: 'Kim', email: ' ANNA@Example.com ' }, { now });
      expect(r).toEqual({ ok: false, error: 'duplicate_email' });

      const form = new FormData();
      for (const [k, v] of Object.entries({ eventId: id, firstName: 'Anna', lastName: 'Kim', email: ' ANNA@Example.com ' })) form.set(k, v);
      const state = await atNow(() => signupAction(null, form));
      expect(state?.fields?.email).toBe('This email is already signed up for this event');
      expect(await countSpots()).toBe(before);
    },
  );

  it('T7b (V6, I2): the same email in two concurrent signups — exactly 1 row, the other duplicate_email, 20 runs', async () => {
    for (let run = 0; run < 20; run++) {
      await pool.query('truncate spot, event');
      const id = await newEvent(5);
      const both = barrier(2);
      const opts = { now, hooks: { beforeLock: both } };
      const results = await Promise.all([
        signup(id, { firstName: 'Anna', lastName: 'Kim', email: 'anna@example.com' }, opts),
        signup(id, { firstName: 'Anna', lastName: 'Kim', email: ' ANNA@example.com' }, opts),
      ]);
      expect(results.filter((r) => r.ok)).toHaveLength(1);
      expect(results.filter((r) => !r.ok)).toEqual([{ ok: false, error: 'duplicate_email' }]);
      expect(await countSpots()).toBe(1);
    }
  });

  it('T7b (I2): the duplicate rule lives in the database — a partial unique index on active spots', async () => {
    const { rows } = await pool.query<{ indexdef: string }>(
      `select indexdef from pg_indexes where tablename = 'spot' and indexname = 'spot_active_email'`,
    );
    expect(rows[0].indexdef).toMatch(/UNIQUE INDEX .*\(event_id, email_normalized\) WHERE .*confirmed.*waitlisted/);
  });

  it('T7c (V7, I2): after Anna’s spot is cancelled, the same email signs up again', async () => {
    const id = await newEvent(2);
    const first = await join(id, 'Anna', 'anna@example.com');
    await pool.query(`update spot set status = 'cancelled' where token_hash = $1`, [
      createHash('sha256').update(first.token).digest('hex'),
    ]);
    const again = await signup(id, { firstName: 'Anna', lastName: 'Kim', email: 'anna@example.com' }, { now });
    expect(again).toMatchObject({ ok: true, status: 'confirmed' });
    const { rows } = await pool.query<{ status: string }>(
      `select status from spot where email_normalized = 'anna@example.com' order by seq`,
    );
    expect(rows.map((r) => r.status)).toEqual(['cancelled', 'confirmed']);
  });
});

describe('concurrency', () => {
  it('T15 (V11): capacity 1, two signups released together — 1 Confirmed, 1 Waitlisted at position 1, 2 rows; 50 runs', async () => {
    for (let run = 0; run < 50; run++) {
      await pool.query('truncate spot, event');
      const id = await newEvent(1);
      const both = barrier(2);
      const opts = { now, hooks: { beforeLock: both } };
      const [a, b] = await Promise.all([
        signup(id, person('Anna', 'anna@example.com'), opts),
        signup(id, person('Bao', 'bao@example.com'), opts),
      ]);
      if (!a.ok || !b.ok) throw new Error('signup failed');
      expect([a.status, b.status].sort()).toEqual(['confirmed', 'waitlisted']);
      const waiting = a.status === 'waitlisted' ? a : b;
      expect((await getSpot(waiting.token, { now }))!.position).toBe(1);
      expect(await countSpots()).toBe(2);
    }
  });
});
