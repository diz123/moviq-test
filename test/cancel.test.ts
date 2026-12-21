// Cancel with automatic promotion: the first waitlisted person gets the seat, races are safe, a failure changes nothing.
import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { cancelAction } from '../src/app/actions.ts';
import StatusPage from '../src/app/s/[token]/page.tsx';
import { cancel, createEvent, getSpot, signup } from '../src/seats/index.ts';
import { barrier } from './helpers/barrier.ts';
import { pool } from './helpers/db.ts';
import { text, thrownBy } from './helpers/next.ts';

const now = new Date('2026-12-18T03:00:00.000Z');
const start = new Date('2026-12-19T05:00:00.000Z');
const afterStart = new Date(start.getTime() + 60_000);

/** Pages and form actions read the real clock: run them at a fixed time. */
async function at<T>(clock: Date, fn: () => Promise<T>): Promise<T> {
  vi.useFakeTimers({ toFake: ['Date'], now: clock });
  try {
    return await fn();
  } finally {
    vi.useRealTimers();
  }
}

async function newEvent(capacity: number): Promise<string> {
  const r = await createEvent({ title: 'Team lunch', startsAt: start.toISOString(), capacity: String(capacity) }, { now });
  if (!r.ok) throw new Error('create failed');
  return r.id;
}

async function join(eventId: string, first: string, email = `${first.toLowerCase()}@example.com`): Promise<string> {
  const r = await signup(eventId, { firstName: first, lastName: 'Lee', email }, { now });
  if (!r.ok) throw new Error(`signup failed: ${JSON.stringify(r)}`);
  return r.token;
}

/** Every spot and event row, in a stable order: "DB unchanged" compares two of these. */
async function snapshot() {
  const spots = await pool.query('select id, status, seq, email_normalized from spot order by id');
  const events = await pool.query('select id, capacity, next_seq, starts_at from event order by id');
  return { spots: spots.rows, events: events.rows };
}

async function statusOf(token: string, clock = now) {
  const s = await getSpot(token, { now: clock });
  if (!s) throw new Error('spot not found');
  return { status: s.status, position: s.position, seatsLeft: s.event.seatsLeft };
}

async function seqOf(token: string): Promise<number> {
  const { rows } = await pool.query<{ seq: number }>(
    `select seq from spot where token_hash = encode(sha256($1::bytea), 'hex')`,
    [token],
  );
  return rows[0].seq;
}

async function rowCount(): Promise<number> {
  const { rows } = await pool.query<{ n: number }>('select count(*)::int as n from spot');
  return rows[0].n;
}

async function confirmedCount(): Promise<number> {
  const { rows } = await pool.query<{ n: number }>("select count(*)::int as n from spot where status = 'confirmed'");
  return rows[0].n;
}

async function page(token: string, clock: Date, search: Record<string, string> = {}): Promise<string> {
  return at(clock, async () =>
    renderToString(await StatusPage({ params: Promise.resolve({ token }), searchParams: Promise.resolve(search) })),
  );
}

function cancelForm(token: string): FormData {
  const form = new FormData();
  form.set('token', token);
  return form;
}

describe('V7: signing up again after a cancel', () => {
  it('T8: capacity 2, B Confirmed; Anna cancels and signs up again → Confirmed, a new row with a higher seq', async () => {
    const id = await newEvent(2);
    await join(id, 'B');
    const first = await join(id, 'Anna', 'anna@example.com');
    expect(await cancel(first, { now })).toEqual({ ok: true, status: 'cancelled', promoted: false });
    const again = await join(id, 'Anna', 'anna@example.com');
    expect((await statusOf(again)).status).toBe('confirmed');
    const { rows } = await pool.query<{ status: string }>(
      "select status from spot where email_normalized = 'anna@example.com' order by seq",
    );
    expect(rows.map((r) => r.status)).toEqual(['cancelled', 'confirmed']);
    expect(await seqOf(again)).toBeGreaterThan(await seqOf(first));
  });

  it('T9: capacity 1, A Confirmed, B Waitlisted; Anna (Waitlisted) cancels and signs up again → position 2, seq above B', async () => {
    const id = await newEvent(1);
    await join(id, 'A');
    const b = await join(id, 'B');
    const first = await join(id, 'Anna', 'anna@example.com');
    expect(await cancel(first, { now })).toEqual({ ok: true, status: 'cancelled', promoted: false });
    const again = await join(id, 'Anna', 'anna@example.com');
    expect(await statusOf(again)).toMatchObject({ status: 'waitlisted', position: 2 });
    expect(await seqOf(again)).toBeGreaterThan(await seqOf(b));
    const { rows } = await pool.query<{ status: string }>(
      "select status from spot where email_normalized = 'anna@example.com' order by seq",
    );
    expect(rows.map((r) => r.status)).toEqual(['cancelled', 'waitlisted']);
    expect(await seqOf(again)).toBeGreaterThan(await seqOf(first));
  });
});

describe('V8, I5: a Confirmed cancel promotes the waitlist head in the same transaction', () => {
  it('T10: capacity 1, A Confirmed, B and C Waitlisted; A cancels → B Confirmed, C position 1, seats left 0', async () => {
    const id = await newEvent(1);
    const a = await join(id, 'A');
    const b = await join(id, 'B');
    const c = await join(id, 'C');
    expect(await cancel(a, { now })).toEqual({ ok: true, status: 'cancelled', promoted: true });
    expect((await statusOf(a)).status).toBe('cancelled');
    expect(await statusOf(b)).toMatchObject({ status: 'confirmed', position: null, seatsLeft: 0 });
    expect(await statusOf(c)).toMatchObject({ status: 'waitlisted', position: 1 });
  });

  it('T10b: capacity 2, A and B Confirmed, no waitlist; A cancels → promoted false, seats left 1', async () => {
    const id = await newEvent(2);
    const a = await join(id, 'A');
    const b = await join(id, 'B');
    expect(await cancel(a, { now })).toEqual({ ok: true, status: 'cancelled', promoted: false });
    expect(await statusOf(b)).toMatchObject({ status: 'confirmed', seatsLeft: 1 });
  });

  it('T11: a failure after the cancel and before commit changes nothing', async () => {
    const id = await newEvent(1);
    const a = await join(id, 'A');
    const b = await join(id, 'B');
    const c = await join(id, 'C');
    const before = await snapshot();
    const injected = new Error('injected');
    const fail = async () => {
      throw injected;
    };
    await expect(cancel(a, { now, hooks: { beforeCommit: fail } })).rejects.toBe(injected);
    expect(await snapshot()).toEqual(before);
    expect((await statusOf(a)).status).toBe('confirmed');
    expect(await statusOf(b)).toMatchObject({ status: 'waitlisted', position: 1 });
    expect(await statusOf(c)).toMatchObject({ status: 'waitlisted', position: 2 });
  });
});

describe('V9: a Waitlisted cancel promotes no one', () => {
  it('T12: A Confirmed, B C D Waitlisted; C cancels → B position 1, D position 2, A still Confirmed', async () => {
    const id = await newEvent(1);
    const a = await join(id, 'A');
    const b = await join(id, 'B');
    const c = await join(id, 'C');
    const d = await join(id, 'D');
    expect(await cancel(c, { now })).toEqual({ ok: true, status: 'cancelled', promoted: false });
    expect((await statusOf(c)).status).toBe('cancelled');
    expect(await statusOf(b)).toMatchObject({ status: 'waitlisted', position: 1 });
    expect(await statusOf(d)).toMatchObject({ status: 'waitlisted', position: 2 });
    expect((await statusOf(a)).status).toBe('confirmed');
  });
});

describe('V10: a cancelled spot stays cancelled', () => {
  async function cancelledSpot(): Promise<string> {
    const id = await newEvent(2);
    const a = await join(id, 'A');
    expect((await cancel(a, { now })).ok).toBe(true);
    return a;
  }

  it.each([
    ['T13', 'event tomorrow', now],
    ['T14', '1 h after start', new Date(start.getTime() + 3_600_000)],
  ])('%s (%s): page says cancelled earlier, cancel → already_cancelled, the action redirects, DB unchanged', async (_t, _when, clock) => {
    const token = await cancelledSpot();
    const before = await snapshot();
    const html = await page(token, clock);
    expect(text(html)).toContain('Your spot is cancelled');
    expect(text(html)).toContain('This spot was cancelled earlier.');
    expect(text(html)).not.toContain('Cancel my spot');
    expect(text(html)).not.toContain('Save this link');
    expect(await cancel(token, { now: clock })).toEqual({ ok: false, error: 'already_cancelled' });
    expect(await at(clock, () => thrownBy(() => cancelAction(cancelForm(token))))).toBe(`/s/${token}`);
    expect(await snapshot()).toEqual(before);
  });
});

describe('V12: at or after the start nothing can sign up or cancel', () => {
  it('T16: 1 min after start — signup and both cancels refused, DB unchanged, pages say so', async () => {
    const id = await newEvent(1);
    const a = await join(id, 'A');
    const b = await join(id, 'B');
    const before = await snapshot();
    expect(await signup(id, { firstName: 'C', lastName: 'Lee', email: 'c@example.com' }, { now: afterStart })).toEqual({
      ok: false,
      error: 'started',
    });
    expect(await cancel(a, { now: afterStart })).toEqual({ ok: false, error: 'started' });
    expect(await cancel(b, { now: afterStart })).toEqual({ ok: false, error: 'started' });
    expect(await snapshot()).toEqual(before);

    const pa = text(await page(a, afterStart));
    expect(pa).toContain('You’re confirmed');
    expect(pa).toContain('This event has started, so the spot can no longer be cancelled.');
    expect(pa).not.toContain('Cancel my spot');
    const pb = text(await page(b, afterStart));
    expect(pb).toContain('You’re still on the waitlist');
    expect(pb).toContain('The event started before a seat opened.');
    expect(pb).not.toContain('Cancel my spot');
  });

  it('T17: exactly at start both are refused; 1 ms before, cancel works', async () => {
    const id = await newEvent(1);
    const a = await join(id, 'A');
    const before = await snapshot();
    expect(await signup(id, { firstName: 'C', lastName: 'Lee', email: 'c@example.com' }, { now: start })).toEqual({
      ok: false,
      error: 'started',
    });
    expect(await cancel(a, { now: start })).toEqual({ ok: false, error: 'started' });
    expect(await snapshot()).toEqual(before);
    expect(await cancel(a, { now: new Date(start.getTime() - 1) })).toEqual({ ok: true, status: 'cancelled', promoted: false });
  });
});

describe('cancel through the page (T26) and unknown links (T27)', () => {
  it('T26: Cancel my spot → confirm step → Yes, cancel → "Cancelled just now."', async () => {
    const id = await newEvent(2);
    const token = await join(id, 'A');
    const confirmed = await page(token, now);
    expect(text(confirmed)).toContain('Cancel my spot');
    expect(confirmed).toContain(`href="/s/${token}?step=cancel"`);

    const step = await page(token, now, { step: 'cancel' });
    expect(text(step)).toContain('Cancel your spot? This can’t be undone.');
    expect(text(step)).toContain('Yes, cancel');
    expect(text(step)).toContain('Keep my spot');
    expect(step).toContain(`href="/s/${token}"`);
    expect(step).toMatch(new RegExp(`<input[^>]*name="token"[^>]*value="${token}"|<input[^>]*value="${token}"[^>]*name="token"`));

    expect(await at(now, () => thrownBy(() => cancelAction(cancelForm(token))))).toBe(`/s/${token}?cancelled=1`);
    const done = text(await page(token, now, { cancelled: '1' }));
    expect(done).toContain('Your spot is cancelled');
    expect(done).toContain('Cancelled just now.');
    expect(done).not.toContain('Save this link');
    expect((await statusOf(token)).status).toBe('cancelled');
  });

  it('T27: unknown tokens → not_found, the action shows not found, DB unchanged', async () => {
    const id = await newEvent(1);
    const token = await join(id, 'A');
    const before = await snapshot();
    const lookalike = token.slice(0, -1) + (token.endsWith('A') ? 'B' : 'A');
    for (const bad of ['zzz', lookalike]) {
      expect(await cancel(bad, { now })).toEqual({ ok: false, error: 'not_found' });
      expect(await at(now, () => thrownBy(() => cancelAction(cancelForm(bad))))).toBe('404');
    }
    expect(await snapshot()).toEqual(before);
  });
});

describe('races on real Postgres, released together by a barrier, 50 runs each', () => {
  it('T23 (V21): A1 and A2 cancel at once → B and C each Confirmed once, waitlist empty', async () => {
    for (let run = 0; run < 50; run++) {
      await pool.query('truncate spot, event');
      const id = await newEvent(2);
      const a1 = await join(id, 'A1');
      const a2 = await join(id, 'A2');
      const b = await join(id, 'B');
      const c = await join(id, 'C');
      const both = barrier(2);
      const opts = { now, hooks: { beforeLock: both } };
      const results = await Promise.all([cancel(a1, opts), cancel(a2, opts)]);
      expect(results).toEqual([
        { ok: true, status: 'cancelled', promoted: true },
        { ok: true, status: 'cancelled', promoted: true },
      ]);
      expect((await statusOf(a1)).status).toBe('cancelled');
      expect((await statusOf(a2)).status).toBe('cancelled');
      expect((await statusOf(b)).status).toBe('confirmed');
      expect((await statusOf(c)).status).toBe('confirmed');
      expect(await confirmedCount()).toBe(2);
      expect(await rowCount()).toBe(4);
    }
  });

  it('T28: the same cancel link twice at once → one cancel and one promotion, the other already_cancelled', async () => {
    for (let run = 0; run < 50; run++) {
      await pool.query('truncate spot, event');
      const id = await newEvent(1);
      const a = await join(id, 'A');
      const b = await join(id, 'B');
      const c = await join(id, 'C');
      const both = barrier(2);
      const opts = { now, hooks: { beforeLock: both } };
      const results = await Promise.all([cancel(a, opts), cancel(a, opts)]);
      expect(results).toContainEqual({ ok: true, status: 'cancelled', promoted: true });
      expect(results).toContainEqual({ ok: false, error: 'already_cancelled' });
      expect((await statusOf(a)).status).toBe('cancelled');
      expect((await statusOf(b)).status).toBe('confirmed');
      expect(await statusOf(c)).toMatchObject({ status: 'waitlisted', position: 1 });
      expect(await confirmedCount()).toBe(1);
      expect(await rowCount()).toBe(3);
    }
  });

  it('T29: A cancels while D signs up → B gets the seat, C position 1, D at the back (position 2)', async () => {
    for (let run = 0; run < 50; run++) {
      await pool.query('truncate spot, event');
      const id = await newEvent(1);
      const a = await join(id, 'A');
      const b = await join(id, 'B');
      const c = await join(id, 'C');
      const both = barrier(2);
      const opts = { now, hooks: { beforeLock: both } };
      const [cancelled, joined] = await Promise.all([
        cancel(a, opts),
        signup(id, { firstName: 'D', lastName: 'Lee', email: 'd@example.com' }, opts),
      ]);
      expect(cancelled).toEqual({ ok: true, status: 'cancelled', promoted: true });
      if (!joined.ok) throw new Error(`signup failed: ${JSON.stringify(joined)}`);
      expect(joined.status).toBe('waitlisted');
      expect((await statusOf(a)).status).toBe('cancelled');
      expect((await statusOf(b)).status).toBe('confirmed');
      expect(await statusOf(c)).toMatchObject({ status: 'waitlisted', position: 1 });
      expect(await statusOf(joined.token)).toMatchObject({ status: 'waitlisted', position: 2 });
      expect(await seqOf(joined.token)).toBeGreaterThan(await seqOf(c));
      expect(await confirmedCount()).toBe(1);
      expect(await rowCount()).toBe(4);
    }
  });
});
