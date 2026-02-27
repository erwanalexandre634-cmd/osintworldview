import type { FastifyInstance } from 'fastify';

let weatherFeedInstance: any = null;

export function setWeatherFeedRef(feed: any): void {
  weatherFeedInstance = feed;
}

export async function weatherRoutes(app: FastifyInstance): Promise<void> {
  app.get('/api/weather', async (req, reply) => {
    const query = req.query as { lat?: string; lon?: string };
    if (!query.lat || !query.lon) {
      return reply.code(400).send({ error: 'lat and lon are required' });
    }

    const lat = parseFloat(query.lat);
    const lon = parseFloat(query.lon);

    if (isNaN(lat) || isNaN(lon)) {
      return reply.code(400).send({ error: 'Invalid coordinates' });
    }

    if (!weatherFeedInstance) {
      return reply.code(503).send({ error: 'Weather feed not available' });
    }

    const data = await weatherFeedInstance.fetchWeatherAt(lat, lon);
    if (!data) {
      return reply.code(503).send({ error: 'Weather data unavailable' });
    }

    return data;
  });
}
