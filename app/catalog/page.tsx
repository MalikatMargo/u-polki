import type { Metadata } from 'next';
import Link from 'next/link';
import { stores } from '@/lib/demo';
import { catalogStoreOrDefault } from '@/lib/server/catalog';
import { CatalogSearch } from './catalog-search';

export const metadata: Metadata = { title: 'Каталог товаров' };

export default async function CatalogPage({ searchParams }: { searchParams: Promise<{ store?: string | string[]; q?: string | string[]; zone?: string | string[] }> }) {
  const { store: storeId, q, zone } = await searchParams;
  const store = catalogStoreOrDefault(storeId);
  const query = typeof q === 'string' ? q.slice(0, 100) : '';
  const zoneId = store.zones.find(({ id }) => id === zone)?.id ?? '';
  const showStoreName = store.id !== stores[0].id;

  return (
    <main className="screen screen--catalog">
      <header className="page-heading catalog-heading">
        <Link href={`/?store=${store.id}`} className="text-link catalog-back">На главную</Link>
        <h1 id="catalog-title" tabIndex={-1} aria-describedby={showStoreName ? 'catalog-store' : undefined}>Каталог товаров</h1>
        {showStoreName && <p id="catalog-store" className="page-heading__context">{store.name}</p>}
      </header>
      <CatalogSearch key={`${store.id}:${zoneId}:${query}`} store={store} initialQuery={query} initialZoneId={zoneId} />
    </main>
  );
}
