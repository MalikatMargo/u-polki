import type { NextRequest } from 'next/server';
import { json, readJson } from '@/lib/server/http';
import { createStaffSession, removeStaffSession, setSessionCookie, staffCookie, staffLifetime, verifyStaffCode } from '@/lib/server/sessions';

export async function POST(request: NextRequest) {
  const data = await readJson(request);
  const result = verifyStaffCode(data?.code);
  if (result.status === 'unconfigured') return json({ error: 'Вход пока не настроен. Уточните код у организатора.' }, 503);
  if (result.status === 'invalid') return json({ error: 'Неверный код доступа. Попробуйте ещё раз.' }, 401);

  removeStaffSession(request.cookies.get(staffCookie)?.value);
  const response = json({ ok: true });
  setSessionCookie(request, response, staffCookie, createStaffSession(result.store.id, result.code), staffLifetime);
  return response;
}

export function DELETE(request: NextRequest) {
  removeStaffSession(request.cookies.get(staffCookie)?.value);
  const response = json({ ok: true });
  setSessionCookie(request, response, staffCookie, '', 0);
  return response;
}
