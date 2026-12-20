// Every seat change runs here: one transaction holding the event row lock (ADR 0002).
import { DrizzleQueryError, eq } from 'drizzle-orm';
import { db } from '../db/client.ts';
import { event } from '../db/schema.ts';
import type { Options } from './index.ts';

export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
export type LockedEvent = typeof event.$inferSelect;

/** A database failure with only Postgres's code and constraint: Drizzle's message lists the query params (names, email). */
export class QueryFailed extends Error {
  readonly code: string | undefined;
  readonly constraint: string | undefined;
  constructor(code: string | undefined, constraint: string | undefined) {
    super(`database query failed${code ? ` (${code})` : ''}`);
    this.code = code;
    this.constraint = constraint;
  }
}

function scrubbed(e: DrizzleQueryError): QueryFailed {
  const pg = e.cause as { code?: string; constraint?: string } | undefined;
  return new QueryFailed(pg?.code, pg?.constraint);
}

/** Runs `fn` with the event row locked; null when there is no such event. A throw rolls everything back. */
export async function withEventLock<T>(
  eventId: string,
  opts: Options,
  fn: (tx: Tx, ev: LockedEvent) => Promise<T>,
): Promise<T | null> {
  try {
    return await db.transaction(async (tx) => {
      await opts.hooks?.beforeLock?.();
      const [ev] = await tx.select().from(event).where(eq(event.id, eventId)).for('update');
      if (!ev) return null;
      const result = await fn(tx, ev);
      await opts.hooks?.beforeCommit?.();
      return result;
    });
  } catch (e) {
    // Only database errors carry params; anything else (a test hook throwing on purpose, T11) passes through.
    throw e instanceof DrizzleQueryError ? scrubbed(e) : e;
  }
}
