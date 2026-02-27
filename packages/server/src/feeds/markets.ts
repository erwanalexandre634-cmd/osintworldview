import { BaseFeed } from './base-feed.js';
import { broadcast } from '../ws/broadcast.js';
import { upsertMarket, getMarkets } from '../db/queries.js';
import { config } from '../config.js';
import type { MarketInstrument } from '../types/index.js';
import fs from 'fs';
import path from 'path';

const COIN_IDS = 'bitcoin,ethereum,solana';
const COIN_MAP: Record<string, string> = {
  bitcoin: 'BTC',
  ethereum: 'ETH',
  solana: 'SOL',
};

export class MarketsFeed extends BaseFeed {
  constructor() {
    super('markets', 'Markets (CoinGecko)', 60000); // 1 min
  }

  async fetch(): Promise<void> {
    if (config.demoMode) {
      await this.fetchDemo();
      return;
    }

    try {
      const url = `https://api.coingecko.com/api/v3/simple/price?ids=${COIN_IDS}&vs_currencies=usd&include_24hr_change=true`;
      const res = await fetch(url, {
        signal: AbortSignal.timeout(10000),
        headers: { 'User-Agent': 'GtaminsOSINT/1.0 (market-feed)' },
      });

      if (!res.ok) {
        if (res.status === 429) {
          console.warn('[Markets] CoinGecko rate limited, using demo');
          await this.fetchDemo();
          return;
        }
        throw new Error(`CoinGecko returned ${res.status}`);
      }

      const data = await res.json() as Record<string, { usd: number; usd_24h_change: number }>;
      const instruments: MarketInstrument[] = [];

      for (const [coinId, values] of Object.entries(data)) {
        const symbol = COIN_MAP[coinId] || coinId.toUpperCase();
        const instrument: MarketInstrument = {
          id: `market-${symbol}`,
          symbol,
          price: values.usd,
          change24h: values.usd_24h_change || 0,
          timestamp: Date.now(),
        };
        instruments.push(instrument);
        upsertMarket(instrument);
      }

      this.itemCount = instruments.length;
      this.lastUpdate = Date.now();
      broadcast({ type: 'market_update', payload: instruments, timestamp: Date.now() });
    } catch (err) {
      console.warn('[Markets] Fetch error, using demo:', err);
      await this.fetchDemo();
    }
  }

  private async fetchDemo(): Promise<void> {
    this.updateStatus('demo');
    try {
      const demoPath = path.join(config.dataDir, 'demo-markets.json');
      const data = JSON.parse(fs.readFileSync(demoPath, 'utf-8'));
      const instruments: MarketInstrument[] = data.map((m: any) => ({
        id: `market-${m.symbol}`,
        symbol: m.symbol,
        price: m.price + (Math.random() - 0.5) * m.price * 0.001, // slight variation
        change24h: m.change24h,
        timestamp: Date.now(),
      }));

      for (const m of instruments) upsertMarket(m);
      this.itemCount = instruments.length;
      this.lastUpdate = Date.now();
      broadcast({ type: 'market_update', payload: instruments, timestamp: Date.now() });
    } catch (err) {
      console.error('[Markets] Demo data load failed:', err);
    }
  }
}
