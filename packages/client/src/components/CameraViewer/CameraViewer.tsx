import { useState, useEffect, useCallback } from 'react';
import { X, RefreshCw, ExternalLink, Shield } from 'lucide-react';
import { useStore } from '../../store';
import { Panel } from '../common/Panel';

export function CameraViewer() {
  const viewingCameraId = useStore(s => s.viewingCameraId);
  const setViewingCameraId = useStore(s => s.setViewingCameraId);
  const cameras = useStore(s => s.cameras);
  const [imageUrl, setImageUrl] = useState('');
  const [refreshCount, setRefreshCount] = useState(0);

  const camera = cameras.find(c => c.id === viewingCameraId);

  const refresh = useCallback(() => {
    setRefreshCount(c => c + 1);
  }, []);

  useEffect(() => {
    if (!viewingCameraId) return;
    setImageUrl(`/api/cameras/${viewingCameraId}/image?t=${Date.now()}`);

    const interval = setInterval(() => {
      setImageUrl(`/api/cameras/${viewingCameraId}/image?t=${Date.now()}`);
    }, (camera?.refreshInterval || 30) * 1000);

    return () => clearInterval(interval);
  }, [viewingCameraId, refreshCount, camera?.refreshInterval]);

  if (!viewingCameraId || !camera) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm">
      <Panel className="w-[640px] max-w-[90vw]">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-2 border-b border-[#1e293b]">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-[#e2e8f0] font-mono">{camera.name}</span>
            <span className={`text-[9px] px-1.5 py-0.5 rounded font-mono ${
              camera.lastStatus === 'online' ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'
            }`}>
              {camera.lastStatus?.toUpperCase()}
            </span>
          </div>
          <button onClick={() => setViewingCameraId(null)} className="text-[#64748b] hover:text-[#e2e8f0]">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Image */}
        <div className="relative bg-black aspect-video">
          <img
            src={imageUrl}
            alt={camera.name}
            className="w-full h-full object-contain"
            onError={(e) => {
              (e.target as HTMLImageElement).style.display = 'none';
            }}
          />
          <div className="absolute top-2 left-2 flex items-center gap-1 px-1.5 py-0.5 bg-black/60 rounded text-[9px] text-green-400 font-mono">
            <Shield className="w-3 h-3" />
            PUBLIC ENDPOINT
          </div>
        </div>

        {/* Info */}
        <div className="px-4 py-2 space-y-1 border-t border-[#1e293b]">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-[#64748b]">Source</span>
            <span className="text-[#e2e8f0]">{camera.source}</span>
          </div>
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-[#64748b]">Refresh</span>
            <span className="text-[#e2e8f0]">Every {camera.refreshInterval}s</span>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2 px-4 py-2 border-t border-[#1e293b]">
          <button
            onClick={refresh}
            className="flex items-center gap-1 px-3 py-1 bg-cyan-500/10 text-cyan-400 text-[10px] font-mono rounded border border-cyan-500/30 hover:bg-cyan-500/20"
          >
            <RefreshCw className="w-3 h-3" />
            REFRESH
          </button>
          {camera.licenseUrl && (
            <a
              href={camera.licenseUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 px-3 py-1 text-[#64748b] text-[10px] font-mono rounded border border-[#1e293b] hover:text-[#e2e8f0] hover:border-[#374151]"
            >
              <ExternalLink className="w-3 h-3" />
              LICENSE / TERMS
            </a>
          )}
        </div>
      </Panel>
    </div>
  );
}
