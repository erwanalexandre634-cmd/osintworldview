import { Search, Satellite, Plane, Ship, Cloud, TrendingUp, AlertTriangle, Camera, Car, User, Wifi, WifiOff } from 'lucide-react';
import { useStore } from '../../store';
import { useAssetCounts } from '../../hooks/useAssets';
import { StatusDot } from '../common/StatusDot';
import type { LayerVisibility } from '../../types';

const layerConfig: { key: keyof LayerVisibility; label: string; icon: React.ElementType; group: 'REAL' | 'SIM' }[] = [
  { key: 'satellites', label: 'SAT', icon: Satellite, group: 'REAL' },
  { key: 'aircraft', label: 'AIR', icon: Plane, group: 'REAL' },
  { key: 'ships', label: 'SEA', icon: Ship, group: 'REAL' },
  { key: 'weather', label: 'WX', icon: Cloud, group: 'REAL' },
  { key: 'markets', label: 'MKT', icon: TrendingUp, group: 'REAL' },
  { key: 'events', label: 'EVT', icon: AlertTriangle, group: 'REAL' },
  { key: 'cameras', label: 'CAM', icon: Camera, group: 'REAL' },
  { key: 'simTraffic', label: 'VEH', icon: Car, group: 'SIM' },
  { key: 'simCivilians', label: 'CIV', icon: User, group: 'SIM' },
];

const assetTypeMap: Record<string, string> = {
  satellites: 'satellite',
  aircraft: 'aircraft',
  ships: 'ship',
  cameras: 'camera',
  events: 'event',
  simTraffic: 'sim_vehicle',
  simCivilians: 'sim_pedestrian',
};

export function TopBar() {
  const searchQuery = useStore(s => s.searchQuery);
  const setSearchQuery = useStore(s => s.setSearchQuery);
  const layers = useStore(s => s.layers);
  const toggleLayer = useStore(s => s.toggleLayer);
  const drawingMode = useStore(s => s.drawingMode);
  const setDrawingMode = useStore(s => s.setDrawingMode);
  const timeMode = useStore(s => s.timeMode);
  const setTimeMode = useStore(s => s.setTimeMode);
  const wsConnected = useStore(s => s.wsConnected);
  const feedStatuses = useStore(s => s.feedStatuses);
  const counts = useAssetCounts();

  return (
    <div className="flex items-center gap-2 px-3 py-2 bg-[#111827]/95 border-b border-[#1e293b] backdrop-blur-sm">
      {/* Logo */}
      <div className="flex items-center gap-2 mr-3">
        <div className="w-7 h-7 rounded bg-gradient-to-br from-cyan-400 to-blue-600 flex items-center justify-center">
          <span className="text-[10px] font-bold text-white">GT</span>
        </div>
        <span className="text-sm font-semibold text-cyan-400 font-mono tracking-wider hidden sm:inline">
          GTAMIN'S OSINT
        </span>
      </div>

      {/* Search */}
      <div className="relative flex-shrink-0">
        <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#64748b]" />
        <input
          type="text"
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
          placeholder="Search assets..."
          className="w-40 pl-7 pr-2 py-1 text-xs bg-[#0a0e17] border border-[#1e293b] rounded text-[#e2e8f0] placeholder-[#64748b] focus:outline-none focus:border-cyan-500/50"
        />
      </div>

      {/* Separator */}
      <div className="w-px h-6 bg-[#1e293b] mx-1" />

      {/* Layer Toggles - REAL */}
      <div className="flex items-center gap-1">
        <span className="text-[9px] text-[#64748b] font-mono mr-1">REAL</span>
        {layerConfig.filter(l => l.group === 'REAL').map(({ key, label, icon: Icon }) => {
          const active = layers[key];
          const count = counts[assetTypeMap[key] as keyof typeof counts] || 0;
          return (
            <button
              key={key}
              onClick={() => toggleLayer(key)}
              className={`flex items-center gap-1 px-2 py-1 rounded text-[10px] font-mono transition-all ${
                active
                  ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/30 shadow-[0_0_8px_rgba(0,240,255,0.15)]'
                  : 'text-[#64748b] border border-transparent hover:border-[#1e293b]'
              }`}
            >
              <Icon className="w-3 h-3" />
              <span>{label}</span>
              {active && count > 0 && (
                <span className="text-[9px] opacity-70">{count > 999 ? '999+' : count}</span>
              )}
            </button>
          );
        })}
      </div>

      <div className="w-px h-6 bg-[#1e293b] mx-1" />

      {/* Layer Toggles - SIM */}
      <div className="flex items-center gap-1">
        <span className="text-[9px] text-blue-400 font-mono mr-1">SIM</span>
        {layerConfig.filter(l => l.group === 'SIM').map(({ key, label, icon: Icon }) => {
          const active = layers[key];
          return (
            <button
              key={key}
              onClick={() => toggleLayer(key)}
              className={`flex items-center gap-1 px-2 py-1 rounded text-[10px] font-mono transition-all ${
                active
                  ? 'bg-blue-500/10 text-blue-400 border border-blue-500/30'
                  : 'text-[#64748b] border border-transparent hover:border-[#1e293b]'
              }`}
            >
              <Icon className="w-3 h-3" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      <div className="w-px h-6 bg-[#1e293b] mx-1" />

      {/* AOI Drawing */}
      <div className="flex items-center gap-1">
        {(['polygon', 'circle', 'rectangle'] as const).map(mode => (
          <button
            key={mode}
            onClick={() => setDrawingMode(drawingMode === mode ? 'none' : mode)}
            className={`px-2 py-1 rounded text-[10px] font-mono ${
              drawingMode === mode
                ? 'bg-orange-500/20 text-orange-400 border border-orange-500/30'
                : 'text-[#64748b] hover:text-[#e2e8f0] border border-transparent hover:border-[#1e293b]'
            }`}
          >
            {mode.toUpperCase()}
          </button>
        ))}
      </div>

      <div className="flex-1" />

      {/* Time Mode */}
      <div className="flex items-center gap-1">
        <button
          onClick={() => setTimeMode('live')}
          className={`px-2 py-1 rounded text-[10px] font-mono ${
            timeMode === 'live'
              ? 'bg-green-500/20 text-green-400 border border-green-500/30'
              : 'text-[#64748b] hover:text-[#e2e8f0]'
          }`}
        >
          LIVE
        </button>
        <button
          onClick={() => setTimeMode('replay')}
          className={`px-2 py-1 rounded text-[10px] font-mono ${
            timeMode === 'replay'
              ? 'bg-purple-500/20 text-purple-400 border border-purple-500/30'
              : 'text-[#64748b] hover:text-[#e2e8f0]'
          }`}
        >
          REPLAY
        </button>
      </div>

      {/* Feed Status Dots */}
      <div className="flex items-center gap-1 ml-2">
        {Array.from(feedStatuses.values()).map(fs => (
          <div key={fs.feedId} title={`${fs.name}: ${fs.status}`}>
            <StatusDot status={fs.status} />
          </div>
        ))}
      </div>

      {/* Demo Mode Badge */}
      {Array.from(feedStatuses.values()).some(f => f.status === 'demo') && (
        <span className="px-2 py-0.5 rounded text-[9px] font-mono font-bold bg-amber-500/20 text-amber-400 border border-amber-500/30">
          DEMO
        </span>
      )}

      {/* WS Connection */}
      <div className="ml-2" title={wsConnected ? 'Connected' : 'Disconnected'}>
        {wsConnected ? (
          <Wifi className="w-3.5 h-3.5 text-green-400" />
        ) : (
          <WifiOff className="w-3.5 h-3.5 text-red-400 animate-pulse" />
        )}
      </div>
    </div>
  );
}
