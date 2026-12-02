import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const schemaVersion = 3;

function migrate(database: DatabaseSync) {
  const version = () => database.prepare('PRAGMA user_version').get()?.user_version;
  if (version() === schemaVersion) return;

  database.exec('BEGIN IMMEDIATE');
  try {
    const current = version();
    if (current === schemaVersion) {
      database.exec('COMMIT');
      return;
    }
    if (current !== 0 && current !== 1 && current !== 2) throw new Error(`Unsupported SQLite schema version ${current}`);
    migrateCalls(database, current);

    if (current < 2) database.exec(`
      CREATE TABLE catalog_products (
        store_id TEXT NOT NULL,
        product_id TEXT NOT NULL,
        zone_id TEXT NOT NULL,
        details TEXT NOT NULL CHECK (json_valid(details)),
        PRIMARY KEY (store_id, product_id)
      ) STRICT;
    `);
    database.exec(`PRAGMA user_version = ${schemaVersion}; COMMIT;`);
  } catch (error) {
    database.exec('ROLLBACK');
    throw error;
  }
}

function migrateCalls(database: DatabaseSync, previousVersion: number) {
  const oldCalls = database.prepare("SELECT name FROM sqlite_schema WHERE type = 'table' AND name = 'calls'").get();
  if (previousVersion >= 1) database.exec('ALTER TABLE call_requests RENAME TO previous_requests');
  if (oldCalls) database.exec('ALTER TABLE calls RENAME TO previous_calls');
  database.exec(`
      CREATE TABLE IF NOT EXISTS buyer_sessions (
        id TEXT PRIMARY KEY,
        created_at TEXT NOT NULL
      ) STRICT;

      CREATE TABLE IF NOT EXISTS staff_sessions (
        id TEXT PRIMARY KEY,
        store_id TEXT NOT NULL,
        code_hash TEXT NOT NULL,
        expires_at INTEGER NOT NULL
      ) STRICT;

      CREATE TABLE calls (
        id TEXT PRIMARY KEY,
        buyer_session_id TEXT NOT NULL REFERENCES buyer_sessions(id),
        store_id TEXT NOT NULL,
        store TEXT NOT NULL,
        zone_id TEXT NOT NULL,
        zone TEXT NOT NULL,
        product_id TEXT NOT NULL,
        product TEXT NOT NULL,
        reason TEXT NOT NULL,
        created_at TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'completed', 'cancelled')),
        accepted_at TEXT,
        closed_at TEXT,
        CHECK (status = 'cancelled' OR (status IN ('accepted', 'completed')) = (accepted_at IS NOT NULL)),
        CHECK ((status IN ('completed', 'cancelled')) = (closed_at IS NOT NULL))
      ) STRICT;

      CREATE TABLE call_requests (
        buyer_session_id TEXT NOT NULL REFERENCES buyer_sessions(id),
        request_key TEXT NOT NULL,
        call_id TEXT NOT NULL REFERENCES calls(id),
        PRIMARY KEY (buyer_session_id, request_key)
      ) STRICT;
  `);
  if (oldCalls) {
    database.exec(`
        INSERT INTO calls (id, buyer_session_id, store_id, store, zone_id, zone,
          product_id, product, reason, created_at, status, accepted_at, closed_at)
        SELECT id, buyer_session_id, store_id, store, zone_id, zone,
          product_id, product, reason, created_at, status, accepted_at, ${previousVersion === 0 ? 'NULL' : 'closed_at'}
        FROM previous_calls ORDER BY rowid;
    `);
  }
  if (previousVersion >= 1) database.exec(`
    INSERT INTO call_requests (buyer_session_id, request_key, call_id)
      SELECT buyer_session_id, request_key, call_id FROM previous_requests;
    DROP TABLE previous_requests;
  `);
  if (oldCalls) database.exec('DROP TABLE previous_calls');
  database.exec(`
    CREATE UNIQUE INDEX calls_one_open_per_buyer ON calls (buyer_session_id) WHERE status IN ('pending', 'accepted');
    CREATE INDEX calls_buyer_date ON calls (buyer_session_id, created_at DESC);
    CREATE INDEX calls_store_date ON calls (store_id, created_at DESC);
  `);
}

export function openDatabase() {
  const filename = resolve(/* turbopackIgnore: true */ process.env.DATABASE_PATH || './data/u-polki.sqlite');
  mkdirSync(dirname(filename), { recursive: true });
  const database = new DatabaseSync(filename);

  try {
    database.exec(`
      PRAGMA busy_timeout = 5000;
      PRAGMA journal_mode = WAL;
      PRAGMA foreign_keys = ON;
    `);
    migrate(database);
  } catch (error) {
    database.close();
    throw error;
  }

  return database;
}

const databaseCache = globalThis as typeof globalThis & { uPolkiDatabase?: DatabaseSync };

export function db() {
  return (databaseCache.uPolkiDatabase ??= openDatabase());
}
