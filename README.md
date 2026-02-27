# Gtamin's OSINT -- Local Intel Operating Picture

Self-hosted 3D globe + data fusion dashboard. Real public data feeds + ethical simulation.

## Quick Start

```bash
# 1. Clone and install
git clone <repo> && cd osintworldview
npm install

# 2. Configure (optional -- demo mode works with no keys)
cp .env.example .env
# Edit .env to add Cesium Ion token, OpenSky credentials, etc.

# 3. Start development
npm run dev
# Opens: http://localhost:5173 (client) -> proxies to :3001 (server)
```

## Features

- **3D CesiumJS Globe** -- Dark-themed interactive globe with smooth zoom
- **Satellite Tracking** -- Real-time positions via CelesTrak TLE + SGP4 propagation
- **Aircraft Tracking** -- OpenSky Network integration (or demo mode)
- **Ship Tracking** -- AIS data (pluggable provider) or demo mode
- **Weather** -- On-demand weather via Open-Meteo (free, no key)
- **Markets** -- Crypto prices via CoinGecko free API
- **World Events** -- GDELT / ReliefWeb feeds with geocoding
- **Public Cameras** -- Verified public traffic camera feeds (NYC DOT, Caltrans, Vancouver)
- **Traffic Simulation** -- OSM road graph + A* pathfinding for vehicle/pedestrian sim
- **Alert Engine** -- Configurable rules: AOI entry, market thresholds, event keywords, camera status
- **Dense HUD Interface** -- Dark military/intel aesthetic with layer toggles, live feed, timeline

## Safety & Legality

### Camera Policy
- **ONLY** public, officially open traffic cameras are included
- Sample cameras are from NYC DOT and Caltrans -- both explicitly public data portals
- **NO scanning** for cameras. **NO brute forcing**. Only user-provided URLs.
- Each camera entry includes: source attribution, license/terms URL, and "public verified" flag
- Users adding cameras must attest the endpoint is publicly available

### No PII
- All ingested text is run through PII detection (email, phone, SSN patterns -> redacted)
- No face recognition, no plate recognition, no individual tracking
- Events feed strips personal identifiers before storage

### Simulation Boundaries
- All simulated entities are **clearly labeled** as "SIM" in UI and data
- Simulation runs only within user-defined AOI boundaries
- Simulated entities are NEVER mixed with real data unless explicitly filtered

### API Terms of Service Compliance
- **CelesTrak**: Public data, cached 2hr
- **OpenSky Network**: Respects poll intervals; daily call budget tracked
- **Open-Meteo**: Free tier, cached 10min, <=600 req/hr
- **CoinGecko**: Free tier, 1 req/min
- **Overpass API**: Cached to disk, <=1 req per AOI per session
- **GDELT/ReliefWeb**: Public APIs, cached 5min

### Rate Limiting
- Server-side: 100 req/min per client
- Per-feed: individual rate limiters with exponential backoff
- Cache layers prevent redundant external API calls

## Demo Mode

Set `DEMO_MODE=true` in .env or simply don't provide any API keys.
All feeds will use bundled sample data. The full UI is functional.

## Tech Stack

- **Client**: React 19, Vite 6, CesiumJS/Resium, Zustand, Tailwind CSS 4, Lucide Icons
- **Server**: Node.js 22, Fastify 5, better-sqlite3, satellite.js
- **Data**: SQLite, WebSocket, REST API

## Architecture

```
packages/
  client/  -- Vite + React + TypeScript SPA
  server/  -- Fastify + WebSocket + SQLite
data/      -- Demo/seed JSON files, OSM cache
```
