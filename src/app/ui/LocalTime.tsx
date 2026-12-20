'use client';

import { useEffect, useState } from 'react';

/** "Sun 20 Dec 2026, 12:00 (GMT+7)" in the given IANA zone. */
export function formatInZone(date: Date, timeZone: string): string {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone,
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
      timeZoneName: 'shortOffset',
    })
      .formatToParts(date)
      .map((p) => [p.type, p.value]),
  );
  return `${parts.weekday} ${parts.day} ${parts.month} ${parts.year}, ${parts.hour}:${parts.minute} (${parts.timeZoneName})`;
}

/** The time in the zone of whoever runs this: the viewer, when it runs in the browser. */
export function formatLocal(iso: string): string {
  return formatInZone(new Date(iso), Intl.DateTimeFormat().resolvedOptions().timeZone);
}

/** Formats on the client only: the server does not know the viewer's zone (spec assumption). */
export function LocalTime({ iso, className }: { iso: string; className?: string }) {
  const [text, setText] = useState('');
  useEffect(() => {
    setText(formatLocal(iso));
  }, [iso]);
  return (
    <time className={className} dateTime={iso}>
      {text || '\u00a0'}
    </time>
  );
}
