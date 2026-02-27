import type { FastifyInstance } from 'fastify';
import { getCameras, getCameraById, createCamera, deleteCamera } from '../db/queries.js';
import { validateCameraUrl } from '../privacy/guardrails.js';
import { nanoid } from 'nanoid';

// We'll use a simple approach for the image proxy
let cameraFeedInstance: any = null;

export function setCameraFeedRef(feed: any): void {
  cameraFeedInstance = feed;
}

export async function camerasRoutes(app: FastifyInstance): Promise<void> {
  app.get('/api/cameras', async () => {
    return getCameras();
  });

  app.post('/api/cameras', async (req, reply) => {
    const body = req.body as {
      name: string; lat: number; lon: number; url: string;
      source: string; licenseUrl: string; publicVerified: boolean; refreshInterval: number;
    };

    if (!body.name || !body.url || body.lat == null || body.lon == null) {
      return reply.code(400).send({ error: 'Missing required fields' });
    }

    if (!body.publicVerified) {
      return reply.code(400).send({ error: 'Camera must be verified as publicly available' });
    }

    const validation = validateCameraUrl(body.url);
    if (!validation.valid) {
      return reply.code(400).send({ error: validation.reason });
    }

    const camera = {
      id: `cam-${nanoid(10)}`,
      name: body.name,
      lat: body.lat,
      lon: body.lon,
      url: body.url,
      source: body.source || '',
      licenseUrl: body.licenseUrl || '',
      publicVerified: true,
      refreshInterval: body.refreshInterval || 30,
      lastStatus: 'unknown' as const,
    };

    createCamera(camera);
    return reply.code(201).send(camera);
  });

  app.delete('/api/cameras/:id', async (req, reply) => {
    const { id } = req.params as { id: string };
    const deleted = deleteCamera(id);
    if (!deleted) return reply.code(404).send({ error: 'Camera not found' });
    return { ok: true };
  });

  app.get('/api/cameras/:id/image', async (req, reply) => {
    const { id } = req.params as { id: string };
    const camera = getCameraById(id);
    if (!camera) return reply.code(404).send({ error: 'Camera not found' });

    try {
      // Fetch through feed instance if available, otherwise direct
      if (cameraFeedInstance?.fetchImage) {
        const buffer = await cameraFeedInstance.fetchImage(id);
        if (buffer) {
          reply.header('Content-Type', 'image/jpeg');
          reply.header('Cache-Control', 'public, max-age=5');
          return reply.send(buffer);
        }
      }

      // Direct fetch fallback
      const res = await fetch(camera.url, { signal: AbortSignal.timeout(5000) });
      if (!res.ok) return reply.code(502).send({ error: 'Camera fetch failed' });

      const buffer = Buffer.from(await res.arrayBuffer());
      reply.header('Content-Type', 'image/jpeg');
      reply.header('Cache-Control', 'public, max-age=5');
      return reply.send(buffer);
    } catch {
      return reply.code(502).send({ error: 'Camera unavailable' });
    }
  });
}
