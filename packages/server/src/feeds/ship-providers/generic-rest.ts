// Generic REST AIS provider template
// Users can implement their own provider by following this interface

export interface ShipDataProvider {
  fetchShips(bbox: { minLat: number; minLon: number; maxLat: number; maxLon: number }): Promise<ShipData[]>;
}

export interface ShipData {
  mmsi: string;
  name: string;
  lat: number;
  lon: number;
  heading: number;
  speed: number;
  shipType: string;
  flagCountry: string;
}

export class GenericRestProvider implements ShipDataProvider {
  constructor(private apiUrl: string, private apiKey: string) {}

  async fetchShips(bbox: { minLat: number; minLon: number; maxLat: number; maxLon: number }): Promise<ShipData[]> {
    const url = `${this.apiUrl}?minLat=${bbox.minLat}&minLon=${bbox.minLon}&maxLat=${bbox.maxLat}&maxLon=${bbox.maxLon}`;
    const res = await fetch(url, {
      headers: { 'Authorization': `Bearer ${this.apiKey}` },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) throw new Error(`AIS API returned ${res.status}`);
    return await res.json() as ShipData[];
  }
}
