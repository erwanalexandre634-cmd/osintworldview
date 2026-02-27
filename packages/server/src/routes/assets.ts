import type { FastifyInstance } from 'fastify';
import { getAssets, getAssetById } from '../db/queries.js';

export async function assetsRoutes(app: FastifyInstance): Promise<void> {
  app.get('/api/assets', async (req) => {
    const query = req.query as { type?: string; bbox?: string; source?: string; limit?: string };
    return getAssets({
      type: query.type,
      bbox: query.bbox,
      source: query.source,
      limit: query.limit ? parseInt(query.limit) : undefined,
    });
  });

  app.get('/api/assets/:id', async (req, reply) => {
    const { id } = req.params as { id: string };
    const asset = getAssetById(id);
    if (!asset) return reply.code(404).send({ error: 'Asset not found' });
    return asset;
  });
}
