import type { Metadata } from 'next';
import { headers } from 'next/headers';
import Image from 'next/image';
import Link from 'next/link';
import QRCode from 'qrcode';
import { toBuffer } from 'bwip-js/node';
import { productPath, storeProducts, stores } from '@/lib/demo';
import { catalogStore } from '@/lib/server/catalog';
import { PrintButton } from './print-button';

export const metadata: Metadata = { title: 'QR-этикетки' };

async function labelOrigin() {
  const requestHeaders = await headers();
  const protocol = requestHeaders.get('x-forwarded-proto') === 'https' ? 'https' : 'http';
  const host = requestHeaders.get('host') || 'localhost:3000';
  try {
    const origin = new URL(process.env.PUBLIC_BASE_URL || `${protocol}://${host}`);
    if (['http:', 'https:'].includes(origin.protocol) && !origin.username && !origin.password &&
        origin.pathname === '/' && !origin.search && !origin.hash) return origin.origin;
  } catch {
    return null;
  }
  return null;
}

type LabelQuery = { format?: string | string[]; store?: string | string[]; product?: string | string[] };
export default async function LabelsPage({ searchParams }: { searchParams: Promise<LabelQuery> }) {
  const { format, store: storeId, product: productId } = await searchParams;
  const barcodeMode = format === 'barcode';
  const origin = await labelOrigin();
  const locations = stores
    .filter(store => !storeId || store.id === storeId)
    .flatMap(store => storeProducts(catalogStore(store.id) ?? store))
    .filter(({ product }) => !productId || product.id === productId);
  const labels = origin || barcodeMode ? await Promise.all(locations.map(async (location) => {
    const path = productPath(location);
    const url = origin ? new URL(path, origin).href : path;
    if (barcodeMode) {
      const { barcode } = location.product;
      const bcid = barcode.length === 8 ? 'ean8' : 'ean13';
      const png = await toBuffer({ bcid, text: barcode, scale: 3, height: 15, paddingwidth: 10, backgroundcolor: 'FFFFFF' });
      const width = png.readUInt32BE(16);
      const height = png.readUInt32BE(20);
      return { ...location, path, url, width, height, image: `data:image/png;base64,${png.toString('base64')}` };
    }
    return { ...location, path, url, width: 164, height: 164,
      image: await QRCode.toDataURL(url, { errorCorrectionLevel: 'M', scale: 8, margin: 4 }) };
  })) : [];

  return (
    <main className="screen screen--labels print-sheet">
      <header className="page-heading print-heading">
        <h1>{barcodeMode ? 'Пробные штрихкоды' : 'QR-этикетки'}</h1>
        <p className="page-heading__context">{barcodeMode ? 'Откройте «Сканировать штрихкод» на телефоне и наведите камеру на этикетку.' : 'Наведите камеру на этикетку, чтобы открыть состав товара.'}</p>
        {origin && !barcodeMode && <p className="label-origin">Адрес для печати <strong>{origin}</strong></p>}
        {origin && !barcodeMode && /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(origin) && (
          <p className="status label-warning" data-tone="pending">Перед печатью для телефона откройте эту страницу по сетевому адресу компьютера.</p>
        )}
      </header>
      {labels.length ? (
        <>
          <nav className="print-controls" aria-label="Действия с этикетками">
            <PrintButton />
            <Link className="button button--secondary" href="/catalog">Каталог товаров</Link>
            <Link className="button button--secondary" href={barcodeMode ? '/labels' : '/labels?format=barcode'}>{barcodeMode ? 'QR-этикетки' : 'Пробные штрихкоды'}</Link>
          </nav>
          <ul className="labels-grid" role="list">
            {labels.map(({ path, store, zone, product, url, image, width, height }) => (
              <li key={path} className="card qr-label">
                <div>
                  <p className="demo-note" aria-hidden="true">У полки</p>
                  <h2><Link className="text-link" href={path}>{product.name}, {product.weight}</Link></h2>
                  <p className="qr-label__location">{store.name}<br />Зона «{zone.name}»</p>
                </div>
                <Image className="qr-label__image" src={image} width={width} height={height} unoptimized alt="" />
                {barcodeMode ? <p className="barcode-digits">{product.barcode}</p> : (
                  <>
                    <p className="qr-label__caption" aria-hidden="true">Наведите камеру, чтобы открыть карточку товара.</p>
                    <p className="qr-label__url" aria-hidden="true">{url}</p>
                  </>
                )}
              </li>
            ))}
          </ul>
        </>
      ) : (origin || barcodeMode) ? (
        <p className="status">По выбранному адресу этикеток нет. <Link href="/labels">Все этикетки</Link></p>
      ) : (
        <p className="status" data-tone="error">Укажите корректный адрес сайта в PUBLIC_BASE_URL, например http://192.168.1.10:3000.</p>
      )}
      <p className="demo-note print-heading" aria-hidden="true">Демонстрационные данные</p>
    </main>
  );
}
