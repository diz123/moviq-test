// Demo data for `docker compose up`: never run outside the demo (only compose's app service sets SEED_DEMO).
import { count } from 'drizzle-orm';
import { db } from '../src/db/client.ts';
import { event, spot } from '../src/db/schema.ts';
import { DEMO_EVENT_ID } from '../src/seats/index.ts';
import { hashToken, newToken } from '../src/seats/token.ts';

/** Public on purpose: the README's demo cancel link. Only its hash is stored, like any other token (I3). */
export const DEMO_TOKEN = 'demo-only-cancel-link-not-a-secret-00000000';

const HOUR = 3_600_000;
const PEOPLE = [
  ['Anna', 'Kim', 'anna.kim@example.com', 'confirmed'],
  ['An', 'Nguyễn', 'an.nguyen@example.com', 'confirmed'],
  ['Carlos', 'Rivera', 'carlos.rivera@example.com', 'confirmed'],
  ['Bích Ngọc', 'Trần', 'bichngoc.tran@example.com', 'waitlisted'],
  ['Minh Khôi', 'Lê', 'minhkhoi.le@example.com', 'waitlisted'],
] as const;

/** One full event with a waitlist; Anna Kim holds the demo link. Does nothing if any event exists. */
export async function seed(opts: { now?: Date } = {}): Promise<'seeded' | 'skipped'> {
  const now = opts.now ?? new Date();
  // Not through withEventLock/signup: it needs the fixed demo token, and it only writes a new event into an empty database before the server starts.
  return db.transaction(async (tx) => {
    const [{ n }] = await tx.select({ n: count() }).from(event);
    if (n > 0) return 'skipped';
    // 7 days ahead, on the hour: still upcoming for a week of demos.
    const startsAt = new Date(Math.floor((now.getTime() + 7 * 24 * HOUR) / HOUR) * HOUR);
    const [ev] = await tx
      .insert(event)
      .values({ id: DEMO_EVENT_ID, title: 'Team lunch at Quán Hiên Nhà', startsAt, capacity: 3, nextSeq: PEOPLE.length + 1 })
      .returning({ id: event.id });
    await tx.insert(spot).values(
      PEOPLE.map(([firstName, lastName, emailNormalized, status], i) => ({
        eventId: ev.id,
        firstName,
        lastName,
        emailNormalized,
        status,
        seq: i + 1,
        tokenHash: i === 0 ? hashToken(DEMO_TOKEN) : newToken().hash,
      })),
    );
    return 'seeded';
  });
}

/** Seeds only when SEED_DEMO is exactly "1": anything else, or nothing, writes nothing. */
export async function seedIfDemo(
  env: Record<string, string | undefined>,
  opts: { now?: Date } = {},
): Promise<'seeded' | 'skipped'> {
  return env.SEED_DEMO === '1' ? seed(opts) : 'skipped';
}
