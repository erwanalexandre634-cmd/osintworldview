import { BaseFeed } from './base-feed.js';
import { broadcast } from '../ws/broadcast.js';
import { upsertAssets } from '../db/queries.js';
import { config } from '../config.js';
import type { Asset } from '../types/index.js';
import fs from 'fs';
import path from 'path';

export class AircraftFeed extends BaseFeed {
  private dailyCalls: number = 0;
  private dailyLimit: number;
  private dayStart: number = Date.now();

  constructor() {
    const interval = config.opensky.hasAuth ? 5000 : 10000;
    super('aircraft', 'Aircraft (OpenSky)', interval);
    this.dailyLimit = config.opensky.hasAuth ? 3600 : 90; // 10% buffer
  }

  async fetch(): Promise<void> {
    // Reset daily counter
    if (Date.now() - this.dayStart > 86400000) {
      this.dailyCalls = 0;
      this.dayStart = Date.now();
    }

    if (config.demoMode || this.dailyCalls >= this.dailyLimit) {
      await this.fetchDemo();
      return;
    }

    try {
      const url = 'https://opensky-network.org/api/states/all';
      const headers: Record<string, string> = {};

      headers['User-Agent'] = 'GtaminsOSINT/1.0 (aircraft-tracker)';

      if (config.opensky.hasLegacyAuth) {
        const creds = Buffer.from(`${config.opensky.username}:${config.opensky.password}`).toString('base64');
        headers['Authorization'] = `Basic ${creds}`;
      }

      const res = await fetch(url, {
        headers,
        signal: AbortSignal.timeout(10000),
      });

      this.dailyCalls++;

      if (!res.ok) {
        if (res.status === 429) {
          console.warn('[Aircraft] Rate limited, switching to demo');
          this.dailyCalls = this.dailyLimit;
          await this.fetchDemo();
          return;
        }
        throw new Error(`OpenSky returned ${res.status}`);
      }

      const data = await res.json() as { states: unknown[][] | null };
      if (!data.states) {
        await this.fetchDemo();
        return;
      }

      const assets: Asset[] = data.states.slice(0, 500).map((s: unknown[]) => ({
        id: `ac-${s[0]}`,
        type: 'aircraft' as const,
        source: 'real' as const,
        name: ((s[1] as string) || '').trim() || String(s[0]),
        lat: s[6] as number,
        lon: s[5] as number,
        alt: (s[7] as number) || undefined,
        heading: (s[10] as number) || undefined,
        speed: (s[9] as number) || undefined,
        metadata: {
          icao24: s[0],
          callsign: ((s[1] as string) || '').trim(),
          onGround: s[8],
          squawk: s[14],
        },
        timestamp: Date.now(),
        country: s[2] as string,
      })).filter(a => a.lat != null && a.lon != null);

      upsertAssets(assets);
      this.itemCount = assets.length;
      this.lastUpdate = Date.now();
      broadcast({ type: 'asset_update', payload: assets, timestamp: Date.now() });
    } catch (err) {
      console.warn('[Aircraft] Fetch error, using demo:', err);
      await this.fetchDemo();
    }
  }

  private async fetchDemo(): Promise<void> {
    this.updateStatus('demo');
    try {
      const demoPath = path.join(config.dataDir, 'demo-aircraft.json');
      const data = JSON.parse(fs.readFileSync(demoPath, 'utf-8'));
      const assets: Asset[] = data.map((a: any) => ({
        id: `ac-${a.icao24}`,
        type: 'aircraft' as const,
        source: 'demo' as const,
        name: a.callsign || a.icao24,
        lat: a.latitude,
        lon: a.longitude,
        alt: a.baro_altitude,
        heading: a.true_track,
        speed: a.velocity,
        metadata: { icao24: a.icao24, callsign: a.callsign },
        timestamp: Date.now(),
        country: a.origin_country,
      }));

      upsertAssets(assets);
      this.itemCount = assets.length;
      this.lastUpdate = Date.now();
      broadcast({ type: 'asset_update', payload: assets, timestamp: Date.now() });
    } catch (err) {
      console.error('[Aircraft] Demo data load failed:', err);
    }
  }
}
