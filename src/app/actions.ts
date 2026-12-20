'use server';

import { redirect } from 'next/navigation';
import { createEvent, PAST_START, type FieldErrors } from '../seats/index.ts';

// Exported: the client create page types its useActionState with it (design Deviation, ticket 001).
export type FormState = { fields?: FieldErrors; error?: string; values?: Record<string, string> } | null;

function values(form: FormData): Record<string, string> {
  return Object.fromEntries([...form.entries()].filter((e): e is [string, string] => typeof e[1] === 'string'));
}

export async function createEventAction(_prev: FormState, form: FormData): Promise<FormState> {
  const raw = values(form);
  const r = await createEvent(raw);
  if (r.ok) redirect(`/events/${r.id}`);

  // create-rejected screen: everything else was fine, but the start time had passed by the time it arrived.
  const onlyStart = Object.keys(r.fields).length === 1;
  if (onlyStart && r.fields.startsAt === PAST_START) {
    return { error: 'This start time has passed. Pick a later time.', fields: r.fields, values: raw };
  }
  return { fields: r.fields, values: raw };
}

export async function signupAction(_prev: FormState, _form: FormData): Promise<FormState> {
  throw new Error('not implemented (ticket 002)');
}
