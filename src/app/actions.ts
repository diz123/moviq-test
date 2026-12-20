'use server';

import { notFound, redirect } from 'next/navigation';
import { cancel, createEvent, PAST_START, signup, type FieldErrors } from '../seats/index.ts';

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

export async function signupAction(_prev: FormState, form: FormData): Promise<FormState> {
  const raw = values(form);
  const r = await signup(raw.eventId ?? '', raw);
  if (r.ok) redirect(`/s/${r.token}`);
  if (r.error === 'not_found') notFound();
  if (r.error === 'invalid') return { fields: r.fields, values: raw };
  if (r.error === 'duplicate_email') return { fields: { email: 'This email is already signed up for this event' }, values: raw };
  return { error: 'Signup closed — this event has started.', values: raw };
}

export async function cancelAction(form: FormData): Promise<void> {
  const raw = form.get('token');
  const token = typeof raw === 'string' ? raw : '';
  const r = await cancel(token);
  if (!r.ok && r.error === 'not_found') notFound();
  // The token matched a spot, so it is safe to put back in the URL. Already cancelled or started: the page says which.
  redirect(r.ok ? `/s/${token}?cancelled=1` : `/s/${token}`);
}
