import { sql } from 'drizzle-orm';
import { check, integer, pgEnum, pgTable, text, timestamp, unique, uniqueIndex, uuid } from 'drizzle-orm/pg-core';

// One explicit status field (spec S1): a new state is one enum value, never a new boolean.
export const spotStatus = pgEnum('spot_status', ['confirmed', 'waitlisted', 'cancelled']);

export const event = pgTable(
  'event',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    title: text('title').notNull(),
    startsAt: timestamp('starts_at', { withTimezone: true }).notNull(),
    capacity: integer('capacity').notNull(),
    // Waitlist order: read and incremented under the event row lock (ADR 0002).
    nextSeq: integer('next_seq').notNull().default(1),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [check('event_capacity_range', sql`${t.capacity} between 1 and 1000`)],
);

export const spot = pgTable(
  'spot',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    eventId: uuid('event_id')
      .notNull()
      .references(() => event.id),
    firstName: text('first_name').notNull(),
    lastName: text('last_name').notNull(),
    emailNormalized: text('email_normalized').notNull(),
    status: spotStatus('status').notNull(),
    seq: integer('seq').notNull(),
    tokenHash: text('token_hash').notNull().unique(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique('spot_event_seq').on(t.eventId, t.seq),
    // V20: one active spot per event and email, held by the database even if code is bypassed.
    uniqueIndex('spot_active_email')
      .on(t.eventId, t.emailNormalized)
      .where(sql`${t.status} in ('confirmed', 'waitlisted')`),
  ],
);
