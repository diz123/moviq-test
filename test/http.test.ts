// Against the real server over HTTP: the status page sends no-referrer, and no output ever holds a cancel token.
import { type ChildProcess, execFileSync, spawn } from 'node:child_process';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createEvent, getSpot, signup } from '../src/seats/index.ts';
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

  it('cancel half: a no-JavaScript cancel over HTTP sends no-referrer, cancels, and leaves the token out of the server output', async () => {
    const ev = await createEvent({ title: 'Board games', startsAt: new Date(Date.now() + 86_400_000).toISOString(), capacity: '2' });
    if (!ev.ok) throw new Error('create failed');
    const r = await signup(ev.id, { firstName: 'Bao', lastName: 'Tran', email: 'bao@example.com' });
    if (!r.ok) throw new Error('signup failed');

    // The confirm step's form, posted as a browser without JavaScript would: every hidden field it renders.
    const step = await fetch(`${base}/s/${r.token}?step=cancel`);
    expect(step.status).toBe(200);
    expect(step.headers.get('referrer-policy')).toBe('no-referrer');
    const html = await step.text();
    const unescape = (v: string) =>
      v.replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
    const body = new FormData();
    for (const input of html.match(/<input[^>]*type="hidden"[^>]*>/g) ?? []) {
      const name = input.match(/name="([^"]*)"/)?.[1];
      if (name) body.set(unescape(name), unescape(input.match(/value="([^"]*)"/)?.[1] ?? ''));
    }
    expect(body.get('token')).toBe(r.token);

    const posted = await fetch(`${base}/s/${r.token}?step=cancel`, { method: 'POST', body, redirect: 'manual' });
    expect(posted.status).toBe(303);
    expect(posted.headers.get('referrer-policy')).toBe('no-referrer');
    expect(posted.headers.get('location')).toBe(`/s/${r.token}?cancelled=1`);
    expect((await getSpot(r.token))?.status).toBe('cancelled');

    const done = await fetch(`${base}/s/${r.token}?cancelled=1`);
    expect(done.headers.get('referrer-policy')).toBe('no-referrer');
    expect(await done.text()).toContain('Cancelled just now.');

    await new Promise((res) => setTimeout(res, 500));
    expect(output).not.toContain(r.token);
  });
});
