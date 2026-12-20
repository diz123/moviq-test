// The only module the app imports for data. Design: Types & contracts.
import { eq } from 'drizzle-orm';
import { db } from '../db/client.ts';
import { event } from '../db/schema.ts';
import { isUuid, parseEventInput } from './parse.ts';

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

export async function getEventPage(id: string, opts: Options = {}): Promise<EventPage | null> {
  if (!isUuid(id)) return null;
  const [ev] = await db.select().from(event).where(eq(event.id, id));
  if (!ev) return null;
  const now = opts.now ?? new Date();
  // shortcut: lists stay empty until signup exists (ticket 002 fills attending and waitlist).
  return {
    id: ev.id,
    title: ev.title,
    startsAt: ev.startsAt,
    capacity: ev.capacity,
    seatsLeft: ev.capacity,
    started: now >= ev.startsAt,
    attending: [],
    waitlist: [],
  };
}
