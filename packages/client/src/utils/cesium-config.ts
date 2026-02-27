import * as Cesium from 'cesium';

export function initCesium(): void {
  // Cesium Ion token if available
  const token = (import.meta as any).env?.VITE_CESIUM_ION_TOKEN;
  if (token) {
    Cesium.Ion.defaultAccessToken = token;
  }
}

export const defaultViewerOptions = {
  animation: false,
  baseLayerPicker: false,
  fullscreenButton: false,
  geocoder: false,
  homeButton: false,
  infoBox: false,
  sceneModePicker: false,
  selectionIndicator: false,
  timeline: false,
  navigationHelpButton: false,
  creditContainer: undefined as unknown as string,
};
