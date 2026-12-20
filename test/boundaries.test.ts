// Design boundaries, checked on every run:
//   src/app   must not import src/db
//   src/seats must not import next, react or src/app
//   src/app   must not import src/seats internals (lock, parse, token): only src/seats/index
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = resolve(import.meta.dirname, '..');
const importRe = /(?:^|\n)\s*(?:import|export)\b[^'"]*?from\s*['"]([^'"]+)['"]|import\s*\(\s*['"]([^'"]+)['"]\s*\)|(?:^|\n)\s*import\s+['"]([^'"]+)['"]/g;

function files(dir: string): string[] {
  return readdirSync(join(root, dir), { recursive: true, encoding: 'utf8' })
    .filter((f) => /\.tsx?$/.test(f))
    .map((f) => join(dir, f));
}

// Each import as a repo-relative path ("src/db/client.ts") or a bare package name ("next/navigation").
function imports(file: string): string[] {
  const src = readFileSync(join(root, file), 'utf8');
  return [...src.matchAll(importRe)].map((m) => {
    const spec = m[1] ?? m[2] ?? m[3];
    return spec.startsWith('.') ? relative(root, resolve(root, dirname(file), spec)) : spec;
  });
}

function violations(dir: string, banned: (target: string) => boolean): string[] {
  return files(dir).flatMap((f) => imports(f).filter(banned).map((t) => `${f} → ${t}`));
}

describe('boundaries', () => {
  it('src/app does not import src/db', () => {
    expect(violations('src/app', (t) => t.startsWith('src/db'))).toEqual([]);
  });

  it('src/seats does not import next, react or src/app', () => {
    expect(violations('src/seats', (t) => /^(next|react)(\/|$)/.test(t) || t.startsWith('src/app'))).toEqual([]);
  });

  it('src/app imports only src/seats/index', () => {
    expect(violations('src/app', (t) => /^src\/seats\/(lock|parse|token)/.test(t))).toEqual([]);
  });
});
