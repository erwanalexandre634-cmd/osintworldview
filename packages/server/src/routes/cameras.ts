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
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);

      const res = await fetch(camera.url, {
        signal: controller.signal,
        headers: { 'User-Agent': 'GtaminsOSINT/1.0 (public-camera-viewer)' },
      });
      clearTimeout(timeout);

      const contentType = res.headers.get('content-type') || '';
      if (!res.ok || !contentType.startsWith('image/')) {
        return reply.code(502).header('content-type', 'application/json')
          .send({ error: 'Camera unavailable', status: res.status, contentType });
      }

      const buffer = Buffer.from(await res.arrayBuffer());
      reply
        .header('content-type', contentType)
        .header('cache-control', 'public, max-age=5')
        .send(buffer);
    } catch (err: any) {
      return reply.code(502).send({ error: 'Camera fetch failed', message: err.message });
    }
  });
}
