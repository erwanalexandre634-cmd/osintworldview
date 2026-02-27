import { BaseFeed } from './base-feed.js';
import { broadcast } from '../ws/broadcast.js';
import { getCameras, updateCameraStatus, createCamera, getCameraById } from '../db/queries.js';
import { config } from '../config.js';
import type { Camera } from '../types/index.js';
import fs from 'fs';
import path from 'path';

export class CameraFeed extends BaseFeed {
  private imageCache = new Map<string, { data: Buffer; expires: number }>();

  constructor() {
    super('cameras', 'Cameras', 60000); // 1 min health check
  }

  async fetch(): Promise<void> {
    // Load sample cameras if DB is empty
    const cameras = getCameras();
    if (cameras.length === 0) {
      this.loadSampleCameras();
    }

    // Health check all cameras
    const allCameras = getCameras();
    for (const cam of allCameras) {
      await this.checkCamera(cam);
    }

    this.itemCount = allCameras.length;
    this.lastUpdate = Date.now();
    this.updateStatus('active');
  }

  private loadSampleCameras(): void {
    try {
      const samplePath = path.join(config.dataDir, 'cameras.sample.json');
      const data = JSON.parse(fs.readFileSync(samplePath, 'utf-8'));
      for (const cam of data) {
        createCamera({
          ...cam,
          lastStatus: 'unknown',
          lastChecked: undefined,
        });
      }
      console.log(`[Cameras] Loaded ${data.length} sample cameras`);
    } catch (err) {
      console.error('[Cameras] Failed to load sample cameras:', err);
    }
  }

  private async checkCamera(camera: Camera): Promise<void> {
    try {
      const res = await fetch(camera.url, {
        method: 'HEAD',
        signal: AbortSignal.timeout(5000),
        headers: { 'User-Agent': 'GtaminsOSINT/1.0 (camera-health-check)' },
      });

      const newStatus = res.ok ? 'online' : 'offline';
      const changed = camera.lastStatus !== newStatus;
      updateCameraStatus(camera.id, newStatus);

      if (changed) {
        broadcast({
          type: 'camera_status',
          payload: { id: camera.id, name: camera.name, status: newStatus },
          timestamp: Date.now(),
        });
      }
    } catch {
      if (camera.lastStatus !== 'offline') {
        updateCameraStatus(camera.id, 'offline');
        broadcast({
          type: 'camera_status',
          payload: { id: camera.id, name: camera.name, status: 'offline' },
          timestamp: Date.now(),
        });
      }
    }
  }

  async fetchImage(cameraId: string): Promise<Buffer | null> {
    // Check cache
    const cached = this.imageCache.get(cameraId);
    if (cached && cached.expires > Date.now()) {
      return cached.data;
    }

    const camera = getCameraById(cameraId);
    if (!camera) return null;

    try {
      const res = await fetch(camera.url, {
        signal: AbortSignal.timeout(5000),
        headers: { 'User-Agent': 'GtaminsOSINT/1.0 (camera-image-fetch)' },
      });
      if (!res.ok) return null;

      const contentType = res.headers.get('content-type') || '';
      if (!contentType.startsWith('image/')) return null;

      const buffer = Buffer.from(await res.arrayBuffer());
      this.imageCache.set(cameraId, { data: buffer, expires: Date.now() + 5000 });
      return buffer;
    } catch {
      return null;
    }
  }
}

// Singleton for route access
let cameraInstance: CameraFeed | null = null;
export function getCameraFeed(): CameraFeed | null {
  return cameraInstance;
}
export function setCameraInstance(feed: CameraFeed): void {
  cameraInstance = feed;
}
