import { fetchOSMData } from './osm-loader.js';
import { buildGraph, aStar, getRandomNodeId, haversine, type RoadGraph } from './pathfinding.js';
import { broadcast } from '../ws/broadcast.js';
import { getAOIs } from '../db/queries.js';
import type { Asset } from '../types/index.js';
import { nanoid } from 'nanoid';

interface SimVehicle {
  id: string;
  path: { lat: number; lon: number }[];
  currentSegment: number;
  progress: number;  // 0-1 along current segment
  speed: number;     // m/s
  heading: number;
}

interface SimPedestrian {
  id: string;
  lat: number;
  lon: number;
  targetLat: number;
  targetLon: number;
  speed: number; // m/s
  heading: number;
}

export class SimulationEngine {
  running: boolean = false;
  private vehicles: SimVehicle[] = [];
  private pedestrians: SimPedestrian[] = [];
  private graph: RoadGraph | null = null;
  private tickTimer: ReturnType<typeof setInterval> | null = null;
  private aoiBbox: { minLat: number; minLon: number; maxLat: number; maxLon: number } | null = null;

  async start(aoiId: string, vehicleCount: number = 500, pedestrianCount: number = 100): Promise<void> {
    if (this.running) throw new Error('Simulation already running');

    vehicleCount = Math.min(vehicleCount, 5000);
    pedestrianCount = Math.min(pedestrianCount, 1000);

    // Get AOI
    const aois = getAOIs();
    const aoi = aois.find(a => a.id === aoiId);
    if (!aoi) throw new Error(`AOI ${aoiId} not found`);

    // Extract bbox from GeoJSON
    const coords = aoi.geojson.geometry.type === 'Polygon'
      ? (aoi.geojson.geometry as any).coordinates[0]
      : [];

    if (coords.length === 0) throw new Error('Invalid AOI geometry');

    const lats = coords.map((c: number[]) => c[1]);
    const lons = coords.map((c: number[]) => c[0]);
    this.aoiBbox = {
      minLat: Math.min(...lats),
      minLon: Math.min(...lons),
      maxLat: Math.max(...lats),
      maxLon: Math.max(...lons),
    };

    // Fetch OSM data and build graph
    console.log('[Simulation] Fetching OSM road data...');
    const osmData = await fetchOSMData(this.aoiBbox);
    this.graph = buildGraph(osmData);

    if (this.graph.size < 10) {
      throw new Error('Not enough road data in AOI to run simulation');
    }

    console.log(`[Simulation] Built graph with ${this.graph.size} nodes`);

    // Spawn vehicles
    this.vehicles = [];
    for (let i = 0; i < vehicleCount; i++) {
      const vehicle = this.spawnVehicle();
      if (vehicle) this.vehicles.push(vehicle);
    }

    // Spawn pedestrians
    this.pedestrians = [];
    for (let i = 0; i < pedestrianCount; i++) {
      this.pedestrians.push(this.spawnPedestrian());
    }

    console.log(`[Simulation] Spawned ${this.vehicles.length} vehicles, ${this.pedestrians.length} pedestrians`);

    this.running = true;
    this.tickTimer = setInterval(() => this.tick(), 33); // ~30 FPS
  }

  stop(): void {
    this.running = false;
    if (this.tickTimer) {
      clearInterval(this.tickTimer);
      this.tickTimer = null;
    }
    this.vehicles = [];
    this.pedestrians = [];
    this.graph = null;
  }

  getStatus(): { running: boolean; vehicleCount: number; pedestrianCount: number } {
    return {
      running: this.running,
      vehicleCount: this.vehicles.length,
      pedestrianCount: this.pedestrians.length,
    };
  }

  private spawnVehicle(): SimVehicle | null {
    if (!this.graph) return null;

    const startId = getRandomNodeId(this.graph);
    const endId = getRandomNodeId(this.graph);
    if (startId === endId) return null;

    const path = aStar(this.graph, startId, endId);
    if (path.length < 2) return null;

    return {
      id: `sim-v-${nanoid(8)}`,
      path,
      currentSegment: 0,
      progress: 0,
      speed: 8 + Math.random() * 22, // 8-30 m/s
      heading: 0,
    };
  }

  private spawnPedestrian(): SimPedestrian {
    const bbox = this.aoiBbox!;
    const lat = bbox.minLat + Math.random() * (bbox.maxLat - bbox.minLat);
    const lon = bbox.minLon + Math.random() * (bbox.maxLon - bbox.minLon);

    return {
      id: `sim-p-${nanoid(8)}`,
      lat,
      lon,
      targetLat: bbox.minLat + Math.random() * (bbox.maxLat - bbox.minLat),
      targetLon: bbox.minLon + Math.random() * (bbox.maxLon - bbox.minLon),
      speed: 0.8 + Math.random() * 0.6, // 0.8-1.4 m/s (3-5 km/h)
      heading: Math.random() * 360,
    };
  }

  private tick(): void {
    const dt = 0.033; // ~33ms in seconds
    const assets: Asset[] = [];

    // Update vehicles
    for (const v of this.vehicles) {
      if (v.currentSegment >= v.path.length - 1) {
        // Respawn at new route
        const newVehicle = this.spawnVehicle();
        if (newVehicle) {
          Object.assign(v, newVehicle);
        }
        continue;
      }

      const from = v.path[v.currentSegment];
      const to = v.path[v.currentSegment + 1];
      const segmentDist = haversine(from.lat, from.lon, to.lat, to.lon);

      if (segmentDist > 0) {
        v.progress += (v.speed * dt) / segmentDist;
      }

      if (v.progress >= 1) {
        v.progress = 0;
        v.currentSegment++;
        if (v.currentSegment >= v.path.length - 1) continue;
      }

      const lat = from.lat + (to.lat - from.lat) * v.progress;
      const lon = from.lon + (to.lon - from.lon) * v.progress;
      v.heading = Math.atan2(to.lon - from.lon, to.lat - from.lat) * (180 / Math.PI);

      assets.push({
        id: v.id,
        type: 'sim_vehicle',
        source: 'simulation',
        name: v.id,
        lat,
        lon,
        speed: v.speed,
        heading: v.heading,
        metadata: {},
        timestamp: Date.now(),
      });
    }

    // Update pedestrians
    for (const p of this.pedestrians) {
      const dist = haversine(p.lat, p.lon, p.targetLat, p.targetLon);
      if (dist < 10) {
        // Pick new target
        const bbox = this.aoiBbox!;
        p.targetLat = bbox.minLat + Math.random() * (bbox.maxLat - bbox.minLat);
        p.targetLon = bbox.minLon + Math.random() * (bbox.maxLon - bbox.minLon);
      }

      const heading = Math.atan2(p.targetLon - p.lon, p.targetLat - p.lat);
      const metersPerDegree = 111320;
      p.lat += (p.speed * dt * Math.cos(heading)) / metersPerDegree;
      p.lon += (p.speed * dt * Math.sin(heading)) / (metersPerDegree * Math.cos(p.lat * Math.PI / 180));
      p.heading = heading * (180 / Math.PI);

      assets.push({
        id: p.id,
        type: 'sim_pedestrian',
        source: 'simulation',
        name: p.id,
        lat: p.lat,
        lon: p.lon,
        speed: p.speed,
        heading: p.heading,
        metadata: {},
        timestamp: Date.now(),
      });
    }

    // LOD: if too many, only send subset
    let toSend = assets;
    if (assets.length > 2000) {
      toSend = assets.filter((_, i) => i % 2 === 0);
    }

    broadcast({
      type: 'sim_tick',
      payload: toSend,
      timestamp: Date.now(),
    });
  }
}

// Singleton
export const simulationEngine = new SimulationEngine();
