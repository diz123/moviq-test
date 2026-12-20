import { describe, expect, it } from 'vitest';
import { pool } from './helpers/db.ts';

async function eventWithAnna(annaStatus: 'confirmed' | 'cancelled'): Promise<string> {
  const { rows } = await pool.query<{ id: string }>(
    `insert into event (title, starts_at, capacity) values ('Team lunch', now() + interval '1 day', 3) returning id`,
  );
  const id = rows[0].id;
  await pool.query(
    `insert into spot (event_id, first_name, last_name, email_normalized, status, seq, token_hash)
     values ($1, 'Anna', 'Kim', 'anna@example.com', $2, 1, 'hash-1')`,
    [id, annaStatus],
  );
  return id;
}

function insertSecondAnna(eventId: string) {
  return pool.query(
    `insert into spot (event_id, first_name, last_name, email_normalized, status, seq, token_hash)
     values ($1, 'Anna', 'Kim', 'anna@example.com', 'confirmed', 2, 'hash-2')`,
    [eventId],
  );
}

describe('database rules', () => {
  it('T22 (V20): a second active spot for the same event and email is rejected by the database', async () => {
    const id = await eventWithAnna('confirmed');
    await expect(insertSecondAnna(id)).rejects.toMatchObject({ code: '23505', constraint: 'spot_active_email' });
  });

  it('B3 (V20): the same insert is accepted when the first spot is cancelled', async () => {
    const id = await eventWithAnna('cancelled');
    await expect(insertSecondAnna(id)).resolves.toMatchObject({ rowCount: 1 });
  });
});
