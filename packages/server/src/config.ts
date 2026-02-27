import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import path from 'path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const envPath = path.resolve(__dirname, '../../../.env');
dotenv.config({ path: envPath });

// Demo mode ON by default — only OFF when explicitly set to 'false'
const demoMode = process.env.DEMO_MODE !== 'false';

export const config = {
  port: parseInt(process.env.PORT || '3001', 10),
  demoMode,

  cesiumIonToken: process.env.CESIUM_ION_TOKEN || '',

  opensky: {
    username: process.env.OPENSKY_USERNAME || '',
    password: process.env.OPENSKY_PASSWORD || '',
    clientId: process.env.OPENSKY_CLIENT_ID || '',
    clientSecret: process.env.OPENSKY_CLIENT_SECRET || '',
    get hasLegacyAuth() {
      return !!(this.username && this.password);
    },
    get hasOAuth2() {
      return !!(this.clientId && this.clientSecret);
    },
    get hasAuth() {
      return this.hasLegacyAuth || this.hasOAuth2;
    },
  },

  ais: {
    apiUrl: process.env.AIS_API_URL || '',
    apiKey: process.env.AIS_API_KEY || '',
    get enabled() {
      return !!(this.apiUrl && this.apiKey);
    },
  },

  adsb: {
    apiKey: process.env.ADSB_API_KEY || '',
    get enabled() {
      return !!this.apiKey;
    },
  },

  dataDir: path.resolve(__dirname, '../../../data'),
  cacheDir: path.resolve(__dirname, '../../../data/osm-cache'),
  dbPath: path.resolve(__dirname, '../../../data/gtamins-osint.db'),
};
