# Municipal Land Survey System — Portblair

A production-ready Web GIS application for municipal land surveying and field data collection, built for the **Portblair Municipal Council**.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | React 18 + TypeScript |
| Build Tool | Vite 6 |
| Map Rendering | Leaflet 1.9 + HTML5 Canvas hybrid (`MapCanvas`) |
| Styling | Tailwind CSS v4 |
| UI Components | shadcn/ui (Radix UI primitives) |
| Forms | React Hook Form |
| Data Fetching | TanStack React Query v5 |
| Charts | Recharts |
| Export | xlsx (Excel export) |

---

## Features

### Map View
- Satellite TIFF basemap served via GeoServer WMS (default)
- OSM / Streets basemap switcher
- Vector overlays rendered as Leaflet GeoJSON layers:
  - **Ward Boundary** — gray outline
  - **Roads** — thick yellow lines
  - **Open Land** — pink fill
  - **Sectors** — light blue
  - **Parcels** — green outline only (no fill)
  - **Buildings** — dark green outline only (no fill)
- Tile seam fix applied (sub-pixel gap elimination)
- Smooth pan/zoom via native Leaflet; canvas only intercepts events during draw/edit modes

### Parcel & Building Management
- Draw parcels and buildings directly on the map
- Auto-generated hierarchical IDs (e.g. `P00001`, `P00001-B01`)
- Real-time area calculation (m²) with centroid lat/lng
- Constraint enforcement: buildings must stay inside their parent parcel
- Edit vertices in edit mode with drag support

### Portion Management
- Data-only portion records linked to buildings (no geometry required)

### QA/QC Workflow
- Lifecycle: `Draft → Pending QA/QC → Approved / Rejected`
- Dedicated QA/QC review view for reviewers
- "Edit in Map View" navigation from QA/QC table zooms directly to the feature

### Data Tables
- Tabular views for parcels, buildings, and portions
- Search, filter, and pagination

### User & Upload
- User management view
- GeoJSON / TIFF upload tools

---

## Project Structure

```
src/
├── App.tsx                        # Root shell, auth gate, top-level tabs
├── api/
│   ├── ApiService.ts              # Base HTTP client
│   ├── mapViewapi.ts              # Ward/GeoJSON layer API
│   └── config/
│       ├── parcelapi.ts           # Parcel CRUD + status APIs
│       ├── Buildingapi.ts         # Building CRUD
│       ├── Portionapi.ts          # Portion CRUD
│       ├── Qaqcapi.ts             # QA/QC workflow APIs
│       ├── loginapi.ts            # Auth
│       ├── Userapi.ts             # User management
│       └── ...
├── components/
│   ├── map/
│   │   ├── MapView.tsx            # Main map experience, data wiring
│   │   ├── MapCanvas.tsx          # Leaflet + Canvas hybrid renderer
│   │   ├── MapToolbar.tsx         # Draw/edit/select toolbar
│   │   ├── MapLeftToolbar.tsx     # Left-side tool buttons
│   │   └── BasemapSwitcher.tsx    # OSM / Satellite / Streets toggle
│   ├── panels/
│   │   ├── FeaturePanel.tsx       # Right-hand parcel/building/portion forms
│   │   ├── LayerPanel.tsx         # Layer list + feature search
│   │   └── forms/                 # Individual form components
│   ├── qaqc/QAQCView.tsx          # QA/QC review UI
│   ├── user/UserView.tsx          # User management
│   ├── upload/UploadView.tsx      # Upload tools
│   └── ui/                        # shadcn/ui component library
├── constants/
│   ├── api.ts                     # API base URL, auth helpers
│   └── geoserver.ts               # GeoServer WMS config + TIFF bounds
├── hooks/
│   └── useDataQueries.ts          # TanStack Query hooks
├── utils/
│   ├── geometry.ts                # Spatial helpers
│   ├── portionFeatures.ts         # Portion data helpers
│   └── offlineAuth.ts             # Offline auth fallback
└── index.css                      # Tailwind v4 entry + Leaflet tile gap fix
```

---

## Getting Started

### 1. Install dependencies

```bash
npm install
```

### 2. Configure API base URL

Edit `src/constants/api.ts` and set your backend URL:

```ts
const DEFAULT_API_BASE_URL = 'http://your-backend-host';
```

### 3. Start the development server

```bash
npm run dev
```

Open `http://localhost:3000`. If no auth token is found in `localStorage`, the login page is shown automatically.

### 4. Build for production

```bash
npm run build
```

Output goes to `dist/`. See `Dockerfile` and `k8s/` for containerised deployment.

---

## API Integration

| Resource | File | Notes |
|---|---|---|
| Auth (login/logout) | `src/api/config/loginapi.ts` | JWT stored in `localStorage` as `auth_token` |
| Ward / GeoJSON layers | `src/api/mapViewapi.ts` | Fetched on map load, rendered as Leaflet GeoJSON |
| Parcels | `src/api/config/parcelapi.ts` | `getParcelsWithStatusNew()` called after ward load |
| Buildings | `src/api/config/Buildingapi.ts` | Linked to parent parcel via `parent_parcel_id` |
| Portions | `src/api/config/Portionapi.ts` | Data-only records, no geometry |
| QA/QC | `src/api/config/Qaqcapi.ts` | Status transitions + reviewer actions |
| Users | `src/api/config/Userapi.ts` | Admin user management |
| Upload | `src/api/config/Uploaddata.ts` | GeoJSON / TIFF ingestion |

See `PARCEL_API_INTEGRATION.md` for the full parcel + ward loading flow.

---

## Map Layer Styles

| Layer | Color | Style |
|---|---|---|
| Ward Boundary | Gray `#9ca3af` | Outline only, weight 3 |
| Road | Yellow `#facc15` | Line, weight 4 |
| Open Land | Pink `#ec4899` | Fill opacity 0.35 |
| Sector | Light blue `#93c5fd` | Outline |
| Parcel | Green `#4ade80` | Outline only, no fill |
| Building | Dark green `#16a34a` | Outline only, no fill |

---

## Deployment

Docker and Kubernetes manifests are included:

```bash
# Build and run with Docker
docker build -t municipal-land-survey .
docker run -p 3000:3000 municipal-land-survey
```

See `DOCKER_GUIDE.md` and `k8s/` for full deployment instructions.

---

## Additional Docs

- `src/PROJECT_DOCUMENTATION.md` — complete product + UI/UX documentation
- `src/README.md` — feature-oriented overview
- `PARCEL_API_INTEGRATION.md` — parcel API + ward loading flow
- `DOCKER_GUIDE.md` — Docker build and deployment guide
