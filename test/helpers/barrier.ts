/** Resolves for every caller once `n` callers are waiting: two transactions released together. */
export function barrier(n: number): () => Promise<void> {
  let waiting = 0;
  let release!: () => void;
  const all = new Promise<void>((r) => (release = r));
  return async () => {
    waiting += 1;
    if (waiting === n) release();
    await all;
  };
}
