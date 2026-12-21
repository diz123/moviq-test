// Public pages show first name and last initial only, never an email; the cancel token is stored only as a hash.
import { createHash } from 'node:crypto';
import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { signupAction } from '../src/app/actions.ts';
import EventPageRoute from '../src/app/events/[id]/page.tsx';
import StatusPage from '../src/app/s/[token]/page.tsx';
import { createEvent, getSpot, signup } from '../src/seats/index.ts';
import { pool } from './helpers/db.ts';
import { thrownBy } from './helpers/next.ts';

const now = new Date('2026-12-18T03:00:00.000Z');

async function newEvent(capacity: number): Promise<string> {
  const r = await createEvent({ title: 'Team lunch', startsAt: '2026-12-19T05:00:00.000Z', capacity: String(capacity) }, { now });
  if (!r.ok) throw new Error('create failed');
  return r.id;
}

async function renderEvent(id: string): Promise<string> {
  vi.useFakeTimers({ toFake: ['Date'], now });
  try {
    return renderToString(await EventPageRoute({ params: Promise.resolve({ id }) }));
  } finally {
    vi.useRealTimers();
  }
}

async function snapshot(): Promise<string> {
  const { rows } = await pool.query('select * from spot order by seq');
  return JSON.stringify(rows);
}

async function countSpots(): Promise<number> {
  const { rows } = await pool.query<{ n: number }>('select count(*)::int as n from spot');
  return rows[0].n;
}

describe('T18 (V13) public names', () => {
  it('shows "Anna K.", "An N.", "Carlos R." and no email or full last name', async () => {
    const id = await newEvent(2);
    for (const [firstName, lastName, email] of [
      ['Anna', 'Kim', 'anna@example.com'],
      ['An', 'Nguyễn', 'an@example.com'],
      ['Carlos', 'Rivera', 'carlos@example.com'],
    ]) {
      expect((await signup(id, { firstName, lastName, email }, { now })).ok).toBe(true);
    }
    const html = await renderEvent(id);
    for (const name of ['Anna K.', 'An N.', 'Carlos R.']) expect(html).toContain(name);
    for (const leak of ['@', 'Kim', 'Nguyễn', 'Rivera']) expect(html).not.toContain(leak);
  });
});

describe('T19 (V14) the cancel token', () => {
  it('only its SHA-256 hash is stored; an altered token and "zzz" are not found and change nothing', async () => {
    const id = await newEvent(2);
    const r = await signup(id, { firstName: 'Anna', lastName: 'Kim', email: 'anna@example.com' }, { now });
    if (!r.ok) throw new Error('signup failed');

    const { rows } = await pool.query<Record<string, unknown>>('select * from spot');
    expect(Object.values(rows[0]).map(String)).not.toContain(r.token);
    expect(rows[0].token_hash).toBe(createHash('sha256').update(r.token).digest('hex'));

    const altered = r.token.slice(0, -1) + (r.token.endsWith('A') ? 'B' : 'A');
    const before = await snapshot();
    for (const bad of [altered, 'zzz']) {
      expect(await getSpot(bad, { now })).toBeNull();
      expect(await thrownBy(() => StatusPage({ params: Promise.resolve({ token: bad }) }))).toBe('404');
    }
    expect(await snapshot()).toBe(before);
  });
});

describe('T25 (V23) unknown event', () => {
  it.each([['an unknown id', '7d3c2a10-0000-4000-8000-000000000000'], ['a malformed id', 'not-a-uuid']])(
    '%s: page and signup show not found, nothing stored',
    async (_label, id) => {
      expect(await thrownBy(() => renderEvent(id))).toBe('404');
      expect(await signup(id, { firstName: 'Anna', lastName: 'Kim', email: 'anna@example.com' }, { now })).toEqual({
        ok: false,
        error: 'not_found',
      });
      const form = new FormData();
      for (const [k, v] of Object.entries({ eventId: id, firstName: 'Anna', lastName: 'Kim', email: 'anna@example.com' })) form.set(k, v);
      expect(await thrownBy(() => signupAction(null, form))).toBe('404');
      expect(await countSpots()).toBe(0);
    },
  );
});
