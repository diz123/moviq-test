/** Where a Next.js redirect() or notFound() thrown in a test was going: '/s/abc', or '404'. */
export async function thrownBy(fn: () => Promise<unknown>): Promise<string> {
  try {
    await fn();
  } catch (e) {
    const digest = String((e as { digest?: unknown }).digest ?? '');
    const redirect = digest.match(/^NEXT_REDIRECT;[^;]*;([^;]+);/);
    if (redirect) return redirect[1];
    if (digest.startsWith('NEXT_HTTP_ERROR_FALLBACK;404')) return '404';
    throw e;
  }
  throw new Error('expected a redirect or notFound');
}

/** Page HTML as the text a reader sees. */
export const text = (html: string) => html.replace(/<[^>]+>/g, '');
