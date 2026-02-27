import type { FastifyInstance } from 'fastify';
import { getAOIs, createAOI, deleteAOI } from '../db/queries.js';
import { nanoid } from 'nanoid';

export async function aoisRoutes(app: FastifyInstance): Promise<void> {
  app.get('/api/aois', async () => {
    return getAOIs();
  });

  app.post('/api/aois', async (req, reply) => {
    const body = req.body as { name: string; type: string; geojson: any };
    if (!body.name || !body.type || !body.geojson) {
      return reply.code(400).send({ error: 'Missing required fields: name, type, geojson' });
    }
    const aoi = {
      id: `aoi-${nanoid(10)}`,
      name: body.name,
      type: body.type as 'polygon' | 'circle' | 'rectangle',
      geojson: body.geojson,
      createdAt: Date.now(),
    };
    createAOI(aoi);
    return reply.code(201).send(aoi);
  });

  app.delete('/api/aois/:id', async (req, reply) => {
    const { id } = req.params as { id: string };
    const deleted = deleteAOI(id);
    if (!deleted) return reply.code(404).send({ error: 'AOI not found' });
    return { ok: true };
  });
}
