// Demo data for `docker compose up`: never run outside the demo.
export const DEMO_TOKEN = 'demo-only-cancel-link-not-a-secret-00000000';

export async function seed(_opts: { now?: Date } = {}): Promise<'seeded' | 'skipped'> {
  throw new Error('not implemented');
}

export async function seedIfDemo(
  _env: Record<string, string | undefined>,
  _opts: { now?: Date } = {},
): Promise<'seeded' | 'skipped'> {
  throw new Error('not implemented');
}
