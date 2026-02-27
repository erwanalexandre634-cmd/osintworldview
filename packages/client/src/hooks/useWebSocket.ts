import { useEffect, useRef } from 'react';
import { useStore } from '../store';
import type { WSMessage, Asset, Alert, WorldEvent, MarketInstrument, FeedStatus } from '../types';

const MAX_RETRIES = 20;
const BASE_DELAY = 1000;

export function useWebSocket() {
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeout = useRef<number>(0);
  const retries = useRef(0);

  const setAssets = useStore(s => s.setAssets);
  const addAlert = useStore(s => s.addAlert);
  const addEvent = useStore(s => s.addEvent);
  const setMarkets = useStore(s => s.setMarkets);
  const setFeedStatus = useStore(s => s.setFeedStatus);
  const updateCameraStatus = useStore(s => s.updateCameraStatus);
  const setSimAssets = useStore(s => s.setSimAssets);
  const setWsConnected = useStore(s => s.setWsConnected);

  useEffect(() => {
    function connect() {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.hostname}:${window.location.port}/ws`;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        setWsConnected(true);
        retries.current = 0;
      };

      ws.onmessage = (event) => {
        try {
          const msg: WSMessage = JSON.parse(event.data);
          switch (msg.type) {
            case 'asset_update':
              setAssets(msg.payload as Asset[]);
              break;
            case 'alert':
              addAlert(msg.payload as Alert);
              break;
            case 'event':
              addEvent(msg.payload as WorldEvent);
              break;
            case 'market_update':
              setMarkets(msg.payload as MarketInstrument[]);
              break;
            case 'feed_status':
              setFeedStatus(msg.payload as FeedStatus);
              break;
            case 'camera_status': {
              const cam = msg.payload as { id: string; status: string };
              updateCameraStatus(cam.id, cam.status);
              break;
            }
            case 'sim_tick':
              setSimAssets(msg.payload as Asset[]);
              break;
          }
        } catch {
          // ignore parse errors
        }
      };

      ws.onclose = () => {
        setWsConnected(false);
        if (retries.current < MAX_RETRIES) {
          const delay = Math.min(BASE_DELAY * Math.pow(1.5, retries.current), 30000);
          retries.current++;
          reconnectTimeout.current = window.setTimeout(connect, delay);
        }
      };

      ws.onerror = () => {
        ws.close();
      };
    }

    connect();

    return () => {
      retries.current = MAX_RETRIES; // prevent reconnect on unmount
      if (wsRef.current) wsRef.current.close();
      if (reconnectTimeout.current) clearTimeout(reconnectTimeout.current);
    };
  }, []);
}
