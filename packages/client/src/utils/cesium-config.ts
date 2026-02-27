import * as Cesium from 'cesium';

export function initCesium(): void {
  const token = import.meta.env.VITE_CESIUM_ION_TOKEN;
  if (token) {
    Cesium.Ion.defaultAccessToken = token;
  }
}

export const hasIonToken = !!import.meta.env.VITE_CESIUM_ION_TOKEN;

export const defaultViewerOptions: Record<string, unknown> = {
  animation: false,
  baseLayerPicker: false,
  fullscreenButton: false,
  geocoder: false,
  homeButton: false,
  infoBox: false,
  sceneModePicker: false,
  selectionIndicator: true,
  timeline: false,
  navigationHelpButton: false,
};
