import { BaseFeed } from './base-feed.js';
import { broadcast } from '../ws/broadcast.js';
import { config } from '../config.js';
import type { Asset } from '../types/index.js';
import fs from 'fs';
import path from 'path';

interface WeatherData {
  temperature: number;
  humidity: number;
  windSpeed: number;
  weatherCode: number;
  precipitation: number;
  cloudCover: number;
  description: string;
}

let wmoCodeMap: Record<string, { description: string; icon: string }> = {};

function loadWMOCodes(): void {
  try {
    const codePath = path.join(config.dataDir, 'wmo-weather-codes.json');
    wmoCodeMap = JSON.parse(fs.readFileSync(codePath, 'utf-8'));
  } catch {
    // fallback
  }
}

export class WeatherFeed extends BaseFeed {
  private hourlyCallCount: number = 0;
  private hourStart: number = Date.now();

  constructor() {
    super('weather', 'Weather (Open-Meteo)', 900000); // 15 min
    loadWMOCodes();
  }

  async fetch(): Promise<void> {
    // Reset hourly counter
    if (Date.now() - this.hourStart > 3600000) {
      this.hourlyCallCount = 0;
      this.hourStart = Date.now();
    }
    this.updateStatus('active');
    this.lastUpdate = Date.now();
  }

  async fetchWeatherAt(lat: number, lon: number): Promise<WeatherData | null> {
    const roundedLat = Math.round(lat * 10) / 10;
    const roundedLon = Math.round(lon * 10) / 10;
    const cacheKey = `weather-${roundedLat}-${roundedLon}`;

    const cached = this.getCached<WeatherData>(cacheKey);
    if (cached) return cached;

    if (this.hourlyCallCount >= 600) {
      console.warn('[Weather] Hourly limit reached');
      return null;
    }

    try {
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${roundedLat}&longitude=${roundedLon}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code,precipitation,cloud_cover`;
      const res = await fetch(url, {
        signal: AbortSignal.timeout(10000),
        headers: { 'User-Agent': 'GtaminsOSINT/1.0 (weather-feed)' },
      });
      this.hourlyCallCount++;

      if (!res.ok) throw new Error(`Open-Meteo returned ${res.status}`);

      const data = await res.json() as any;
      const current = data.current;

      const code = String(current.weather_code || 0);
      const wmo = wmoCodeMap[code] || { description: 'Unknown', icon: 'cloud' };

      const result: WeatherData = {
        temperature: current.temperature_2m,
        humidity: current.relative_humidity_2m,
        windSpeed: current.wind_speed_10m,
        weatherCode: current.weather_code,
        precipitation: current.precipitation,
        cloudCover: current.cloud_cover,
        description: wmo.description,
      };

      this.setCache(cacheKey, result, 600000); // 10 min TTL
      this.lastUpdate = Date.now();
      return result;
    } catch (err) {
      console.error('[Weather] Fetch error:', err);
      return null;
    }
  }
}

// Export singleton for route access
let weatherInstance: WeatherFeed | null = null;
export function getWeatherFeed(): WeatherFeed | null {
  return weatherInstance;
}
export function setWeatherInstance(feed: WeatherFeed): void {
  weatherInstance = feed;
}
