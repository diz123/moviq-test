'use server';

import { redirect } from 'next/navigation';
import { createEvent, type FieldErrors } from '../seats/index.ts';

export type FormState = { fields?: FieldErrors; error?: string; values?: Record<string, string> } | null;

function values(form: FormData): Record<string, string> {
  return Object.fromEntries([...form.entries()].filter((e): e is [string, string] => typeof e[1] === 'string'));
}

export async function createEventAction(_prev: FormState, form: FormData): Promise<FormState> {
  const raw = values(form);
  const r = await createEvent(raw);
  if (!r.ok) return { fields: r.fields, values: raw };
  redirect(`/events/${r.id}`);
}
