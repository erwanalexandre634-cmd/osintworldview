import { SatelliteFeed } from './satellites.js';
import { AircraftFeed } from './aircraft.js';
import { ShipFeed } from './ships.js';
import { WeatherFeed } from './weather.js';
import { MarketsFeed } from './markets.js';
import { EventsFeed } from './events.js';
import { CameraFeed } from './cameras.js';
import type { BaseFeed } from './base-feed.js';

const feeds: BaseFeed[] = [];

export function startAllFeeds(): void {
  const satelliteFeed = new SatelliteFeed();
  const aircraftFeed = new AircraftFeed();
  const shipFeed = new ShipFeed();
  const weatherFeed = new WeatherFeed();
  const marketsFeed = new MarketsFeed();
  const eventsFeed = new EventsFeed();
  const cameraFeed = new CameraFeed();

  feeds.push(satelliteFeed, aircraftFeed, shipFeed, weatherFeed, marketsFeed, eventsFeed, cameraFeed);

  for (const feed of feeds) {
    feed.start().catch(err => {
      console.error(`[FeedManager] Failed to start ${feed.name}:`, err);
    });
  }

  console.log(`[FeedManager] Started ${feeds.length} feeds`);
}

export function stopAllFeeds(): void {
  for (const feed of feeds) {
    feed.stop();
  }
}

export function getFeeds(): BaseFeed[] {
  return feeds;
}
