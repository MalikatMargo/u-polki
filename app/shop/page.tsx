import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { demo, demoSelection } from '@/lib/demo';
import { catalogProduct } from '@/lib/server/catalog';
import { ProductPage } from './product-page';

export async function generateMetadata(): Promise<Metadata> {
  await connection();
  return { title: catalogProduct(demoSelection.storeId, demoSelection.productId)?.product.name ?? demo.product.name };
}

export default async function ShopPage() {
  await connection();
  const location = catalogProduct(demoSelection.storeId, demoSelection.productId);
  if (!location) notFound();
  return <ProductPage location={location} />;
}
