// The only module the app imports for data. Design: Types & contracts.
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

export async function createEvent(_raw: Record<string, unknown>, _opts?: Options): Promise<CreateResult> {
  throw new Error('not implemented');
}

export async function getEventPage(_id: string, _opts?: Options): Promise<EventPage | null> {
  throw new Error('not implemented');
}
