// Ticket 002 (lane L, locked): T20 (V15) against the real server over HTTP, its whole output captured.
import { type ChildProcess, execFileSync, spawn } from 'node:child_process';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createEvent, signup } from '../src/seats/index.ts';
import './helpers/db.ts';

const port = 3100;
const base = `http://127.0.0.1:${port}`;
let server: ChildProcess;
let output = '';

beforeAll(async () => {
  // The image's build is older than the mounted source: build what is being tested.
  execFileSync('node_modules/.bin/next', ['build'], { stdio: 'ignore' });
  server = spawn('node', ['scripts/start.ts'], { env: { ...process.env, PORT: String(port) } });
  for (const stream of [server.stdout!, server.stderr!]) stream.on('data', (d) => (output += String(d)));
  for (let i = 0; i < 100 && !output.includes('Ready'); i++) await new Promise((r) => setTimeout(r, 200));
  if (!output.includes('Ready')) throw new Error(`server did not start:\n${output}`);
}, 300_000);

afterAll(() => {
  server?.kill('SIGTERM');
});

describe('T20 (V15) status page over HTTP', () => {
  it('sends Referrer-Policy: no-referrer, and no line of the server output contains the token', async () => {
    const ev = await createEvent({ title: 'Team lunch', startsAt: new Date(Date.now() + 86_400_000).toISOString(), capacity: '2' });
    if (!ev.ok) throw new Error('create failed');
    const r = await signup(ev.id, { firstName: 'Anna', lastName: 'Kim', email: 'anna@example.com' });
    if (!r.ok) throw new Error('signup failed');

    const page = await fetch(`${base}/s/${r.token}`);
    expect(page.status).toBe(200);
    expect(page.headers.get('referrer-policy')).toBe('no-referrer');
    expect(await page.text()).toContain('You’re confirmed');

    const altered = r.token.slice(0, -1) + (r.token.endsWith('A') ? 'B' : 'A');
    const missing = await fetch(`${base}/s/${altered}`);
    expect(missing.status).toBe(404);
    expect(missing.headers.get('referrer-policy')).toBe('no-referrer');

    await new Promise((res) => setTimeout(res, 500));
    expect(output).toContain('Ready');
    for (const t of [r.token, altered]) expect(output).not.toContain(t);
  });
});
