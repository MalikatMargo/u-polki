import type { NextRequest } from 'next/server';
import { catalogStore, saveCatalogProduct } from '@/lib/server/catalog';
import { json, readJson } from '@/lib/server/http';
import { readStaffStore, staffCookie } from '@/lib/server/sessions';

export function GET(request: NextRequest) {
  const store = readStaffStore(request.cookies.get(staffCookie)?.value);
  if (!store) return json({ error: 'Войдите как сотрудник' }, 401);

  return json({ store: catalogStore(store.id) });
}

async function save(request: NextRequest, editing: boolean) {
  const store = readStaffStore(request.cookies.get(staffCookie)?.value);
  if (!store) return json({ error: 'Войдите как сотрудник' }, 401);

  const data = await readJson(request);
  const productId = editing && typeof data?.productId === 'string' ? data.productId : undefined;
  if (editing && !productId) return json({ error: 'Выберите товар для изменения.' }, 400);

  const { status, ...result } = saveCatalogProduct(store, data, productId);
  return json(result, status);
}

export function POST(request: NextRequest) {
  return save(request, false);
}

export function PATCH(request: NextRequest) {
  return save(request, true);
}
