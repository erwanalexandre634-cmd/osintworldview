import type { OSMData, OSMNode } from './osm-loader.js';

export interface GraphNode {
  id: number;
  lat: number;
  lon: number;
  edges: GraphEdge[];
}

export interface GraphEdge {
  to: number;
  distance: number; // meters
  speedLimit: number; // m/s
  weight: number; // time = distance / speed
}

export type RoadGraph = Map<number, GraphNode>;

const SPEED_LIMITS: Record<string, number> = {
  motorway: 33,      // ~120 km/h
  trunk: 28,          // ~100 km/h
  primary: 22,        // ~80 km/h
  secondary: 17,      // ~60 km/h
  tertiary: 14,       // ~50 km/h
  residential: 11,    // ~40 km/h
};

export function buildGraph(osmData: OSMData): RoadGraph {
  const graph: RoadGraph = new Map();

  for (const way of osmData.ways) {
    const highway = way.tags.highway || 'residential';
    const speedLimit = SPEED_LIMITS[highway] || 11;

    for (let i = 0; i < way.nodes.length - 1; i++) {
      const fromId = way.nodes[i];
      const toId = way.nodes[i + 1];
      const fromNode = osmData.nodes.get(fromId);
      const toNode = osmData.nodes.get(toId);

      if (!fromNode || !toNode) continue;

      const distance = haversine(fromNode.lat, fromNode.lon, toNode.lat, toNode.lon);
      const weight = distance / speedLimit;

      if (!graph.has(fromId)) {
        graph.set(fromId, { id: fromId, lat: fromNode.lat, lon: fromNode.lon, edges: [] });
      }
      if (!graph.has(toId)) {
        graph.set(toId, { id: toId, lat: toNode.lat, lon: toNode.lon, edges: [] });
      }

      graph.get(fromId)!.edges.push({ to: toId, distance, speedLimit, weight });
      graph.get(toId)!.edges.push({ to: fromId, distance, speedLimit, weight });
    }
  }

  return graph;
}

export function aStar(graph: RoadGraph, startId: number, endId: number): { lat: number; lon: number }[] {
  const endNode = graph.get(endId);
  if (!endNode) return [];

  const openSet = new Set<number>([startId]);
  const cameFrom = new Map<number, number>();
  const gScore = new Map<number, number>();
  const fScore = new Map<number, number>();

  gScore.set(startId, 0);
  const startNode = graph.get(startId);
  if (!startNode) return [];
  fScore.set(startId, haversine(startNode.lat, startNode.lon, endNode.lat, endNode.lon));

  let iterations = 0;
  const maxIterations = 10000;

  while (openSet.size > 0 && iterations < maxIterations) {
    iterations++;

    // Find node in openSet with lowest fScore
    let current = -1;
    let lowestF = Infinity;
    for (const id of openSet) {
      const f = fScore.get(id) ?? Infinity;
      if (f < lowestF) {
        lowestF = f;
        current = id;
      }
    }

    if (current === endId) {
      // Reconstruct path
      const path: { lat: number; lon: number }[] = [];
      let node = current;
      while (node !== undefined) {
        const gNode = graph.get(node);
        if (gNode) path.unshift({ lat: gNode.lat, lon: gNode.lon });
        node = cameFrom.get(node)!;
        if (node === startId) {
          const sNode = graph.get(startId);
          if (sNode) path.unshift({ lat: sNode.lat, lon: sNode.lon });
          break;
        }
      }
      return path;
    }

    openSet.delete(current);
    const currentNode = graph.get(current);
    if (!currentNode) continue;

    for (const edge of currentNode.edges) {
      const tentativeG = (gScore.get(current) ?? Infinity) + edge.weight;
      if (tentativeG < (gScore.get(edge.to) ?? Infinity)) {
        cameFrom.set(edge.to, current);
        gScore.set(edge.to, tentativeG);
        const neighbor = graph.get(edge.to);
        if (neighbor) {
          fScore.set(edge.to, tentativeG + haversine(neighbor.lat, neighbor.lon, endNode.lat, endNode.lon));
        }
        openSet.add(edge.to);
      }
    }
  }

  return []; // No path found
}

export function haversine(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function getRandomNodeId(graph: RoadGraph): number {
  const keys = Array.from(graph.keys());
  return keys[Math.floor(Math.random() * keys.length)];
}
