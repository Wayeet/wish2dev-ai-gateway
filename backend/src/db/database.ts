import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { env } from '../config/env.config.js';

/**
 * Lokale SQLite-Datenbank (node:sqlite, keine nativen Abhängigkeiten).
 * Enthält ausschließlich die Dashboard-Benutzer – alle LiteLLM-Daten
 * werden live aus der LiteLLM-Instanz gelesen.
 */
fs.mkdirSync(env.DATA_DIR, { recursive: true });

export const db = new DatabaseSync(path.join(env.DATA_DIR, 'dashboard.sqlite'));

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

const migrations: string[] = [
  `CREATE TABLE IF NOT EXISTS users (
     id            TEXT PRIMARY KEY,
     username      TEXT NOT NULL UNIQUE COLLATE NOCASE,
     display_name  TEXT NOT NULL,
     email         TEXT,
     password_hash TEXT NOT NULL,
     role          TEXT NOT NULL CHECK (role IN ('admin', 'user')),
     permissions   TEXT NOT NULL DEFAULT '[]',
     active        INTEGER NOT NULL DEFAULT 1,
     token_version INTEGER NOT NULL DEFAULT 0,
     created_at    TEXT NOT NULL,
     updated_at    TEXT NOT NULL,
     last_login_at TEXT
   );`,
];

db.exec('CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL);');
const applied = new Set(
  (db.prepare('SELECT version FROM schema_migrations').all() as { version: number }[]).map((r) => r.version),
);
migrations.forEach((sql, index) => {
  const version = index + 1;
  if (applied.has(version)) return;
  db.exec('BEGIN');
  try {
    db.exec(sql);
    db.prepare('INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?)').run(
      version,
      new Date().toISOString(),
    );
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
});
