import { useStore } from '../../store';
import { formatTimestamp } from '../../utils/formatters';
import { Bell, Globe, AlertTriangle } from 'lucide-react';

export function BottomBar() {
  const timeMode = useStore(s => s.timeMode);
  const setTimeMode = useStore(s => s.setTimeMode);
  const replayTimestamp = useStore(s => s.replayTimestamp);
  const setReplayTimestamp = useStore(s => s.setReplayTimestamp);
  const alerts = useStore(s => s.alerts);
  const events = useStore(s => s.events);
  const setFlyToTarget = useStore(s => s.setFlyToTarget);

  const now = Date.now();
  const minTime = now - 60 * 60 * 1000; // -60 min

  // Merge alerts + events for ticker
  const ticker = [...alerts.slice(0, 20).map(a => ({
    id: a.id,
    type: 'alert' as const,
    message: a.message,
    timestamp: a.timestamp,
    lat: a.lat,
    lon: a.lon,
    severity: a.severity,
  })), ...events.slice(0, 20).map(e => ({
    id: e.id,
    type: 'event' as const,
    message: e.title,
    timestamp: e.timestamp,
    lat: e.lat,
    lon: e.lon,
    severity: 'info' as const,
  }))].sort((a, b) => b.timestamp - a.timestamp).slice(0, 30);

  return (
    <div className="flex items-center gap-3 px-3 py-1.5 bg-[#111827]/95 border-t border-[#1e293b] backdrop-blur-sm">
      {/* Timeline Scrubber */}
      <div className="flex items-center gap-2 flex-shrink-0">
        <span className="text-[9px] font-mono text-[#64748b]">
          {timeMode === 'live' ? 'LIVE' : formatTimestamp(replayTimestamp || now)}
        </span>
        <input
          type="range"
          min={minTime}
          max={now}
          value={replayTimestamp || now}
          onChange={(e) => {
            const val = parseInt(e.target.value);
            if (val >= now - 1000) {
              setTimeMode('live');
              setReplayTimestamp(null);
            } else {
              setTimeMode('replay');
              setReplayTimestamp(val);
            }
          }}
          className="w-32 h-1 appearance-none bg-gradient-to-r from-green-500 via-yellow-500 to-red-500 rounded cursor-pointer"
          style={{ accentColor: '#00f0ff' }}
        />
        <span className="text-[9px] font-mono text-[#64748b]">NOW</span>
      </div>

      <div className="w-px h-4 bg-[#1e293b]" />

      {/* Event Ticker */}
      <div className="flex-1 overflow-hidden relative">
        <div className="flex gap-6 animate-ticker">
          {ticker.map(item => {
            const Icon = item.type === 'alert' ? (item.severity === 'critical' ? AlertTriangle : Bell) : Globe;
            const color = item.severity === 'critical' ? 'text-red-400' :
              item.severity === 'warning' ? 'text-orange-400' : 'text-cyan-400';
            return (
              <button
                key={item.id}
                onClick={() => {
                  if (item.lat && item.lon) {
                    setFlyToTarget({ lat: item.lat, lon: item.lon });
                  }
                }}
                className="flex items-center gap-1.5 flex-shrink-0 hover:opacity-80"
              >
                <span className="text-[9px] font-mono text-[#64748b]">
                  {formatTimestamp(item.timestamp)}
                </span>
                <Icon className={`w-3 h-3 ${color}`} />
                <span className="text-[10px] text-[#e2e8f0] whitespace-nowrap max-w-[200px] truncate">
                  {item.message}
                </span>
              </button>
            );
          })}
          {ticker.length === 0 && (
            <span className="text-[10px] text-[#64748b] font-mono">Waiting for events...</span>
          )}
        </div>
        {/* Fade edges */}
        <div className="absolute inset-y-0 left-0 w-8 bg-gradient-to-r from-[#111827] to-transparent pointer-events-none" />
        <div className="absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-[#111827] to-transparent pointer-events-none" />
      </div>
    </div>
  );
}
