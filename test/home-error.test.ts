// Ticket 004 (lane L, locked): the home page when the list cannot load (case table T24e).
import { renderToString } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import Home from '../src/app/(home)/page.tsx';
import { text } from './helpers/next.ts';

vi.mock('../src/seats/index.ts', async (original) => ({
  ...(await original<typeof import('../src/seats/index.ts')>()),
  listUpcoming: async () => {
    throw new Error('connect ECONNREFUSED 10.0.0.9:5432 secret-detail');
  },
}));

it('T24e: a failing list shows the error notice with Refresh, and no error text', async () => {
  const html = renderToString(await Home());
  const page = text(html);
  expect(page).toContain('Upcoming events');
  expect(page).toContain('Couldn’t load events. Refresh to try again.');
  expect(page).toContain('Refresh');
  expect(html).toContain('href="/"');
  expect(page).not.toContain('ECONNREFUSED');
  expect(page).not.toContain('secret-detail');
});
