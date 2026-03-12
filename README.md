 # Municipal Land Survey System (Portblair Project)

 A production‑ready Web GIS application for municipal land surveying and field data collection.

 This repository contains the frontend for the **Municipal Land Survey System**, adapted from the original Portblair Figma design.

 ---

 ## Tech Stack

 - **Framework**: React 18 + TypeScript  
 - **Map Rendering**: Leaflet (via a custom `MapCanvas` using HTML5 Canvas + Leaflet base layers)  
 - **Styling**: Tailwind CSS v4, custom design system  
 - **UI Library**: shadcn/ui  
 - **State Management**: React hooks (`useState`, `useEffect`, `useMemo`, etc.)  
 - **Data Storage**: REST APIs + `localStorage` for some client state  

 Detailed functional and UI documentation lives in:

 - `src/PROJECT_DOCUMENTATION.md` – complete product + UI/UX documentation  
 - `src/README.md` – feature‑oriented overview  
 - `PARCEL_API_INTEGRATION.md` – parcel API + ward loading flow  

 ---

 ## Features Overview

 - **Interactive Map View**
   - Satellite TIFF basemap (GeoServer WMS) as default
   - Vector overlays for ward boundaries, roads, sectors, parcels, buildings
   - High‑performance canvas overlay (`MapCanvas`) for selection, drawing, and editing
 - **Parcel & Building Editing**
   - Draw parcels and buildings with auto‑generated hierarchical IDs  
   - Real‑time area calculation and label rendering  
   - Constraint enforcement: buildings must remain inside parent parcels
 - **Portion Management**
   - Data‑only “portion” records linked to buildings (no geometry)
 - **QA/QC Workflow**
   - Draft → Pending QA/QC → Approved / Rejected lifecycle
   - Dedicated QA/QC view for reviewers
 - **Data Tables**
   - Tabular views for parcels, buildings, and portions with search/filtering

 For a full end‑to‑end workflow description, see `src/PROJECT_DOCUMENTATION.md`.

 ---

 ## API Integration (High Level)

 The app talks to multiple backend APIs (see `src/api/**` and `PARCEL_API_INTEGRATION.md`):

 - **Ward GeoJSON / Base Layers**
   - Wards and other base layers are fetched from `/api/geojson` and rendered as Leaflet GeoJSON layers.
 - **Parcels (Status = NEW)**
   - After ward data loads, `getParcelsWithStatusNew()` (in `src/api/config/parcelapi.ts`) is called.
   - Response items are converted into internal `Feature` objects and displayed as parcel polygons.
 - **Buildings / Portions / QA/QC**
   - Buildings, portions, and QA/QC actions use dedicated APIs in `src/api/config/**` (see those files and docs for details).

 Authentication is handled via JWT stored in `localStorage` (`auth_token`); `API_BASE_URL` and helpers live in `src/constants/api.ts`.

 ---

 ## Running the App

 ### 1. Install dependencies

 ```bash
 npm install
 ```

 ### 2. Configure API base URL (optional)

 By default, the frontend uses the base URL defined in `src/constants/api.ts`:

 ```ts
 const DEFAULT_API_BASE_URL = 'http://52.226.246.79';
 ```

 If your backend runs elsewhere (e.g. local dev), update this constant accordingly.

 ### 3. Start the development server

 ```bash
 npm run dev
 ```

 Then open `http://localhost:3000` in your browser.

 - If **no token** is present in `localStorage`, you’ll see the **login page**.  
 - After a successful login, subsequent refreshes keep you on the **dashboard** until you log out.

 ---

 ## Project Structure (Frontend)

 Key files and directories:

 - `src/App.tsx` – root app shell, authentication gate, top‑level tabs (Map / QA/QC / User / Upload)
 - `src/components/map/MapView.tsx` – main map experience; wires data loading, toolbars, panels, and `MapCanvas`
 - `src/components/map/MapCanvas.tsx` – Leaflet + Canvas hybrid renderer (drawing, hit‑testing, labels, constraints)
 - `src/components/panels/LayerPanel.tsx` – layer list + feature search and selection
 - `src/components/panels/FeaturePanel.tsx` – right‑hand forms for parcels/buildings/portions
 - `src/components/qaqc/QAQCView.tsx` – QA/QC review UI
 - `src/components/user/UserView.tsx` – user management
 - `src/components/upload/UploadView.tsx` – GeoJSON/TIFF upload tools
 - `src/api/**` – API service modules and typed client calls
 - `src/constants/api.ts` – base URL, auth header helpers, API error helper

 ---

 ## Development Notes

 - **Styling**: Tailwind v4 is generated via `src/index.css`. Avoid editing the generated utilities; add custom overrides at the bottom of that file (as done for the Leaflet background).
 - **Map Behavior**:
   - Default basemap is **satellite**; OSM switching has been disabled in `BasemapSwitcher.tsx` based on current requirements.
   - When selecting a parcel/building from the Layers panel, the map zooms in and only that feature is rendered (other parcels/buildings are hidden for clarity).
   - When external tile services fail (Azure blob TIFF or GeoServer WMS), the app falls back gracefully (see `MapCanvas.tsx` error handling).
 - **Auth & Session**:
   - Login stores `auth_token` and metadata in `localStorage`.
   - Logout clears all auth keys and returns to the login screen.

 For deeper technical details, see the in‑repo docs mentioned above.
