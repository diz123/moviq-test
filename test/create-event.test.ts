import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import EventPageRoute from '../src/app/events/[id]/page.tsx';
import { formatInZone } from '../src/app/ui/LocalTime.tsx';
import { localInputToUtc } from '../src/app/ui/StartsAtInput.tsx';
import { createEvent, getEventPage } from '../src/seats/index.ts';
import { countEvents, pool } from './helpers/db.ts';

const now = new Date('2026-12-18T03:00:00.000Z');
const lunch = { title: 'Team lunch', startsAt: '2026-12-19T05:00:00.000Z', capacity: '3' };

describe('create an event', () => {
  it('T1 (V1): Team lunch, capacity 3, shows on its event page with 3 seats left', async () => {
    const created = await createEvent(lunch, { now });
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    const page = await getEventPage(created.id, { now });
    expect(page).toEqual({
      id: created.id,
      title: 'Team lunch',
      startsAt: new Date('2026-12-19T05:00:00.000Z'),
      capacity: 3,
      seatsLeft: 3,
      started: false,
      attending: [],
      waitlist: [],
    });

    vi.useFakeTimers({ toFake: ['Date'], now });
    try {
      const html = renderToString(await EventPageRoute({ params: Promise.resolve({ id: created.id }) }));
      expect(html).toContain('Team lunch');
      expect(html).toContain('3 seats left');
    } finally {
      vi.useRealTimers();
    }
  });

  it('T2 (V2): a start one minute before now is rejected and nothing is stored', async () => {
    const r = await createEvent({ ...lunch, startsAt: '2026-12-18T02:59:00.000Z' }, { now });
    expect(r).toMatchObject({ ok: false, error: 'invalid', fields: { startsAt: expect.any(String) } });
    expect(await countEvents()).toBe(0);
  });

  it('T3 (V2): a start exactly at now is rejected and nothing is stored', async () => {
    const r = await createEvent({ ...lunch, startsAt: '2026-12-18T03:00:00.000Z' }, { now });
    expect(r).toMatchObject({ ok: false, error: 'invalid', fields: { startsAt: expect.any(String) } });
    expect(await countEvents()).toBe(0);
  });

  it('B1 (V2): a start one minute after now is accepted', async () => {
    const r = await createEvent({ ...lunch, startsAt: '2026-12-18T03:01:00.000Z' }, { now });
    expect(r.ok).toBe(true);
    expect(await countEvents()).toBe(1);
  });

  it.each([['not-a-date'], [undefined]])('B2 (V2): start %s is rejected and nothing is stored', async (startsAt) => {
    const r = await createEvent({ ...lunch, startsAt }, { now });
    expect(r).toMatchObject({ ok: false, error: 'invalid', fields: { startsAt: expect.any(String) } });
    expect(await countEvents()).toBe(0);
  });
});

describe('time zones', () => {
  it('T21 (V18): 12:00 entered in UTC+7 is sent and stored as 05:00 UTC, and shown in each viewer zone', async () => {
    const sent = localInputToUtc('2026-12-20T12:00');
    expect(sent).toBe('2026-12-20T05:00:00.000Z');

    const r = await createEvent({ ...lunch, startsAt: sent }, { now });
    expect(r.ok).toBe(true);
    const { rows } = await pool.query<{ utc: string }>(
      `select to_char(starts_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI') as utc from event`,
    );
    expect(rows[0].utc).toBe('2026-12-20T05:00');

    const stored = new Date(sent);
    expect(formatInZone(stored, 'Asia/Ho_Chi_Minh')).toContain('12:00 (GMT+7)');
    expect(formatInZone(stored, 'America/New_York')).toContain('00:00 (GMT-5)');
  });
});
