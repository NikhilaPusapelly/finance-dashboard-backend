const Database = require("better-sqlite3");
const path = require("path");

const DB_PATH = path.join(__dirname, "../../finance.db");

let db = null;

function getDb() {
  if (db) return db;
  throw new Error("DB not initialized. Call initDb() first.");
}

function initDb() {
  if (db) return db;

  db = new Database(DB_PATH);

  // WAL mode gives better read/write performance
  db.pragma("journal_mode = WAL");

  initSchema();
  return db;
}

function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      name       TEXT    NOT NULL,
      email      TEXT    NOT NULL UNIQUE,
      password   TEXT    NOT NULL,
      role       TEXT    NOT NULL DEFAULT 'viewer',
      status     TEXT    NOT NULL DEFAULT 'active',
      created_at TEXT    NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT    NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS financial_records (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      amount     REAL    NOT NULL,
      type       TEXT    NOT NULL,
      category   TEXT    NOT NULL,
      date       TEXT    NOT NULL,
      notes      TEXT,
      created_by INTEGER NOT NULL,
      deleted_at TEXT    DEFAULT NULL,
      created_at TEXT    NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT    NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_records_date     ON financial_records(date);
    CREATE INDEX IF NOT EXISTS idx_records_category ON financial_records(category);
    CREATE INDEX IF NOT EXISTS idx_records_type     ON financial_records(type);
    CREATE INDEX IF NOT EXISTS idx_records_deleted  ON financial_records(deleted_at);
  `);
}

module.exports = { getDb, initDb };