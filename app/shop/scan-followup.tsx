'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect } from 'react';

export function ScanFollowup({ storeId }: { storeId: string }) {
  const scanned = useSearchParams().get('from') === 'scan';

  useEffect(() => {
    if (!scanned) return;

    const title = document.getElementById('product-title');
    if (!title) return;

    const clearScanFocus = () => title.removeAttribute('data-scan-focus');
    title.setAttribute('data-scan-focus', '');
    title.addEventListener('blur', clearScanFocus, { once: true });
    title.focus();

    return () => {
      title.removeEventListener('blur', clearScanFocus);
      clearScanFocus();
    };
  }, [scanned]);

  return scanned && (
    <Link href={`/scan?store=${storeId}`} className="button button--secondary" replace>Сканировать ещё</Link>
  );
}
