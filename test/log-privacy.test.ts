// Ticket 002 review F2 (B:, not locked): a database error during signup must not carry the attendee's name or email.
import { inspect } from 'node:util';
import { describe, expect, it, vi } from 'vitest';
import { signupAction } from '../src/app/actions.ts';
import { createEvent, signup } from '../src/seats/index.ts';
import { pool } from './helpers/db.ts';

const now = new Date('2026-12-18T03:00:00.000Z');
const secrets = ['Bao', 'Tranh', 'bao.tranh@example.com'];

/** Everything written to the console, stdout and stderr while `fn` runs, plus the thrown error as Node prints it. */
async function logged(fn: () => Promise<unknown>): Promise<string> {
  const lines: string[] = [];
  const spies = [
    ...(['log', 'info', 'warn', 'error', 'debug'] as const).map((m) =>
      vi.spyOn(console, m).mockImplementation((...a: unknown[]) => void lines.push(a.map((x) => inspect(x, { depth: null })).join(' '))),
    ),
    ...[process.stdout, process.stderr].map((s) =>
      vi.spyOn(s, 'write').mockImplementation((chunk: unknown) => (lines.push(String(chunk)), true)),
    ),
  ];
  vi.useFakeTimers({ toFake: ['Date'], now });
  try {
    await fn();
    lines.push('(no error thrown)');
  } catch (e) {
    lines.push(inspect(e, { depth: null, showHidden: true }), String((e as Error).stack));
  } finally {
    vi.useRealTimers();
    for (const s of spies) s.mockRestore();
  }
  return lines.join('\n');
}

describe('B: F2 — no personal data in errors', () => {
  it('a non-email database error during signup leaves the name and email out of every log line', async () => {
    const ev = await createEvent({ title: 'Team lunch', startsAt: '2026-12-19T05:00:00.000Z', capacity: '3' }, { now });
    if (!ev.ok) throw new Error('create failed');
    expect((await signup(ev.id, { firstName: 'Anna', lastName: 'Kim', email: 'anna@example.com' }, { now })).ok).toBe(true);
    // Rewind the sequence so the next insert clashes on (event_id, seq), not on the email index.
    await pool.query('update event set next_seq = 1 where id = $1', [ev.id]);

    const form = new FormData();
    for (const [k, v] of Object.entries({ eventId: ev.id, firstName: 'Bao', lastName: 'Tranh', email: 'bao.tranh@example.com' })) form.set(k, v);
    const out = await logged(() => signupAction(null, form));

    expect(out).toContain('database query failed (23505)');
    for (const s of secrets) expect(out).not.toContain(s);
  });
});
