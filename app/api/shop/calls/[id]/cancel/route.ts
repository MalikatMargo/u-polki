import type { NextRequest } from 'next/server';
import { transitionCall } from '@/lib/server/calls';
import { json } from '@/lib/server/http';
import { readBuyerSession } from '@/lib/server/sessions';

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const buyer = readBuyerSession(request);
  if (!buyer) return json({ error: 'Сессия покупателя недоступна' }, 401);

  const { id } = await context.params;
  const call = transitionCall('cancelled', buyer, id);
  if (!call) return json({ error: 'Вызов не найден' }, 404);
  return json({ call }, call.status === 'cancelled' ? 200 : 409);
}
