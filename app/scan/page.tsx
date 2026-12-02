import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { catalogStoreOrDefault } from '@/lib/server/catalog';
import { mobileScanUrl } from '@/lib/server/mobile-scan';
import { Scanner } from './scanner';

export const metadata: Metadata = { title: 'Сканировать штрихкод' };

export default async function ScanPage({ searchParams }: { searchParams: Promise<{ store?: string | string[] }> }) {
  const { store: storeId } = await searchParams;
  const store = catalogStoreOrDefault(storeId);
  const scanUrl = await mobileScanUrl(store.id);
  if (scanUrl) redirect(scanUrl);

  return (
    <main className="screen screen--scan">
      <Scanner key={store.id} store={store} />
    </main>
  );
}
