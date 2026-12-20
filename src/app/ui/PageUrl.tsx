'use client';

import { useEffect, useState } from 'react';

/** This page's full address, for the save-this-link box; the path alone until the browser knows its origin. */
export function PageUrl({ path, id }: { path: string; id: string }) {
  const [url, setUrl] = useState(path);
  useEffect(() => setUrl(`${window.location.origin}${path}`), [path]);
  return <code id={id}>{url}</code>;
}
