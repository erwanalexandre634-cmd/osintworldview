import type { WebSocket } from 'ws';
import type { WSMessage } from '../types/index.js';

const clients = new Set<WebSocket>();

export function addClient(ws: WebSocket): void {
  clients.add(ws);
  ws.on('close', () => clients.delete(ws));
  ws.on('error', () => clients.delete(ws));
}

export function removeClient(ws: WebSocket): void {
  clients.delete(ws);
}

export function broadcast(msg: WSMessage): void {
  const data = JSON.stringify(msg);
  for (const ws of clients) {
    try {
      if (ws.readyState === 1) {
        ws.send(data);
      } else {
        clients.delete(ws);
      }
    } catch {
      clients.delete(ws);
    }
  }
}

export function getClientCount(): number {
  return clients.size;
}
