import { afterAll, beforeEach } from 'vitest';
import { pool } from '../../src/db/client.ts';

beforeEach(async () => {
  await pool.query('truncate spot, event');
});

afterAll(async () => {
  await pool.end();
});

export async function countEvents(): Promise<number> {
  const { rows } = await pool.query<{ n: number }>('select count(*)::int as n from event');
  return rows[0].n;
}

export { pool };
