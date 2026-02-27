import type { FastifyInstance } from 'fastify';
import { getFeedStatuses } from '../db/queries.js';

export async function feedsRoutes(app: FastifyInstance): Promise<void> {
  app.get('/api/feeds', async () => {
    return getFeedStatuses();
  });
}
