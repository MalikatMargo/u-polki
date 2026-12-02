import { redirect } from 'next/navigation';
import { findStore, stores } from '@/lib/demo';

export default async function LegacyNearbyPage({ searchParams }: { searchParams: Promise<{ store?: string | string[] }> }) {
  const { store } = await searchParams;
  const storeId = (findStore(store) ?? stores[0]).id;
  redirect(`/catalog?store=${storeId}`);
}
