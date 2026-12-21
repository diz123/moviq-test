// The home page lists upcoming events soonest first and hides events that have started.
import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import Home from '../src/app/(home)/page.tsx';
import { cancel, createEvent, listUpcoming, signup } from '../src/seats/index.ts';
import './helpers/db.ts';
import { text } from './helpers/next.ts';

const now = new Date('2026-12-18T03:00:00.000Z');
const day = 86_400_000;

async function eventAt(title: string, startsAt: Date, capacity = 5): Promise<string> {
  // Created at an earlier clock, so a start that is past by `now` is still accepted.
  const r = await createEvent({ title, startsAt: startsAt.toISOString(), capacity: String(capacity) }, { now: new Date(startsAt.getTime() - 7 * day) });
  if (!r.ok) throw new Error(`create failed: ${JSON.stringify(r)}`);
  return r.id;
}

async function fill(eventId: string, n: number, prefix: string): Promise<string[]> {
  const tokens: string[] = [];
  for (let i = 0; i < n; i++) {
    const r = await signup(eventId, { firstName: `${prefix}${i}`, lastName: 'Lê', email: `${prefix}${i}@example.com` }, { now: new Date(now.getTime() - day * 30) });
    if (!r.ok) throw new Error(`signup failed: ${JSON.stringify(r)}`);
    tokens.push(r.token);
  }
  return tokens;
}

async function home(): Promise<string> {
  vi.useFakeTimers({ toFake: ['Date'], now });
  try {
    return renderToString(await Home());
  } finally {
    vi.useRealTimers();
  }
}

describe('T24 (V22) upcoming events, soonest first', () => {
  it('T24: yesterday, in 2 days, tomorrow → tomorrow, then in 2 days; yesterday hidden; Create event', async () => {
    await eventAt('Yesterday standup', new Date(now.getTime() - day));
    await eventAt('In two days retro', new Date(now.getTime() + 2 * day));
    await eventAt('Tomorrow lunch', new Date(now.getTime() + day));

    expect((await listUpcoming({ now })).map((e) => e.title)).toEqual(['Tomorrow lunch', 'In two days retro']);

    const html = await home();
    const page = text(html);
    expect(page).toContain('Upcoming events');
    expect(page.indexOf('Tomorrow lunch')).toBeGreaterThanOrEqual(0);
    expect(page.indexOf('Tomorrow lunch')).toBeLessThan(page.indexOf('In two days retro'));
    expect(page).not.toContain('Yesterday standup');
    expect(page).toContain('Create event');
    expect(html).toContain('href="/events/new"');
  });

  it('T24b: an event starting exactly now is hidden; one a minute later is listed', async () => {
    await eventAt('Starts now', now);
    await eventAt('Starts in a minute', new Date(now.getTime() + 60_000));
    expect((await listUpcoming({ now })).map((e) => e.title)).toEqual(['Starts in a minute']);
    const page = text(await home());
    expect(page).not.toContain('Starts now');
    expect(page).toContain('Starts in a minute');
  });

  it('T24c: cards show seats left, the waitlist note, the meter and a link; cancelled spots are not counted', async () => {
    const full = await eventAt('Full lunch', new Date(now.getTime() + day), 3);
    await fill(full, 4, 'f');
    const open = await eventAt('Open retro', new Date(now.getTime() + 2 * day), 12);
    await fill(open, 7, 'o');
    const [gone] = await fill(open, 1, 'x');
    expect((await cancel(gone, { now })).ok).toBe(true);

    const html = await home();
    const page = text(html);
    expect(page).toContain('0 seats left');
    expect(page).toContain('of 3, waitlist open');
    expect(page).toContain('5 seats left');
    expect(page).toContain('of 12');
    expect(html).toContain('aria-label="3 of 3 seats taken"');
    expect(html).toContain('aria-label="7 of 12 seats taken"');
    expect(html).toContain(`href="/events/${full}"`);
    expect(html).toContain(`href="/events/${open}"`);
  });

  it.each([
    ['no events', async () => {}],
    ['only started events', async () => void (await eventAt('Over already', new Date(now.getTime() - 60_000)))],
  ])('T24d: %s → the empty state with Create event', async (_name, setup) => {
    await setup();
    const html = await home();
    const page = text(html);
    expect(page).toContain('Upcoming events');
    expect(page).toContain('No upcoming events');
    expect(page).toContain('Events you create show up here, soonest first.');
    expect(page).toContain('Create event');
    expect(html).toContain('href="/events/new"');
  });
});
