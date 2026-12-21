'use client';

import { useActionState, useEffect, useRef } from 'react';
import { signupAction, type FormState } from '../actions.ts';

type Name = 'firstName' | 'lastName' | 'email';
const FIELDS: { name: Name; id: string; label: string; type?: string; autoComplete: string; maxLength?: number }[] = [
  { name: 'firstName', id: 'fn', label: 'First name', autoComplete: 'given-name', maxLength: 80 },
  { name: 'lastName', id: 'ln', label: 'Last name', autoComplete: 'family-name', maxLength: 80 },
  { name: 'email', id: 'em', label: 'Email', type: 'email', autoComplete: 'email' },
];

/** The box-office signup form. `nextPosition` is set when the event is full; it may be stale by the time the form is sent, and the server decides the real position. */
export function SignupForm({ eventId, nextPosition }: { eventId: string; nextPosition: number | null }) {
  const [state, action, pending] = useActionState<FormState, FormData>(signupAction, null);
  const form = useRef<HTMLFormElement>(null);
  const f = state?.fields ?? {};
  const v = state?.values ?? {};

  // Forms guide: after a failed submit, focus the first invalid field.
  useEffect(() => {
    form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [state]);

  return (
    <form
      ref={form}
      action={action}
      noValidate
      aria-describedby={state?.error ? 'su-e' : undefined}
      aria-busy={pending || undefined}
    >
      <h2 id="su-h">Sign up</h2>
      {state?.error && (
        <p className="form-error" role="alert" id="su-e">
          {state.error}
        </p>
      )}
      <input type="hidden" name="eventId" value={eventId} />
      <fieldset disabled={pending}>
        <div className="fields">
          {FIELDS.map(({ name, id, label, type, autoComplete, maxLength }) => {
            const describedBy = [f[name] && `${id}-e`, name === 'email' && 'em-h'].filter(Boolean).join(' ');
            return (
              <div className="field" key={name}>
                <label htmlFor={id}>{label}</label>
                <input
                  className="input"
                  id={id}
                  name={name}
                  type={type ?? 'text'}
                  autoComplete={autoComplete}
                  maxLength={maxLength}
                  required
                  defaultValue={v[name]}
                  aria-invalid={f[name] ? true : undefined}
                  aria-describedby={describedBy || undefined}
                />
                {f[name] && (
                  <p className="error" id={`${id}-e`}>
                    {f[name]}
                  </p>
                )}
                {name === 'email' && (
                  <p className="hint" id="em-h">
                    Not shown on this page.
                  </p>
                )}
              </div>
            );
          })}
        </div>
        <div className="submit">
          {nextPosition !== null && (
            <p className="full-line num" id="full-l">{`Full — you’ll join the waitlist at position ${nextPosition}`}</p>
          )}
          <button
            className="btn btn-primary"
            type="submit"
            aria-busy={pending || undefined}
            aria-describedby={nextPosition !== null ? 'full-l' : undefined}
          >
            {pending ? (
              <>
                <span className="spinner" aria-hidden="true" />
                Signing up
              </>
            ) : (
              'Sign up'
            )}
          </button>
        </div>
      </fieldset>
    </form>
  );
}
