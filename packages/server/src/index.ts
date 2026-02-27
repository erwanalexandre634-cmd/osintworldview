import Fastify from 'fastify';
import cors from '@fastify/cors';
import rateLimit from '@fastify/rate-limit';
import websocket from '@fastify/websocket';
import { config } from './config.js';
import { initDatabase } from './db/index.js';
import { addClient } from './ws/broadcast.js';
import { startAllFeeds } from './feeds/feed-manager.js';
import { setWeatherFeedRef } from './routes/weather.js';
import { setCameraFeedRef } from './routes/cameras.js';
import { assetsRoutes } from './routes/assets.js';
import { aoisRoutes } from './routes/aois.js';
import { alertsRoutes } from './routes/alerts.js';
import { eventsRoutes } from './routes/events.js';
import { camerasRoutes } from './routes/cameras.js';
import { marketsRoutes } from './routes/markets.js';
import { feedsRoutes } from './routes/feeds.js';
import { countriesRoutes } from './routes/countries.js';
import { simulationRoutes } from './routes/simulation.js';
import { weatherRoutes } from './routes/weather.js';

async function main() {
  console.log(`
   ██████╗ ████████╗ █████╗ ███╗   ███╗██╗███╗   ██╗███████╗
  ██╔════╝ ╚══██╔══╝██╔══██╗████╗ ████║██║████╗  ██║██╔════╝
  ██║  ███╗   ██║   ███████║██╔████╔██║██║██╔██╗ ██║███████╗
  ██║   ██║   ██║   ██╔══██║██║╚██╔╝██║██║██║╚██╗██║╚════██║
  ╚██████╔╝   ██║   ██║  ██║██║ ╚═╝ ██║██║██║ ╚████║███████║
   ╚═════╝    ╚═╝   ╚═╝  ╚═╝╚═╝     ╚═╝╚═╝╚═╝  ╚═══╝╚══════╝
                    O S I N T
  `);

  // Initialize database
  initDatabase();
  console.log('[DB] Database initialized');

  // Create Fastify instance
  const app = Fastify({ logger: false });

  // Register plugins
  await app.register(cors, { origin: true });
  await app.register(rateLimit, { max: 100, timeWindow: '1 minute' });
  await app.register(websocket);

  // WebSocket endpoint
  app.register(async function (fastify) {
    fastify.get('/ws', { websocket: true }, (socket) => {
      addClient(socket);
      socket.on('message', (msg: Buffer) => {
        try {
          const data = JSON.parse(msg.toString());
          // Handle client subscription messages if needed
          console.log('[WS] Client message:', data);
        } catch {
          // ignore invalid messages
        }
      });
    });
  });

  // Register REST routes
  await app.register(assetsRoutes);
  await app.register(aoisRoutes);
  await app.register(alertsRoutes);
  await app.register(eventsRoutes);
  await app.register(camerasRoutes);
  await app.register(marketsRoutes);
  await app.register(feedsRoutes);
  await app.register(countriesRoutes);
  await app.register(simulationRoutes);
  await app.register(weatherRoutes);

  // Start server
  await app.listen({ port: config.port, host: '0.0.0.0' });
  console.log(`[Server] Gtamin's OSINT running on http://localhost:${config.port}`);
  console.log(`[Server] Demo mode: ${config.demoMode}`);

  // Start feeds
  startAllFeeds();
}

main().catch(err => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
