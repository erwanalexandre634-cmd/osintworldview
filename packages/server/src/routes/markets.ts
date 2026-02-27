import type { FastifyInstance } from 'fastify';
import { getMarkets } from '../db/queries.js';

export async function marketsRoutes(app: FastifyInstance): Promise<void> {
  app.get('/api/markets', async () => {
    return getMarkets();
  });
}
