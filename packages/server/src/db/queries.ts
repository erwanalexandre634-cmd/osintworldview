import { db } from './index.js';
import type { Asset, AOI, AlertRule, Alert, WorldEvent, Camera, MarketInstrument, FeedStatus } from '../types/index.js';

// === ASSETS ===

export function upsertAsset(asset: Asset): void {
  db.prepare(`
    INSERT OR REPLACE INTO assets (id, type, source, name, lat, lon, alt, heading, speed, metadata, timestamp, country)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    asset.id, asset.type, asset.source, asset.name,
    asset.lat, asset.lon, asset.alt ?? null, asset.heading ?? null,
    asset.speed ?? null, JSON.stringify(asset.metadata),
    asset.timestamp, asset.country ?? null
  );
}

export function upsertAssets(assets: Asset[]): void {
  const stmt = db.prepare(`
    INSERT OR REPLACE INTO assets (id, type, source, name, lat, lon, alt, heading, speed, metadata, timestamp, country)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const tx = db.transaction((items: Asset[]) => {
    for (const a of items) {
      stmt.run(a.id, a.type, a.source, a.name, a.lat, a.lon, a.alt ?? null,
        a.heading ?? null, a.speed ?? null, JSON.stringify(a.metadata),
        a.timestamp, a.country ?? null);
    }
  });
  tx(assets);
}

export function getAssets(filters?: { type?: string; source?: string; bbox?: string; limit?: number }): Asset[] {
  let sql = 'SELECT * FROM assets WHERE 1=1';
  const params: unknown[] = [];

  if (filters?.type) {
    sql += ' AND type = ?';
    params.push(filters.type);
  }
  if (filters?.source) {
    sql += ' AND source = ?';
    params.push(filters.source);
  }
  if (filters?.bbox) {
    const [minLat, minLon, maxLat, maxLon] = filters.bbox.split(',').map(Number);
    sql += ' AND lat >= ? AND lon >= ? AND lat <= ? AND lon <= ?';
    params.push(minLat, minLon, maxLat, maxLon);
  }
  sql += ' ORDER BY timestamp DESC';
  if (filters?.limit) {
    sql += ' LIMIT ?';
    params.push(filters.limit);
  }

  return (db.prepare(sql).all(...params) as Record<string, unknown>[]).map(rowToAsset);
}

export function getAssetById(id: string): Asset | undefined {
  const row = db.prepare('SELECT * FROM assets WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  return row ? rowToAsset(row) : undefined;
}

function rowToAsset(row: Record<string, unknown>): Asset {
  return {
    id: row.id as string,
    type: row.type as Asset['type'],
    source: row.source as Asset['source'],
    name: row.name as string,
    lat: row.lat as number,
    lon: row.lon as number,
    alt: row.alt as number | undefined,
    heading: row.heading as number | undefined,
    speed: row.speed as number | undefined,
    metadata: JSON.parse((row.metadata as string) || '{}'),
    timestamp: row.timestamp as number,
    country: row.country as string | undefined,
  };
}

// === AOIs ===

export function getAOIs(): AOI[] {
  return db.prepare('SELECT * FROM aois ORDER BY created_at DESC').all().map((row: any) => ({
    id: row.id,
    name: row.name,
    type: row.type,
    geojson: JSON.parse(row.geojson),
    createdAt: row.created_at,
  }));
}

export function createAOI(aoi: AOI): void {
  db.prepare('INSERT INTO aois (id, name, type, geojson, created_at) VALUES (?, ?, ?, ?, ?)')
    .run(aoi.id, aoi.name, aoi.type, JSON.stringify(aoi.geojson), aoi.createdAt);
}

export function deleteAOI(id: string): boolean {
  const result = db.prepare('DELETE FROM aois WHERE id = ?').run(id);
  return result.changes > 0;
}

// === ALERT RULES ===

export function getAlertRules(): AlertRule[] {
  return db.prepare('SELECT * FROM alert_rules').all().map((row: any) => ({
    id: row.id,
    name: row.name,
    type: row.type,
    config: JSON.parse(row.config),
    enabled: !!row.enabled,
  }));
}

export function createAlertRule(rule: AlertRule): void {
  db.prepare('INSERT INTO alert_rules (id, name, type, config, enabled) VALUES (?, ?, ?, ?, ?)')
    .run(rule.id, rule.name, rule.type, JSON.stringify(rule.config), rule.enabled ? 1 : 0);
}

export function updateAlertRule(id: string, rule: Partial<AlertRule>): boolean {
  const existing = db.prepare('SELECT * FROM alert_rules WHERE id = ?').get(id) as any;
  if (!existing) return false;
  db.prepare('UPDATE alert_rules SET name = ?, type = ?, config = ?, enabled = ? WHERE id = ?')
    .run(
      rule.name ?? existing.name,
      rule.type ?? existing.type,
      rule.config ? JSON.stringify(rule.config) : existing.config,
      rule.enabled !== undefined ? (rule.enabled ? 1 : 0) : existing.enabled,
      id
    );
  return true;
}

export function deleteAlertRule(id: string): boolean {
  return db.prepare('DELETE FROM alert_rules WHERE id = ?').run(id).changes > 0;
}

// === ALERTS ===

export function getAlerts(filters?: { severity?: string; limit?: number; offset?: number }): Alert[] {
  let sql = 'SELECT * FROM alerts WHERE 1=1';
  const params: unknown[] = [];
  if (filters?.severity) {
    sql += ' AND severity = ?';
    params.push(filters.severity);
  }
  sql += ' ORDER BY timestamp DESC';
  if (filters?.limit) {
    sql += ' LIMIT ?';
    params.push(filters.limit);
  }
  if (filters?.offset) {
    sql += ' OFFSET ?';
    params.push(filters.offset);
  }
  return db.prepare(sql).all(...params).map((row: any) => ({
    id: row.id,
    ruleId: row.rule_id,
    assetId: row.asset_id,
    message: row.message,
    severity: row.severity,
    timestamp: row.timestamp,
    lat: row.lat,
    lon: row.lon,
  }));
}

export function createAlert(alert: Alert): void {
  db.prepare('INSERT INTO alerts (id, rule_id, asset_id, message, severity, timestamp, lat, lon) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .run(alert.id, alert.ruleId, alert.assetId ?? null, alert.message, alert.severity, alert.timestamp, alert.lat ?? null, alert.lon ?? null);
}

// === EVENTS ===

export function getEvents(filters?: { country?: string; keyword?: string; limit?: number; offset?: number }): WorldEvent[] {
  let sql = 'SELECT * FROM events WHERE 1=1';
  const params: unknown[] = [];
  if (filters?.country) {
    sql += ' AND country = ?';
    params.push(filters.country);
  }
  if (filters?.keyword) {
    sql += ' AND (title LIKE ? OR keywords LIKE ?)';
    params.push(`%${filters.keyword}%`, `%${filters.keyword}%`);
  }
  sql += ' ORDER BY timestamp DESC';
  sql += ` LIMIT ${filters?.limit || 50}`;
  if (filters?.offset) {
    sql += ' OFFSET ?';
    params.push(filters.offset);
  }
  return db.prepare(sql).all(...params).map((row: any) => ({
    id: row.id,
    title: row.title,
    description: row.description,
    source: row.source,
    url: row.url,
    lat: row.lat,
    lon: row.lon,
    country: row.country,
    keywords: JSON.parse(row.keywords || '[]'),
    timestamp: row.timestamp,
  }));
}

export function upsertEvent(event: WorldEvent): void {
  db.prepare(`
    INSERT OR REPLACE INTO events (id, title, description, source, url, lat, lon, country, keywords, timestamp)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(event.id, event.title, event.description, event.source, event.url ?? null,
    event.lat ?? null, event.lon ?? null, event.country ?? null,
    JSON.stringify(event.keywords), event.timestamp);
}

// === CAMERAS ===

export function getCameras(): Camera[] {
  return db.prepare('SELECT * FROM cameras').all().map(rowToCamera);
}

export function getCameraById(id: string): Camera | undefined {
  const row = db.prepare('SELECT * FROM cameras WHERE id = ?').get(id) as any;
  return row ? rowToCamera(row) : undefined;
}

export function createCamera(camera: Camera): void {
  db.prepare(`
    INSERT INTO cameras (id, name, lat, lon, url, source, license_url, public_verified, refresh_interval, last_status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(camera.id, camera.name, camera.lat, camera.lon, camera.url,
    camera.source, camera.licenseUrl, camera.publicVerified ? 1 : 0,
    camera.refreshInterval, camera.lastStatus);
}

export function updateCameraStatus(id: string, status: 'online' | 'offline' | 'unknown'): void {
  db.prepare('UPDATE cameras SET last_status = ?, last_checked = ? WHERE id = ?')
    .run(status, Date.now(), id);
}

export function deleteCamera(id: string): boolean {
  return db.prepare('DELETE FROM cameras WHERE id = ?').run(id).changes > 0;
}

function rowToCamera(row: any): Camera {
  return {
    id: row.id,
    name: row.name,
    lat: row.lat,
    lon: row.lon,
    url: row.url,
    source: row.source,
    licenseUrl: row.license_url,
    publicVerified: !!row.public_verified,
    refreshInterval: row.refresh_interval,
    lastStatus: row.last_status,
    lastChecked: row.last_checked,
  };
}

// === MARKETS ===

export function getMarkets(): MarketInstrument[] {
  return db.prepare('SELECT * FROM markets ORDER BY symbol').all().map((row: any) => ({
    id: row.id,
    symbol: row.symbol,
    price: row.price,
    change24h: row.change_24h,
    timestamp: row.timestamp,
  }));
}

export function upsertMarket(m: MarketInstrument): void {
  db.prepare('INSERT OR REPLACE INTO markets (id, symbol, price, change_24h, timestamp) VALUES (?, ?, ?, ?, ?)')
    .run(m.id, m.symbol, m.price, m.change24h, m.timestamp);
}

// === FEED STATUS ===

export function getFeedStatuses(): FeedStatus[] {
  return db.prepare('SELECT * FROM feed_status').all().map((row: any) => ({
    feedId: row.feed_id,
    name: row.name,
    status: row.status,
    lastUpdate: row.last_update,
    itemCount: row.item_count,
    rateLimit: { remaining: row.rate_limit_remaining, resetAt: row.rate_limit_reset_at },
  }));
}

export function upsertFeedStatus(fs: FeedStatus): void {
  db.prepare(`
    INSERT OR REPLACE INTO feed_status (feed_id, name, status, last_update, item_count, rate_limit_remaining, rate_limit_reset_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(fs.feedId, fs.name, fs.status, fs.lastUpdate, fs.itemCount,
    fs.rateLimit.remaining, fs.rateLimit.resetAt);
}
