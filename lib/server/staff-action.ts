import type { NextRequest } from 'next/server';
import { transitionCall } from './calls';
import { json } from './http';
import { readStaffStore, staffCookie } from './sessions';

export function staffAction(request: NextRequest, id: string, target: 'accepted' | 'completed') {
  const store = readStaffStore(request.cookies.get(staffCookie)?.value);
  if (!store) return json({ error: 'Войдите как сотрудник' }, 401);

  const call = transitionCall(target, store.id, id);
  if (!call) return json({ error: 'Вызов не найден' }, 404);
  const applied = call.status === target || (target === 'accepted' && call.status === 'completed');
  return json({ call }, applied ? 200 : 409);
}
