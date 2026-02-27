import type { FastifyInstance } from 'fastify';
import { getEvents } from '../db/queries.js';

export async function eventsRoutes(app: FastifyInstance): Promise<void> {
  app.get('/api/events', async (req) => {
    const query = req.query as { country?: string; keyword?: string; limit?: string; offset?: string };
    return getEvents({
      country: query.country,
      keyword: query.keyword,
      limit: query.limit ? parseInt(query.limit) : 50,
      offset: query.offset ? parseInt(query.offset) : 0,
    });
  });
}
