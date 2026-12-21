// The event page shows the time, capacity and seats left; the create form's start time needs a time zone.
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { createEventAction } from '../src/app/actions.ts';
import EventPageRoute from '../src/app/events/[id]/page.tsx';
import { formatInZone, formatLocal } from '../src/app/ui/LocalTime.tsx';
import { StartsAtInput, localInputToUtc } from '../src/app/ui/StartsAtInput.tsx';
import { createEvent, getEventPage } from '../src/seats/index.ts';
import { countEvents, pool } from './helpers/db.ts';

const now = new Date('2026-12-18T03:00:00.000Z');

async function renderPage(id: string): Promise<string> {
  vi.useFakeTimers({ toFake: ['Date'], now });
  try {
    return renderToString(await EventPageRoute({ params: Promise.resolve({ id }) }));
  } finally {
    vi.useRealTimers();
  }
}

describe('event page shows what V1 promises', () => {
  it('B: T1 (V1) end to end — 12:00 local, capacity 3: page carries the UTC time, capacity and seats left; the viewer sees 12:00 (GMT+7)', async () => {
    const startsAt = localInputToUtc('2026-12-19T12:00');
    const r = await createEvent({ title: 'Team lunch', startsAt, capacity: '3' }, { now });
    if (!r.ok) throw new Error('create failed');

    const html = await renderPage(r.id);
    expect(html).toContain('Team lunch');
    expect(html).toContain('dateTime="2026-12-19T05:00:00.000Z"');
    expect(html).toContain('0 of 3 taken');
    expect(html).toContain('3 seats left');

    const page = await getEventPage(r.id, { now });
    expect(formatLocal(page!.startsAt.toISOString())).toBe('Sat 19 Dec 2026, 12:00 (GMT+7)');
  });

  it('B: one seat left reads "1 seat left"', async () => {
    const r = await createEvent({ title: 'Solo', startsAt: '2026-12-19T05:00:00.000Z', capacity: '1' }, { now });
    if (!r.ok) throw new Error('create failed');
    expect(await renderPage(r.id)).toContain('1 seat left<');
  });

  it('B: T21 (V18) formats the value read back from the database', async () => {
    const r = await createEvent({ title: 'Team lunch', startsAt: localInputToUtc('2026-12-20T12:00'), capacity: '3' }, { now });
    if (!r.ok) throw new Error('create failed');
    const page = await getEventPage(r.id, { now });
    expect(formatInZone(page!.startsAt, 'Asia/Ho_Chi_Minh')).toBe('Sun 20 Dec 2026, 12:00 (GMT+7)');
    expect(formatInZone(page!.startsAt, 'America/New_York')).toBe('Sun 20 Dec 2026, 00:00 (GMT-5)');
  });
});

describe('start time input', () => {
  it('B: a server render leaves the hidden UTC value empty (the browser fills it)', () => {
    const html = renderToString(createElement(StartsAtInput, { defaultLocal: '2026-12-20T12:00' }));
    expect(html).toMatch(/name="startsAt" value=""/);
  });

  it.each([['2026-12-25 12:00'], ['2027'], ['2026-12-20T12:00'], ['2026-12-20']])(
    'B: start %s has no zone and is rejected',
    async (startsAt) => {
      const r = await createEvent({ title: 'Team lunch', startsAt, capacity: '3' }, { now });
      expect(r).toMatchObject({ ok: false, fields: { startsAt: 'Enter a date and time' } });
      expect(await countEvents()).toBe(0);
    },
  );

  it('B: an explicit offset is accepted', async () => {
    const r = await createEvent({ title: 'Team lunch', startsAt: '2026-12-20T12:00+07:00', capacity: '3' }, { now });
    expect(r.ok).toBe(true);
  });
});

describe('create-rejected banner', () => {
  const form = (fields: Record<string, string>) => {
    const f = new FormData();
    for (const [k, v] of Object.entries(fields)) f.set(k, v);
    return f;
  };

  it('B: only the start has passed — form-level banner', async () => {
    const r = await createEventAction(null, form({ title: 'Team lunch', startsAt: '2020-01-01T00:00:00.000Z', capacity: '3' }));
    expect(r?.error).toBe('This start time has passed. Pick a later time.');
    expect(await countEvents()).toBe(0);
  });

  it('B: a past start with another invalid field — field errors, no banner', async () => {
    const r = await createEventAction(null, form({ title: '', startsAt: '2020-01-01T00:00:00.000Z', capacity: '3' }));
    expect(r?.error).toBeUndefined();
    expect(r?.fields).toMatchObject({ title: 'Enter a title', startsAt: 'Pick a time in the future' });
  });

  it('B: an empty start — field error, no banner', async () => {
    const r = await createEventAction(null, form({ title: 'Team lunch', startsAt: '', capacity: '3' }));
    expect(r?.error).toBeUndefined();
    expect(r?.fields).toEqual({ startsAt: 'Enter a date and time' });
  });
});

describe('database rules', () => {
  it('B: T22 (V20) a waitlisted spot also counts as active', async () => {
    const { rows } = await pool.query<{ id: string }>(
      `insert into event (title, starts_at, capacity) values ('Team lunch', now() + interval '1 day', 1) returning id`,
    );
    const insert = (status: string, seq: number) =>
      pool.query(
        `insert into spot (event_id, first_name, last_name, email_normalized, status, seq, token_hash)
         values ($1, 'Anna', 'Kim', 'anna@example.com', $2, $3, $4)`,
        [rows[0].id, status, seq, `hash-${seq}`],
      );
    await insert('waitlisted', 1);
    await expect(insert('confirmed', 2)).rejects.toMatchObject({ code: '23505', constraint: 'spot_active_email' });
  });
});

describe('create-rejected banner (re-review)', () => {
  it('B: a start without a zone is a field error, not "has passed"', async () => {
    const f = new FormData();
    for (const [k, v] of Object.entries({ title: 'Team lunch', startsAt: '2026-12-25 12:00', capacity: '3' })) f.set(k, v);
    const r = await createEventAction(null, f);
    expect(r?.error).toBeUndefined();
    expect(r?.fields).toEqual({ startsAt: 'Enter a date and time' });
  });
});
