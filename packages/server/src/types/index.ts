// === CORE ENTITY MODEL ===

export type AssetType =
  | 'satellite' | 'aircraft' | 'ship' | 'camera'
  | 'weather_cell' | 'market_instrument' | 'event'
  | 'sim_vehicle' | 'sim_pedestrian';

export type DataSource = 'real' | 'simulation' | 'demo';

export interface Asset {
  id: string;
  type: AssetType;
  source: DataSource;
  name: string;
  lat: number;
  lon: number;
  alt?: number;
  heading?: number;
  speed?: number;
  metadata: Record<string, unknown>;
  timestamp: number;
  country?: string;
  aoiIds?: string[];
}

export interface AOI {
  id: string;
  name: string;
  type: 'polygon' | 'circle' | 'rectangle';
  geojson: GeoJSON.Feature;
  createdAt: number;
}

export interface AlertRule {
  id: string;
  name: string;
  type: 'aoi_enter' | 'camera_status' | 'weather_threshold' | 'market_threshold' | 'event_keyword';
  config: Record<string, unknown>;
  enabled: boolean;
}

export interface Alert {
  id: string;
  ruleId: string;
  assetId?: string;
  message: string;
  severity: 'info' | 'warning' | 'critical';
  timestamp: number;
  lat?: number;
  lon?: number;
}

export interface WorldEvent {
  id: string;
  title: string;
  description: string;
  source: string;
  url?: string;
  lat?: number;
  lon?: number;
  country?: string;
  keywords: string[];
  timestamp: number;
}

export interface Camera {
  id: string;
  name: string;
  lat: number;
  lon: number;
  url: string;
  source: string;
  licenseUrl: string;
  publicVerified: boolean;
  refreshInterval: number;
  lastStatus: 'online' | 'offline' | 'unknown';
  lastChecked?: number;
}

export interface MarketInstrument {
  id: string;
  symbol: string;
  price: number;
  change24h: number;
  timestamp: number;
}

export interface FeedStatus {
  feedId: string;
  name: string;
  status: 'active' | 'degraded' | 'offline' | 'demo';
  lastUpdate: number;
  itemCount: number;
  rateLimit: { remaining: number; resetAt: number };
}

// === WEBSOCKET MESSAGE SCHEMAS ===

export type WSMessageType =
  | 'asset_update'
  | 'alert'
  | 'event'
  | 'feed_status'
  | 'market_update'
  | 'sim_tick'
  | 'camera_status';

export interface WSMessage {
  type: WSMessageType;
  payload: unknown;
  timestamp: number;
}

// === GEOJSON HELPERS ===

export namespace GeoJSON {
  export interface Feature {
    type: 'Feature';
    geometry: Geometry;
    properties: Record<string, unknown>;
  }
  export type Geometry = Point | Polygon | LineString;
  export interface Point {
    type: 'Point';
    coordinates: [number, number];
  }
  export interface Polygon {
    type: 'Polygon';
    coordinates: [number, number][][];
  }
  export interface LineString {
    type: 'LineString';
    coordinates: [number, number][];
  }
}
