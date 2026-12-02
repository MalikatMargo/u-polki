import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { openDatabase } from '../lib/server/database.ts';

test('переносит заявки и сессии первого этапа в схему пилота', () => {
  const directory = mkdtempSync(join(tmpdir(), 'u-polki-migration-'));
  const previousPath = process.env.DATABASE_PATH;
  process.env.DATABASE_PATH = join(directory, 'stage-one.sqlite');
  try {
    const stageOne = new DatabaseSync(process.env.DATABASE_PATH);
    try {
      stageOne.exec(`
        CREATE TABLE buyer_sessions (id TEXT PRIMARY KEY, created_at TEXT NOT NULL) STRICT;
        CREATE TABLE staff_sessions (id TEXT PRIMARY KEY, store_id TEXT NOT NULL, code_hash TEXT NOT NULL,
          expires_at INTEGER NOT NULL) STRICT;
        CREATE TABLE calls (id TEXT PRIMARY KEY, buyer_session_id TEXT NOT NULL UNIQUE REFERENCES buyer_sessions(id),
          store_id TEXT NOT NULL, store TEXT NOT NULL, zone_id TEXT NOT NULL, zone TEXT NOT NULL,
          product_id TEXT NOT NULL, product TEXT NOT NULL, reason TEXT NOT NULL, created_at TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted')), accepted_at TEXT,
          CHECK ((status = 'accepted') = (accepted_at IS NOT NULL))) STRICT;
        CREATE INDEX calls_store_status_date ON calls (store_id, status DESC, created_at DESC, id DESC);
        INSERT INTO buyer_sessions VALUES ('buyer-a', '2026-11-25T12:00:00Z'), ('buyer-b', '2026-11-25T12:00:00Z');
        INSERT INTO staff_sessions VALUES ('staff-a', 'demo-store', 'test-hash', 2000000000000);
        INSERT INTO calls VALUES ('a', 'buyer-a', 'demo-store', 'Магазин', 'groceries', 'Бакалея', 'oats-400',
          'Овсяные хлопья', 'Помогите прочитать этикетку', '2026-11-25T12:00:00Z', 'pending', NULL);
        INSERT INTO calls VALUES ('b', 'buyer-b', 'demo-store', 'Магазин', 'groceries', 'Бакалея', 'oats-400',
          'Овсяные хлопья', 'Помогите прочитать этикетку', '2026-11-25T12:00:00Z', 'accepted', '2026-11-25T12:01:00Z');
      `);
    } finally {
      stageOne.close();
    }

    for (let attempt = 0; attempt < 2; attempt += 1) {
      const migrated = openDatabase();
      try {
        assert.equal(migrated.prepare('PRAGMA user_version').get().user_version, 3);
        assert.equal(migrated.prepare('SELECT count(*) AS count FROM catalog_products').get().count, 0);
        assert.deepEqual(migrated.prepare('PRAGMA foreign_key_check').all(), []);
        const calls = migrated.prepare('SELECT id, status, accepted_at, closed_at FROM calls ORDER BY id').all();
        assert.deepEqual(calls.map((call) => ({ ...call })), [
          { id: 'a', status: 'pending', accepted_at: null, closed_at: null },
          { id: 'b', status: 'accepted', accepted_at: '2026-11-25T12:01:00Z', closed_at: null },
        ]);
        assert.equal(migrated.prepare('SELECT store_id FROM staff_sessions WHERE id = ?').get('staff-a').store_id, 'demo-store');
        assert.equal(migrated.prepare('SELECT count(*) AS count FROM buyer_sessions').get().count, 2);
      } finally {
        migrated.close();
      }
    }
  } finally {
    if (previousPath === undefined) delete process.env.DATABASE_PATH;
    else process.env.DATABASE_PATH = previousPath;
    rmSync(directory, { recursive: true, force: true });
  }
});
