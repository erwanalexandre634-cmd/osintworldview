import type { FastifyInstance } from 'fastify';
import { simulationEngine } from '../simulation/engine.js';

export async function simulationRoutes(app: FastifyInstance): Promise<void> {
  app.post('/api/simulation/start', async (req, reply) => {
    const body = req.body as { aoiId: string; vehicleCount?: number; pedestrianCount?: number };
    if (!body.aoiId) {
      return reply.code(400).send({ error: 'aoiId is required' });
    }
    try {
      await simulationEngine.start(
        body.aoiId,
        body.vehicleCount || 500,
        body.pedestrianCount || 100
      );
      return { ok: true, status: simulationEngine.getStatus() };
    } catch (err: any) {
      return reply.code(400).send({ error: err.message });
    }
  });

  app.post('/api/simulation/stop', async () => {
    simulationEngine.stop();
    return { ok: true };
  });

  app.get('/api/simulation/status', async () => {
    return simulationEngine.getStatus();
  });
}
