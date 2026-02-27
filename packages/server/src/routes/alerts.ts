import type { FastifyInstance } from 'fastify';
import { getAlerts, getAlertRules, createAlertRule, updateAlertRule, deleteAlertRule } from '../db/queries.js';
import { nanoid } from 'nanoid';

export async function alertsRoutes(app: FastifyInstance): Promise<void> {
  app.get('/api/alerts', async (req) => {
    const query = req.query as { severity?: string; limit?: string; offset?: string };
    return getAlerts({
      severity: query.severity,
      limit: query.limit ? parseInt(query.limit) : 100,
      offset: query.offset ? parseInt(query.offset) : 0,
    });
  });

  app.get('/api/rules', async () => {
    return getAlertRules();
  });

  app.post('/api/rules', async (req, reply) => {
    const body = req.body as { name: string; type: string; config: any; enabled?: boolean };
    if (!body.name || !body.type) {
      return reply.code(400).send({ error: 'Missing required fields: name, type' });
    }
    const rule = {
      id: `rule-${nanoid(10)}`,
      name: body.name,
      type: body.type as any,
      config: body.config || {},
      enabled: body.enabled !== false,
    };
    createAlertRule(rule);
    return reply.code(201).send(rule);
  });

  app.put('/api/rules/:id', async (req, reply) => {
    const { id } = req.params as { id: string };
    const body = req.body as Partial<{ name: string; type: string; config: any; enabled: boolean }>;
    const updated = updateAlertRule(id, body as any);
    if (!updated) return reply.code(404).send({ error: 'Rule not found' });
    return { ok: true };
  });

  app.delete('/api/rules/:id', async (req, reply) => {
    const { id } = req.params as { id: string };
    const deleted = deleteAlertRule(id);
    if (!deleted) return reply.code(404).send({ error: 'Rule not found' });
    return { ok: true };
  });
}
