// A start time that names a day or hour that does not exist is rejected, not rolled over to a later date.
import { describe, expect, it } from 'vitest';
import { createEvent } from '../src/seats/index.ts';
import { countEvents, pool } from './helpers/db.ts';

const now = new Date('2026-12-18T03:00:00.000Z');

describe('create event: impossible start dates', () => {
  it.each([
    ['2027-02-30T10:00Z'], // 30 February
    ['2027-02-29T10:00Z'], // 29 February in a year that is not a leap year
    ['2027-04-31T10:00+07:00'], // 31 April, with an offset
    ['2027-01-01T24:00Z'], // hour 24
  ])('start %s is rejected with "Enter a date and time" and nothing is saved', async (startsAt) => {
    const r = await createEvent({ title: 'Team lunch', startsAt, capacity: '3' }, { now });
    expect(r).toMatchObject({ ok: false, fields: { startsAt: 'Enter a date and time' } });
    expect(await countEvents()).toBe(0);
  });

  it.each([
    ['2028-02-29T10:00Z', '2028-02-29T10:00:00.000Z'], // a real leap day
    ['2027-03-01T05:00+07:00', '2027-02-28T22:00:00.000Z'], // a real local date whose UTC date is the day before
    ['2027-01-01T00:30-05:00', '2027-01-01T05:30:00.000Z'], // a negative offset
  ])('start %s is a real date and is saved as %s', async (startsAt, utc) => {
    const r = await createEvent({ title: 'Team lunch', startsAt, capacity: '3' }, { now });
    expect(r.ok).toBe(true);
    const { rows } = await pool.query('select starts_at from event');
    expect(rows.map((x: { starts_at: Date }) => x.starts_at.toISOString())).toEqual([utc]);
  });
});
