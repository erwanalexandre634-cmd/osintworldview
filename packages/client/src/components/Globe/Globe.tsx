import { useEffect, useRef, useState } from 'react';
import * as Cesium from 'cesium';
import { useStore } from '../../store';
import { initCesium, defaultViewerOptions, hasIonToken } from '../../utils/cesium-config';
import type { LayerVisibility } from '../../types';

initCesium();

export function Globe() {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewerRef = useRef<Cesium.Viewer | null>(null);
  const entitiesRef = useRef<Map<string, Cesium.Entity>>(new Map());
  const [initError, setInitError] = useState<string | null>(null);

  const assets = useStore(s => s.assets);
  const simAssets = useStore(s => s.simAssets);
  const layers = useStore(s => s.layers);
  const aois = useStore(s => s.aois);
  const setSelectedAssetId = useStore(s => s.setSelectedAssetId);
  const flyToTarget = useStore(s => s.flyToTarget);
  const setFlyToTarget = useStore(s => s.setFlyToTarget);

  // Initialize viewer
  useEffect(() => {
    if (!containerRef.current || viewerRef.current) return;

    try {
      const creditContainer = document.createElement('div');
      creditContainer.style.display = 'none';

      const viewerOpts: Record<string, unknown> = {
        ...defaultViewerOptions,
        creditContainer,
      };

      // If no Ion token, use OSM tiles and flat terrain
      if (!hasIonToken) {
        viewerOpts.imageryProvider = new Cesium.OpenStreetMapImageryProvider({
          url: 'https://tile.openstreetmap.org/',
        });
        viewerOpts.terrain = undefined;
      }

      const viewer = new Cesium.Viewer(containerRef.current, viewerOpts);

      // If no Ion token, set flat terrain explicitly
      if (!hasIonToken) {
        viewer.scene.terrainProvider = new Cesium.EllipsoidTerrainProvider();
      }

      // Dark theme settings
      viewer.scene.backgroundColor = Cesium.Color.fromCssColorString('#0a0e17');
      viewer.scene.globe.baseColor = Cesium.Color.fromCssColorString('#0a0e17');
      viewer.scene.globe.enableLighting = true;
      viewer.scene.fog.enabled = true;
      viewer.scene.globe.showGroundAtmosphere = true;

      // Performance
      viewer.scene.requestRenderMode = true;
      viewer.scene.maximumRenderTimeChange = 0.1;

      // Set initial camera view - looking at world
      viewer.camera.setView({
        destination: Cesium.Cartesian3.fromDegrees(0, 20, 20000000),
      });

      // Click handler
      const handler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas);
      handler.setInputAction((click: { position: Cesium.Cartesian2 }) => {
        const picked = viewer.scene.pick(click.position);
        if (Cesium.defined(picked) && picked.id?.id) {
          setSelectedAssetId(picked.id.id);
        } else {
          setSelectedAssetId(null);
        }
        viewer.scene.requestRender();
      }, Cesium.ScreenSpaceEventType.LEFT_CLICK);

      viewerRef.current = viewer;

      return () => {
        handler.destroy();
        viewer.destroy();
        viewerRef.current = null;
      };
    } catch (err) {
      console.error('Globe initialization failed:', err);
      setInitError(String(err));
    }
  }, []);

  // Fly to target
  useEffect(() => {
    if (!flyToTarget || !viewerRef.current) return;
    viewerRef.current.camera.flyTo({
      destination: Cesium.Cartesian3.fromDegrees(
        flyToTarget.lon, flyToTarget.lat, flyToTarget.alt || 500000
      ),
      duration: 1.5,
    });
    setFlyToTarget(null);
  }, [flyToTarget]);

  // Update entities from assets
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer) return;

    const currentIds = new Set<string>();

    // Real assets
    for (const [id, asset] of assets.entries()) {
      if (!shouldShow(asset.type, layers)) continue;
      currentIds.add(id);
      updateOrCreateEntity(viewer, entitiesRef.current, asset);
    }

    // Sim assets
    if (layers.simTraffic || layers.simCivilians) {
      for (const [id, asset] of simAssets.entries()) {
        if (asset.type === 'sim_vehicle' && !layers.simTraffic) continue;
        if (asset.type === 'sim_pedestrian' && !layers.simCivilians) continue;
        currentIds.add(id);
        updateOrCreateEntity(viewer, entitiesRef.current, asset);
      }
    }

    // Remove stale entities
    for (const [id, entity] of entitiesRef.current.entries()) {
      if (!currentIds.has(id)) {
        viewer.entities.remove(entity);
        entitiesRef.current.delete(id);
      }
    }

    // Render AOIs
    renderAOIs(viewer, aois);

    viewer.scene.requestRender();
  }, [assets, simAssets, layers, aois]);

  if (initError) {
    return (
      <div className="flex flex-col items-center justify-center flex-1 h-full bg-[#0a0e17] text-red-400 gap-4">
        <p className="text-sm">Globe initialization failed. Check console for details.</p>
        <pre className="text-xs text-[#64748b] max-w-md truncate">{initError}</pre>
      </div>
    );
  }

  return (
    <div className="relative flex-1 overflow-hidden">
      <div ref={containerRef} className="w-full h-full" />
      <div className="absolute inset-0 pointer-events-none border border-cyan-500/20 rounded" />
    </div>
  );
}

function shouldShow(type: string, layers: LayerVisibility): boolean {
  const layerMap: Record<string, keyof LayerVisibility> = {
    satellite: 'satellites',
    aircraft: 'aircraft',
    ship: 'ships',
    camera: 'cameras',
    event: 'events',
    sim_vehicle: 'simTraffic',
    sim_pedestrian: 'simCivilians',
  };
  const layer = layerMap[type];
  return layer ? layers[layer] !== false : true;
}

const colorMap: Record<string, Cesium.Color> = {
  satellite: Cesium.Color.fromCssColorString('#00f0ff'),
  aircraft: Cesium.Color.fromCssColorString('#22c55e'),
  ship: Cesium.Color.fromCssColorString('#3b82f6'),
  camera: Cesium.Color.fromCssColorString('#f59e0b'),
  event: Cesium.Color.fromCssColorString('#ef4444'),
  sim_vehicle: Cesium.Color.fromCssColorString('#60a5fa').withAlpha(0.7),
  sim_pedestrian: Cesium.Color.fromCssColorString('#fbbf24').withAlpha(0.5),
};

function updateOrCreateEntity(
  viewer: Cesium.Viewer,
  entityMap: Map<string, Cesium.Entity>,
  asset: { id: string; type: string; name: string; lat: number; lon: number; alt?: number; heading?: number; source: string }
) {
  const position = Cesium.Cartesian3.fromDegrees(asset.lon, asset.lat, asset.alt || 0);
  const color = colorMap[asset.type] || Cesium.Color.WHITE;
  const isSim = asset.type.startsWith('sim_');
  const pixelSize = isSim ? 4 : 8;

  if (entityMap.has(asset.id)) {
    const entity = entityMap.get(asset.id)!;
    (entity.position as Cesium.ConstantPositionProperty).setValue(position);
  } else {
    const label = isSim ? undefined : {
      text: asset.name.substring(0, 12),
      font: '10px JetBrains Mono, monospace',
      fillColor: Cesium.Color.fromCssColorString('#e2e8f0'),
      outlineColor: Cesium.Color.BLACK,
      outlineWidth: 2,
      style: Cesium.LabelStyle.FILL_AND_OUTLINE,
      pixelOffset: new Cesium.Cartesian2(0, -14),
      distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, 2000000),
      scale: 0.8,
    };

    const entity = viewer.entities.add({
      id: asset.id,
      position,
      point: {
        pixelSize,
        color,
        outlineColor: color.withAlpha(0.3),
        outlineWidth: isSim ? 0 : 2,
        distanceDisplayCondition: isSim
          ? new Cesium.DistanceDisplayCondition(0, 500000)
          : undefined,
      },
      label,
      description: `${asset.source === 'simulation' ? '[SIM] ' : ''}${asset.type}: ${asset.name}`,
    });

    entityMap.set(asset.id, entity);
  }
}

let aoiEntities: Cesium.Entity[] = [];

function renderAOIs(viewer: Cesium.Viewer, aois: { id: string; name: string; geojson: any }[]) {
  // Remove old AOI entities
  for (const e of aoiEntities) {
    viewer.entities.remove(e);
  }
  aoiEntities = [];

  for (const aoi of aois) {
    try {
      const geom = aoi.geojson?.geometry;
      if (!geom || geom.type !== 'Polygon') continue;

      const coords = geom.coordinates[0];
      const positions = coords.map((c: number[]) => Cesium.Cartesian3.fromDegrees(c[0], c[1]));

      const entity = viewer.entities.add({
        id: `aoi-${aoi.id}`,
        polygon: {
          hierarchy: new Cesium.PolygonHierarchy(positions),
          material: Cesium.Color.fromCssColorString('#00f0ff').withAlpha(0.1),
          outline: true,
          outlineColor: Cesium.Color.fromCssColorString('#00f0ff').withAlpha(0.5),
          outlineWidth: 2,
        },
        description: `AOI: ${aoi.name}`,
      });

      aoiEntities.push(entity);
    } catch {
      // Skip invalid geometry
    }
  }
}
