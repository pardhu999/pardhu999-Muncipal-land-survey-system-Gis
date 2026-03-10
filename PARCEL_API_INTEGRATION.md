# Parcel API Integration

## Overview
This document explains how the parcel API is integrated to fetch and display parcels with status "new" on the map.

## API Flow

### 1. Ward GeoJSON API (First Call)
```
GET http://192.168.100.145:8084/api/geojson?wardNumbers=Ward+06&type=ward_boundary
```
This API is called first to load ward boundaries and other geographic data.

### 2. Parcels API (Second Call - After Ward Data Loads)
```
GET http://192.168.100.145:8084/api/parcels/status/new
Authorization: Bearer YWRtaW5Ac3lzdGVtLmNvbTphZG1pbjEyMw==
```
This API is automatically called after the ward data loads successfully.

## Implementation Details

### Files Modified

1. **src/api/config/parcelapi.ts**
   - Added `getParcelsWithStatusNew()` function
   - Uses Bearer token authentication
   - Returns array of `ParcelResponse` objects

2. **src/components/map/MapView.tsx**
   - Integrated parcel fetching in `handleLoadWards()` function
   - Converts parcel API response to Feature format
   - Displays parcels on the map with their geometry coordinates

## Data Flow

1. User opens the map or clicks "Load Wards"
2. System fetches ward boundaries from GeoJSON API
3. After ward data loads, system automatically fetches parcels with status "new"
4. Parcel coordinates are converted from GeoJSON format to map features
5. Parcels are displayed on the map with their polygon boundaries

## Parcel Response Format

Each parcel in the response contains:
- `pclId`: Parcel ID (e.g., "PA00013")
- `geometry`: GeoJSON Polygon with coordinates
- `tpltAr`: Total plot area
- `latitude`, `longitude`: Center coordinates
- `timeSt`: Timestamp
- Other metadata fields

## Coordinate Conversion

Parcels with valid geometry are converted to map features:
```typescript
geometry.coordinates[0] // First ring of polygon
  .map(([lng, lat]) => ({ x: lng, y: lat })) // Canvas coordinates
  .map(([lng, lat]) => [lat, lng]) // LatLng for Leaflet
```

## Error Handling

- If parcel API fails, the error is logged to console
- Ward data loading continues without interruption
- User can still interact with ward boundaries and other features

## Testing

To test the integration:
1. Open the application
2. Click "Load Wards" button
3. Check browser console for log: "Fetched parcels with status new: [...]"
4. Verify parcels appear on the map with their boundaries
5. Check console for: "Added X new parcels to map"
