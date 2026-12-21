// The only module the app imports for data. Design: Types & contracts.
import { and, asc, count, eq, gt, inArray, lt, sql } from 'drizzle-orm';
import { db } from '../db/client.ts';
import { event, spot } from '../db/schema.ts';
import { type LockedEvent, QueryFailed, withEventLock } from './lock.ts';
import { isUuid, parseEventInput, parseSignupInput } from './parse.ts';
import { hashToken, newToken } from './token.ts';

/** The demo seed's event (scripts/seed.ts), a fixed UUIDv7; pages label it "Demo data". */
export const DEMO_EVENT_ID = '01a29335-6600-7ca8-9d1b-edbd07b8a591';

export { PAST_START } from './parse.ts';

export type SpotStatus = 'confirmed' | 'waitlisted' | 'cancelled';

export type Field = 'title' | 'startsAt' | 'capacity' | 'firstName' | 'lastName' | 'email';
export type FieldErrors = Partial<Record<Field, string>>;

export interface EventSummary {
  id: string;
  title: string;
  startsAt: Date;
  capacity: number;
  seatsLeft: number;
  started: boolean;
}
export interface PublicSpot {
  name: string;
  position: number | null;
}
export interface EventPage extends EventSummary {
  attending: PublicSpot[];
  waitlist: PublicSpot[];
}

export interface SpotView {
  event: EventSummary;
  firstName: string;
  status: SpotStatus;
  position: number | null;
}

export type SignupResult =
  | { ok: true; token: string; status: 'confirmed' | 'waitlisted' }
  | { ok: false; error: 'not_found' | 'started' | 'duplicate_email' }
  | { ok: false; error: 'invalid'; fields: FieldErrors };

export type CancelResult =
  | { ok: true; status: 'cancelled'; promoted: boolean }
  | { ok: false; error: 'not_found' | 'already_cancelled' | 'started' };

export type CreateResult = { ok: true; id: string } | { ok: false; error: 'invalid'; fields: FieldErrors };

export interface Options {
  now?: Date;
  hooks?: {
    beforeLock?: () => Promise<void>;
    beforeCommit?: () => Promise<void>;
  };
}

export async function createEvent(raw: Record<string, unknown>, opts: Options = {}): Promise<CreateResult> {
  const parsed = parseEventInput(raw, opts.now ?? new Date());
  if (!parsed.ok) return { ok: false, error: 'invalid', fields: parsed.fields };
  const [row] = await db.insert(event).values(parsed.value).returning({ id: event.id });
  return { ok: true, id: row.id };
}

function summary(ev: LockedEvent, confirmed: number, now: Date): EventSummary {
  return {
    id: ev.id,
    title: ev.title,
    startsAt: ev.startsAt,
    capacity: ev.capacity,
    seatsLeft: Math.max(0, ev.capacity - confirmed),
    started: now >= ev.startsAt,
  };
}

/** "Anna K.": the public form of a name (I4). */
function publicName(firstName: string, lastName: string): string {
  return `${firstName} ${[...lastName][0]}.`;
}

export async function listUpcoming(opts: Options = {}): Promise<EventSummary[]> {
  const now = opts.now ?? new Date();
  // One query: each upcoming event with its Confirmed count; started events are hidden (V22, as V12 counts "started").
  const rows = await db
    .select({ ev: event, confirmed: sql<number>`count(${spot.id}) filter (where ${spot.status} = 'confirmed')`.mapWith(Number) })
    .from(event)
    .leftJoin(spot, eq(spot.eventId, event.id))
    .where(gt(event.startsAt, now))
    .groupBy(event.id)
    .orderBy(asc(event.startsAt), asc(event.id));
  return rows.map((r) => summary(r.ev, r.confirmed, now));
}

export async function getEventPage(id: string, opts: Options = {}): Promise<EventPage | null> {
  if (!isUuid(id)) return null;
  const [ev] = await db.select().from(event).where(eq(event.id, id));
  if (!ev) return null;
  // No email column is selected: the page cannot show what it never reads (I4).
  const spots = await db
    .select({ firstName: spot.firstName, lastName: spot.lastName, status: spot.status })
    .from(spot)
    .where(and(eq(spot.eventId, id), inArray(spot.status, ['confirmed', 'waitlisted'])))
    .orderBy(asc(spot.seq));
  const attending = spots.filter((s) => s.status === 'confirmed');
  const waiting = spots.filter((s) => s.status === 'waitlisted');
  return {
    ...summary(ev, attending.length, opts.now ?? new Date()),
    attending: attending.map((s) => ({ name: publicName(s.firstName, s.lastName), position: null })),
    waitlist: waiting.map((s, i) => ({ name: publicName(s.firstName, s.lastName), position: i + 1 })),
  };
}

export async function signup(eventId: string, raw: Record<string, unknown>, opts: Options = {}): Promise<SignupResult> {
  if (!isUuid(eventId)) return { ok: false, error: 'not_found' };
  const parsed = parseSignupInput(raw);
  if (!parsed.ok) return { ok: false, error: 'invalid', fields: parsed.fields };
  const { firstName, lastName, email } = parsed.value;
  const now = opts.now ?? new Date();
  try {
    const result = await withEventLock(eventId, opts, async (tx, ev): Promise<SignupResult> => {
      if (now >= ev.startsAt) return { ok: false, error: 'started' };
      const [{ n }] = await tx
        .select({ n: count() })
        .from(spot)
        .where(and(eq(spot.eventId, eventId), eq(spot.status, 'confirmed')));
      const status = n < ev.capacity ? 'confirmed' : 'waitlisted';
      await tx.update(event).set({ nextSeq: ev.nextSeq + 1 }).where(eq(event.id, eventId));
      const { token, hash } = newToken();
      // The duplicate rule is the database's: a second active spot for this email fails here (design Deviation, ticket 002).
      await tx.insert(spot).values({
        eventId,
        firstName,
        lastName,
        emailNormalized: email,
        status,
        seq: ev.nextSeq,
        tokenHash: hash,
      });
      return { ok: true, token, status };
    });
    return result ?? { ok: false, error: 'not_found' };
  } catch (e) {
    // I2: the partial unique index on active spots refused a second active spot for this email.
    if (e instanceof QueryFailed && e.code === '23505' && e.constraint === 'spot_active_email') {
      return { ok: false, error: 'duplicate_email' };
    }
    throw e;
  }
}

export async function getSpot(token: string, opts: Options = {}): Promise<SpotView | null> {
  const [row] = await db
    .select({ spot, event })
    .from(spot)
    .innerJoin(event, eq(event.id, spot.eventId))
    .where(eq(spot.tokenHash, hashToken(token)));
  if (!row) return null;
  const counted = async (status: 'confirmed' | 'waitlisted', beforeSeq?: number) => {
    const [r] = await db
      .select({ n: count() })
      .from(spot)
      .where(
        and(
          eq(spot.eventId, row.event.id),
          eq(spot.status, status),
          beforeSeq === undefined ? undefined : lt(spot.seq, beforeSeq),
        ),
      );
    return r.n;
  };
  return {
    event: summary(row.event, await counted('confirmed'), opts.now ?? new Date()),
    firstName: row.spot.firstName,
    status: row.spot.status,
    position: row.spot.status === 'waitlisted' ? 1 + (await counted('waitlisted', row.spot.seq)) : null,
  };
}

export async function cancel(token: string, opts: Options = {}): Promise<CancelResult> {
  const [found] = await db.select({ id: spot.id, eventId: spot.eventId }).from(spot).where(eq(spot.tokenHash, hashToken(token)));
  if (!found) return { ok: false, error: 'not_found' };
  const now = opts.now ?? new Date();
  const result = await withEventLock(found.eventId, opts, async (tx, ev): Promise<CancelResult> => {
    // Re-read under the lock: a cancel of the same link may have committed while this one waited (T28).
    const [current] = await tx.select({ status: spot.status }).from(spot).where(eq(spot.id, found.id));
    if (!current) return { ok: false, error: 'not_found' };
    if (current.status === 'cancelled') return { ok: false, error: 'already_cancelled' }; // V10 before V12 (T14)
    if (now >= ev.startsAt) return { ok: false, error: 'started' };
    await tx.update(spot).set({ status: 'cancelled' }).where(eq(spot.id, found.id));
    switch (current.status) {
      case 'waitlisted':
        return { ok: true, status: 'cancelled', promoted: false };
      case 'confirmed':
        break;
      default: {
        const unknown: never = current.status;
        throw new Error(`unknown spot status ${String(unknown)}`);
      }
    }
    // I5: the freed seat goes to the lowest-seq waitlisted spot, in this transaction.
    const [head] = await tx
      .select({ id: spot.id })
      .from(spot)
      .where(and(eq(spot.eventId, found.eventId), eq(spot.status, 'waitlisted')))
      .orderBy(asc(spot.seq))
      .limit(1);
    if (head) await tx.update(spot).set({ status: 'confirmed' }).where(eq(spot.id, head.id));
    return { ok: true, status: 'cancelled', promoted: Boolean(head) };
  });
  return result ?? { ok: false, error: 'not_found' };
}
