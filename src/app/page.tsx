import { count } from 'drizzle-orm';
import { db } from '../db/client.ts';
import { event } from '../db/schema.ts';

export const dynamic = 'force-dynamic';

// Skeleton only: proves app → Drizzle → Postgres. Replaced by the home page in ticket 004.
export default async function Home() {
  const [row] = await db.select({ n: count() }).from(event);
  return <main>Events: {row.n}</main>;
}
