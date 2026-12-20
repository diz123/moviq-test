// Every seat change runs here: one transaction holding the event row lock (ADR 0002).
import { eq } from 'drizzle-orm';
import { db } from '../db/client.ts';
import { event } from '../db/schema.ts';
import type { Options } from './index.ts';

export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
export type LockedEvent = typeof event.$inferSelect;

/** Runs `fn` with the event row locked; null when there is no such event. A throw rolls everything back. */
export async function withEventLock<T>(
  eventId: string,
  opts: Options,
  fn: (tx: Tx, ev: LockedEvent) => Promise<T>,
): Promise<T | null> {
  return db.transaction(async (tx) => {
    await opts.hooks?.beforeLock?.();
    const [ev] = await tx.select().from(event).where(eq(event.id, eventId)).for('update');
    if (!ev) return null;
    const result = await fn(tx, ev);
    await opts.hooks?.beforeCommit?.();
    return result;
  });
}
