import { useEffect } from 'react';
import { TopBar } from './components/TopBar/TopBar';
import { Globe } from './components/Globe/Globe';
import { GlobeErrorBoundary } from './components/Globe/GlobeErrorBoundary';
import { LeftPanel } from './components/LeftPanel/LeftPanel';
import { RightPanel } from './components/RightPanel/RightPanel';
import { BottomBar } from './components/BottomBar/BottomBar';
import { CameraViewer } from './components/CameraViewer/CameraViewer';
import { useWebSocket } from './hooks/useWebSocket';
import { useStore } from './store';

export default function App() {
  useWebSocket();

  const setCameras = useStore(s => s.setCameras);

  // Load initial data
  useEffect(() => {
    fetch('/api/cameras').then(r => r.json()).then(setCameras).catch(() => {});
    fetch('/api/events?limit=50').then(r => r.json()).then(events => {
      useStore.getState().setEvents(events);
    }).catch(() => {});
    fetch('/api/markets').then(r => r.json()).then(markets => {
      useStore.getState().setMarkets(markets);
    }).catch(() => {});
    fetch('/api/aois').then(r => r.json()).then(aois => {
      useStore.getState().setAois(aois);
    }).catch(() => {});
    fetch('/api/alerts?limit=100').then(r => r.json()).then(alerts => {
      for (const a of alerts) {
        useStore.getState().addAlert(a);
      }
    }).catch(() => {});
    fetch('/api/feeds').then(r => r.json()).then(feeds => {
      for (const f of feeds) {
        useStore.getState().setFeedStatus(f);
      }
    }).catch(() => {});
  }, []);

  return (
    <div className="flex flex-col h-screen bg-[#0a0e17] scan-lines">
      <TopBar />
      <div className="flex flex-1 overflow-hidden">
        <LeftPanel />
        <GlobeErrorBoundary>
          <Globe />
        </GlobeErrorBoundary>
        <RightPanel />
      </div>
      <BottomBar />
      <CameraViewer />
    </div>
  );
}
