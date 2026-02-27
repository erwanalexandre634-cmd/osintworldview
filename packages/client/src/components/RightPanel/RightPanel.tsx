import { useState, useEffect } from 'react';
import { X, MapPin, Gauge, Compass, Info, Cloud, TrendingUp, Camera, Globe } from 'lucide-react';
import { useStore } from '../../store';
import { useSelectedAsset } from '../../hooks/useAssets';
import { useWeather } from '../../hooks/useWeather';
import { Panel } from '../common/Panel';
import { Badge } from '../common/Badge';
import { formatCoord, formatAlt, formatSpeed, formatPrice, formatChange, formatTimestamp } from '../../utils/formatters';

type Tab = 'overview' | 'intel' | 'weather' | 'markets' | 'camera';

export function RightPanel() {
  const [tab, setTab] = useState<Tab>('overview');
  const selectedAsset = useSelectedAsset();
  const selectedCountry = useStore(s => s.selectedCountry);
  const setSelectedAssetId = useStore(s => s.setSelectedAssetId);
  const setSelectedCountry = useStore(s => s.setSelectedCountry);
  const markets = useStore(s => s.markets);
  const cameras = useStore(s => s.cameras);
  const assets = useStore(s => s.assets);
  const events = useStore(s => s.events);
  const setViewingCameraId = useStore(s => s.setViewingCameraId);
  const { weather, loading: weatherLoading, fetchWeather } = useWeather();

  useEffect(() => {
    if (selectedAsset && tab === 'weather') {
      fetchWeather(selectedAsset.lat, selectedAsset.lon);
    }
  }, [selectedAsset, tab]);

  // No selection
  if (!selectedAsset && !selectedCountry) {
    const totalAssets = assets.size;
    return (
      <Panel className="w-72 flex flex-col overflow-hidden">
        <div className="px-3 py-2 border-b border-[#1e293b]">
          <span className="text-xs font-semibold text-[#e2e8f0] font-mono tracking-wider">INTEL PANEL</span>
        </div>
        <div className="flex-1 flex flex-col items-center justify-center text-[#64748b] px-4">
          <Globe className="w-8 h-8 mb-2 opacity-30" />
          <p className="text-xs text-center">Select an entity on the globe to view details</p>
          <div className="mt-4 text-[10px] font-mono">
            <span className="text-cyan-400">{totalAssets}</span> assets tracked
          </div>

          {/* Markets Quick View */}
          {markets.length > 0 && (
            <div className="w-full mt-4 space-y-1">
              <div className="text-[9px] text-[#64748b] font-mono mb-1">MARKETS</div>
              {markets.map(m => (
                <div key={m.id} className="flex items-center justify-between text-[11px] px-2 py-1 rounded bg-[#0a0e17]/50">
                  <span className="font-mono text-[#e2e8f0]">{m.symbol}</span>
                  <span className="font-mono text-[#e2e8f0]">{formatPrice(m.price)}</span>
                  <span className={`font-mono ${m.change24h >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                    {formatChange(m.change24h)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </Panel>
    );
  }

  // Country panel
  if (selectedCountry && !selectedAsset) {
    return (
      <Panel className="w-72 flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-3 py-2 border-b border-[#1e293b]">
          <span className="text-xs font-semibold text-[#e2e8f0] font-mono">{selectedCountry}</span>
          <button onClick={() => setSelectedCountry(null)} className="text-[#64748b] hover:text-[#e2e8f0]">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          <div className="text-[11px] text-[#64748b] font-mono">
            Recent events in {selectedCountry}:
          </div>
          {events.filter(e => e.country === selectedCountry).slice(0, 10).map(e => (
            <div key={e.id} className="text-[11px] text-[#e2e8f0] p-2 bg-[#0a0e17]/50 rounded">
              {e.title}
              <div className="text-[9px] text-[#64748b] mt-0.5">{e.source}</div>
            </div>
          ))}
        </div>
      </Panel>
    );
  }

  if (!selectedAsset) return null;

  const tabs: { key: Tab; label: string; icon: React.ElementType }[] = [
    { key: 'overview', label: 'Overview', icon: Info },
    { key: 'intel', label: 'Intel', icon: Globe },
    { key: 'weather', label: 'Weather', icon: Cloud },
    { key: 'markets', label: 'Markets', icon: TrendingUp },
    { key: 'camera', label: 'Camera', icon: Camera },
  ];

  return (
    <Panel className="w-72 flex flex-col overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-[#1e293b]">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xs font-semibold text-[#e2e8f0] font-mono truncate">
            {selectedAsset.name}
          </span>
          <Badge source={selectedAsset.source} />
        </div>
        <button onClick={() => setSelectedAssetId(null)} className="text-[#64748b] hover:text-[#e2e8f0] flex-shrink-0">
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-[#1e293b]">
        {tabs.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`flex-1 flex items-center justify-center gap-1 py-1.5 text-[10px] font-mono transition-colors ${
              tab === key
                ? 'text-cyan-400 border-b-2 border-cyan-400'
                : 'text-[#64748b] hover:text-[#e2e8f0]'
            }`}
          >
            <Icon className="w-3 h-3" />
            <span className="hidden xl:inline">{label}</span>
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {tab === 'overview' && (
          <>
            <DataRow label="Type" value={selectedAsset.type} />
            <DataRow label="Source" value={selectedAsset.source} />
            <DataRow label="Position">
              <div className="flex items-center gap-1">
                <MapPin className="w-3 h-3 text-cyan-400" />
                <span className="font-mono text-[10px]">
                  {formatCoord(selectedAsset.lat, selectedAsset.lon)}
                </span>
              </div>
            </DataRow>
            <DataRow label="Altitude" value={formatAlt(selectedAsset.alt)} />
            <DataRow label="Speed">
              <div className="flex items-center gap-1">
                <Gauge className="w-3 h-3 text-cyan-400" />
                <span>{formatSpeed(selectedAsset.speed)}</span>
              </div>
            </DataRow>
            <DataRow label="Heading">
              <div className="flex items-center gap-1">
                <Compass className="w-3 h-3 text-cyan-400" />
                <span>{selectedAsset.heading?.toFixed(1) ?? 'N/A'}&deg;</span>
              </div>
            </DataRow>
            {selectedAsset.country && <DataRow label="Country" value={selectedAsset.country} />}
            <DataRow label="Updated" value={formatTimestamp(selectedAsset.timestamp)} />

            {/* Metadata */}
            {Object.keys(selectedAsset.metadata).length > 0 && (
              <div className="mt-2 pt-2 border-t border-[#1e293b]">
                <div className="text-[9px] text-[#64748b] font-mono mb-1">METADATA</div>
                {Object.entries(selectedAsset.metadata).map(([key, val]) => (
                  <DataRow key={key} label={key} value={String(val)} />
                ))}
              </div>
            )}
          </>
        )}

        {tab === 'intel' && (
          <div className="space-y-2">
            <div className="text-[11px] text-[#e2e8f0]">
              <span className="text-[#64748b]">Asset type:</span> {selectedAsset.type}
            </div>
            {selectedAsset.type === 'aircraft' && (
              <>
                <DataRow label="ICAO24" value={String(selectedAsset.metadata.icao24 || 'N/A')} />
                <DataRow label="Callsign" value={String(selectedAsset.metadata.callsign || 'N/A')} />
                <DataRow label="Origin" value={selectedAsset.country || 'N/A'} />
              </>
            )}
            {selectedAsset.type === 'satellite' && (
              <>
                <DataRow label="NORAD ID" value={String(selectedAsset.metadata.noradId || 'N/A')} />
                <DataRow label="Inclination" value={`${Number(selectedAsset.metadata.inclination || 0).toFixed(1)}\u00B0`} />
                <DataRow label="Period" value={`${Number(selectedAsset.metadata.period || 0).toFixed(1)} min`} />
              </>
            )}
            {selectedAsset.type === 'ship' && (
              <>
                <DataRow label="MMSI" value={String(selectedAsset.metadata.mmsi || 'N/A')} />
                <DataRow label="Ship Type" value={String(selectedAsset.metadata.shipType || 'N/A')} />
                <DataRow label="Flag" value={String(selectedAsset.metadata.flag || 'N/A')} />
              </>
            )}
          </div>
        )}

        {tab === 'weather' && (
          <div className="space-y-2">
            {weatherLoading ? (
              <div className="text-[11px] text-[#64748b]">Loading weather...</div>
            ) : weather ? (
              <>
                <DataRow label="Condition" value={weather.description} />
                <DataRow label="Temperature" value={`${weather.temperature}\u00B0C`} />
                <DataRow label="Humidity" value={`${weather.humidity}%`} />
                <DataRow label="Wind" value={`${weather.windSpeed} km/h`} />
                <DataRow label="Precipitation" value={`${weather.precipitation} mm`} />
                <DataRow label="Cloud Cover" value={`${weather.cloudCover}%`} />
              </>
            ) : (
              <div className="text-[11px] text-[#64748b]">Click to load weather for this location</div>
            )}
            <button
              onClick={() => fetchWeather(selectedAsset.lat, selectedAsset.lon)}
              className="w-full mt-2 px-2 py-1 bg-cyan-500/10 text-cyan-400 text-[10px] font-mono rounded border border-cyan-500/30 hover:bg-cyan-500/20"
            >
              REFRESH WEATHER
            </button>
          </div>
        )}

        {tab === 'markets' && (
          <div className="space-y-2">
            {markets.map(m => (
              <div key={m.id} className="flex items-center justify-between p-2 bg-[#0a0e17]/50 rounded">
                <span className="font-mono text-[11px] text-[#e2e8f0]">{m.symbol}</span>
                <span className="font-mono text-[11px] text-[#e2e8f0]">{formatPrice(m.price)}</span>
                <span className={`font-mono text-[11px] ${m.change24h >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                  {formatChange(m.change24h)}
                </span>
              </div>
            ))}
            {markets.length === 0 && (
              <div className="text-[11px] text-[#64748b]">No market data</div>
            )}
          </div>
        )}

        {tab === 'camera' && (
          <div className="space-y-2">
            {cameras.map(c => (
              <button
                key={c.id}
                onClick={() => setViewingCameraId(c.id)}
                className="w-full text-left p-2 bg-[#0a0e17]/50 rounded hover:bg-[#1e293b]/50 transition-colors"
              >
                <div className="flex items-center gap-1.5">
                  <Camera className="w-3 h-3 text-yellow-400" />
                  <span className="text-[11px] text-[#e2e8f0] truncate">{c.name}</span>
                  <span className={`ml-auto text-[9px] px-1 rounded ${
                    c.lastStatus === 'online' ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'
                  }`}>
                    {c.lastStatus}
                  </span>
                </div>
                <div className="text-[9px] text-[#64748b] mt-0.5">{c.source}</div>
              </button>
            ))}
          </div>
        )}
      </div>
    </Panel>
  );
}

function DataRow({ label, value, children }: { label: string; value?: string; children?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between text-[11px]">
      <span className="text-[#64748b] font-mono">{label}</span>
      {children || <span className="text-[#e2e8f0] font-mono">{value}</span>}
    </div>
  );
}
