'use client';

import Link from 'next/link';
import { useActionState, useEffect, useRef } from 'react';
import { createEventAction, type FormState } from '../../actions.ts';
import { StartsAtInput } from '../../ui/StartsAtInput.tsx';

export default function CreateEventPage() {
  const [state, action, pending] = useActionState<FormState, FormData>(createEventAction, null);
  const form = useRef<HTMLFormElement>(null);
  const f = state?.fields ?? {};
  const v = state?.values ?? {};

  // Forms guide: after a failed submit, focus the first invalid field.
  useEffect(() => {
    form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [state]);

  return (
    <main className="wrap">
      <header className="page-head">
        <h1>Create event</h1>
      </header>
      <section className="card form-card narrow" aria-label="New event">
        <form ref={form} action={action} noValidate aria-describedby={state?.error ? 'form-e' : undefined} aria-busy={pending || undefined}>
          {state?.error && (
            <p className="form-error" role="alert" id="form-e">
              {state.error}
            </p>
          )}
          <fieldset disabled={pending}>
            <div className="field">
              <label htmlFor="title">Title</label>
              <input
                className="input"
                id="title"
                name="title"
                type="text"
                maxLength={100}
                autoComplete="off"
                required
                defaultValue={v.title}
                aria-invalid={f.title ? true : undefined}
                aria-describedby={f.title ? 'title-e' : undefined}
              />
              {f.title && (
                <p className="error" id="title-e">
                  {f.title}
                </p>
              )}
            </div>
            <StartsAtInput
              key={v.startsAtLocal}
              defaultLocal={v.startsAtLocal}
              error={f.startsAt}
              describedBy={state?.error ? 'form-e' : undefined}
            />
            <div className="field">
              <label htmlFor="capacity">Capacity</label>
              <input
                className="input num"
                id="capacity"
                name="capacity"
                type="number"
                min={1}
                max={1000}
                inputMode="numeric"
                required
                defaultValue={v.capacity}
                aria-invalid={f.capacity ? true : undefined}
                aria-describedby={f.capacity ? 'capacity-e' : 'capacity-h'}
              />
              {f.capacity ? (
                <p className="error" id="capacity-e">
                  {f.capacity}
                </p>
              ) : (
                <p className="hint" id="capacity-h">
                  Between 1 and 1000
                </p>
              )}
            </div>
            <div className="actions">
              <button className="btn btn-primary" type="submit" aria-busy={pending || undefined}>
                {pending ? (
                  <>
                    <span className="spinner" aria-hidden="true" />
                    Creating event
                  </>
                ) : (
                  'Create event'
                )}
              </button>
              <Link className="btn btn-secondary" href="/">
                All events
              </Link>
            </div>
          </fieldset>
        </form>
      </section>
    </main>
  );
}
