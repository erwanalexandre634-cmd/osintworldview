import { BaseFeed } from './base-feed.js';
import { broadcast } from '../ws/broadcast.js';
import { upsertAssets } from '../db/queries.js';
import { config } from '../config.js';
import type { Asset } from '../types/index.js';
import * as satellite from 'satellite.js';
import fs from 'fs';
import path from 'path';

interface TLERecord {
  name: string;
  line1: string;
  line2: string;
}

export class SatelliteFeed extends BaseFeed {
  private tles: TLERecord[] = [];
  private prioritySatIds = new Set([
    '25544', // ISS
    '20580', // Hubble
    '28654', // NOAA-18
    '25994', // Terra
    '27424', // Aqua
  ]);

  constructor() {
    super('satellites', 'Satellites (CelesTrak)', 5000);
    this.cacheTTL = 2 * 60 * 60 * 1000; // 2 hours
  }

  async fetch(): Promise<void> {
    if (this.tles.length === 0) {
      await this.loadTLEs();
    }
    const assets = this.propagateAll();
    if (assets.length > 0) {
      upsertAssets(assets);
      this.itemCount = assets.length;
      this.lastUpdate = Date.now();
      broadcast({
        type: 'asset_update',
        payload: assets,
        timestamp: Date.now(),
      });
    }
  }

  private async loadTLEs(): Promise<void> {
    const cached = this.getCached<TLERecord[]>('tles');
    if (cached) {
      this.tles = cached;
      return;
    }

    if (!config.demoMode) {
      try {
        const res = await fetch('https://celestrak.org/NORAD/elements/gp.php?GROUP=active&FORMAT=tle', {
          signal: AbortSignal.timeout(10000),
          headers: { 'User-Agent': 'GtaminsOSINT/1.0 (satellite-tracker)' },
        });
        if (res.ok) {
          const text = await res.text();
          this.tles = this.parseTLEText(text);
          this.setCache('tles', this.tles, this.cacheTTL);
          console.log(`[Satellites] Loaded ${this.tles.length} TLEs from CelesTrak`);
          return;
        }
      } catch (err) {
        console.warn('[Satellites] CelesTrak fetch failed, using demo data:', err);
      }
    }

    // Fallback: demo TLEs
    this.loadDemoTLEs();
  }

  private loadDemoTLEs(): void {
    try {
      const demoPath = path.join(config.dataDir, 'demo-tles.txt');
      const text = fs.readFileSync(demoPath, 'utf-8');
      this.tles = this.parseTLEText(text);
      this.updateStatus('demo');
      console.log(`[Satellites] Loaded ${this.tles.length} demo TLEs`);
    } catch {
      console.error('[Satellites] No demo TLE data available');
      this.tles = [];
    }
  }

  private parseTLEText(text: string): TLERecord[] {
    const lines = text.trim().split('\n').map(l => l.trim()).filter(l => l.length > 0);
    const records: TLERecord[] = [];
    for (let i = 0; i < lines.length - 2; i += 3) {
      if (lines[i + 1]?.startsWith('1 ') && lines[i + 2]?.startsWith('2 ')) {
        records.push({
          name: lines[i].replace(/^0 /, ''),
          line1: lines[i + 1],
          line2: lines[i + 2],
        });
      }
    }
    return records;
  }

  private propagateAll(): Asset[] {
    const now = new Date();
    const gmst = satellite.gstime(now);
    const assets: Asset[] = [];

    // Prioritize interesting sats, then sample from rest
    const priority: TLERecord[] = [];
    const rest: TLERecord[] = [];

    for (const tle of this.tles) {
      const noradId = tle.line1.substring(2, 7).trim();
      if (this.prioritySatIds.has(noradId)) {
        priority.push(tle);
      } else {
        rest.push(tle);
      }
    }

    // Take all priority + up to 195 from the rest for ~200 total on fast interval
    const toPropagate = [...priority, ...rest.slice(0, 195)];

    for (const tle of toPropagate) {
      try {
        const satrec = satellite.twoline2satrec(tle.line1, tle.line2);
        const posVel = satellite.propagate(satrec, now);
        if (typeof posVel.position === 'boolean' || !posVel.position) continue;

        const geodetic = satellite.eciToGeodetic(posVel.position, gmst);
        const lat = satellite.degreesLat(geodetic.latitude);
        const lon = satellite.degreesLong(geodetic.longitude);
        const alt = geodetic.height * 1000; // km to m

        if (isNaN(lat) || isNaN(lon)) continue;

        const noradId = tle.line1.substring(2, 7).trim();
        assets.push({
          id: `sat-${noradId}`,
          type: 'satellite',
          source: this.status === 'demo' ? 'demo' : 'real',
          name: tle.name,
          lat,
          lon,
          alt,
          metadata: {
            noradId,
            inclination: satrec.inclo * (180 / Math.PI),
            period: (2 * Math.PI) / satrec.no * 60, // minutes
          },
          timestamp: Date.now(),
        });
      } catch {
        // Skip invalid TLEs
      }
    }

    return assets;
  }
}
