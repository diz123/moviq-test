'use client';

import { useEffect, useState } from 'react';

/** A `datetime-local` value read in the browser's zone, as a UTC ISO string ('' when empty or invalid). */
export function localInputToUtc(value: string): string {
  const d = new Date(value);
  return value && !Number.isNaN(d.getTime()) ? d.toISOString() : '';
}

/** The visible local input plus the hidden UTC `startsAt` the server reads (design decision O1). */
export function StartsAtInput({ defaultLocal, error }: { defaultLocal?: string; error?: string }) {
  const [local, setLocal] = useState(defaultLocal ?? '');
  const [zone, setZone] = useState('');
  useEffect(() => {
    const offset = new Intl.DateTimeFormat('en-GB', { timeZoneName: 'shortOffset' })
      .formatToParts(new Date())
      .find((p) => p.type === 'timeZoneName')?.value;
    setZone(offset ?? '');
  }, []);
  const describedBy = [error && 'start-e', 'start-h'].filter(Boolean).join(' ');
  return (
    <div className="field">
      <label htmlFor="start">Date and time</label>
      <input
        className="input num"
        id="start"
        name="startsAtLocal"
        type="datetime-local"
        required
        value={local}
        onChange={(e) => setLocal(e.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
      />
      <input type="hidden" name="startsAt" value={localInputToUtc(local)} />
      {error && (
        <p className="error" id="start-e">
          {error}
        </p>
      )}
      <p className="hint" id="start-h">
        Your time zone: {zone || '…'}
      </p>
      <noscript>
        <p className="error">JavaScript is needed to create an event, to read your time zone.</p>
      </noscript>
    </div>
  );
}
