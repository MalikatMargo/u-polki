import { randomUUID } from 'node:crypto';
import type { HelpCall } from '@/lib/demo';
import { db } from './database';

const callColumns = `id, store_id AS storeId, store, zone_id AS zoneId, zone, product_id AS productId,
  product, reason, created_at AS createdAt, status, accepted_at AS acceptedAt, closed_at AS closedAt`;

export function readBuyerCall(sessionId: string, callId?: string) {
  if (callId !== undefined) {
    return db().prepare(`SELECT ${callColumns} FROM calls WHERE buyer_session_id = ? AND id = ?`)
      .get(sessionId, callId) as HelpCall | undefined;
  }

  return db().prepare(`SELECT ${callColumns} FROM calls WHERE buyer_session_id = ?
    ORDER BY status IN ('pending', 'accepted') DESC, created_at DESC, rowid DESC LIMIT 1`)
    .get(sessionId) as HelpCall | undefined;
}

type NamedItem = { id: string; name: string };
type CallDetails = { store: NamedItem; zone: NamedItem; product?: NamedItem; reason: string };

export function createBuyerCall(sessionId: string, { store, zone, product, reason }: CallDetails, requestKey: string | undefined) {
  const database = db();
  database.exec('BEGIN IMMEDIATE');
  try {
    const previous = !requestKey ? readBuyerCall(sessionId) : database.prepare(`
      SELECT ${callColumns} FROM calls WHERE id = (
        SELECT call_id FROM call_requests WHERE buyer_session_id = ? AND request_key = ?
      )
    `).get(sessionId, requestKey) as HelpCall | undefined;
    if (previous) {
      database.exec('COMMIT');
      return previous;
    }

    const inserted = database.prepare(`
      INSERT INTO calls (id, buyer_session_id, store_id, store, zone_id, zone,
        product_id, product, reason, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT DO NOTHING RETURNING ${callColumns}
    `).get(
      randomUUID(), sessionId, store.id, store.name, zone.id, zone.name,
      product?.id ?? '', product?.name ?? '', reason, new Date().toISOString(),
    ) as HelpCall | undefined;

    const call = inserted ?? readBuyerCall(sessionId);
    if (!call) throw new Error('Expected a call for the buyer session');
    if (requestKey) database.prepare(`
      INSERT INTO call_requests (buyer_session_id, request_key, call_id) VALUES (?, ?, ?)
    `).run(sessionId, requestKey, call.id);
    database.exec('COMMIT');
    return call;
  } catch (error) {
    database.exec('ROLLBACK');
    throw error;
  }
}

export function listCalls(storeId: string) {
  return db().prepare(`
    SELECT ${callColumns} FROM calls WHERE store_id = ?
    ORDER BY CASE status WHEN 'pending' THEN 0 WHEN 'accepted' THEN 1 ELSE 2 END, created_at DESC, rowid DESC
  `).all(storeId) as HelpCall[];
}

const transitions = {
  accepted: { from: ['pending'], actorColumn: 'store_id', timestampColumn: 'accepted_at' },
  completed: { from: ['accepted'], actorColumn: 'store_id', timestampColumn: 'closed_at' },
  cancelled: { from: ['pending', 'accepted'], actorColumn: 'buyer_session_id', timestampColumn: 'closed_at' },
} as const;

export function transitionCall(target: keyof typeof transitions, actorId: string, id: string) {
  const { from, actorColumn, timestampColumn } = transitions[target];
  const database = db();
  const changed = database.prepare(`
    UPDATE calls SET status = ?, ${timestampColumn} = ?
    WHERE ${actorColumn} = ? AND id = ? AND status IN (${from.map(() => '?').join(', ')}) RETURNING ${callColumns}
  `).get(target, new Date().toISOString(), actorId, id, ...from) as HelpCall | undefined;

  return changed ?? (database.prepare(`SELECT ${callColumns} FROM calls WHERE ${actorColumn} = ? AND id = ?`)
    .get(actorId, id) as HelpCall | undefined);
}
