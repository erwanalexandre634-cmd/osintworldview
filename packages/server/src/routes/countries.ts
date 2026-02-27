import type { FastifyInstance } from 'fastify';
import { getEvents } from '../db/queries.js';
import { config } from '../config.js';
import fs from 'fs';
import path from 'path';

let countriesData: Record<string, any> = {};

try {
  const countriesPath = path.join(config.dataDir, 'countries.json');
  countriesData = JSON.parse(fs.readFileSync(countriesPath, 'utf-8'));
} catch {
  // Will be loaded later when data files are ready
}

export async function countriesRoutes(app: FastifyInstance): Promise<void> {
  app.get('/api/countries/:code', async (req, reply) => {
    const { code } = req.params as { code: string };
    const upperCode = code.toUpperCase();
    const country = countriesData[upperCode];

    if (!country) {
      return reply.code(404).send({ error: 'Country not found' });
    }

    const events = getEvents({ country: upperCode, limit: 10 });

    return {
      code: upperCode,
      ...country,
      recentEvents: events,
    };
  });
}
