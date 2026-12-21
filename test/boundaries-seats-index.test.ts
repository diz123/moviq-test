// Code in src/app may reach src/seats only through src/seats/index, and never src/db: every import is checked, with comments
// stripped first so an apostrophe in a comment cannot hide an import.
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = resolve(import.meta.dirname, '..');
const specRe = /\bfrom\s*['"]([^'"]+)['"]|\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)|\bimport\s+['"]([^'"]+)['"]/g;

function stripComments(src: string): string {
  return src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"])\/\/.*$/gm, '$1');
}

function appImports(): { file: string; target: string }[] {
  const dir = join(root, 'src/app');
  return readdirSync(dir, { recursive: true, encoding: 'utf8' })
    .filter((f) => /\.tsx?$/.test(f))
    .flatMap((f) => {
      const file = join('src/app', f);
      const src = stripComments(readFileSync(join(root, file), 'utf8'));
      return [...src.matchAll(specRe)]
        .map((m) => m[1] ?? m[2] ?? m[3])
        .filter((s) => s.startsWith('.'))
        .map((s) => ({ file, target: relative(root, resolve(root, dirname(file), s)) }));
    });
}

describe('boundaries (allowlist)', () => {
  it('src/app reaches src/seats only through src/seats/index', () => {
    const bad = appImports().filter(({ target }) => target.startsWith('src/seats') && !/^src\/seats\/index(\.ts)?$/.test(target));
    expect(bad).toEqual([]);
  });

  it('src/app never reaches src/db, even through a multi-line import with a comment', () => {
    const bad = appImports().filter(({ target }) => target.startsWith('src/db'));
    expect(bad).toEqual([]);
  });

  it('B: the comment stripper keeps an import that follows a comment with an apostrophe', () => {
    const src = "import {\n  a, // don't\n} from '../db/client.ts';\n";
    expect([...stripComments(src).matchAll(specRe)].map((m) => m[1])).toEqual(['../db/client.ts']);
  });
});
