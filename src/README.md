# Municipal Land Survey System - Web GIS Application

A comprehensive web-based GIS application for field data collection and land management, designed specifically for municipal land surveying operations.

## 🆕 Latest Map Layer Behavior (Ward APIs)

The map-layer integration now uses dedicated ward-data endpoints and auto-fetch behavior.

- **Separate API per type**:
  - `ward_boundary` -> `/api/ward-data/wards`
  - `road` -> `/api/ward-data/roads`
  - `sector` -> `/api/ward-data/sectors`
  - `building` -> `/api/ward-data/buildings`
  - `parcel` -> `/api/ward-data/parcels`
- **Ward query format**: selected wards are sent as `wardNumbers=W01,W02,...`
- **No selected ward**: APIs are called without `wardNumbers`, so backend returns all wards data
- **Auto API calls**:
  - selecting/unselecting a ward triggers layer data reload immediately
  - toggling layer checkboxes (ward boundary/parcel/sector/building/road) triggers API calls immediately
- **No auto-zoom on load/selection**: map center and zoom are preserved while data reloads
- **GeoJSON string parsing**: `geometry` / `fullGeoJson` string payloads are parsed safely before rendering
- **Rendering style**:
  - `ward_boundary` and `sector` are outline-only (no fill blur)
  - road/building/parcel render by layer style
- **Map click behavior**: clicking map features no longer opens right-side details panels; it only selects/highlights

## ⚠️ Important: How to Add Portions

**Portions are NOT drawn on the map!** They are data-only records representing property units within buildings.

### To Add a Portion:
1. **Draw a parcel** (blue polygon)
2. **Draw a building inside the parcel** (orange polygon)
3. **Click the building** to select it
4. In the right panel, click the **"Add Portion (Property Unit)"** button
5. Fill in the portion form in the dialog that appears
6. Click "Save Portion"

The portion will be created with auto-generated ID like `P00001-B01-PT01`.

---

## 🎯 Features

### 1. **Map View (Main Dashboard)**
- **Interactive Map Canvas**: Full-screen map viewer with OpenStreetMap, Satellite, and Streets base maps
- **Drawing Tools**: 
  - Draw Parcel polygons with auto-generated IDs (P00001, P00002, etc.)
  - Draw Building polygons with hierarchical IDs (P00001-B01, P00001-B02, etc.)
  - Auto-calculated area display during drawing
- **Selection & Editing**: 
  - Click to select features (buildings are clickable even when inside parcels)
  - Edit mode for modifying geometry
  - Delete features with cascade deletion (deleting a parcel deletes its buildings and portions)
- **Layer Management**:
  - Toggle visibility for Parcels, Buildings, and Portions layers
  - Search and filter features by ID, name, or location
  - Expandable layer panel with feature counts

### 2. **Parcel Management**
When drawing a parcel, the system captures:
- Auto-generated Parcel ID
- Auto-calculated plot area
- Parcel type (Residential, Commercial, Industrial, etc.)
- Location details (Circle, Colony, Zone, Ward, Docket No.)
- Metadata (Created by, Created at, Updated by, Updated at)
- Plot picture upload
- QA/QC submission toggle

### 3. **Building Management**
Buildings are drawn inside parcels and include:
- Auto-generated Building ID based on parent parcel
- Building type and name
- House number and road width
- Floor details (floors, cellars, properties)
- Amenities:
  - Lift (with count)
  - Parking area (with description)
  - Fire safety (with facilities description)
  - Rain water harvesting
  - Sewerage connection
  - Solar panels (with area)
- Building permit information
- Plantation area and number of pits
- Property status
- Multiple photo uploads
- **Add Portion** button for creating property units

### 4. **Portion Management**
Portions are property units within buildings (no geometry):
- Auto-generated Portion ID (P00001-B01-PT01, etc.)
- **Basic Information**:
  - Floor number, PTIN, Owner name, Door number
  - Locality, Category, Residential type
  - Contact details (mobile, email)

- **Utilities**:
  - Water connection (with CAN number, connection count, bill upload)
  - Electricity connection (with category, USN, SC number, bill upload)

- **Areas** (all in sq.ft):
  - Residential and non-residential areas
  - Plinth areas (residential and non-residential)
  - Construction material areas (RCC/RBC, Asbestos, Stone slab)
  - Total buildup area

- **Non-Residential Details**:
  - Usage, Firm/Shop name, Trade license
  - Owner address and contact

- **Survey Information**:
  - Surveyor name, dates, status
  - Respondent details and remarks
  - Multiple photo uploads (property, survey, amenities)

### 5. **Data Tables View**
- Separate tables for Parcels, Buildings, and Portions
- All metadata fields displayed in sortable columns
- Search across all tables
- Filter and export functionality
- Real-time data from localStorage

### 6. **QA/QC Review Panel**
- **Three Queues**:
  - Pending items awaiting review
  - Approved items
  - Rejected items
- Review interface with:
  - Feature details display
  - Comment section for reviewers
  - Approve/Reject actions
  - Submission tracking

### 7. **Toolbar Actions**
All toolbar buttons are fully functional:
- **Select**: Click to select features
- **Draw Parcel**: Draw parcel polygons (click to add points, double-click to finish)
- **Draw Building**: Draw building polygons inside parcels
- **Edit Geometry**: Modify existing polygons
- **Delete**: Remove selected feature (with cascade confirmation)
- **Upload Photo**: Opens file picker for current selection
- **Save**: Saves all features to localStorage (Ctrl+S)
- **Submit**: Submits all features to QA/QC queue
- **Base Map**: Switch between OpenStreetMap, Satellite, Streets
- **Help**: View keyboard shortcuts

### 8. **Keyboard Shortcuts**
- `Esc` - Cancel drawing mode / Exit edit mode / Deselect feature
- `Delete` - Delete selected feature
- `Ctrl+S` / `Cmd+S` - Save all features
- `Shift+Drag` - Pan the map

### 8.5 **Edit Mode Features**
- **Visual Feedback**:
  - Vertices appear as circles on selected features
  - **Orange circles** = hovering over a vertex
  - **Green circles** = actively dragging a vertex (valid position)
  - **Red circles** = attempting invalid position (building outside parcel)
  - Outer ring appears around draggable vertices
  - **Blue dashed line** = parent parcel boundary (when editing buildings)
  - **Red dashed line** = constraint violated
- **Real-time Updates**:
  - Area recalculates automatically
  - Changes saved to feature properties
  - Updated timestamp recorded
- **Constraints**:
  - Buildings must stay inside their parent parcel during edits
  - Invalid edits are prevented (not just warned)
  - Visual feedback shows exactly when constraint is violated
- **Limitations**:
  - Cannot edit portions (they have no geometry)
  - Must select a feature first before entering edit mode

### 9. **Visual Enhancements**
- **Professional UI**: 
  - Dark header with gradient
  - Blue/orange color scheme for parcels/buildings
  - Smooth shadows and rounded corners
  - Gradient fills on selected features
  - Feature labels on selection

- **Status Bar**: 
  - Live counts for parcels, buildings, portions
  - Selected feature display
  - Current drawing mode indicator
  - Base map indicator

- **Interactive Feedback**:
  - Animated pulse indicators for active drawing mode
  - Hover effects on features
  - Gradient backgrounds on panels
  - Visual confirmation messages

### 10. **Data Persistence**
- All features saved to localStorage
- Data loads automatically on page refresh
- Export functionality in Data Tables view

## 🎨 Design System

### Color Palette
- **Parcels**: Blue (#3b82f6)
- **Buildings**: Orange (#f97316)
- **Portions**: Purple (#8b5cf6)
- **UI Primary**: Slate/Blue gradient
- **Accents**: Blue-600 for interactive elements

### Typography
- Headers: Medium weight
- Body: Regular weight
- Labels: Medium weight, smaller size
- Consistent spacing and hierarchy

## 🚀 How to Use

### Drawing a Parcel
1. Click "Draw Parcel" in the toolbar
2. Click on the map to add points (minimum 3 points)
3. Double-click to complete the polygon
4. Fill in the parcel form in the right panel
5. Click "Save" to store the parcel

### Drawing a Building
1. Click "Draw Building" in the toolbar
2. Draw the building polygon inside a parcel
3. The system auto-generates a building ID
4. Fill in building details and amenities
5. Click "Add Portion" to create property units

### Editing Geometry
1. Select a parcel or building by clicking on it
2. Click the "Edit Geometry" button in the toolbar (✏️ icon)
3. The vertices (corner points) will become visible
4. **Drag any vertex** to reshape the polygon
5. Vertices turn **orange** on hover and **green** while dragging
6. The area is automatically recalculated as you edit
7. Press **Esc** or click the Edit button again to exit edit mode

**⚠️ Building Edit Constraints:**
- Buildings **must remain inside their parent parcel** at all times
- When editing a building, you'll see a **blue dashed line** showing the parcel boundary
- If you try to drag a vertex outside the parcel:
  - The vertex turns **red**
  - The parcel boundary turns **red**
  - A warning message appears
  - The change is **prevented** from being saved
- This ensures data integrity in the hierarchical structure

### Adding a Portion
1. Select a building
2. Click "Add Portion" button
3. Fill in the multi-tab form:
   - Basic Info
   - Utilities (water, electricity)
   - Areas (residential, non-residential)
   - Survey details
4. Click "Save Portion"

### Submitting to QA/QC
1. Toggle "Send to QA/QC" in any form, OR
2. Click "Submit" in toolbar to submit all features
3. Go to "QA/QC Review" tab to review submissions

## 🔧 Technical Stack

- **React** with TypeScript
- **Tailwind CSS** for styling
- **Shadcn/ui** component library
- **Canvas API** for map rendering
- **LocalStorage** for data persistence

## 📊 Data Hierarchy

```
Parcel (P00001)
├── Building (P00001-B01)
│   ├── Portion (P00001-B01-PT01)
│   ├── Portion (P00001-B01-PT02)
│   └── Portion (P00001-B01-PT03)
└── Building (P00001-B02)
    └── Portion (P00001-B02-PT01)
```

## ✨ Key Highlights

- ✅ **Buildings are fully clickable** even when overlapping with parcels
- ✅ **All toolbar buttons functional** with real implementations
- ✅ **Professional GIS-style UI** similar to ArcGIS Online
- ✅ **Complete form coverage** for all specified fields
- ✅ **Cascade deletion** with warnings
- ✅ **Keyboard shortcuts** for efficiency
- ✅ **Real-time visual feedback** during drawing and editing
- ✅ **Auto-generated IDs** following hierarchical pattern
- ✅ **Auto-calculated areas** for parcels and buildings
- ✅ **Multi-tab portion form** for complex data entry
- ✅ **QA/QC workflow** with approval/rejection
- ✅ **Vertex editing** with drag-and-drop geometry modification
- ✅ **Visual edit indicators** (orange hover, green drag, red violation)
- ✅ **Spatial constraints** - Buildings must stay inside parent parcel
- ✅ **Real-time constraint validation** with visual feedback

## 🎯 Perfect for:
- Municipal land surveying
- Property tax assessment
- Urban planning
- Building permit tracking
- Field data collection
- GIS data management
