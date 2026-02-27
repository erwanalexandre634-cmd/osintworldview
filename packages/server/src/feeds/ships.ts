import { BaseFeed } from './base-feed.js';
import { broadcast } from '../ws/broadcast.js';
import { upsertAssets } from '../db/queries.js';
import { config } from '../config.js';
import type { Asset } from '../types/index.js';
import fs from 'fs';
import path from 'path';

export class ShipFeed extends BaseFeed {
  private demoShips: any[] = [];
  private animationOffset: number = 0;

  constructor() {
    super('ships', 'Ships (AIS)', 10000);
  }

  async fetch(): Promise<void> {
    if (config.ais.enabled && !config.demoMode) {
      await this.fetchFromAPI();
    } else {
      await this.fetchDemo();
    }
  }

  private async fetchFromAPI(): Promise<void> {
    try {
      const res = await fetch(config.ais.apiUrl, {
        headers: {
          'Authorization': `Bearer ${config.ais.apiKey}`,
          'User-Agent': 'GtaminsOSINT/1.0 (ship-tracker)',
        },
        signal: AbortSignal.timeout(10000),
      });
      if (!res.ok) throw new Error(`AIS API returned ${res.status}`);
      const data = await res.json() as any[];

      const assets: Asset[] = data.map((s: any) => ({
        id: `ship-${s.mmsi}`,
        type: 'ship' as const,
        source: 'real' as const,
        name: s.name || `MMSI ${s.mmsi}`,
        lat: s.lat,
        lon: s.lon,
        heading: s.heading,
        speed: s.speed,
        metadata: { mmsi: s.mmsi, shipType: s.ship_type, flag: s.flag_country },
        timestamp: Date.now(),
        country: s.flag_country,
      }));

      upsertAssets(assets);
      this.itemCount = assets.length;
      this.lastUpdate = Date.now();
      broadcast({ type: 'asset_update', payload: assets, timestamp: Date.now() });
    } catch (err) {
      console.warn('[Ships] API fetch failed, using demo:', err);
      await this.fetchDemo();
    }
  }

  private async fetchDemo(): Promise<void> {
    this.updateStatus('demo');
    if (this.demoShips.length === 0) {
      try {
        const demoPath = path.join(config.dataDir, 'demo-ships.json');
        this.demoShips = JSON.parse(fs.readFileSync(demoPath, 'utf-8'));
      } catch {
        console.error('[Ships] No demo data');
        return;
      }
    }

    this.animationOffset += 0.001;

    const assets: Asset[] = this.demoShips.map((s: any) => {
      // Slowly animate ships along their heading
      const headingRad = ((s.heading || 0) * Math.PI) / 180;
      const drift = this.animationOffset * (s.speed || 5);
      return {
        id: `ship-${s.mmsi}`,
        type: 'ship' as const,
        source: 'demo' as const,
        name: s.name || `MMSI ${s.mmsi}`,
        lat: s.lat + Math.cos(headingRad) * drift,
        lon: s.lon + Math.sin(headingRad) * drift,
        heading: s.heading,
        speed: s.speed,
        metadata: { mmsi: s.mmsi, shipType: s.ship_type, flag: s.flag_country },
        timestamp: Date.now(),
        country: s.flag_country,
      };
    });

    upsertAssets(assets);
    this.itemCount = assets.length;
    this.lastUpdate = Date.now();
    broadcast({ type: 'asset_update', payload: assets, timestamp: Date.now() });
  }
}
