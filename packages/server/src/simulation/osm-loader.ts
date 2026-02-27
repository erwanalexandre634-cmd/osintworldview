import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { config } from '../config.js';

export interface OSMNode {
  id: number;
  lat: number;
  lon: number;
}

export interface OSMWay {
  id: number;
  nodes: number[];
  tags: Record<string, string>;
}

export interface OSMData {
  nodes: Map<number, OSMNode>;
  ways: OSMWay[];
}

export async function fetchOSMData(bbox: { minLat: number; minLon: number; maxLat: number; maxLon: number }): Promise<OSMData> {
  const hash = crypto.createHash('md5')
    .update(`${bbox.minLat},${bbox.minLon},${bbox.maxLat},${bbox.maxLon}`)
    .digest('hex');

  const cacheDir = config.cacheDir;
  if (!fs.existsSync(cacheDir)) {
    fs.mkdirSync(cacheDir, { recursive: true });
  }

  const cachePath = path.join(cacheDir, `${hash}.json`);

  // Check cache
  if (fs.existsSync(cachePath)) {
    const cached = JSON.parse(fs.readFileSync(cachePath, 'utf-8'));
    return deserializeOSMData(cached);
  }

  // Fetch from Overpass API
  const query = `[out:json][timeout:30];way["highway"~"motorway|trunk|primary|secondary|tertiary|residential"](${bbox.minLat},${bbox.minLon},${bbox.maxLat},${bbox.maxLon});(._;>;);out body;`;

  const res = await fetch('https://overpass-api.de/api/interpreter', {
    method: 'POST',
    body: `data=${encodeURIComponent(query)}`,
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    signal: AbortSignal.timeout(30000),
  });

  if (!res.ok) throw new Error(`Overpass returned ${res.status}`);

  const raw = await res.json() as { elements: any[] };

  const nodes = new Map<number, OSMNode>();
  const ways: OSMWay[] = [];

  for (const el of raw.elements) {
    if (el.type === 'node') {
      nodes.set(el.id, { id: el.id, lat: el.lat, lon: el.lon });
    } else if (el.type === 'way') {
      ways.push({ id: el.id, nodes: el.nodes, tags: el.tags || {} });
    }
  }

  const data: OSMData = { nodes, ways };

  // Cache to disk
  fs.writeFileSync(cachePath, JSON.stringify(serializeOSMData(data)));
  console.log(`[OSM] Cached ${nodes.size} nodes, ${ways.length} ways for bbox`);

  return data;
}

function serializeOSMData(data: OSMData): any {
  return {
    nodes: Array.from(data.nodes.entries()),
    ways: data.ways,
  };
}

function deserializeOSMData(raw: any): OSMData {
  return {
    nodes: new Map(raw.nodes),
    ways: raw.ways,
  };
}
