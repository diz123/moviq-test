// Raw form input is parsed and checked once, here; the rest of src/seats trusts the types.
import type { FieldErrors } from './index.ts';

/** The start-time message for a valid instant at or before now (the create-rejected screen keys on it). */
export const PAST_START = 'Pick a time in the future';

const isoWithZone = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/;
const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A malformed id is "not found", never a Postgres cast error. */
export function isUuid(s: string): boolean {
  return uuidRe.test(s);
}

/** NFC-normalised and trimmed; limits count code points (see the README's assumptions). */
function text(v: unknown): string {
  return typeof v === 'string' ? v.normalize('NFC').trim() : '';
}

/** Date() rolls an impossible day or hour (30 February, 24:00) over to a later one: the input's own date and time must survive. */
function sameWallClock(input: string, d: Date): boolean {
  const z = input.match(/([+-])(\d{2}):(\d{2})$/);
  const offsetMin = z ? (z[1] === '-' ? -1 : 1) * (Number(z[2]) * 60 + Number(z[3])) : 0;
  return new Date(d.getTime() + offsetMin * 60_000).toISOString().slice(0, 16) === input.slice(0, 16);
}

function length(s: string): number {
  return [...s].length;
}

export function parseEventInput(
  raw: Record<string, unknown>,
  now: Date,
): { ok: true; value: { title: string; startsAt: Date; capacity: number } } | { ok: false; fields: FieldErrors } {
  const fields: FieldErrors = {};

  const title = text(raw.title);
  if (length(title) < 1) fields.title = 'Enter a title';
  else if (length(title) > 100) fields.title = 'Use 100 characters or fewer';

  // Only a full ISO date-time with its zone: a string without one would be read in the server's zone.
  const start = text(raw.startsAt);
  const startsAt = isoWithZone.test(start) ? new Date(start) : new Date(NaN);
  if (Number.isNaN(startsAt.getTime()) || !sameWallClock(start, startsAt)) fields.startsAt = 'Enter a date and time';
  else if (startsAt <= now) fields.startsAt = PAST_START;

  const cap = text(raw.capacity);
  const capacity = /^\d+$/.test(cap) ? Number(cap) : NaN;
  if (!(capacity >= 1 && capacity <= 1000)) fields.capacity = 'Enter a number from 1 to 1000';

  if (Object.keys(fields).length) return { ok: false, fields };
  return { ok: true, value: { title, startsAt, capacity } };
}

// shortcut: a format check only; whether the address receives mail is never checked (no email is sent).
const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function name(v: unknown, empty: string, fields: FieldErrors, key: 'firstName' | 'lastName'): string {
  const s = text(v);
  if (length(s) < 1) fields[key] = empty;
  else if (length(s) > 80) fields[key] = 'Use 80 characters or fewer';
  return s;
}

export function parseSignupInput(
  raw: Record<string, unknown>,
): { ok: true; value: { firstName: string; lastName: string; email: string } } | { ok: false; fields: FieldErrors } {
  const fields: FieldErrors = {};
  const firstName = name(raw.firstName, 'Enter your first name', fields, 'firstName');
  const lastName = name(raw.lastName, 'Enter your last name', fields, 'lastName');
  const email = text(raw.email).toLowerCase();
  if (length(email) > 254 || !emailRe.test(email)) fields.email = 'Enter a valid email';
  if (Object.keys(fields).length) return { ok: false, fields };
  return { ok: true, value: { firstName, lastName, email } };
}
