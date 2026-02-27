import { create } from 'zustand';
import type {
  Asset, AOI, Alert, WorldEvent, MarketInstrument,
  Camera, FeedStatus, LayerVisibility,
} from '../types';

interface AppState {
  // Assets
  assets: Map<string, Asset>;
  setAssets: (assets: Asset[]) => void;

  // Selection
  selectedAssetId: string | null;
  setSelectedAssetId: (id: string | null) => void;
  selectedCountry: string | null;
  setSelectedCountry: (code: string | null) => void;

  // AOIs
  aois: AOI[];
  setAois: (aois: AOI[]) => void;
  addAoi: (aoi: AOI) => void;
  removeAoi: (id: string) => void;

  // Alerts
  alerts: Alert[];
  addAlert: (alert: Alert) => void;

  // Events
  events: WorldEvent[];
  addEvent: (event: WorldEvent) => void;
  setEvents: (events: WorldEvent[]) => void;

  // Markets
  markets: MarketInstrument[];
  setMarkets: (markets: MarketInstrument[]) => void;

  // Cameras
  cameras: Camera[];
  setCameras: (cameras: Camera[]) => void;
  updateCameraStatus: (id: string, status: string) => void;

  // Feed status
  feedStatuses: Map<string, FeedStatus>;
  setFeedStatus: (status: FeedStatus) => void;

  // Layers
  layers: LayerVisibility;
  toggleLayer: (layer: keyof LayerVisibility) => void;

  // Time
  timeMode: 'live' | 'replay';
  setTimeMode: (mode: 'live' | 'replay') => void;
  replayTimestamp: number | null;
  setReplayTimestamp: (ts: number | null) => void;

  // Search
  searchQuery: string;
  setSearchQuery: (q: string) => void;

  // Drawing
  drawingMode: 'none' | 'polygon' | 'circle' | 'rectangle';
  setDrawingMode: (mode: 'none' | 'polygon' | 'circle' | 'rectangle') => void;

  // Camera viewer
  viewingCameraId: string | null;
  setViewingCameraId: (id: string | null) => void;

  // Sim assets (separate from real for performance)
  simAssets: Map<string, Asset>;
  setSimAssets: (assets: Asset[]) => void;

  // WebSocket connection status
  wsConnected: boolean;
  setWsConnected: (connected: boolean) => void;

  // Fly to target
  flyToTarget: { lat: number; lon: number; alt?: number } | null;
  setFlyToTarget: (target: { lat: number; lon: number; alt?: number } | null) => void;
}

export const useStore = create<AppState>((set) => ({
  // Assets
  assets: new Map(),
  setAssets: (assets) => set((state) => {
    const map = new Map(state.assets);
    for (const a of assets) {
      map.set(a.id, a);
    }
    return { assets: map };
  }),

  // Selection
  selectedAssetId: null,
  setSelectedAssetId: (id) => set({ selectedAssetId: id }),
  selectedCountry: null,
  setSelectedCountry: (code) => set({ selectedCountry: code }),

  // AOIs
  aois: [],
  setAois: (aois) => set({ aois }),
  addAoi: (aoi) => set((state) => ({ aois: [...state.aois, aoi] })),
  removeAoi: (id) => set((state) => ({ aois: state.aois.filter(a => a.id !== id) })),

  // Alerts
  alerts: [],
  addAlert: (alert) => set((state) => ({
    alerts: [alert, ...state.alerts].slice(0, 500),
  })),

  // Events
  events: [],
  addEvent: (event) => set((state) => ({
    events: [event, ...state.events].slice(0, 200),
  })),
  setEvents: (events) => set({ events }),

  // Markets
  markets: [],
  setMarkets: (markets) => set({ markets }),

  // Cameras
  cameras: [],
  setCameras: (cameras) => set({ cameras }),
  updateCameraStatus: (id, status) => set((state) => ({
    cameras: state.cameras.map(c => c.id === id ? { ...c, lastStatus: status as any } : c),
  })),

  // Feed status
  feedStatuses: new Map(),
  setFeedStatus: (status) => set((state) => {
    const map = new Map(state.feedStatuses);
    map.set(status.feedId, status);
    return { feedStatuses: map };
  }),

  // Layers
  layers: {
    satellites: true,
    aircraft: true,
    ships: true,
    weather: true,
    markets: true,
    events: true,
    cameras: true,
    simTraffic: true,
    simCivilians: true,
  },
  toggleLayer: (layer) => set((state) => ({
    layers: { ...state.layers, [layer]: !state.layers[layer] },
  })),

  // Time
  timeMode: 'live',
  setTimeMode: (mode) => set({ timeMode: mode }),
  replayTimestamp: null,
  setReplayTimestamp: (ts) => set({ replayTimestamp: ts }),

  // Search
  searchQuery: '',
  setSearchQuery: (q) => set({ searchQuery: q }),

  // Drawing
  drawingMode: 'none',
  setDrawingMode: (mode) => set({ drawingMode: mode }),

  // Camera viewer
  viewingCameraId: null,
  setViewingCameraId: (id) => set({ viewingCameraId: id }),

  // Sim assets
  simAssets: new Map(),
  setSimAssets: (assets) => set(() => {
    const map = new Map<string, Asset>();
    for (const a of assets) {
      map.set(a.id, a);
    }
    return { simAssets: map };
  }),

  // WS
  wsConnected: false,
  setWsConnected: (connected) => set({ wsConnected: connected }),

  // Fly to
  flyToTarget: null,
  setFlyToTarget: (target) => set({ flyToTarget: target }),
}));
