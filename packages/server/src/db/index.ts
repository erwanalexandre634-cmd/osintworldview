import Database, { type Database as DatabaseType } from 'better-sqlite3';
import { config } from '../config.js';
import fs from 'fs';
import path from 'path';

const dbDir = path.dirname(config.dbPath);
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

export const db: DatabaseType = new Database(config.dbPath);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function initDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS assets (
      id TEXT PRIMARY KEY,
      type TEXT NOT NULL,
      source TEXT NOT NULL DEFAULT 'real',
      name TEXT NOT NULL,
      lat REAL NOT NULL,
      lon REAL NOT NULL,
      alt REAL,
      heading REAL,
      speed REAL,
      metadata TEXT DEFAULT '{}',
      timestamp INTEGER NOT NULL,
      country TEXT
    );

    CREATE TABLE IF NOT EXISTS aois (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      geojson TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS alert_rules (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      config TEXT NOT NULL DEFAULT '{}',
      enabled INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS alerts (
      id TEXT PRIMARY KEY,
      rule_id TEXT,
      asset_id TEXT,
      message TEXT NOT NULL,
      severity TEXT NOT NULL DEFAULT 'info',
      timestamp INTEGER NOT NULL,
      lat REAL,
      lon REAL
    );

    CREATE TABLE IF NOT EXISTS events (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT,
      source TEXT,
      url TEXT,
      lat REAL,
      lon REAL,
      country TEXT,
      keywords TEXT DEFAULT '[]',
      timestamp INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS cameras (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      lat REAL NOT NULL,
      lon REAL NOT NULL,
      url TEXT NOT NULL,
      source TEXT,
      license_url TEXT,
      public_verified INTEGER NOT NULL DEFAULT 0,
      refresh_interval INTEGER NOT NULL DEFAULT 30,
      last_status TEXT DEFAULT 'unknown',
      last_checked INTEGER
    );

    CREATE TABLE IF NOT EXISTS markets (
      id TEXT PRIMARY KEY,
      symbol TEXT NOT NULL,
      price REAL NOT NULL,
      change_24h REAL DEFAULT 0,
      timestamp INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS feed_status (
      feed_id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'offline',
      last_update INTEGER,
      item_count INTEGER DEFAULT 0,
      rate_limit_remaining INTEGER DEFAULT 0,
      rate_limit_reset_at INTEGER DEFAULT 0
    );

    CREATE INDEX IF NOT EXISTS idx_assets_type ON assets(type);
    CREATE INDEX IF NOT EXISTS idx_assets_timestamp ON assets(timestamp);
    CREATE INDEX IF NOT EXISTS idx_alerts_timestamp ON alerts(timestamp);
    CREATE INDEX IF NOT EXISTS idx_events_timestamp ON events(timestamp);
    CREATE INDEX IF NOT EXISTS idx_events_country ON events(country);
  `);
}
