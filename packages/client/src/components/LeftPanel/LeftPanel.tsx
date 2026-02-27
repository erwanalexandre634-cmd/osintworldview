import { useState, useMemo } from 'react';
import { Bell, Globe, Camera, List } from 'lucide-react';
import { useStore } from '../../store';
import { Badge } from '../common/Badge';
import { formatTimestamp, timeAgo } from '../../utils/formatters';
import { Panel } from '../common/Panel';

type FilterTab = 'all' | 'alerts' | 'events' | 'cameras';

export function LeftPanel() {
  const [filter, setFilter] = useState<FilterTab>('all');
  const [autoScroll, setAutoScroll] = useState(true);

  const alerts = useStore(s => s.alerts);
  const events = useStore(s => s.events);
  const cameras = useStore(s => s.cameras);
  const setSelectedAssetId = useStore(s => s.setSelectedAssetId);
  const setFlyToTarget = useStore(s => s.setFlyToTarget);
  const setViewingCameraId = useStore(s => s.setViewingCameraId);

  const items = useMemo(() => {
    const all: { type: 'alert' | 'event' | 'camera'; data: any; timestamp: number }[] = [];

    if (filter === 'all' || filter === 'alerts') {
      for (const a of alerts) {
        all.push({ type: 'alert', data: a, timestamp: a.timestamp });
      }
    }
    if (filter === 'all' || filter === 'events') {
      for (const e of events) {
        all.push({ type: 'event', data: e, timestamp: e.timestamp });
      }
    }
    if (filter === 'all' || filter === 'cameras') {
      for (const c of cameras) {
        all.push({ type: 'camera', data: c, timestamp: c.lastChecked || 0 });
      }
    }

    return all.sort((a, b) => b.timestamp - a.timestamp).slice(0, 200);
  }, [filter, alerts, events, cameras]);

  const totalCount = alerts.length + events.length;

  const tabs: { key: FilterTab; label: string; icon: React.ElementType }[] = [
    { key: 'all', label: 'All', icon: List },
    { key: 'alerts', label: 'Alerts', icon: Bell },
    { key: 'events', label: 'Events', icon: Globe },
    { key: 'cameras', label: 'Cams', icon: Camera },
  ];

  const severityColor: Record<string, string> = {
    info: 'border-l-cyan-400',
    warning: 'border-l-orange-400',
    critical: 'border-l-red-400',
  };

  return (
    <Panel className="w-64 flex flex-col overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-[#1e293b]">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-[#e2e8f0] font-mono tracking-wider">LIVE FEED</span>
          <span className="px-1.5 py-0.5 bg-cyan-500/20 text-cyan-400 text-[10px] font-mono rounded">
            {totalCount}
          </span>
        </div>
        <button
          onClick={() => setAutoScroll(!autoScroll)}
          className={`text-[9px] font-mono ${autoScroll ? 'text-green-400' : 'text-[#64748b]'}`}
        >
          {autoScroll ? 'AUTO' : 'PAUSED'}
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="flex border-b border-[#1e293b]">
        {tabs.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => setFilter(key)}
            className={`flex-1 flex items-center justify-center gap-1 py-1.5 text-[10px] font-mono transition-colors ${
              filter === key
                ? 'text-cyan-400 border-b-2 border-cyan-400'
                : 'text-[#64748b] hover:text-[#e2e8f0]'
            }`}
          >
            <Icon className="w-3 h-3" />
            {label}
          </button>
        ))}
      </div>

      {/* Items */}
      <div className="flex-1 overflow-y-auto scrollbar-thin">
        {items.map((item, i) => {
          if (item.type === 'alert') {
            const alert = item.data;
            return (
              <button
                key={`alert-${alert.id}-${i}`}
                onClick={() => {
                  if (alert.lat && alert.lon) {
                    setFlyToTarget({ lat: alert.lat, lon: alert.lon });
                  }
                  if (alert.assetId) setSelectedAssetId(alert.assetId);
                }}
                className={`w-full text-left px-3 py-2 border-l-2 ${severityColor[alert.severity] || 'border-l-[#1e293b]'} border-b border-[#1e293b]/50 hover:bg-[#1e293b]/30 transition-colors ${
                  alert.severity === 'critical' ? 'animate-pulse' : ''
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <Bell className="w-3 h-3 text-orange-400 flex-shrink-0" />
                  <span className="text-[11px] text-[#e2e8f0] truncate">{alert.message}</span>
                </div>
                <div className="text-[9px] text-[#64748b] mt-0.5 font-mono">
                  {formatTimestamp(alert.timestamp)} &middot; {timeAgo(alert.timestamp)}
                </div>
              </button>
            );
          }

          if (item.type === 'event') {
            const event = item.data;
            return (
              <button
                key={`event-${event.id}-${i}`}
                onClick={() => {
                  if (event.lat && event.lon) {
                    setFlyToTarget({ lat: event.lat, lon: event.lon });
                  }
                }}
                className="w-full text-left px-3 py-2 border-b border-[#1e293b]/50 hover:bg-[#1e293b]/30 transition-colors"
              >
                <div className="flex items-center gap-1.5">
                  <Globe className="w-3 h-3 text-red-400 flex-shrink-0" />
                  <span className="text-[11px] text-[#e2e8f0] truncate">{event.title}</span>
                </div>
                <div className="flex items-center gap-1 text-[9px] text-[#64748b] mt-0.5 font-mono">
                  <span>{event.source}</span>
                  {event.country && <span>&middot; {event.country}</span>}
                  <span>&middot; {timeAgo(event.timestamp)}</span>
                </div>
              </button>
            );
          }

          if (item.type === 'camera') {
            const cam = item.data;
            return (
              <button
                key={`cam-${cam.id}-${i}`}
                onClick={() => {
                  setFlyToTarget({ lat: cam.lat, lon: cam.lon, alt: 50000 });
                  setViewingCameraId(cam.id);
                }}
                className="w-full text-left px-3 py-2 border-b border-[#1e293b]/50 hover:bg-[#1e293b]/30 transition-colors"
              >
                <div className="flex items-center gap-1.5">
                  <Camera className="w-3 h-3 flex-shrink-0" />
                  <span className="text-[11px] text-[#e2e8f0] truncate">{cam.name}</span>
                  <span className={`ml-auto text-[9px] px-1 rounded ${
                    cam.lastStatus === 'online' ? 'bg-green-500/20 text-green-400' :
                    cam.lastStatus === 'offline' ? 'bg-red-500/20 text-red-400' :
                    'bg-gray-500/20 text-gray-400'
                  }`}>
                    {cam.lastStatus?.toUpperCase()}
                  </span>
                </div>
                <div className="text-[9px] text-[#64748b] mt-0.5 font-mono">
                  {cam.source}
                </div>
              </button>
            );
          }

          return null;
        })}

        {items.length === 0 && (
          <div className="flex items-center justify-center h-32 text-[#64748b] text-xs">
            No items yet
          </div>
        )}
      </div>
    </Panel>
  );
}
