'use client';

import { useEffect, useState } from 'react';

/** A `datetime-local` value read in the browser's zone, as a UTC ISO string ('' when empty or invalid). */
export function localInputToUtc(value: string): string {
  const d = new Date(value);
  return value && !Number.isNaN(d.getTime()) ? d.toISOString() : '';
}

/** "GMT+7": the browser's offset on the given date (it can differ across a DST change). */
function offsetOn(date: Date): string {
  return (
    new Intl.DateTimeFormat('en-GB', { timeZoneName: 'shortOffset' }).formatToParts(date).find((p) => p.type === 'timeZoneName')
      ?.value ?? ''
  );
}

/**
 * The visible local input plus the hidden UTC `startsAt` the server reads (design decision O1).
 * Both the UTC value and the zone hint are worked out only in the browser: a server render
 * (after a failed submit) would read the local time in the server's zone.
 */
export function StartsAtInput({
  defaultLocal,
  error,
  describedBy: extra,
}: {
  defaultLocal?: string;
  error?: string;
  describedBy?: string;
}) {
  const [local, setLocal] = useState(defaultLocal ?? '');
  const [inBrowser, setInBrowser] = useState(false);
  useEffect(() => setInBrowser(true), []);

  const utc = inBrowser ? localInputToUtc(local) : '';
  const zone = inBrowser ? offsetOn(utc ? new Date(utc) : new Date()) : '';
  const describedBy = [extra, error && !extra && 'start-e', 'start-h'].filter(Boolean).join(' ');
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
      <input type="hidden" name="startsAt" value={utc} />
      {error && !extra && (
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
