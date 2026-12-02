import { createHash, randomUUID, timingSafeEqual } from 'node:crypto';
import type { NextRequest, NextResponse } from 'next/server';
import { demo, findStore, stores } from '@/lib/demo';
import { db } from './database';

export const buyerCookie = 'u_polki_buyer';
export const staffCookie = 'u_polki_staff';
export const buyerLifetime = 60 * 60 * 24 * 365;
export const staffLifetime = 60 * 60 * 12;

export function setSessionCookie(
  request: NextRequest,
  response: NextResponse,
  name: string,
  id: string,
  maxAge: number,
) {
  response.cookies.set(name, id, {
    httpOnly: true,
    sameSite: 'strict',
    secure: request.nextUrl.protocol === 'https:',
    path: '/',
    maxAge,
  });
}

export function readBuyerSession(request: NextRequest) {
  const id = request.cookies.get(buyerCookie)?.value;
  if (!id) return null;
  return db().prepare('SELECT id FROM buyer_sessions WHERE id = ?').get(id) ? id : null;
}

export function createBuyerSession() {
  const id = randomUUID();
  db().prepare('INSERT INTO buyer_sessions (id, created_at) VALUES (?, ?)')
    .run(id, new Date().toISOString());
  return id;
}

function hashCode(code: string) {
  return createHash('sha256').update(code).digest();
}

function codeFor(storeId: string) {
  if (storeId === demo.store.id) return process.env.STAFF_ACCESS_CODE;
  if (storeId === 'demo-north') return process.env.STAFF_SECOND_STORE_ACCESS_CODE;
}

export function verifyStaffCode(input: unknown) {
  const configured = stores.flatMap((store) => {
    const code = codeFor(store.id);
    return code ? [{ store, code }] : [];
  });
  if (!configured.length || new Set(configured.map(({ code }) => code)).size !== configured.length) {
    return { status: 'unconfigured' } as const;
  }
  if (typeof input === 'string') {
    const submittedHash = hashCode(input);
    const match = configured.find(({ code }) => timingSafeEqual(submittedHash, hashCode(code)));
    if (match) return { status: 'verified', ...match } as const;
  }
  return { status: 'invalid' } as const;
}

export function createStaffSession(storeId: string, code: string) {
  const id = randomUUID();
  const database = db();
  const now = Date.now();
  database.prepare('DELETE FROM staff_sessions WHERE expires_at <= ?').run(now);
  database.prepare('INSERT INTO staff_sessions (id, store_id, code_hash, expires_at) VALUES (?, ?, ?, ?)')
    .run(id, storeId, hashCode(code).toString('hex'), now + staffLifetime * 1000);
  return id;
}

export function readStaffStore(id: string | undefined) {
  if (!id) return null;

  const session = db().prepare(`
    SELECT store_id, code_hash FROM staff_sessions WHERE id = ? AND expires_at > ?
  `).get(id, Date.now());
  if (typeof session?.store_id !== 'string') return null;

  const code = codeFor(session.store_id);
  if (!code || hashCode(code).toString('hex') !== session.code_hash) return null;
  return findStore(session.store_id) ?? null;
}

export function removeStaffSession(id: string | undefined) {
  if (id) db().prepare('DELETE FROM staff_sessions WHERE id = ?').run(id);
}
