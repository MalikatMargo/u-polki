'use client';

import Image from 'next/image';
import Link from 'next/link';
import { flushSync } from 'react-dom';
import { useEffect, useId, useRef, useState } from 'react';
import type { Store } from '@/lib/demo';
import { CatalogSearch } from '../catalog/catalog-search';

export function ScanFailure({ store, message, onRetry }: { store: Store; message: string; onRetry: () => void }) {
  const [showSearch, setShowSearch] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);
  const search = useRef<HTMLDivElement>(null);
  const searchId = useId();
  const messageId = useId();

  useEffect(() => { title.current?.focus(); }, []);

  function openSearch() {
    flushSync(() => setShowSearch(true));
    search.current?.querySelector<HTMLInputElement>('input[type=search]')?.focus();
  }

  return (
    <section className="scan-failure">
      <h1 ref={title} tabIndex={-1} aria-describedby={messageId}>Скан не прошёл</h1>
      <p id={messageId} aria-hidden="true">{message}</p>
      {!showSearch && <Image src="/scan-fallback-clay.webp" className="scan-failure__image" alt="" width={768} height={512} unoptimized />}
      <div className="scan-failure__actions">
        <button type="button" className="task-button task-button--scan" onClick={onRetry}><strong>Повторить сканирование</strong></button>
        <button type="button" className="task-button task-button--secondary" onClick={openSearch} aria-expanded={showSearch} aria-controls={searchId}>
          <strong>Найти через поиск</strong>
        </button>
      </div>
      <div id={searchId} ref={search} className="scan-failure__search" hidden={!showSearch}>
        {showSearch && <CatalogSearch store={store} initialQuery="" showAssortment={false} />}
      </div>
      <div className="scan-footer"><Link href={`/?store=${store.id}`} replace>На главную</Link></div>
    </section>
  );
}
