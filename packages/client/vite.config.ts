import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteStaticCopy } from 'vite-plugin-static-copy';
import tailwindcss from '@tailwindcss/vite';
import path from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const require = createRequire(import.meta.url);
const cesiumPkg = require.resolve('cesium/package.json');
const cesiumRoot = path.dirname(cesiumPkg);
const cesiumSource = path.join(cesiumRoot, 'Build', 'Cesium');

// Normalize to forward slashes for cross-platform glob compatibility
const src = cesiumSource.replace(/\\/g, '/');
const cesiumBaseUrl = 'cesiumStatic';

export default defineConfig({
  define: {
    CESIUM_BASE_URL: JSON.stringify(`/${cesiumBaseUrl}`),
  },
  plugins: [
    react(),
    tailwindcss(),
    viteStaticCopy({
      targets: [
        { src: `${src}/Workers/**/*`, dest: `${cesiumBaseUrl}/Workers` },
        { src: `${src}/ThirdParty/**/*`, dest: `${cesiumBaseUrl}/ThirdParty` },
        { src: `${src}/Assets/**/*`, dest: `${cesiumBaseUrl}/Assets` },
        { src: `${src}/Widgets/**/*`, dest: `${cesiumBaseUrl}/Widgets` },
      ],
    }),
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
      '/ws': {
        target: 'ws://localhost:3001',
        ws: true,
      },
    },
  },
});
