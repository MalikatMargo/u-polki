import type { NextRequest } from 'next/server';
import { demo, findMeetingPoint, findStore, meetingPoint } from '@/lib/demo';
import { createBuyerCall, readBuyerCall } from '@/lib/server/calls';
import { catalogProduct } from '@/lib/server/catalog';
import { json, readJson } from '@/lib/server/http';
import { readBuyerSession } from '@/lib/server/sessions';

export function GET(request: NextRequest) {
  const id = readBuyerSession(request);
  if (!id) return json({ error: 'Сессия покупателя недоступна' }, 401);

  const callId = request.nextUrl.searchParams.get('id') ?? undefined;
  return json({ call: readBuyerCall(id, callId) ?? null });
}

export async function POST(request: NextRequest) {
  const id = readBuyerSession(request);
  if (!id) return json({ error: 'Сессия покупателя недоступна' }, 401);

  const data = await readJson(request);
  const key = data?.requestKey;
  if (key !== undefined && (typeof key !== 'string' || !/^(?:[a-f0-9]{32}|[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})$/i.test(key))) {
    return json({ error: 'Некорректный идентификатор отправки' }, 400);
  }
  if (data?.kind === 'general') {
    const store = findStore(data.storeId);
    if (!store) return json({ error: 'Магазин недоступен' }, 400);
    const zone = data.meetingZoneId === undefined ? meetingPoint : findMeetingPoint(store, data.meetingZoneId);
    if (!zone) return json({ error: 'Место встречи недоступно' }, 400);
    return json({ call: createBuyerCall(id, { store, zone, reason: 'Нужна помощь покупателю' }, key) });
  }
  if (data?.kind !== undefined) return json({ error: 'Неизвестный вид вызова' }, 400);

  const location = catalogProduct(data?.storeId, data?.productId);
  if (!location || location.zone.id !== data?.zoneId) return json({ error: 'Товар, магазин или зона недоступны' }, 400);
  const zone = data.meetingZoneId === undefined ? location.zone : findMeetingPoint(location.store, data.meetingZoneId);
  if (!zone) return json({ error: 'Место встречи недоступно' }, 400);
  return json({ call: createBuyerCall(id, { ...location, zone, reason: demo.reason }, key) });
}
