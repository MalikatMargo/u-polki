import type { NextRequest } from 'next/server';
import { listCalls } from '@/lib/server/calls';
import { json } from '@/lib/server/http';
import { readStaffStore, staffCookie } from '@/lib/server/sessions';

export function GET(request: NextRequest) {
  const store = readStaffStore(request.cookies.get(staffCookie)?.value);
  if (!store) return json({ error: 'Войдите как сотрудник' }, 401);

  return json({ storeId: store.id, calls: listCalls(store.id) });
}
