import type { NextRequest } from 'next/server';
import { readBuyerCall } from '@/lib/server/calls';
import { json } from '@/lib/server/http';
import { buyerCookie, buyerLifetime, createBuyerSession, readBuyerSession, setSessionCookie } from '@/lib/server/sessions';

export function POST(request: NextRequest) {
  const existingSession = readBuyerSession(request);
  if (existingSession) return json({ call: readBuyerCall(existingSession) ?? null });

  const id = createBuyerSession();
  const response = json({ call: null });
  setSessionCookie(request, response, buyerCookie, id, buyerLifetime);
  return response;
}
