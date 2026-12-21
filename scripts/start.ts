// Container entry point: migrate, then hand over to `next start`.
import { spawn } from 'node:child_process';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import pg from 'pg';

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
await migrate(drizzle(pool), { migrationsFolder: 'drizzle' });
await pool.end();
console.log('migrations applied');

// Demo data only when compose's app service asks for it (SEED_DEMO=1); never in production.
const { seedIfDemo } = await import('./seed.ts');
const { pool: appPool } = await import('../src/db/client.ts');
console.log(`demo seed: ${await seedIfDemo(process.env)}`);
await appPool.end();

const next = spawn('node_modules/.bin/next', ['start', '-p', process.env.PORT ?? '3000'], { stdio: 'inherit' });
for (const sig of ['SIGINT', 'SIGTERM'] as const) process.on(sig, () => next.kill(sig));
next.on('exit', (code) => process.exit(code ?? 0));
