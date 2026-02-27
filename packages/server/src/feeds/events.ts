import { BaseFeed } from './base-feed.js';
import { broadcast } from '../ws/broadcast.js';
import { upsertEvent } from '../db/queries.js';
import { stripPII } from '../privacy/guardrails.js';
import { config } from '../config.js';
import type { WorldEvent } from '../types/index.js';
import { nanoid } from 'nanoid';
import fs from 'fs';
import path from 'path';

let countryCentroids: Record<string, [number, number]> = {};

function loadCentroids(): void {
  try {
    const centroidsPath = path.join(config.dataDir, 'country-centroids.json');
    countryCentroids = JSON.parse(fs.readFileSync(centroidsPath, 'utf-8'));
  } catch {
    // fallback
  }
}

// Simple country name → ISO code mapping for geocoding
const countryNameToCode: Record<string, string> = {
  'united states': 'US', 'usa': 'US', 'us': 'US',
  'united kingdom': 'GB', 'uk': 'GB', 'britain': 'GB',
  'france': 'FR', 'germany': 'DE', 'italy': 'IT', 'spain': 'ES',
  'china': 'CN', 'japan': 'JP', 'india': 'IN', 'russia': 'RU',
  'brazil': 'BR', 'canada': 'CA', 'australia': 'AU', 'mexico': 'MX',
  'turkey': 'TR', 'iran': 'IR', 'iraq': 'IQ', 'syria': 'SY',
  'ukraine': 'UA', 'poland': 'PL', 'south korea': 'KR', 'north korea': 'KP',
  'saudi arabia': 'SA', 'egypt': 'EG', 'nigeria': 'NG', 'south africa': 'ZA',
  'israel': 'IL', 'palestine': 'PS', 'lebanon': 'LB', 'jordan': 'JO',
  'pakistan': 'PK', 'afghanistan': 'AF', 'indonesia': 'ID', 'thailand': 'TH',
  'vietnam': 'VN', 'philippines': 'PH', 'malaysia': 'MY', 'singapore': 'SG',
  'argentina': 'AR', 'colombia': 'CO', 'peru': 'PE', 'chile': 'CL',
  'ethiopia': 'ET', 'kenya': 'KE', 'sudan': 'SD', 'somalia': 'SO',
  'libya': 'LY', 'algeria': 'DZ', 'morocco': 'MA', 'tunisia': 'TN',
  'myanmar': 'MM', 'taiwan': 'TW', 'yemen': 'YE',
};

function geocodeCountry(name: string): { code: string; lat: number; lon: number } | null {
  const lower = name.toLowerCase().trim();
  const code = countryNameToCode[lower];
  if (!code || !countryCentroids[code]) return null;
  const [lat, lon] = countryCentroids[code];
  return { code, lat, lon };
}

export class EventsFeed extends BaseFeed {
  private failureCount: number = 0;
  private useDemoMode: boolean = false;
  private warnedOnce: boolean = false;

  constructor() {
    super('events', 'Events (GDELT/ReliefWeb)', 300000); // 5 min
    loadCentroids();
  }

  async fetch(): Promise<void> {
    if (config.demoMode || this.useDemoMode) {
      await this.fetchDemo();
      return;
    }

    try {
      await this.fetchGDELT();
      this.failureCount = 0;
      this.warnedOnce = false;
    } catch (err) {
      this.failureCount++;
      if (!this.warnedOnce) {
        console.warn('[Events] GDELT failed, trying ReliefWeb:', (err as Error).message);
        this.warnedOnce = true;
      }
      try {
        await this.fetchReliefWeb();
        this.failureCount = 0;
      } catch (err2) {
        if (this.failureCount >= 3) {
          console.warn('[Events] Multiple failures, switching to demo mode');
          this.useDemoMode = true;
        }
        await this.fetchDemo();
      }
    }
  }

  private async fetchGDELT(): Promise<void> {
    const url = 'https://api.gdeltproject.org/api/v2/doc/doc?query=conflict%20OR%20war%20OR%20crisis&mode=artlist&maxrecords=50&format=json';
    const res = await fetch(url, {
      signal: AbortSignal.timeout(10000),
      headers: { 'User-Agent': 'GtaminsOSINT/1.0 (events-feed)' },
    });
    if (res.status === 429 || res.status >= 400) {
      console.warn(`[Events] GDELT returned ${res.status}, switching to demo mode`);
      this.useDemoMode = true;
      this.updateStatus('demo');
      await this.fetchDemo();
      return;
    }
    if (!res.ok) throw new Error(`GDELT returned ${res.status}`);

    const data = await res.json() as any;
    const articles = data.articles || [];

    const events: WorldEvent[] = [];
    for (const article of articles.slice(0, 30)) {
      const title = stripPII(article.title || '');
      const description = stripPII(article.seendate || '');

      // Try to extract country from URL domain or title
      let geo = null;
      for (const [name] of Object.entries(countryNameToCode)) {
        if (title.toLowerCase().includes(name)) {
          geo = geocodeCountry(name);
          break;
        }
      }

      const event: WorldEvent = {
        id: `evt-${nanoid(10)}`,
        title,
        description,
        source: 'GDELT',
        url: article.url,
        lat: geo?.lat,
        lon: geo?.lon,
        country: geo?.code,
        keywords: extractKeywords(title),
        timestamp: Date.now(),
      };

      events.push(event);
      upsertEvent(event);
    }

    this.itemCount = events.length;
    this.lastUpdate = Date.now();
    for (const e of events) {
      broadcast({ type: 'event', payload: e, timestamp: Date.now() });
    }
  }

  private async fetchReliefWeb(): Promise<void> {
    const url = 'https://api.reliefweb.int/v1/reports?appname=gtamins-osint&limit=20&fields[include][]=title&fields[include][]=date.original&fields[include][]=country.name&fields[include][]=primary_country.location';
    const res = await fetch(url, {
      signal: AbortSignal.timeout(10000),
      headers: { 'User-Agent': 'GtaminsOSINT/1.0 (events-feed)' },
    });
    if (res.status === 429) {
      console.warn('[Events] ReliefWeb rate limited');
      throw new Error('ReliefWeb rate limited');
    }
    if (!res.ok) throw new Error(`ReliefWeb returned ${res.status}`);

    const data = await res.json() as any;
    const reports = data.data || [];

    for (const report of reports) {
      const fields = report.fields || {};
      const countryName = fields.country?.[0]?.name || '';
      const geo = geocodeCountry(countryName);
      const loc = fields.primary_country?.location;

      const event: WorldEvent = {
        id: `evt-rw-${report.id}`,
        title: stripPII(fields.title || ''),
        description: '',
        source: 'ReliefWeb',
        url: report.href,
        lat: loc?.lat || geo?.lat,
        lon: loc?.lon || geo?.lon,
        country: geo?.code,
        keywords: extractKeywords(fields.title || ''),
        timestamp: new Date(fields.date?.original || Date.now()).getTime(),
      };

      upsertEvent(event);
      broadcast({ type: 'event', payload: event, timestamp: Date.now() });
    }

    this.itemCount = reports.length;
    this.lastUpdate = Date.now();
  }

  private async fetchDemo(): Promise<void> {
    this.updateStatus('demo');
    try {
      const demoPath = path.join(config.dataDir, 'demo-events.json');
      const data = JSON.parse(fs.readFileSync(demoPath, 'utf-8'));

      for (const item of data) {
        const event: WorldEvent = {
          id: `evt-demo-${nanoid(8)}`,
          title: item.title,
          description: item.description,
          source: item.source || 'Demo',
          url: item.url,
          lat: item.lat,
          lon: item.lon,
          country: item.country,
          keywords: item.keywords || [],
          timestamp: item.timestamp || Date.now(),
        };
        upsertEvent(event);
        broadcast({ type: 'event', payload: event, timestamp: Date.now() });
      }

      this.itemCount = data.length;
      this.lastUpdate = Date.now();
    } catch (err) {
      console.error('[Events] Demo data load failed:', err);
    }
  }
}

function extractKeywords(text: string): string[] {
  const keywords: string[] = [];
  const important = ['conflict', 'war', 'crisis', 'earthquake', 'flood', 'storm',
    'election', 'protest', 'attack', 'explosion', 'military', 'humanitarian',
    'outbreak', 'pandemic', 'refugee', 'ceasefire', 'sanctions', 'nuclear'];
  const lower = text.toLowerCase();
  for (const kw of important) {
    if (lower.includes(kw)) keywords.push(kw);
  }
  return keywords;
}
