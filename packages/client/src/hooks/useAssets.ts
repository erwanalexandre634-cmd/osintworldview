import { useMemo } from 'react';
import { useStore } from '../store';
import type { AssetType, Asset } from '../types';

export function useAssetsByType(type: AssetType): Asset[] {
  const assets = useStore(s => s.assets);
  return useMemo(() => {
    const result: Asset[] = [];
    for (const asset of assets.values()) {
      if (asset.type === type) result.push(asset);
    }
    return result;
  }, [assets, type]);
}

export function useSelectedAsset(): Asset | null {
  const assets = useStore(s => s.assets);
  const simAssets = useStore(s => s.simAssets);
  const selectedId = useStore(s => s.selectedAssetId);
  if (!selectedId) return null;
  return assets.get(selectedId) || simAssets.get(selectedId) || null;
}

export function useAssetCounts(): Record<AssetType, number> {
  const assets = useStore(s => s.assets);
  return useMemo(() => {
    const counts: Record<string, number> = {
      satellite: 0, aircraft: 0, ship: 0, camera: 0,
      weather_cell: 0, market_instrument: 0, event: 0,
      sim_vehicle: 0, sim_pedestrian: 0,
    };
    for (const asset of assets.values()) {
      counts[asset.type] = (counts[asset.type] || 0) + 1;
    }
    return counts as Record<AssetType, number>;
  }, [assets]);
}
