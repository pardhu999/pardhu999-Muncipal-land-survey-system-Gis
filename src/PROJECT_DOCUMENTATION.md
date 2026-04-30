# Municipal Land Survey System - Complete Project Documentation

This document describes the current application: authentication and RBAC, Map/QA/QC/User/Upload tabs, backend API integration, Leaflet + canvas map with satellite default and layer-click-to-focus behavior, and related UI and workflows.

## Table of Contents

1. [Executive Summary](#executive-summary)
2. [System Overview](#system-overview)
3. [Technical Architecture](#technical-architecture)
4. [User Interface Components](#user-interface-components)
5. [Feature Functionality](#feature-functionality)
6. [Complete Workflow Guide](#complete-workflow-guide)
7. [Button & Control Reference](#button--control-reference)
8. [Data Structures](#data-structures)
9. [Quality Assurance](#quality-assurance)
10. [Technical Specifications](#technical-specifications)

---

## Executive Summary

The **Municipal Land Survey System** is a professional Web GIS (Geographic Information System) application designed for field data collection and municipal land surveying. The application provides surveyors and municipal workers with a comprehensive digital tool to map, document, and manage land parcels, buildings, and property portions with built-in quality assurance workflows.

### Recent Map Layer Updates

- **Dedicated ward-data endpoints per layer type**:
  - ward boundary: `/api/ward-data/wards`
  - road: `/api/ward-data/roads`
  - sector: `/api/ward-data/sectors`
  - building: `/api/ward-data/buildings`
  - parcel: `/api/ward-data/parcels`
- **Ward filter request format** uses `Wxx` values (example: `wardNumbers=W06`).
- **When no ward is selected**, calls are made without `wardNumbers`, so APIs return full (all-ward) data.
- **Layer and ward selection now auto-fetch data immediately** (manual "Load wards" is no longer required for API triggering).
- **Map no longer auto-zooms** when ward/layer data reloads.
- **Stringified GeoJSON parsing** is handled before render (`geometry` and `fullGeoJson`).
- **Sector and ward boundary render as outline-only** (no area fill blur).
- **Feature click on map does not open right-side details panel**; click now selects/highlights only.

### Key Capabilities

- **Authentication**: Login with JWT; session preserved on refresh; role-based access (Map, QA/QC, User, Upload)
- **Interactive Map**: Leaflet map with satellite/TIFF base; create and edit parcels and buildings with polygon tools; canvas overlay for drawing and labels
- **Hierarchical Data**: Parcel → building → portion; data loaded from backend APIs
- **Layer Panel**: Toggle layers; click a parcel or building ID to zoom to it and show only that feature (others hidden)
- **Forms & Metadata**: Auto-generated IDs, area calculations, portion and building forms
- **QA/QC Workflow**: Review, approve, or reject features; pending count badge
- **Spatial Validation**: Buildings must be inside parent parcel; visual feedback when editing
- **Professional UI**: Modern layout with Tailwind and shadcn/ui

---

## System Overview

### Application Purpose

The system enables municipal surveyors to:

1. Map land parcels and buildings using interactive drawing tools
2. Collect detailed property information through structured forms
3. Maintain hierarchical relationships between parcels, buildings, and portions
4. Submit features for quality assurance review
5. Approve or reject features through QA/QC workflow
6. Export and analyze data in tabular format

### Target Users

- Land Surveyors
- Municipal Planning Officers
- GIS Technicians
- Property Assessment Staff
- Field Data Collection Teams

### Core Data Types

1. **Parcels** (P00001, P00002, etc.)
   - Land boundaries drawn as polygons
   - Owner information and land use classification
   - Auto-calculated area in square meters

2. **Buildings** (P00001-B01, P00001-B02, etc.)
   - Building footprints drawn as polygons
   - Must be spatially contained within a parcel
   - Construction details and usage information

3. **Portions** (P00001-B01-PT01, etc.)
   - Data-only records (non-spatial)
   - Property units within buildings (apartments, offices, etc.)
   - Ownership and occupancy details

---

## Technical Architecture

### Technology Stack

- **Frontend Framework**: React 18 with TypeScript
- **Styling**: Tailwind CSS v4
- **Map**: Leaflet (base layers, GeoJSON overlays) + HTML5 Canvas overlay for drawing, selection, and labels
- **UI Components**: shadcn/ui component library
- **Icons**: Lucide React
- **State Management**: React Hooks (useState, useEffect, useMemo)
- **Data**: Backend REST APIs (parcels, buildings, portions, wards, jobs); localStorage for auth token and UI state (active tab, welcome seen)
- **Auth**: JWT in localStorage; RBAC (privileges control visibility of Map, QA/QC, User, Upload)

### Application Structure

```
App.tsx (Main Application)
├── LoginPage (when not authenticated)
├── Header (Logo, Title, Tab Icons, User Dropdown)
├── Navigation Tabs (role-based visibility)
│   ├── Map View Tab
│   ├── QA/QC Review Tab
│   ├── User Tab (if USER_READ)
│   └── Upload Tab (if GEOJSON_UPLOAD)
└── Tab Content
    ├── MapView (map, layers, drawing, feature panel)
    ├── Qaqcforms (QA/QC review UI)
    ├── UserView (user management)
    └── UploadView (GeoJSON/TIFF upload)
```

### Component Hierarchy

**App.tsx** (Root)

- Authentication gate: shows LoginPage when no `auth_token`; otherwise dashboard. On refresh, session is preserved so user stays on dashboard.
- Manages global state (features array, activeTab, selectedFeatureIdForEdit)
- Tab navigation with persistence (gis_active_tab in localStorage)
- User dropdown: email display and Logout (white text, no hover background change)
- No footer in current UI

**MapView.tsx** (Map Interface, ~2600+ lines)

- Left: LayerPanel (Parcels, Buildings, Portions with search; clicking an ID zooms map to that feature and shows only that parcel/building—surrounding parcel/building lines are hidden)
- Center: Leaflet map + MapCanvas (Canvas overlay for drawing, hit-testing, labels, constraints)
- Toolbar: MapToolbar / MapLeftToolbar, BasemapSwitcher, search
- Right: FeaturePanel (forms and details for selected feature)
- Welcome Guide overlay (first-time)
- Data loaded from APIs (wards, parcels, buildings, portions, jobs for TIFF URL)

**Qaqcforms.tsx** (QA/QC)

- Pending features list and review actions (Approve, Reject, Edit in Map)
- Integrates with same features state and onFeaturesChange

**UserView.tsx** (User Management)

- Shown when user has USER_READ privilege

**UploadView.tsx** (Upload)

- Shown when user has GEOJSON_UPLOAD privilege

---

## User Interface Components

### 1. Main Application (App.tsx)

#### Header Bar

- **Logo & Title**: "Municipal Land Survey System"
- **User Profile**: Dropdown with current user email and Logout (white text, no hover background change)
- **User Avatar**: Initials badge

#### Navigation Tabs

Tabs shown based on user privileges; active tab persisted in localStorage so refresh keeps the same tab.

1. **Map View Tab**
   - Icon: Map
   - Primary area: Leaflet map + canvas overlay for drawing and labels
   - Default basemap: Satellite (GeoServer WMS TIFF); map background white; tile errors handled with fallback

2. **QA/QC Review Tab**
   - Icon: Clipboard with checkmark
   - Visible if user has QAQC_READ, QAQC_UPDATE, or QAQC_APPROVE
   - Review submitted features; badge shows pending count

3. **User Tab**
   - Icon: Users
   - Visible if user has USER_READ
   - User management (UserView)

4. **Upload Tab**
   - Icon: Upload
   - Visible if user has GEOJSON_UPLOAD
   - GeoJSON/TIFF upload (UploadView)

### 2. Map View Components

#### A. Welcome Guide (First-Time Users)

Displays on first visit with three steps:

**Step 1: Create Features**

- Draw parcels and buildings on the map
- Use polygon drawing tools
- Fill in required information

**Step 2: Submit for Review**

- Submit complete features for QA/QC
- Features enter pending review status
- Visible in QA/QC tab

**Step 3: Approve Features**

- Review in QA/QC tab
- Approve or reject with comments
- Approved features marked as complete

**Controls**:

- Previous/Next buttons to navigate steps
- "Got It!" button to close guide
- Never shows again after dismissal

#### B. Left Sidebar - Layer Panel

**Purpose**: Control layer visibility, view counts, and jump to features on the map.

**Layer List** (Parcels, Buildings, Portions):

- Layer name, color indicator, feature count, visibility toggle (eye icon)
- **Click a parcel or building ID**: Map zooms to that feature and shows only that parcel or building (surrounding parcel/building outlines are hidden). Deselecting or changing selection restores full layer display.

**Layers**:

1. **Parcels Layer** — Blue (#3b82f6), polygon; count shown.
2. **Buildings Layer** — Orange (#f97316), polygon; count shown.
3. **Portions Layer** — Purple (#8b5cf6), data-only; count shown.

**Controls**: Toggle visibility per layer; collapse/expand panel (chevron).

#### C. Top Toolbar - MapToolbar

**Left Section - Drawing Tools**:

1. **Draw Parcel Button**
   - Icon: Square with plus
   - Color: Blue
   - Action: Activates parcel drawing mode
   - Cursor changes to crosshair
   - Click to add vertices, double-click to complete

2. **Draw Building Button**
   - Icon: Building with plus
   - Color: Orange
   - Action: Activates building drawing mode
   - Same drawing interaction as parcels

3. **Select Tool Button** (Coming Soon)
   - Icon: Cursor arrow
   - Disabled in current version
   - Future: Direct feature selection

**Middle Section - View Controls**:

4. **Base Map (BasemapSwitcher)**
   - Options: OSM (streets), Satellite (GeoServer WMS TIFF)
   - Default: Satellite—app shows satellite imagery on login and refresh
   - Map background is white; tile loading errors trigger fallback (e.g. OSM) and console warnings

**Right Section - Feature Actions**:

5. **Edit Button**
   - Icon: Pencil
   - Enabled: When feature selected
   - Action: Enter vertex editing mode
   - Allows moving vertices to reshape polygons

6. **Delete Button**
   - Icon: Trash can
   - Color: Red
   - Enabled: When feature selected
   - Action: Delete feature and all children
   - Shows confirmation dialog with cascade warning

7. **Upload Photo Button** (Coming Soon)
   - Icon: Camera
   - Enabled: When feature selected
   - Future: Attach photos to features

**Right Section - Session Management**:

8. **Save Button**
   - Icon: Save/download
   - Color: Green
   - Action: Saves features to backend (API); confirmation on success

9. **New Session Button**
   - Icon: File plus
   - Action: Clears draft features
   - Keeps submitted and approved features
   - Shows confirmation dialog
   - Resets canvas to fresh state

10. **Submit to QA/QC Button**
    - Icon: Send
    - Color: Orange
    - Action: Submits selected draft feature for review
    - Changes feature status to "pending_qaqc"
    - Shows confirmation with options:
      - View in QA/QC tab
      - Edit feature
      - Continue drawing
    - Disabled if no feature selected or already submitted

#### D. Map Canvas - MapCanvas

**Purpose**: Leaflet map with a canvas overlay for drawing, hit-testing, labels, and constraints. Base layers (OSM, GeoServer WMS) and optional TIFF tile overlay; tile errors (e.g. 404, connection refused) are handled with retries and fallback so the map remains usable.

**Visual Elements**:

1. **Base Map**
   - Default: Satellite (GeoServer WMS). If GeoServer is unavailable, falls back to OSM. Container background is white.
   - Optional TIFF tile overlay from job/API; Azure blob 404s can trigger fallback and warning.

2. **Feature Rendering** (on canvas overlay):
   - Parcels: Blue fill/border; buildings: orange. Selected: thicker yellow border; hover: darker fill.
   - When a parcel or building is selected from the Layer panel, only that feature is drawn (surrounding parcel/building lines are hidden for focused view).

3. **Labels**:
   - Parcel and building IDs shown at polygon center (bold 16px, dark background, white border). Parcel ID from parcel_id/PCL_ID or normalized code; area in m² where applicable.
   - Updates in real-time while drawing.

4. **Drawing State**:
   - Temporary polygon shows while drawing
   - Vertices marked with circles
   - Guidelines connect vertices
   - Dashed line from last point to cursor

**Interactions**:

1. **Pan/Navigate**:
   - Click and drag to pan the map
   - Works when no drawing mode active
   - Moves entire canvas view

2. **Drawing Mode**:
   - Click to place vertices
   - Double-click to complete polygon
   - ESC key to cancel drawing
   - Minimum 3 vertices required

3. **Edit Mode**:
   - Vertices shown as draggable circles
   - Hover over vertex to highlight
   - Click and drag to move vertex
   - Buildings show parent parcel boundary
   - Red boundary if constraint violated
   - Click outside vertices to save changes

4. **Selection**:
   - Click feature to select
   - Opens right panel with details
   - Highlighted with yellow border
   - Shows in feature panel

5. **Keyboard Shortcuts**:
   - ESC: Cancel drawing or deselect
   - DELETE: Delete selected feature

**Spatial Validation**:

- Buildings must be completely inside their parent parcel
- Real-time validation while editing
- Visual feedback with red boundary
- Cannot save if constraint violated

#### E. Right Panel - FeaturePanel

**Purpose**: Display details and forms for selected features

**Panel States**:

1. **Collapsed**: Shows expand button (< chevron)
2. **Expanded**: Full panel with feature details
3. **Hidden**: When no feature selected

**Panel Sections**:

**Header**:

- Feature type badge (Parcel/Building)
- Feature ID (auto-generated)
- Status badge (Draft/Pending QA/QC/Approved)
- Close button (X)

**Feature Information Tab**:

For **Parcels**:

- Shows: ParcelForm component
- All parcel metadata fields
- Add Portions button

For **Buildings**:

- Shows: BuildingForm component
- All building metadata fields
- Parent parcel reference
- Add Portions button

**Forms Display**:

- Read-only when feature submitted/approved
- Editable for draft features
- Real-time area calculation
- Auto-generated IDs

**Collapse Control**:

- Chevron button to minimize/maximize
- Saves screen space when not needed

### 3. Data Table View (DataTableView)

When used (e.g. in QA/QC or elsewhere), the data table provides tabular views. **Table Layout** — three tabs:

**Tab 1: Parcels Table**

- Columns:
  1. Parcel ID (e.g., P00001)
  2. Status (badge)
  3. Owner Name
  4. Land Use
  5. Area (m²)
  6. Survey Date
  7. Surveyor

**Tab 2: Buildings Table**

- Columns:
  1. Building ID (e.g., P00001-B01)
  2. Parent Parcel
  3. Status (badge)
  4. Building Type
  5. Construction Year
  6. Floors
  7. Area (m²)

**Tab 3: Portions Table**

- Columns:
  1. Portion ID (e.g., P00001-B01-PT01)
  2. Parent Building
  3. Unit Number
  4. Floor
  5. Owner/Tenant
  6. Area (m²)
  7. Occupancy Status

**Features**:

- Search box: Filter by any column
- Row highlighting on hover
- Status badge color coding:
  - Gray: Draft
  - Orange: Pending QA/QC
  - Green: Approved
  - Red: Rejected
- Empty state message when no data
- Responsive scrolling

### 4. QA/QC View Components

#### Layout Structure

**Left Panel - Features Pending Review**:

- List of all pending_qaqc features
- Each card shows:
  - Feature type icon
  - Feature ID
  - Status badge
  - Submitted date
  - Click to select

**Right Panel - Feature Details**:

**When Feature Selected**:

1. **Header Section**:
   - Large feature type icon
   - Feature ID
   - Status badge

2. **Metadata Section**:
   - All form fields as read-only
   - Formatted with labels and values
   - Area calculations displayed

3. **Action Buttons**:

   **Edit Feature Button**:
   - Icon: Pencil
   - Color: Blue
   - Action: Switches to Map View tab
   - Automatically selects feature
   - Opens for editing

   **Reject Button**:
   - Icon: X
   - Color: Red
   - Action: Opens rejection dialog
   - Requires rejection reason
   - Changes status to "rejected"
   - Feature returns to draft state

   **Approve Button**:
   - Icon: Check
   - Color: Green
   - Action: Changes status to "approved"
   - Shows success notification
   - Feature locked from editing
   - Removed from pending list

**When No Feature Selected**:

- Displays prompt: "Select a feature from the list to review"
- Shows empty state icon

**Empty State** (No Pending Features):

- Icon: Clipboard with check
- Message: "No features pending review"
- Suggestion: "Submit features from Map View"

---

## Feature Functionality

### A. Parcel Creation

**Complete Workflow**:

1. **Initiate Drawing**:
   - Click "Draw Parcel" button in toolbar
   - Toolbar button highlights (active state)
   - Cursor changes to crosshair on canvas
   - Status message: "Drawing mode active"

2. **Draw Polygon**:
   - Click on canvas to place first vertex
   - Move mouse to next location
   - Dashed line follows cursor
   - Click to place additional vertices
   - Minimum 3 vertices required
   - Temporary polygon renders in blue

3. **Complete Polygon**:
   - Double-click to finish drawing
   - Area automatically calculated
   - Feature added to features array
   - Auto-generated ID assigned (P00001, P00002, etc.)
   - Status set to "draft"
   - Right panel opens automatically

4. **Fill Form**:
   - **Required Fields**:
     - Owner Name
     - Survey Date (date picker)
     - Surveyor Name
     - Land Use (dropdown)
   - **Auto-filled Fields**:
     - Parcel ID (P00001)
     - Area (calculated from geometry)
     - Coordinates (from geometry)
   - **Optional Fields**:
     - Address
     - Legal Description
     - Notes
     - Zone Classification
     - Tax Assessment

5. **Save**:
   - Form validates required fields
   - Data saved to feature properties
   - Feature remains in draft status
   - Visible on map as blue polygon
   - Can be edited or deleted

### B. Building Creation

**Complete Workflow**:

1. **Initiate Drawing**:
   - Must have at least one parcel created first
   - Click "Draw Building" button
   - Cursor changes to crosshair
   - Toolbar button highlights orange

2. **Draw Polygon**:
   - Click to place vertices (same as parcel)
   - Building polygon renders in orange
   - Area calculates automatically
   - Double-click to complete

3. **Parent Selection**:
   - System detects which parcel(s) building overlaps
   - If multiple parcels overlap:
     - Dialog appears to select parent
     - List shows all overlapping parcels
     - User selects one as parent
   - If one parcel:
     - Automatically assigned as parent
   - If no parcel:
     - Error message displayed
     - Building not created

4. **Complete Creation**:
   - Auto-generated ID: [ParentID]-B[##]
   - Example: P00001-B01, P00001-B02
   - BuildingForm opens in right panel
   - parentId stored in feature

5. **Fill Form**:
   - **Required Fields**:
     - Building Type (dropdown)
     - Number of Floors
     - Construction Year
     - Building Use
   - **Auto-filled Fields**:
     - Building ID
     - Parent Parcel (link shown)
     - Area (calculated)
   - **Optional Fields**:
     - Building Name
     - Construction Material
     - Building Condition
     - Renovation Year
     - Notes

6. **Spatial Validation**:
   - Building must be completely inside parent parcel
   - Validation runs automatically
   - If violation: Red border shown
   - Cannot submit if constraint violated
   - Edit mode shows parent boundary

### C. Portion Management

**Portions are Data-Only** (no geometry):

**Creation Workflow**:

1. **Access Portion Dialog**:
   - Must have building selected/created
   - Click "Add Portion" button in BuildingForm
   - Dialog opens over the form

2. **Fill Portion Form**:
   - **Required Fields**:
     - Unit Number
     - Floor Number
     - Area (manual entry in m²)
     - Occupancy Status (dropdown)
   - **Auto-filled Fields**:
     - Portion ID: [BuildingID]-PT[##]
     - Example: P00001-B01-PT01
     - Parent Building ID
   - **Optional Fields**:
     - Owner/Tenant Name
     - Contact Information
     - Lease Start/End Dates
     - Monthly Rent
     - Notes

3. **Save Portion**:
   - Click "Add Portion" button
   - Portion added to features array
   - Type: 'portion'
   - parentId: building ID
   - No geometry property
   - Dialog closes
   - Success message shown

4. **View Portions**:
   - Listed in Building form as badges
   - Count shown: "X portions"
   - Clickable to view details
   - Visible in layer list and feature panel
   - Included in QA/QC review

**Multiple Portions**:

- Can add multiple portions per building
- Each gets unique sequential ID
- P00001-B01-PT01, PT02, PT03, etc.
- All linked to same parent building

### D. Feature Editing

**Edit Workflow**:

1. **Select Feature**:
   - Click feature on map, or
   - Click from QA/QC view, or
   - Click from data table

2. **Enter Edit Mode**:
   - Click "Edit" button in toolbar
   - Vertices appear as circles on polygon
   - Vertex size: ~8px diameter
   - Hover highlights vertex (larger)

3. **Modify Vertices**:
   - Click and hold on vertex
   - Drag to new position
   - Real-time polygon updates
   - Area recalculates automatically
   - For buildings: parent parcel shown
   - Constraint validation in real-time

4. **Spatial Validation** (Buildings Only):
   - Parent parcel boundary shown as dashed line
   - Blue boundary: valid position
   - Red boundary: constraint violation
   - Cannot save if red boundary shown
   - Move vertices back inside to fix

5. **Save Changes**:
   - Click outside all vertices to save
   - Click "Edit" button again to exit
   - ESC key to cancel changes
   - Changes reflected immediately
   - Form data preserved

6. **Edit Form Data**:
   - Works for draft features only
   - Click on feature to open panel
   - Modify any form field
   - Changes save automatically
   - Cannot edit submitted/approved features

### E. Feature Deletion

**Delete Workflow**:

1. **Select Feature**:
   - Click feature on map
   - Feature highlights with yellow border

2. **Initiate Delete**:
   - Click "Delete" button in toolbar, or
   - Press DELETE key on keyboard
   - Confirmation dialog appears

3. **Cascade Warning**:
   - **Deleting Parcel**:
     - Message: "Delete P00001 and X buildings and Y portions?"
     - Shows total children count
     - All children deleted recursively
   - **Deleting Building**:
     - Message: "Delete P00001-B01 and X portions?"
     - All portions in building deleted
   - **Deleting Portion**:
     - Message: "Delete P00001-B01-PT01?"
     - No children affected

4. **Confirm Deletion**:
   - Click "OK" in confirmation
   - Feature removed from features array
   - All children removed recursively
   - Canvas re-renders
   - Panel closes
   - Cannot be undone

5. **Cancel Deletion**:
   - Click "Cancel" in confirmation
   - No changes made
   - Feature remains selected

### F. QA/QC Submission

**Submission Workflow**:

1. **Prerequisites**:
   - Feature must be in "draft" status
   - All required fields completed
   - For buildings: spatial constraints satisfied
   - Feature must be selected on map

2. **Submit Action**:
   - Click "Submit to QA/QC" button (orange)
   - Feature status changes: draft → pending_qaqc
   - Confirmation dialog appears

3. **Confirmation Dialog**:
   - Shows: "✓ Feature submitted successfully!"
   - Count of submitted features
   - Three action buttons:

     **View in QA/QC Tab**:
     - Switches to QA/QC tab
     - Feature appears in pending list

     **Edit This Feature**:
     - Keeps feature selected
     - Allows immediate modifications
     - Stays in Map View

     **Continue Drawing**:
     - Closes dialog
     - Clears selection
     - Ready to draw new features

4. **Post-Submission**:
   - Feature locked from geometry editing
   - Appears in QA/QC pending list
   - Badge changes to orange "Pending QA/QC"
   - Visible in all views
   - Cannot be deleted until reviewed

### G. QA/QC Review Process

**Review Workflow**:

1. **Navigate to QA/QC Tab**:
   - Click "QA/QC Review" in navigation
   - Orange badge shows pending count
   - Left panel lists pending features

2. **Select Feature to Review**:
   - Click feature card in left panel
   - Feature details display in right panel
   - All metadata shown as read-only
   - Preview map location (if applicable)

3. **Review Actions**:

   **Option 1: Edit Feature**:
   - Click "Edit Feature" button
   - Switches to Map View tab
   - Feature auto-selected
   - Can modify geometry and form
   - Re-submit after changes

   **Option 2: Reject Feature**:
   - Click "Reject" button (red)
   - Rejection dialog opens
   - Required: Rejection reason/comments
   - Click "Reject" to confirm
   - Status changes: pending_qaqc → rejected
   - Feature returns to draft state
   - Can be edited and resubmitted
   - Comments stored in feature

   **Option 3: Approve Feature**:
   - Click "Approve" button (green)
   - No additional dialog needed
   - Status changes: pending_qaqc → approved
   - Success notification shown
   - Feature removed from pending list
   - Feature locked from editing
   - Visible in data tables as approved

4. **Batch Review**:
   - Review multiple features in sequence
   - Select next feature from list
   - Repeat review process
   - Pending count decreases with each action

### H. Data Persistence

**Save Operations**:

1. **Manual Save**:
   - Click "Save" button in toolbar
   - Writes features to localStorage
   - Key: 'gis_features'
   - Format: JSON string
   - Success message: "✓ Features saved!"

2. **Auto-save**:
   - Triggers on features array change
   - Saves automatically after:
     - Creating feature
     - Editing feature
     - Deleting feature
     - Status change
   - No user action required

3. **Load on Startup**:
   - Currently disabled (blank canvas)
   - Code available in comments
   - Can be enabled for persistence
   - Loads from localStorage on mount

4. **Clear Session**:
   - "New Session" button
   - Removes draft features only
   - Preserves submitted/approved
   - Clears localStorage if empty
   - Resets canvas state

---

## Complete Workflow Guide

### Workflow 1: Basic Parcel Survey

**Scenario**: Survey a single land parcel

1. Open application → Map View loads
2. (First time) Welcome Guide appears → Click through → "Got It!"
3. Click "Draw Parcel" button (blue, top toolbar)
4. Click on map to place vertices (minimum 3)
5. Double-click to complete polygon
6. Right panel opens with ParcelForm
7. Fill required fields:
   - Owner Name: "John Smith"
   - Survey Date: Select from calendar
   - Surveyor Name: "Jane Doe"
   - Land Use: Select "Residential" from dropdown
8. Fill optional fields as needed
9. Notice auto-filled fields:
   - Parcel ID: P00001
   - Area: 1,250 m²
10. Click "Submit to QA/QC" button
11. Confirmation dialog appears
12. Click "Continue Drawing" to add more parcels
13. Click "Save" button to persist data

### Workflow 2: Complete Property Survey (Parcel + Building + Portions)

**Scenario**: Survey a residential parcel with apartment building

**Phase 1: Create Parcel**

1. Click "Draw Parcel"
2. Draw property boundary (4-6 vertices)
3. Double-click to complete
4. Fill ParcelForm:
   - Owner: "Sunshine Properties LLC"
   - Survey Date: 11/14/2025
   - Surveyor: "John Surveyor"
   - Land Use: "Multi-Family Residential"
   - Address: "123 Main Street"
5. Don't submit yet (need to add building)

**Phase 2: Create Building**

1. Click "Draw Building"
2. Draw building footprint inside parcel
3. Double-click to complete
4. If prompted, confirm parent parcel selection
5. Building ID auto-assigned: P00001-B01
6. Fill BuildingForm:
   - Building Type: "Apartment Building"
   - Number of Floors: 3
   - Construction Year: 2018
   - Building Use: "Residential"
   - Construction Material: "Concrete"
7. Don't submit yet (need to add portions)

**Phase 3: Add Portions (Apartment Units)**

1. In BuildingForm, click "Add Portion" button
2. Fill first unit:
   - Unit Number: "1A"
   - Floor Number: 1
   - Area: 85 m²
   - Occupancy Status: "Occupied"
   - Owner/Tenant: "Alice Johnson"
3. Click "Add Portion"
4. Repeat for more units:
   - Unit 1B, Floor 1, 90 m²
   - Unit 2A, Floor 2, 85 m²
   - Unit 2B, Floor 2, 90 m²
   - Unit 3A, Floor 3, 95 m²
   - Unit 3B, Floor 3, 100 m²
5. Total: 6 portions created
6. IDs: P00001-B01-PT01 through PT06

**Phase 4: Review and Submit**

1. Review building details (shows 6 portions)
2. Click "Submit to QA/QC" for building
3. Building and all portions submitted
4. Return to map, select parcel
5. Click "Submit to QA/QC" for parcel
6. All features now in pending status
7. Click "Save" to persist

**Phase 5: QA/QC Review**

1. Switch to "QA/QC Review" tab
2. See all submitted features (parcel + building + 6 portions = 8 features)
3. Select parcel from list
4. Review details
5. Click "Approve" (green button)
6. Select building from list
7. Review details
8. Click "Approve"
9. Repeat for each portion (or approve all together)
10. All features now "Approved" status
11. Pending list empty

**Phase 6: View Data**

1. In Map view, use Layer panel to see parcels/buildings/portions; click an ID to zoom and show only that feature.
2. Parcels/Buildings/Portions tables (DataTableView) may be available in context; search/filter where provided.

### Workflow 3: Building with Constraint Violation Fix

**Scenario**: Building drawn outside parcel boundary needs correction

**Phase 1: Create Problem**

1. Draw parcel (P00001)
2. Draw building partially outside parcel
3. System detects no overlapping parcel
4. Error: "Building must be inside a parcel"
5. Building not created

**Phase 2: Correct Approach**

1. Draw building completely inside parcel
2. Building creates successfully (P00001-B01)
3. Fill form and save

**Phase 3: Edit Creates Violation**

1. Select building
2. Click "Edit" button
3. Drag vertex outside parcel boundary
4. Parent parcel boundary turns RED
5. Warning indicator appears
6. Try to exit edit mode → Error
7. Cannot save with violation

**Phase 4: Fix Violation**

1. Drag vertex back inside parcel
2. Boundary turns BLUE
3. Validation passes
4. Click outside vertices to save
5. Edit mode exits successfully
6. Building saved with new geometry

### Workflow 4: Feature Deletion with Cascade

**Scenario**: Delete parcel that has buildings and portions

**Setup**:

- P00001 (parcel)
  - P00001-B01 (building)
    - P00001-B01-PT01 (portion)
    - P00001-B01-PT02 (portion)
  - P00001-B02 (building)
    - P00001-B02-PT01 (portion)

**Delete Process**:

1. Click on parcel P00001 to select
2. Press DELETE key
3. Confirmation dialog:
   - "Delete parcel P00001?"
   - "This will also delete:"
   - "2 buildings"
   - "3 portions"
   - "This action cannot be undone"
4. Click "OK"
5. All 6 features deleted:
   - P00001 (parcel)
   - P00001-B01 (building)
   - P00001-B01-PT01 (portion)
   - P00001-B01-PT02 (portion)
   - P00001-B02 (building)
   - P00001-B02-PT01 (portion)
6. Canvas clears
7. Feature count updates to 0

### Workflow 5: Rejection and Resubmission

**Scenario**: Feature rejected in QA/QC, needs correction and resubmission

**Phase 1: Initial Submission**

1. Create parcel P00001
2. Fill form with error: Owner name = "TBD"
3. Submit to QA/QC
4. Status: Pending QA/QC

**Phase 2: Review and Reject**

1. Switch to QA/QC Review tab
2. Select P00001 from pending list
3. Notice incomplete owner name
4. Click "Reject" button (red)
5. Rejection dialog opens
6. Enter reason: "Owner name not specified - Please update with actual owner information"
7. Click "Reject" to confirm
8. Status changes: Rejected
9. Feature returns to Map View as editable

**Phase 3: Correction**

1. Feature still visible on map
2. Status badge shows "Rejected"
3. Click feature to select
4. Right panel opens with form
5. Update Owner Name: "Robert Anderson"
6. Review other fields for accuracy
7. Feature now complete

**Phase 4: Resubmission**

1. With feature still selected
2. Click "Submit to QA/QC" again
3. Status: Pending QA/QC (again)
4. Feature returns to pending list

**Phase 5: Approval**

1. Return to QA/QC tab
2. Select P00001 again
3. Review updated information
4. Owner name now correct
5. Click "Approve" button
6. Status: Approved
7. Feature locked from editing

### Workflow 6: Session Management

**Scenario**: Manage work sessions and data persistence

**Session 1: Morning Work**

1. Open application (blank canvas)
2. Create 3 parcels (P00001, P00002, P00003)
3. Create 2 buildings (P00001-B01, P00002-B01)
4. All in draft status
5. Click "Save" button
6. Data saved to localStorage
7. Close browser

**Session 2: Afternoon Work (Continued)**

1. Reopen application
2. Canvas is blank (fresh start)
3. Create 2 more parcels (P00001, P00002)
   - Note: IDs restart because previous not loaded
4. Want to start completely fresh
5. Click "New Session" button
6. Confirmation: "Clear 2 draft features?"
7. Click OK
8. Canvas resets
9. All drawing state cleared
10. Ready for new work

**Session 3: Clean Slate**

1. Click "New Session" even with no features
2. Confirmation: "Reset canvas to fresh state?"
3. Click OK
4. Canvas completely resets
5. Pan position returns to 0,0
6. All temporary drawing state cleared
7. New feature IDs start from P00001

---

## Button & Control Reference

### Complete Button Catalog

#### Map Toolbar Buttons

| Button              | Icon       | Color  | Location       | Enabled When                   | Action                          | Keyboard |
| ------------------- | ---------- | ------ | -------------- | ------------------------------ | ------------------------------- | -------- |
| **Draw Parcel**     | Square +   | Blue   | Toolbar Left   | Always                         | Activates parcel drawing mode   | -        |
| **Draw Building**   | Building + | Orange | Toolbar Left   | Always                         | Activates building drawing mode | -        |
| **Select**          | Cursor     | Gray   | Toolbar Left   | Never (Coming Soon)            | Feature selection mode          | -        |
| **Base Map**        | Layers     | Gray   | Toolbar Center | Always                         | Changes background map          | -        |
| **Edit**            | Pencil     | Blue   | Toolbar Right  | Feature selected               | Enters vertex editing mode      | -        |
| **Delete**          | Trash      | Red    | Toolbar Right  | Feature selected               | Deletes feature & children      | DELETE   |
| **Upload Photo**    | Camera     | Gray   | Toolbar Right  | Feature selected (Coming Soon) | Attach photo to feature         | -        |
| **Save**            | Download   | Green  | Toolbar Right  | Always                         | Saves to localStorage           | Ctrl+S   |
| **New Session**     | File +     | Gray   | Toolbar Right  | Always                         | Clears draft features           | -        |
| **Submit to QA/QC** | Send       | Orange | Toolbar Right  | Draft feature selected         | Submits for review              | -        |

#### Layer Panel Controls

| Control                  | Icon         | Action                     | Result                      |
| ------------------------ | ------------ | -------------------------- | --------------------------- |
| **Parcels Visibility**   | Eye/EyeOff   | Toggle parcel layer        | Shows/hides blue polygons   |
| **Buildings Visibility** | Eye/EyeOff   | Toggle building layer      | Shows/hides orange polygons |
| **Portions Visibility**  | Eye/EyeOff   | Toggle portions visibility | Shows/hides in data tables  |
| **Collapse Panel**       | ChevronLeft  | Minimize left sidebar      | More map space              |
| **Expand Panel**         | ChevronRight | Maximize left sidebar      | Show layer controls         |

#### Feature Panel Controls

| Button              | Location      | Action                                |
| ------------------- | ------------- | ------------------------------------- |
| **Close Panel**     | Header        | Closes right panel, deselects feature |
| **Add Portion**     | Building Form | Opens portion creation dialog         |
| **Submit to QA/QC** | Form Bottom   | Submits feature for review            |
| **Collapse Panel**  | Right edge    | Minimizes right sidebar               |
| **Expand Panel**    | Right edge    | Maximizes right sidebar               |

#### QA/QC View Controls

| Button                | Color | Location         | Action                                          |
| --------------------- | ----- | ---------------- | ----------------------------------------------- |
| **Edit Feature**      | Blue  | Details Panel    | Switches to Map View, opens feature for editing |
| **Reject**            | Red   | Details Panel    | Opens rejection dialog, requires reason         |
| **Approve**           | Green | Details Panel    | Approves feature, changes status                |
| **Confirm Rejection** | Red   | Rejection Dialog | Confirms rejection with comments                |
| **Cancel**            | Gray  | Rejection Dialog | Cancels rejection action                        |

#### Dialog Controls

| Dialog                      | Buttons                               | Purpose                           |
| --------------------------- | ------------------------------------- | --------------------------------- |
| **Welcome Guide**           | Previous, Next, Got It!               | Navigate tutorial                 |
| **Parcel Selection**        | Parcel cards, Close                   | Select parent parcel for building |
| **Portion Dialog**          | Add Portion, Cancel                   | Create new portion                |
| **Submission Confirmation** | View in QA/QC, Edit Feature, Continue | Post-submission action            |
| **Deletion Confirmation**   | OK, Cancel                            | Confirm feature deletion          |
| **New Session**             | OK, Cancel                            | Confirm session reset             |
| **Rejection Dialog**        | Reject, Cancel                        | Enter rejection reason            |

### Keyboard Shortcuts

| Key              | Context              | Action                         |
| ---------------- | -------------------- | ------------------------------ |
| **ESC**          | Drawing mode         | Cancels current drawing        |
| **ESC**          | Feature selected     | Deselects feature              |
| **ESC**          | Edit mode            | Exits edit mode without saving |
| **DELETE**       | Feature selected     | Opens deletion confirmation    |
| **Double-Click** | Drawing mode         | Completes polygon              |
| **Click & Drag** | Normal mode          | Pans the map                   |
| **Click & Drag** | Edit mode, on vertex | Moves vertex                   |

---

## Data Structures

### Feature Object Schema

```typescript
interface Feature {
  id: string; // Unique identifier
  type: "parcel" | "building" | "portion";
  geometry?: Point[]; // Array of coordinates (not for portions)
  properties: Record<string, any>; // Form data
  status: "draft" | "pending_qaqc" | "approved" | "rejected";
  parentId?: string; // Reference to parent feature
  createdAt?: string; // ISO timestamp
  submittedAt?: string; // ISO timestamp
  reviewedAt?: string; // ISO timestamp
  rejectionReason?: string; // If rejected
}
```

### Point Schema

```typescript
interface Point {
  x: number; // Canvas X coordinate
  y: number; // Canvas Y coordinate
}
```

### Parcel Properties

```typescript
{
  parcel_id: string;           // "P00001"
  owner_name: string;          // Required
  survey_date: string;         // Required, ISO date
  surveyor_name: string;       // Required
  land_use: string;            // Required, dropdown value
  area: number;                // Auto-calculated, m²
  address?: string;            // Optional
  legal_description?: string;  // Optional
  notes?: string;              // Optional
  zone?: string;               // Optional
  tax_assessment?: string;     // Optional
}
```

### Building Properties

```typescript
{
  building_id: string;         // "P00001-B01"
  parent_parcel_id: string;    // "P00001"
  building_type: string;       // Required, dropdown value
  num_floors: number;          // Required
  construction_year: string;   // Required
  building_use: string;        // Required
  area: number;                // Auto-calculated, m²
  building_name?: string;      // Optional
  construction_material?: string; // Optional
  building_condition?: string; // Optional
  renovation_year?: string;    // Optional
  notes?: string;              // Optional
}
```

### Portion Properties

```typescript
{
  portion_id: string;          // "P00001-B01-PT01"
  parent_building_id: string;  // "P00001-B01"
  unit_number: string;         // Required
  floor_number: number;        // Required
  area: number;                // Required, manual entry
  occupancy_status: string;    // Required, dropdown value
  owner_tenant?: string;       // Optional
  contact?: string;            // Optional
  lease_start?: string;        // Optional, ISO date
  lease_end?: string;          // Optional, ISO date
  monthly_rent?: string;       // Optional
  notes?: string;              // Optional
}
```

### Layer Schema

```typescript
interface Layer {
  id: string; // 'parcels' | 'buildings' | 'portions'
  name: string; // Display name
  visible: boolean; // Visibility state
  type: "polygon" | "data"; // Geometry type
  color: string; // Hex color code
}
```

### ID Generation Patterns

| Feature Type | Pattern           | Example         | Logic                                |
| ------------ | ----------------- | --------------- | ------------------------------------ |
| **Parcel**   | P######           | P00001          | Incremental, zero-padded to 5 digits |
| **Building** | [ParcelID]-B##    | P00001-B01      | Parent ID + B + sequence             |
| **Portion**  | [BuildingID]-PT## | P00001-B01-PT01 | Parent ID + PT + sequence            |

### LocalStorage Keys

| Key                  | Value Type  | Contents                          |
| -------------------- | ----------- | --------------------------------- |
| **gis_features**     | JSON string | Array of all Feature objects      |
| **gis_welcome_seen** | String      | "true" if welcome guide dismissed |

---

## Quality Assurance

### Status Workflow

```
Draft → Pending QA/QC → Approved
  ↓                    ↓
  ← ← ← ← ← Rejected ← ←
```

### Status Definitions

| Status            | Color  | Badge         | Description                    | Editable | Can Submit | Can Delete |
| ----------------- | ------ | ------------- | ------------------------------ | -------- | ---------- | ---------- |
| **Draft**         | Gray   | DRAFT         | Initial creation state         | Yes      | Yes        | Yes        |
| **Pending QA/QC** | Orange | PENDING QA/QC | Submitted, awaiting review     | No       | No         | No         |
| **Approved**      | Green  | APPROVED      | Passed QA/QC review            | No       | No         | No         |
| **Rejected**      | Red    | REJECTED      | Failed QA/QC, needs correction | Yes      | Yes        | Yes        |

### Validation Rules

#### Parcel Validation

- **Geometry**: Minimum 3 vertices required
- **Owner Name**: Required, non-empty string
- **Survey Date**: Required, valid date format
- **Surveyor Name**: Required, non-empty string
- **Land Use**: Required, must select from dropdown
- **Area**: Auto-calculated, must be > 0

#### Building Validation

- **Geometry**: Minimum 3 vertices required
- **Parent Parcel**: Must be assigned, required
- **Spatial Constraint**: Must be completely inside parent parcel
- **Building Type**: Required, must select from dropdown
- **Number of Floors**: Required, must be > 0
- **Construction Year**: Required, 4-digit year
- **Building Use**: Required, non-empty string
- **Area**: Auto-calculated, must be > 0

#### Portion Validation

- **No Geometry**: Portions are data-only records
- **Parent Building**: Must be assigned, required
- **Unit Number**: Required, non-empty string
- **Floor Number**: Required, must be >= 0
- **Area**: Required, must be > 0 (manual entry)
- **Occupancy Status**: Required, must select from dropdown

### Spatial Validation

**Building-Parcel Containment**:

- Algorithm: Point-in-polygon test for all vertices
- All building vertices must be inside parent parcel boundary
- Tested: During creation, during editing
- Visual Feedback: Red boundary when violated
- Prevents: Saving or submitting with violations

**Area Calculation**:

- Algorithm: Shoelace formula (Gauss area formula)
- Units: Square meters (m²)
- Precision: 2 decimal places
- Display: Rounded to nearest integer on labels
- Real-time: Updates while drawing and editing

---

## Technical Specifications

### Performance Characteristics

- **Canvas Rendering**: 60 FPS for <100 features
- **Feature Limit**: Tested with 500+ features
- **Drawing Smoothness**: Real-time vertex feedback
- **Pan Performance**: Smooth drag interaction
- **LocalStorage**: ~5MB typical limit (thousands of features)

### Browser Compatibility

- **Minimum**: Modern browsers with ES6 support
- **Tested**: Chrome 90+, Firefox 88+, Safari 14+, Edge 90+
- **Required APIs**: Canvas 2D, backend REST APIs (configurable), ES6 features; localStorage for auth and UI state
- **Responsive**: Desktop and tablet (1024px+ width optimal)

### Canvas Specifications

- **Size**: Full viewport minus header and toolbars
- **Coordinate System**: Pixel-based, top-left origin
- **Rendering**: HTML5 Canvas 2D Context
- **Clear and Redraw**: On every state change
- **Translation**: View offset for pan functionality

### Map Coordinate System

- **Type**: Pixel coordinates (not geographic)
- **Origin**: Top-left corner (0, 0)
- **Units**: Pixels
- **Area Units**: Square meters (m²) by convention
- **Projection**: None (flat canvas, not real-world coordinates)
- **Note**: For real GIS, would use lat/lon and projection

### Color Coding Standards

| Element      | Color Code | RGB                | Usage                      |
| ------------ | ---------- | ------------------ | -------------------------- |
| **Parcel**   | #3b82f6    | rgb(59, 130, 246)  | Blue - Land boundaries     |
| **Building** | #f97316    | rgb(249, 115, 22)  | Orange - Structures        |
| **Portion**  | #8b5cf6    | rgb(139, 92, 246)  | Purple - Units (data only) |
| **Selected** | #eab308    | rgb(234, 179, 8)   | Yellow - Highlight         |
| **Approved** | #22c55e    | rgb(34, 197, 94)   | Green - Success            |
| **Rejected** | #ef4444    | rgb(239, 68, 68)   | Red - Error/Warning        |
| **Pending**  | #f97316    | rgb(249, 115, 22)  | Orange - In Progress       |
| **Draft**    | #6b7280    | rgb(107, 114, 128) | Gray - Initial state       |

### Form Field Specifications

#### Text Inputs

- Max length: 255 characters
- Validation: Non-empty for required fields
- Trimming: Automatic whitespace trim

#### Dropdowns

**Land Use Options**:

- Residential
- Commercial
- Industrial
- Agricultural
- Mixed-Use
- Institutional
- Recreational

**Building Type Options**:

- Single Family
- Multi-Family
- Apartment Building
- Office Building
- Retail
- Warehouse
- Industrial
- Mixed-Use

**Occupancy Status Options**:

- Occupied
- Vacant
- Under Renovation
- Reserved

#### Date Inputs

- Format: ISO 8601 (YYYY-MM-DD)
- Picker: Calendar UI
- Validation: Valid date required

#### Number Inputs

- Area: Positive numbers, 2 decimal places
- Floors: Positive integers only
- Year: 4-digit format (1800-2099)

---

## File Structure Documentation

### Root Level (`/`)

**App.tsx**

- Main application entry point
- Manages global state (features array)
- Tab navigation controller
- Feature persistence coordination
- Props drilling to child views

**styles/globals.css**

- Tailwind CSS imports and configuration
- Global typography settings
- Custom CSS variables
- Component style overrides

**guidelines/Guidelines.md**

- Workflow documentation
- User guidance for common tasks
- Best practices

### Components Directory (`/components`)

**MapView.tsx** (1,000+ lines)

- Main map interface orchestrator
- State management for:
  - Layers array
  - Selected feature
  - Draw mode
  - Panel visibility
  - Canvas key (for remounting)
- Event handlers for all map actions
- Coordinates child components
- Welcome guide display logic

**MapToolbar.tsx**

- Top toolbar component
- All drawing and action buttons
- Base map selector
- Conditional button enabling
- Tool state visualization

**MapCanvas.tsx** (600+ lines)

- Canvas rendering engine
- Drawing interaction handling
- Edit mode vertex manipulation
- Spatial validation visualization
- Pan and zoom handling
- Feature click detection
- Area calculation
- Real-time constraint checking

**LayerPanel.tsx**

- Left sidebar component
- Layer visibility toggles
- Feature count display
- Layer color indicators
- Collapsible panel

**FeaturePanel.tsx**

- Right sidebar component
- Feature details display
- Form component embedding
- Status badge rendering
- Panel collapse control

**DataTableView.tsx**

- Tabbed table interface
- Search functionality
- Three separate tables
- Status badge rendering
- Empty state handling

**Qaqcforms.tsx** (QA/QC)

- Two-panel layout
- Pending features list
- Feature detail view
- Approval/rejection controls
- Edit feature navigation

**WelcomeGuide.tsx**

- First-time user tutorial
- Three-step wizard
- Illustrated guidance
- Local storage persistence
- One-time display logic

### Forms Directory (`/components/forms`)

**ParcelForm.tsx**

- All parcel metadata fields
- Required field validation
- Auto-filled ID and area
- Date picker integration
- Dropdown selects
- Add portion button
- Submit handler

**BuildingForm.tsx**

- All building metadata fields
- Parent parcel reference display
- Building-specific dropdowns
- Floor count input
- Construction details
- Add portion button
- Portion list display

**PortionDialog.tsx**

- Modal dialog for portion creation
- Unit and floor inputs
- Manual area entry
- Occupancy dropdown
- Owner/tenant fields
- Optional lease information
- Dialog open/close state

### Types File (`/components/types.ts`)

Defines all TypeScript interfaces:

- Feature
- Point
- Layer
- DrawMode
- All property type definitions

### UI Components Directory (`/components/ui`)

Contains 40+ shadcn/ui components:

- Dialogs and modals
- Form controls (input, select, etc.)
- Data display (tables, cards)
- Feedback (alerts, badges)
- Layout (tabs, accordion)
- And more...

All components follow shadcn/ui patterns with Tailwind styling.

---

## User Interface Screenshots Description

### Map View Layout

```
┌─────────────────────────────────────────────────────────────┐
│ Header: Municipal Land Survey System          [User ▼]      │
├─────────────────────────────────────────────────────────────┤
│ [Map] [QA/QC] [User] [Upload]  (tabs by role)              │
├───────┬─────────────────────────────────────────────┬───────┤
│       │  [Draw] [Draw] [Edit] [Delete] | [Map] |   │       │
│ Layer │  Parcel Bldg                    Dropdown    │ Form  │
│ Panel │  [Save] [New Session] [Submit to QA/QC]    │ Panel │
│       ├─────────────────────────────────────────────┤       │
│ Parc  │                                             │ Feat  │
│ el █  │                                             │ ure   │
│ [👁]  │                                             │ Deta  │
│ 3     │           M A P   C A N V A S              │ ils   │
│       │                                             │       │
│ Build │                                             │ [ID]  │
│ ing ▓ │                                             │       │
│ [👁]  │                                             │ Fields│
│ 5     │                                             │ ...   │
│       │                                             │       │
│ Porti │                                             │ [Sub  │
│ on ■  │                                             │  mit] │
│ [👁]  │                                             │       │
│ 12    │                                             │       │
└───────┴─────────────────────────────────────────────┴───────┘
```

### QA/QC View Layout

```
┌─────────────────────────────────────────────────────────────┐
│ Header: Municipal Land Survey System          [User Badge]  │
├─────────────────────────────────────────────────────────────┤
│ [Map] [QA/QC (3)] [User] [Upload]                           │
├─────────────────────────────┬─────────────────────────────────┤
│ Pending Features          │ Feature Details                 │
│                           │                                 │
│ ┌─────────────────────┐   │ ┌─────────────────────────────┐ │
│ │ 🏠 P00001           │   │ │  🏠  Parcel P00001          │ │
│ │ PENDING QA/QC       │   │ │  [PENDING QA/QC]            │ │
│ │ Submitted: 11/14    │◄──┤ │                             │ │
│ └─────────────────────┘   │ │  Owner: John Smith          │ │
│                           │ │  Land Use: Residential      │ │
│ ┌─────────────────────┐   │ │  Area: 1,250 m²            │ │
│ │ 🏢 P00001-B01       │   │ │  Survey Date: 11/14/2025    │ │
│ │ PENDING QA/QC       │   │ │  ...                        │ │
│ │ Submitted: 11/14    │   │ │                             │ │
│ └─────────────────────┘   │ │  [Edit Feature]             │ │
│                           │ │  [Reject] [Approve]         │ │
│ ┌─────────────────────┐   │ └─────────────────────────────┘ │
│ │ 📦 P00001-B01-PT01  │   │                                 │
│ │ PENDING QA/QC       │   │                                 │
│ │ Submitted: 11/14    │   │                                 │
│ └─────────────────────┘   │                                 │
└───────────────────────────┴─────────────────────────────────┘
```

---

## Conclusion

The **Municipal Land Survey System** is a comprehensive web-based GIS application that provides:

✅ **Complete Feature Set**: All requirements implemented
✅ **Professional UI**: Modern, intuitive interface
✅ **Robust Workflow**: From creation to approval
✅ **Data Integrity**: Validation and spatial constraints
✅ **Quality Assurance**: Built-in QA/QC process
✅ **Scalable Architecture**: Modular React components
✅ **Production Ready**: Error handling and user feedback

### Key Achievements

1. **Authentication & RBAC**: Login with JWT; session on refresh; role-based tabs (Map, QA/QC, User, Upload)
2. **Backend Integration**: Parcels, buildings, portions, wards, jobs loaded from REST APIs
3. **Hierarchical Data Model**: Parcels → Buildings → Portions with spatial constraints
4. **Leaflet + Canvas Map**: Satellite/TIFF base; tile error handling and OSM fallback; canvas overlay for drawing and labels
5. **Layer Panel**: Click parcel/building ID to zoom and show only that feature (others hidden)
6. **Spatial Validation**: Buildings inside parcel; real-time feedback when editing
7. **QA/QC Workflow**: Submit → Review → Approve/Reject with pending badge
8. **User Guidance**: Welcome guide; persistent tab and UI state
9. **Status Management**: Full lifecycle (draft, pending_qaqc, approved)
10. **Upload**: GeoJSON/TIFF upload for users with GEOJSON_UPLOAD

### Future Enhancements (Potential)

- **Photo Attachments**: Upload and link photos to features
- **Export Functions**: Export to GeoJSON, Shapefile, CSV
- **Print Maps**: PDF generation of map views
- **Real Coordinates**: Deeper integration with external GIS services
- **Mobile Responsive**: Touch-optimized for tablets
- **Offline Mode**: Progressive Web App capabilities
- **Measurement Tools**: Distance and area measurement

---

**Document Version**: 1.1  
**Last Updated**: March 2025  
**Application Version**: 1.x  
**Author**: Development Team  
**For**: Project Submission & Documentation

---

## Appendix: Quick Reference

### Essential Shortcuts

- **ESC**: Cancel action / Deselect
- **DELETE**: Delete selected feature
- **Double-Click**: Complete polygon drawing
- **Click & Drag**: Pan map view

### Status Colors

- 🔵 Blue = Parcel
- 🟠 Orange = Building / Pending
- 🟣 Purple = Portion
- 🟡 Yellow = Selected
- 🟢 Green = Approved
- 🔴 Red = Rejected / Error
- ⚪ Gray = Draft

### ID Format

- Parcel: `P00001`
- Building: `P00001-B01`
- Portion: `P00001-B01-PT01`

### Support Resources

- Guidelines: See `/guidelines/Guidelines.md`
- README: See `/README.md`
- Attributions: See `/Attributions.md`

---

_End of Documentation_