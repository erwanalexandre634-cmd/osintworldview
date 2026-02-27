import * as turf from '@turf/turf';
import { nanoid } from 'nanoid';
import { getAlertRules, createAlert, getAOIs } from '../db/queries.js';
import { broadcast } from '../ws/broadcast.js';
import type { Asset, Alert, WorldEvent, MarketInstrument } from '../types/index.js';

// Track which assets are already inside which AOIs to avoid re-firing
const insideState = new Map<string, Set<string>>(); // ruleId → Set<assetId>

export function checkAssetAlerts(assets: Asset[]): void {
  const rules = getAlertRules().filter(r => r.enabled && r.type === 'aoi_enter');
  const aois = getAOIs();

  for (const rule of rules) {
    const aoiId = rule.config.aoiId as string;
    const assetTypes = (rule.config.assetTypes as string[]) || [];
    const aoi = aois.find(a => a.id === aoiId);
    if (!aoi) continue;

    if (!insideState.has(rule.id)) {
      insideState.set(rule.id, new Set());
    }
    const inside = insideState.get(rule.id)!;

    const polygon = turf.polygon((aoi.geojson.geometry as any).coordinates);

    for (const asset of assets) {
      if (assetTypes.length > 0 && !assetTypes.includes(asset.type)) continue;

      const point = turf.point([asset.lon, asset.lat]);
      const isInside = turf.booleanPointInPolygon(point, polygon);

      if (isInside && !inside.has(asset.id)) {
        inside.add(asset.id);
        fireAlert(rule.id, asset.id,
          `${asset.type} "${asset.name}" entered AOI "${aoi.name}"`,
          'warning', asset.lat, asset.lon);
      } else if (!isInside && inside.has(asset.id)) {
        inside.delete(asset.id);
      }
    }
  }
}

export function checkMarketAlerts(instruments: MarketInstrument[]): void {
  const rules = getAlertRules().filter(r => r.enabled && r.type === 'market_threshold');

  for (const rule of rules) {
    const symbol = rule.config.symbol as string;
    const threshold = rule.config.threshold as number;
    const direction = (rule.config.direction as string) || 'above';

    const instrument = instruments.find(m => m.symbol === symbol);
    if (!instrument) continue;

    const triggered = direction === 'above'
      ? instrument.price > threshold
      : instrument.price < threshold;

    if (triggered) {
      fireAlert(rule.id, undefined,
        `${symbol} price ${direction === 'above' ? 'above' : 'below'} $${threshold} (current: $${instrument.price.toFixed(2)})`,
        'info');
    }
  }
}

export function checkEventAlerts(event: WorldEvent): void {
  const rules = getAlertRules().filter(r => r.enabled && r.type === 'event_keyword');
  const aois = getAOIs();

  for (const rule of rules) {
    const keyword = (rule.config.keyword as string || '').toLowerCase();
    const aoiId = rule.config.aoiId as string | undefined;

    const matchesKeyword = event.title.toLowerCase().includes(keyword) ||
      event.keywords.some(k => k.toLowerCase().includes(keyword));

    if (!matchesKeyword) continue;

    if (aoiId && event.lat != null && event.lon != null) {
      const aoi = aois.find(a => a.id === aoiId);
      if (aoi) {
        try {
          const polygon = turf.polygon((aoi.geojson.geometry as any).coordinates);
          const point = turf.point([event.lon, event.lat]);
          if (!turf.booleanPointInPolygon(point, polygon)) continue;
        } catch {
          // Invalid geometry, skip AOI check
        }
      }
    }

    fireAlert(rule.id, undefined,
      `Event keyword "${keyword}" matched: "${event.title}"`,
      'warning', event.lat, event.lon);
  }
}

export function checkCameraAlert(cameraId: string, cameraName: string, status: string): void {
  const rules = getAlertRules().filter(r => r.enabled && r.type === 'camera_status');

  for (const rule of rules) {
    if (status === 'offline') {
      fireAlert(rule.id, cameraId,
        `Camera "${cameraName}" went offline`,
        'warning');
    }
  }
}

function fireAlert(ruleId: string, assetId: string | undefined, message: string,
  severity: Alert['severity'], lat?: number, lon?: number): void {
  const alert: Alert = {
    id: `alert-${nanoid(10)}`,
    ruleId,
    assetId,
    message,
    severity,
    timestamp: Date.now(),
    lat,
    lon,
  };

  createAlert(alert);
  broadcast({ type: 'alert', payload: alert, timestamp: Date.now() });
}
