import { useEffect, useState } from 'react';
import { getBlobUrl, peekBlobUrl } from '../lib/db';

/** IndexedDB'deki bir görselin object URL'sini döndürür (önbellekli). */
export function useBlobUrl(id: string | undefined): string | undefined {
  const [url, setUrl] = useState(() => (id ? peekBlobUrl(id) : undefined));
  useEffect(() => {
    if (!id) {
      setUrl(undefined);
      return;
    }
    const cached = peekBlobUrl(id);
    if (cached) {
      setUrl(cached);
      return;
    }
    let alive = true;
    getBlobUrl(id).then((u) => alive && setUrl(u));
    return () => {
      alive = false;
    };
  }, [id]);
  return url;
}
