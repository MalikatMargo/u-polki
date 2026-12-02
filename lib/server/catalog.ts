import { randomUUID } from 'node:crypto';
import { cache } from 'react';
import { findStore, storeProducts, stores, type Product, type ProductLocation, type Store } from '@/lib/demo';
import { racksForZone, shelfLevels, shelfSides } from '@/lib/store-plan';
import { db } from './database';

type ProductRow = { product_id: string; zone_id: string; details: string };

function loadCatalog(store: Store): Store {
  const rows = db().prepare('SELECT product_id, zone_id, details FROM catalog_products WHERE store_id = ? ORDER BY rowid')
    .all(store.id) as ProductRow[];
  if (!rows.length) return store;

  const changes = new Map(rows.map(({ product_id, zone_id, details }) => [product_id, {
    zoneId: zone_id,
    product: { ...JSON.parse(details), id: product_id } as Product,
  }]));

  return {
    ...store,
    zones: store.zones.map((zone) => {
      const products = zone.products.flatMap((product) => {
        const change = changes.get(product.id);
        if (!change) return [product];
        if (change.zoneId === zone.id) {
          changes.delete(product.id);
          return [change.product];
        }
        return [];
      });
      return { ...zone, products };
    }).map((zone) => ({
      ...zone,
      products: [...zone.products, ...Array.from(changes.values()).filter(({ zoneId }) => zoneId === zone.id).map(({ product }) => product)],
    })),
  };
}

export const catalogStore = cache((storeId: unknown) => {
  const store = findStore(storeId);
  return store && loadCatalog(store);
});

export function catalogStoreOrDefault(storeId: unknown) {
  return catalogStore(typeof storeId === 'string' ? storeId : undefined) ?? catalogStore(stores[0].id)!;
}

export function catalogProduct(storeId: unknown, productId: unknown): ProductLocation | undefined {
  if (typeof storeId !== 'string' || typeof productId !== 'string') return;
  const store = catalogStore(storeId);
  if (store) return storeProducts(store).find(({ product }) => product.id === productId);
}

function isShelfBarcode(barcode: string) {
  if (!/^(?:[0-9]{8}|[0-9]{13})$/.test(barcode)) return false;
  const digits = Array.from(barcode, Number).reverse();
  return digits.reduce((sum, digit, index) => sum + digit * (index % 2 ? 3 : 1), 0) % 10 === 0;
}

export function saveCatalogProduct(store: Store, data: Record<string, unknown> | null, productId?: string) {
  const name = typeof data?.name === 'string' ? data.name.trim() : '';
  const weight = typeof data?.weight === 'string' ? data.weight.trim() : '';
  const barcode = typeof data?.barcode === 'string' ? data.barcode.trim() : '';
  const ingredients = typeof data?.ingredients === 'string' ? data.ingredients.trim() : '';
  const price = typeof data?.price === 'string' ? data.price.trim().replace(',', '.') : '';
  if (!name || name.length > 120) return { status: 400, error: 'Укажите название товара до 120 символов.' } as const;
  if (!weight || weight.length > 40) return { status: 400, error: 'Укажите вес, объём или количество до 40 символов.' } as const;
  if (!/^\d{1,7}(?:\.\d{1,2})?$/.test(price)) return { status: 400, error: 'Укажите цену в рублях с точностью до двух знаков.' } as const;
  if (ingredients.length > 2000) return { status: 400, error: 'Состав может содержать до 2000 символов.' } as const;

  const zone = store.zones.find(({ id }) => id === data?.zoneId);
  const rack = racksForZone(zone?.id ?? '').find((number) => String(number) === data?.rack);
  const side = shelfSides.find((item) => item === data?.side);
  const level = shelfLevels.find((number) => String(number) === data?.level);
  if (!zone || !rack || !side || !level) return { status: 400, error: 'Выберите отдел, стеллаж, сторону и полку.' } as const;

  const database = db();
  database.exec('BEGIN IMMEDIATE');
  try {
    const locations = storeProducts(loadCatalog(store));
    const previous = locations.find(({ product }) => product.id === productId)?.product;
    if (productId && !previous) {
      return { status: 404, error: 'Товар не найден в этом магазине.' } as const;
    }
    if (barcode !== previous?.barcode && !isShelfBarcode(barcode)) {
      return { status: 400, error: 'Введите действительный штрихкод EAN из 8 или 13 цифр.' } as const;
    }
    if (locations.some(({ product }) => product.barcode === barcode && product.id !== productId)) {
      return { status: 409, error: 'Товар с таким штрихкодом уже есть в этом магазине.' } as const;
    }

    const product: Product = {
      ...previous,
      id: productId ?? randomUUID(),
      name, weight, ingredients, barcode,
      price: Number(price),
      shelf: { rack, side, level },
    };
    database.prepare(`
      INSERT INTO catalog_products (store_id, product_id, zone_id, details) VALUES (?, ?, ?, ?)
      ON CONFLICT (store_id, product_id) DO UPDATE SET zone_id = excluded.zone_id, details = excluded.details
    `).run(store.id, product.id, zone.id, JSON.stringify(product));
    database.exec('COMMIT');
    return { status: productId ? 200 : 201, store: loadCatalog(store), productId: product.id } as const;
  } finally {
    if (database.isTransaction) database.exec('ROLLBACK');
  }
}
