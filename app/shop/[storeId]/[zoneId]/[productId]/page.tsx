import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { productPath, type Selection } from '@/lib/demo';
import { catalogProduct } from '@/lib/server/catalog';
import { ProductPage } from '../../../product-page';

type Props = { params: Promise<Selection> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { storeId, productId } = await params;
  return { title: catalogProduct(storeId, productId)?.product.name ?? 'Карточка товара' };
}

export default async function CatalogProductPage({ params }: Props) {
  const { storeId, zoneId, productId } = await params;
  const location = catalogProduct(storeId, productId);
  if (!location || !location.store.zones.some(({ id }) => id === zoneId)) notFound();
  if (location.zone.id !== zoneId) redirect(productPath(location));
  return <ProductPage location={location} />;
}
