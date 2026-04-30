import { Feature, LatLngTuple, CoordinateSystem } from '../components/types';
import { API_BASE_URL, getAuthHeaders } from '../constants/api';
import { fetchMapLayerRaw } from './config/maplayerapi';

const JOBS_PATH = '/api/jobs';

// GeoJSON types
interface GeoJSONPoint {
  type: 'Point';
  coordinates: [number, number] | number[];
}

interface GeoJSONPolygon {
  type: 'Polygon';
  coordinates: number[][][];
}

interface GeoJSONMultiPolygon {
  type: 'MultiPolygon';
  coordinates: number[][][][];
}

interface GeoJSONLineString {
  type: 'LineString';
  coordinates: number[][];
}

interface GeoJSONFeature {
  type: 'Feature';
  geometry: GeoJSONPoint | GeoJSONPolygon | GeoJSONMultiPolygon | GeoJSONLineString | any;
  properties: Record<string, any>;
  id?: string | number;
}

type RawApiFeature = Partial<GeoJSONFeature> & {
  name?: string;
  coordinates?: string | number[][][][] | number[][][] | number[][];
  geometry?: {
    type?: string;
    coordinates?: string | number[][][][] | number[][][] | number[][];
  } | any;
  fullGeoJson?: string;
  status?: string;
  wardNumber?: string;
  geoJsonData?: string;
};

const isCoordinateNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

const isCoordinatePair = (value: unknown): value is [number, number] =>
  Array.isArray(value) &&
  value.length >= 2 &&
  isCoordinateNumber(value[0]) &&
  isCoordinateNumber(value[1]);

const isRing = (value: unknown): value is number[][] =>
  Array.isArray(value) && value.length > 0 && value.every(isCoordinatePair);

const isPolygonCoordinates = (value: unknown): value is number[][][] =>
  Array.isArray(value) && value.length > 0 && value.every(isRing);

const isMultiPolygonCoordinates = (value: unknown): value is number[][][][] =>
  Array.isArray(value) && value.length > 0 && value.every(isPolygonCoordinates);

const isLineStringCoordinates = (value: unknown): value is number[][] =>
  Array.isArray(value) && value.length > 0 && value.every(isCoordinatePair);

const safeParseCoordinates = (coordinates: string): any | null => {
  try {
    return JSON.parse(coordinates);
  } catch {
    return null;
  }
};

const determineGeometryFromCoordinates = (
  rawCoordinates: any
): GeoJSONPoint | GeoJSONPolygon | GeoJSONMultiPolygon | GeoJSONLineString | null => {
  if (!rawCoordinates) {
    return null;
  }

  if (isCoordinatePair(rawCoordinates)) {
    return {
      type: 'Point',
      coordinates: rawCoordinates
    };
  }

  if (isLineStringCoordinates(rawCoordinates)) {
    return {
      type: 'LineString',
      coordinates: rawCoordinates
    };
  }

  if (isPolygonCoordinates(rawCoordinates)) {
    return {
      type: 'Polygon',
      coordinates: rawCoordinates
    };
  }

  if (isMultiPolygonCoordinates(rawCoordinates)) {
    return {
      type: 'MultiPolygon',
      coordinates: rawCoordinates
    };
  }

  return null;
};

const normalizeApiFeature = (rawFeature: RawApiFeature, index: number): GeoJSONFeature | null => {
  if (!rawFeature) {
    return null;
  }

  // Already a valid GeoJSON Feature
  if (rawFeature.type === 'Feature' && rawFeature.geometry) {
    let normalizedCoordinates = rawFeature.geometry.coordinates;
    if (typeof normalizedCoordinates === 'string') {
      normalizedCoordinates = safeParseCoordinates(normalizedCoordinates);
    }

    if (!normalizedCoordinates) {
      return null;
    }

    return {
      type: 'Feature',
      geometry: {
        ...rawFeature.geometry,
        coordinates: normalizedCoordinates
      },
      properties: {
        ...(rawFeature.properties || {}),
        status: rawFeature.properties?.status || rawFeature.status || 'approved',
        name: rawFeature.properties?.name || rawFeature.name || `Feature-${index + 1}`,
        wardNumber: rawFeature.wardNumber || rawFeature.properties?.wardNumber || undefined
      },
      id: rawFeature.id
    };
  }

  const baseProperties = (rawFeature.properties && typeof rawFeature.properties === 'object')
    ? rawFeature.properties
    : {};

  // Parse geometry first; this is the primary source for ward boundary drawing.
  if (typeof rawFeature.geometry === 'string') {
    const parsedGeometry = safeParseCoordinates(rawFeature.geometry);
    if (parsedGeometry && typeof parsedGeometry === 'object') {
      rawFeature.geometry = parsedGeometry;
    }
  }

  // Handle fullGeoJson only as fallback metadata source.
  // Do not override geometry when geometry is already present/parsed.
  if (
    (!rawFeature.geometry || !rawFeature.geometry.coordinates) &&
    rawFeature.fullGeoJson &&
    typeof rawFeature.fullGeoJson === 'string'
  ) {
    const parsedFullGeoJson = safeParseCoordinates(rawFeature.fullGeoJson);
    if (parsedFullGeoJson && typeof parsedFullGeoJson === 'object') {
      if (parsedFullGeoJson.geometry) {
        rawFeature.geometry = parsedFullGeoJson.geometry;
      }
      if (!rawFeature.type && parsedFullGeoJson.type) {
        rawFeature.type = parsedFullGeoJson.type;
      }
      if (parsedFullGeoJson.properties && typeof parsedFullGeoJson.properties === 'object') {
        Object.assign(baseProperties, parsedFullGeoJson.properties);
      }
    }
  }

  // Handle geoJsonData string (parse if it's a stringified GeoJSON)
  let geoJsonParsed: any = null;
  if (rawFeature.geoJsonData && typeof rawFeature.geoJsonData === 'string') {
    geoJsonParsed = safeParseCoordinates(rawFeature.geoJsonData);
    // If geoJsonParsed is a Feature object, extract geometry from it
    if (geoJsonParsed && typeof geoJsonParsed === 'object' && geoJsonParsed.geometry) {
      rawFeature.geometry = geoJsonParsed.geometry;
      rawFeature.type = geoJsonParsed.type || 'Feature';
      // Merge properties from geoJsonData if present
      if (geoJsonParsed.properties && typeof geoJsonParsed.properties === 'object') {
        Object.assign(baseProperties, geoJsonParsed.properties);
      }
    }
  }

  let coordinateSource: any =
    rawFeature.coordinates ??
    rawFeature.geometry?.coordinates ??
    null;

  if (typeof coordinateSource === 'string') {
    coordinateSource = safeParseCoordinates(coordinateSource);
  }

  if (!coordinateSource) {
    return null;
  }

  const geometry = determineGeometryFromCoordinates(coordinateSource);
  if (!geometry) {
    return null;
  }

  return {
    type: 'Feature',
    geometry,
    properties: {
      ...baseProperties,
      status: baseProperties.status || rawFeature.status || 'approved',
      name: rawFeature.name || baseProperties.name || `Feature-${index + 1}`,
      wardNumber: rawFeature.wardNumber || baseProperties.wardNumber || undefined
    },
    id: rawFeature.id ?? rawFeature.name ?? `feature-${index}-${Date.now()}`
  };
};

interface GeoJSONResponse {
  type: 'FeatureCollection';
  features: GeoJSONFeature[];
}

// Convert GeoJSON coordinates to canvas points
// Note: This is a simplified conversion. You may need to adjust based on your coordinate system
const convertGeoJSONToPoints = (coordinates: number[][]): { x: number; y: number }[] => {
  // If coordinates are in lat/lng format, you'll need to project them to screen coordinates
  // For now, assuming they're already in a usable format or need simple conversion
  return coordinates.map(([x, y]) => ({ x, y }));
};

// Helper function to check if an ID or name is a zone/boundary identifier
const isZoneOrBoundaryName = (idOrName: string | number | undefined | null): boolean => {
  if (!idOrName) return false;
  const str = String(idOrName).toUpperCase();
  return (
    str.includes('ZONE-BOUNDARY') ||
    str.includes('ZONE_BOUNDARY') ||
    str.includes('BOUNDARY') ||
    str.startsWith('ZONE-') ||
    str.startsWith('ZONE_') ||
    str.includes('SECTOR-BOUNDARY') ||
    str.includes('SECTOR_BOUNDARY')
  );
};

// Convert GeoJSON feature to app Feature format
const getFirstNonEmptyString = (
  source: Record<string, any>,
  keys: string[]
): string | undefined => {
  for (const key of keys) {
    if (!(key in source)) continue;
    const value = source[key];
    if (value === null || value === undefined) continue;
    const str = String(value).trim();
    if (str.length > 0) {
      return str;
    }
  }
  return undefined;
};

const getFirstBoolean = (source: Record<string, any>, keys: string[]): boolean | undefined => {
  for (const key of keys) {
    if (!(key in source)) continue;
    const value = source[key];
    if (typeof value === 'boolean') {
      return value;
    }
    if (value === 'true' || value === 'false') {
      return value === 'true';
    }
    if (typeof value === 'number') {
      return value !== 0;
    }
  }
  return undefined;
};

const getFirstNumber = (source: Record<string, any>, keys: string[]): number | undefined => {
  for (const key of keys) {
    if (!(key in source)) continue;
    const value = Number(source[key]);
    if (Number.isFinite(value)) {
      return value;
    }
  }
  return undefined;
};

const normalizeParcelProperties = (props: Record<string, any>): Record<string, any> => {
  const normalized = { ...props };

  const parcelId =
    getFirstNonEmptyString(normalized, [
      'PCL_ID',
      'parcel_id',
      'parcelId',
      'parcel_row_id',
      'parcelRowId',
      'parcel_code',
      'parcelCode',
      'id',
      'name'
    ]) ?? undefined;

  if (parcelId) {
    normalized.parcel_id = normalized.parcel_id || parcelId;
    normalized.parcel_row_id = normalized.parcel_row_id || parcelId;
    normalized.PCL_ID = normalized.PCL_ID || parcelId;
  }

  const parcelType =
    getFirstNonEmptyString(normalized, ['parcel_type', 'parcelType', 'type']) ?? '';
  if (parcelType) {
    normalized.parcel_type = normalized.parcel_type || parcelType;
  }

  const plotArea =
    getFirstNumber(normalized, ['plot_area', 'plotArea', 'area', 'plot_size', 'plotSize']) ?? undefined;
  if (typeof plotArea === 'number') {
    normalized.plot_area = normalized.plot_area ?? plotArea;
  }

  const docketNo =
    getFirstNonEmptyString(normalized, ['docket_no', 'docketNo', 'docket_number', 'docketNumber']) ??
    undefined;
  if (docketNo) {
    normalized.docket_no = normalized.docket_no || docketNo;
  }

  const sendToQaqc = getFirstBoolean(normalized, ['send_to_qaqc', 'sendToQaqc', 'send_to_qa_qc']);
  if (typeof sendToQaqc === 'boolean') {
    normalized.send_to_qaqc = normalized.send_to_qaqc ?? sendToQaqc;
  }

  return normalized;
};

const normalizeBuildingProperties = (props: Record<string, any>): Record<string, any> => {
  const normalized = { ...props };
  const buildingId =
    getFirstNonEmptyString(normalized, [
      'BLD_ID',
      'building_id',
      'buildingId',
      'building_row_id',
      'buildingRowId',
      'id',
      'name'
    ]) ?? undefined;

  if (buildingId) {
    normalized.BLD_ID = normalized.BLD_ID || buildingId;
    normalized.building_id = normalized.building_id || buildingId;
    normalized.building_row_id = normalized.building_row_id || buildingId;
  }

  const buildingArea =
    getFirstNumber(normalized, ['building_area', 'buildingArea', 'area']) ?? undefined;
  if (typeof buildingArea === 'number') {
    normalized.building_area = normalized.building_area ?? buildingArea;
  }

  return normalized;
};

const normalizeFeatureProperties = (
  featureType: 'parcel' | 'building' | 'portion',
  props: Record<string, any>
): Record<string, any> => {
  if (!props || typeof props !== 'object') {
    return {};
  }

  if (featureType === 'parcel') {
    return normalizeParcelProperties(props);
  }

  if (featureType === 'building') {
    return normalizeBuildingProperties(props);
  }

  return { ...props };
};

const convertGeoJSONFeatureToFeature = (geoFeature: GeoJSONFeature): Feature | null => {
  try {
    // Ensure properties exists, default to empty object if not
    const rawProperties = geoFeature.properties || {};

    // Check if this is a zone/boundary feature - mark it but still display it
    const featureId = geoFeature.id ?? rawProperties.id ?? rawProperties.name;
    const featureName = rawProperties.name || rawProperties.building_name || rawProperties.parcel_id;
    const isZoneBoundary = isZoneOrBoundaryName(featureId) || isZoneOrBoundaryName(featureName);

    // Determine feature type from properties or geometry
    let featureType: Feature['type'] = 'parcel';
    const fileType = (rawProperties.fileType || '').toString().toLowerCase();

    // Check fileType first
    if (fileType.includes('boundary') || fileType.includes('ward')) {
      featureType = 'ward_boundary';
    } else if (fileType.includes('road')) {
      featureType = 'road';
    } else if (fileType.includes('sector')) {
      featureType = 'sector';
    } else if (fileType.includes('building')) {
      featureType = 'building';
    } else if (fileType.includes('parcel')) {
      featureType = 'parcel';
    } else if (rawProperties.WRD_ID || rawProperties.WRD_NO || rawProperties.WRD_NAME) {
      featureType = 'ward_boundary';
    } else if (rawProperties.rdCode || rawProperties.roadCode || rawProperties.road_id || rawProperties.RD_CODE) {
      featureType = 'road';
    } else if (rawProperties.secCode || rawProperties.sectorCode || rawProperties.sector_id || rawProperties.SEC_CODE) {
      featureType = 'sector';
    } else if (rawProperties.building_id || rawProperties.building_row_id || rawProperties.buildingId || rawProperties.BLD_ID) {
      featureType = 'building';
    } else if (rawProperties.ptin || rawProperties.assessment_form_row_id) {
      featureType = 'portion';
    } else if (rawProperties.parcel_id || rawProperties.parcel_row_id || rawProperties.parcelId || rawProperties.PCL_ID) {
      featureType = 'parcel';
    }

    const properties = featureType === 'parcel' || featureType === 'building' || featureType === 'portion'
      ? normalizeFeatureProperties(featureType as 'parcel' | 'building' | 'portion', rawProperties)
      : { ...rawProperties };

    // Extract geometry - handle both object format and direct coordinates array
    let geometry: { x: number; y: number }[] | undefined;

    // Helper function to extract coordinates from nested arrays
    const extractCoordinates = (data: any): number[][] | null => {
      if (!data) return null;

      // If it's already a 2D array of coordinates [[lng, lat], ...]
      if (Array.isArray(data) && data.length > 0) {
        const first = data[0];
        if (Array.isArray(first) && first.length === 2 && typeof first[0] === 'number') {
          return data;
        }
        // If it's a 3D array (Polygon) [[[lng, lat], ...]]
        if (Array.isArray(first) && first.length > 0) {
          const second = first[0];
          if (Array.isArray(second) && second.length === 2 && typeof second[0] === 'number') {
            return first; // Return the first ring
          }
          // If it's a 4D array (MultiPolygon) [[[[lng, lat], ...]]]
          if (Array.isArray(second) && second.length > 0) {
            const third = second[0];
          if (Array.isArray(third) && third.length === 2 && typeof third[0] === 'number') {
              return second; // Return the first polygon's first ring
            }
          }
        }
      }
      return null;
    };

    let latLngSource: number[][] | null = null;

    // Check if geometry is an object with type property
    if (geoFeature.geometry && typeof geoFeature.geometry === 'object' && 'type' in geoFeature.geometry) {
      const geom = geoFeature.geometry as any;

      if (geom.type === 'Polygon' && geom.coordinates) {
        const coords = extractCoordinates(geom.coordinates[0]);
        if (coords) {
          geometry = convertGeoJSONToPoints(coords);
          latLngSource = coords;
        }
      } else if (geom.type === 'MultiPolygon' && geom.coordinates) {
        const coords = extractCoordinates(geom.coordinates[0]?.[0]);
        if (coords) {
          geometry = convertGeoJSONToPoints(coords);
          latLngSource = coords;
        }
      } else if (geom.type === 'Point' && geom.coordinates) {
        const coords = geom.coordinates;
        if (Array.isArray(coords) && coords.length >= 2) {
          const [x, y] = coords;
          const size = 0.0001; // Small square size in degrees
          geometry = [
            { x: x - size, y: y - size },
            { x: x + size, y: y - size },
            { x: x + size, y: y + size },
            { x: x - size, y: y + size }
          ];
          latLngSource = geometry.map(point => [point.x, point.y]);
        }
      } else if (geom.type === 'LineString' && geom.coordinates) {
        const coords = extractCoordinates(geom.coordinates);
        if (coords) {
          geometry = convertGeoJSONToPoints(coords);
          latLngSource = coords;
          // Close the line if not already closed
          if (geometry.length > 0) {
            const first = geometry[0];
            const last = geometry[geometry.length - 1];
            if (first.x !== last.x || first.y !== last.y) {
              geometry.push({ ...first });
            }
          }
        }
      } else if (geom.type === 'MultiLineString' && geom.coordinates) {
        // Roads are sometimes returned as MultiLineString; convert by flattening
        // all line coordinates into a single LineString polyline for display.
        const combined: number[][] = [];
        if (Array.isArray(geom.coordinates)) {
          geom.coordinates.forEach((line: any) => {
            const coords = extractCoordinates(line);
            if (coords && coords.length > 0) {
              combined.push(...coords);
            }
          });
        }
        if (combined.length > 0) {
          geometry = convertGeoJSONToPoints(combined);
          latLngSource = combined;
        }
      }
    } else if (Array.isArray(geoFeature.geometry)) {
      // Geometry is directly coordinates (array format)
      const coords = extractCoordinates(geoFeature.geometry);
      if (coords) {
        geometry = convertGeoJSONToPoints(coords);
        latLngSource = coords;
      }
    }

    const latLngGeometry: LatLngTuple[] | undefined = latLngSource
      ? latLngSource
        .map((pair: number[]) => {
          if (!Array.isArray(pair) || pair.length < 2) return null;
          const a = pair[0];
          const b = pair[1];
          if (typeof a !== 'number' || typeof b !== 'number') return null;

          // API sometimes returns coordinates as [lng, lat] (GeoJSON standard),
          // but for some road datasets it can come as [lat, lng].
          // Auto-detect using valid latitude/longitude ranges.
          //
          // If a looks like latitude (<= 90) and b looks like longitude (> 90),
          // treat pair as [lat, lng]; otherwise default to [lng, lat].
          let lat: number;
          let lng: number;
          if (Math.abs(a) <= 90 && Math.abs(b) > 90 && Math.abs(b) <= 180) {
            lat = a;
            lng = b;
          } else {
            lng = a;
            lat = b;
          }
          
          // Check if coordinates are in UTM format (large numbers > 180)
          if (Math.abs(lng) > 180 || Math.abs(lat) > 180) {
            // Convert UTM to WGS84 for Port Blair area (UTM Zone 46N)
            // Simple approximation - for production use a proper UTM library
            const zone = 46;
            const falseEasting = 500000;
            const falseNorthing = 0; // Northern hemisphere
            
            const x = lng - falseEasting;
            const y = lat - falseNorthing;
            
            // Central meridian for zone 46
            const centralMeridian = (zone - 1) * 6 - 180 + 3;
            
            // Simplified conversion (accurate enough for display)
            const latRad = y / 6378137; // Earth radius
            const lngRad = x / (6378137 * Math.cos(latRad));
            
            lat = latRad * (180 / Math.PI);
            lng = centralMeridian + (lngRad * (180 / Math.PI));
          }
          
          // Validate converted coordinates
          if (Math.abs(lng) > 180 || Math.abs(lat) > 90) {
            return null;
          }
          
          return [lat, lng] as LatLngTuple;
        })
        .filter((pair): pair is LatLngTuple => pair !== null)
      : undefined;

    if (!geometry || geometry.length === 0) {
      return null;
    }

    // Calculate area (simplified - you may need proper area calculation)
    const calculateArea = (points: { x: number; y: number }[]): number => {
      if (points.length < 3) return 0;
      let area = 0;
      for (let i = 0; i < points.length; i++) {
        const j = (i + 1) % points.length;
        area += points[i].x * points[j].y;
        area -= points[j].x * points[i].y;
      }
      return Math.abs(area / 2);
    };

    const area = calculateArea(geometry);

    // For parcels, use backend PCL_ID/parcel_id as feature id. For buildings, use BLD_ID/building_id so API calls use real ID.
    const id =
      featureType === 'parcel' && (properties.parcel_id || properties.PCL_ID)
        ? String(properties.parcel_id || properties.PCL_ID)
        : featureType === 'building' && (properties.BLD_ID || properties.building_id || properties.building_row_id)
          ? String(properties.BLD_ID || properties.building_id || properties.building_row_id)
          : geoFeature.id !== undefined && geoFeature.id !== null
            ? String(geoFeature.id)
            : (properties.id !== undefined && properties.id !== null
              ? String(properties.id)
              : `${featureType}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`);

    // Determine status
    const status = properties.status ||
      (properties.send_to_qaqc ? 'pending_qaqc' : 'draft');

    // Create feature
    const coordinateSystem: CoordinateSystem = latLngGeometry ? 'wgs84' : 'pixel';

    // Validate parentId - don't use zone/boundary names as parent IDs
    let parentId = properties.parent_id || properties.parentId;
    if (parentId && isZoneOrBoundaryName(parentId)) {
      parentId = undefined; // Clear invalid parent ID
    }

    const feature: Feature = {
      id,
      type: featureType,
      geometry,
      latLngGeometry,
      area,
      properties: {
        ...properties,
        // Mark zone/boundary features so they can be displayed but not used as parcels
        is_zone_boundary: isZoneBoundary,
        // Ensure required fields exist
        created_at: properties.created_at || new Date().toISOString(),
        created_by: properties.created_by || 'System',
        updated_at: properties.updated_at || new Date().toISOString(),
        updated_by: properties.updated_by || 'System',
      },
      parentId,
      status: status as 'draft' | 'pending_qaqc' | 'approved' | 'rejected',
      qaqc_remarks: properties.qaqc_remarks,
      qaqc_approved_by: properties.qaqc_approved_by,
      qaqc_approved_at: properties.qaqc_approved_at,
      coordinateSystem,
    };

    return feature;
  } catch (error) {
    return null;
  }
};

const JOBS_ENDPOINT = `${API_BASE_URL}${JOBS_PATH}`;

// Job API types
export interface Job {
  jobId: string;
  blobName: string;
  originalFilename: string;
  status: string;
  singlePngUrl: string | null;
  tilesBaseUrlPattern: string;
  errorMessage: string | null;
  minZoom: number;
  maxZoom: number;
  minLat: number;
  maxLat: number;
  minLon: number;
  maxLon: number;
  createdAt: string;
  processedAt: string;
}

/**
 * Fetch jobs from the API
 * @returns Promise<Job[]> Array of jobs
 */
export const fetchJobs = async (): Promise<Job[]> => {
  try {
    const response = await fetch(JOBS_ENDPOINT, {
      method: 'GET',
      headers: {
        accept: '*/*',
        ...getAuthHeaders(),
      },
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status} - ${response.statusText}`);
    }

    const data: Job[] = await response.json();
    return Array.isArray(data) ? data : [];
  } catch (error) {
    throw error;
  }
};

/**
 * Fetch GeoJSON data from the API
 * @param wardNumbers Optional array of ward numbers to filter by (e.g., [6, 7])
 * @param type Optional feature type to filter by ('ward_boundary', 'parcel', 'sector', 'building', 'road')
 * @returns Promise<{ features: Feature[], wardNumbers: number[] }> Array of converted features and extracted ward numbers
 */
export const fetchGeoJSONData = async (
  wardNumbers?: number[],
  type?: 'ward_boundary' | 'parcel' | 'sector' | 'building' | 'road'
): Promise<{ features: Feature[]; wardNumbers: number[] }> => {
  try {
    const data: any = await fetchMapLayerRaw(wardNumbers, type);

    // Handle different response formats
    let featuresArray: any[] = [];

    // Case 1: Standard GeoJSON FeatureCollection
    if (data && data.type === 'FeatureCollection' && Array.isArray(data.features)) {
      featuresArray = data.features;
    }
    // Case 2: Direct array of features
    else if (Array.isArray(data)) {
      featuresArray = data;
    }
    // Case 3: Object with a 'data' property containing features
    else if (data && data.data && Array.isArray(data.data)) {
      featuresArray = data.data;
    }
    // Case 4: Object with a 'features' property (but not FeatureCollection type)
    else if (data && Array.isArray(data.features)) {
      featuresArray = data.features;
    }
    // Case 5: Object with a 'results' property
    else if (data && Array.isArray(data.results)) {
      featuresArray = data.results;
    }
    // Case 6: Single feature object
    else if (data && data.type === 'Feature') {
      featuresArray = [data];
    }
    else {
      // Log what we actually received
      const receivedType = Array.isArray(data) ? 'array' : typeof data;
      const receivedStructure = data && typeof data === 'object' ? JSON.stringify(data).substring(0, 200) : String(data);
      throw new Error(
        `Invalid GeoJSON format: Expected FeatureCollection, array of features, or object with features/data/results property.\n` +
        `Received: ${receivedType}\n` +
        `Structure: ${receivedStructure}${receivedStructure.length >= 200 ? '...' : ''}\n\n` +
        `Please check the API response format.`
      );
    }

    if (featuresArray.length === 0) {
      return { features: [], wardNumbers: [] };
    }

    // Extract ward numbers from raw API response BEFORE conversion
    const wardNumbersFromRaw = extractWardNumbersFromRaw(featuresArray);
    
    // Normalize incoming data to GeoJSON features if necessary
    const normalizedGeoFeatures: GeoJSONFeature[] = featuresArray
      .map((feature, index) => normalizeApiFeature(feature as RawApiFeature, index))
      .filter((feature): feature is GeoJSONFeature => feature !== null);

    // Convert all GeoJSON features to app features
    const features: Feature[] = normalizedGeoFeatures
      .map(convertGeoJSONFeatureToFeature)
      .filter((feature): feature is Feature => feature !== null);

    // Also extract from converted features (in case properties were set correctly)
    const wardNumbersFromFeatures = extractWardNumbers(features);
    
    // Combine both sources, prefer raw extraction (more reliable)
    const allWardNumbers = Array.from(new Set([...wardNumbersFromRaw, ...wardNumbersFromFeatures])).sort((a, b) => a - b);

    return { features, wardNumbers: allWardNumbers };
  } catch (error) {
    if (error instanceof Error) {
      if (error.name === 'AbortError') {
        throw new Error(
          `Request aborted.\n\n` +
          `Trying to reach: ${API_BASE_URL}/api/ward-data/*\n` +
          `Please check the backend server and network.`
        );
      }
      if (error.message.includes('Failed to fetch') || error.message.includes('NetworkError')) {
        throw new Error(
          `Connection failed: Unable to reach the server.\n\n` +
          `Trying to reach: ${API_BASE_URL}/api/ward-data/*\n` +
          `Please check:\n` +
          `1. The server is running at ${API_BASE_URL}\n` +
          `2. The server address is correct\n` +
          `3. CORS is configured on the server\n` +
          `4. Your network connection`
        );
      }
      throw error;
    }
    throw new Error('Unknown error occurred while fetching GeoJSON data');
  }
};

/**
 * Extract ward number from a raw value (string or number)
 */
const parseWardNumber = (raw: string | number | undefined | null): number | null => {
  if (!raw) return null;
  
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? raw : null;
  }
  
  if (typeof raw === 'string') {
    const match = raw.match(/\d+/);
    if (match) {
      const num = parseInt(match[0], 10);
      return !isNaN(num) ? num : null;
    }
  }
  
  return null;
};

/**
 * Extract unique ward numbers from raw API features (before conversion)
 * @param rawFeatures Array of raw API feature objects
 * @returns Array of unique ward numbers (as numbers, e.g. [6] for "Ward 06")
 */
const extractWardNumbersFromRaw = (rawFeatures: any[]): number[] => {
  const wardSet = new Set<number>();
  
  rawFeatures.forEach((rawFeature) => {
    if (!rawFeature || typeof rawFeature !== 'object') return;
    
    // Check top-level wardNumber (from API response)
    const topLevelWard = parseWardNumber(rawFeature.wardNumber);
    if (topLevelWard !== null) {
      wardSet.add(topLevelWard);
    }
    
    // Check properties.wardNumber, properties.ward, properties.Ward
    if (rawFeature.properties && typeof rawFeature.properties === 'object') {
      const propsWard = parseWardNumber(
        rawFeature.properties.wardNumber ||
        rawFeature.properties.ward ||
        rawFeature.properties.Ward
      );
      if (propsWard !== null) {
        wardSet.add(propsWard);
      }
    }
  });
  
  return Array.from(wardSet).sort((a, b) => a - b);
};

/**
 * Extract unique ward numbers from converted Feature objects
 * @param features Array of features
 * @returns Array of unique ward numbers (as numbers, e.g. [6] for "Ward 06")
 */
export const extractWardNumbers = (features: Feature[]): number[] => {
  const wardSet = new Set<number>();
  
  features.forEach((feature) => {
    const raw =
      feature.properties?.wardNumber ||
      feature.properties?.ward ||
      feature.properties?.Ward;

    const wardNum = parseWardNumber(raw);
    if (wardNum !== null) {
      wardSet.add(wardNum);
    }
  });
  
  return Array.from(wardSet).sort((a, b) => a - b);
};

/**
 * Fetch GeoJSON data with error handling and retry logic
 * @param retries Number of retry attempts (default: 2)
 * @param wardNumbers Optional array of ward numbers to filter by (e.g., [6, 7])
 * @param type Optional feature type to filter by ('ward_boundary', 'parcel', 'sector', 'building', 'road')
 * @returns Promise<{ features: Feature[], wardNumbers: number[] }> Array of converted features and ward numbers
 */
export const fetchGeoJSONDataWithRetry = async (
  retries: number = 2,
  wardNumbers?: number[],
  type?: 'ward_boundary' | 'parcel' | 'sector' | 'building' | 'road'
): Promise<{ features: Feature[]; wardNumbers: number[] }> => {
  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      return await fetchGeoJSONData(wardNumbers, type);
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));

      // Don't retry on timeout or connection errors - they're likely network/server issues
      if (lastError.message.includes('timeout') || lastError.message.includes('Connection failed')) {
        throw lastError;
      }

      if (attempt < retries) {
        // Wait before retrying (exponential backoff)
        const waitTime = 1000 * attempt;
        await new Promise(resolve => setTimeout(resolve, waitTime));
      }
    }
  }

  throw lastError || new Error('Failed to fetch GeoJSON data after retries');
};

export type WardLayerType = 'ward_boundary' | 'parcel' | 'sector' | 'building' | 'road';

export interface TileMetadata {
  jobId: string;
  minZoom: number;
  maxZoom: number;
  tileCount: number;
}

class ApiService {
  async getJobs(): Promise<Job[]> {
    return fetchJobs();
  }

  async getWardGeoJson(wardNumbers: string[], type: string): Promise<any> {
    const wardNums = wardNumbers.map(w => {
      const match = w.match(/\d+/);
      return match ? parseInt(match[0], 10) : parseInt(w, 10);
    }).filter(n => !isNaN(n));

    const typeMap: Record<string, 'ward_boundary' | 'parcel' | 'sector' | 'building' | 'road'> = {
      'ward_boundary': 'ward_boundary',
      'parcel': 'parcel',
      'sector': 'sector',
      'building': 'building',
      'road': 'road',
    };

    const mappedType = typeMap[type] as 'ward_boundary' | 'parcel' | 'sector' | 'building' | 'road' || 'ward_boundary';

    try {
      const features = await fetchWardFeatures(wardNums, mappedType);
      
      const groupedByWard: Record<string, any> = {};
      
      features.forEach(feature => {
        const wardNum = feature.properties?.wardNumber || 
                       feature.properties?.ward || 
                       feature.properties?.Ward;
        
        const wardKey = wardNum ? String(wardNum) : 'unknown';
        
        if (!groupedByWard[wardKey]) {
          groupedByWard[wardKey] = {
            type: 'FeatureCollection',
            features: []
          };
        }
        
        groupedByWard[wardKey].features.push({
          type: 'Feature',
          geometry: feature.latLngGeometry ? {
            type: 'Polygon',
            coordinates: [feature.latLngGeometry.map(([lat, lng]) => [lng, lat])]
          } : feature.geometry,
          properties: feature.properties
        });
      });

      const result = Object.entries(groupedByWard).map(([wardNum, collection]) => ({
        wardNumber: wardNum,
        name: `Ward ${wardNum}`,
        geoJsonData: JSON.stringify(collection)
      }));

      return {
        success: true,
        data: result
      };
    } catch (error) {
      return {
        success: false,
        data: null
      };
    }
  }

  async getTileMetadata(jobId: string): Promise<TileMetadata> {
    const response = await fetch(`${API_BASE_URL}/api/jobs/${jobId}/metadata`, {
      headers: getAuthHeaders()
    });
    return response.json();
  }
}

export const apiService = new ApiService();
export { API_BASE_URL };

/**
 * Fetch ALL ward features (boundary, parcel, sector, building, road) in ONE API call.
 * Call with wardNumbers only - no type parameter. API returns all types in one response.
 * @param wardNumbers Array of ward numbers (e.g., [6, 7] -> ["Ward 06", "Ward 07"])
 * @returns Promise<Feature[]> Array of converted features for all types
 */
export const fetchWardFeaturesAllTypes = async (wardNumbers: number[]): Promise<Feature[]> => {
  return processWardFeaturesApiResponse(wardNumbers, undefined);
};

/**
 * Fetch ward features by ward numbers and selected layer types.
 * Makes one API call per type (e.g. ?wardNumbers=Ward+06&type=ward_boundary, ?type=parcel, etc.)
 * and merges results. Uses visible types from layer checkboxes.
 */
export const fetchWardFeaturesByTypes = async (
  wardNumbers: number[],
  types: WardLayerType[]
): Promise<Feature[]> => {
  if (types.length === 0) {
    return fetchWardFeaturesAllTypes(wardNumbers);
  }
  const results = await Promise.all(
    types.map(type => processWardFeaturesApiResponse(wardNumbers, type))
  );
  const seen = new Set<string>();
  const merged: Feature[] = [];
  for (const features of results) {
    for (const f of features) {
      if (f.id && !seen.has(f.id)) {
        seen.add(f.id);
        merged.push(f);
      } else if (!f.id) {
        merged.push(f);
      }
    }
  }
  return merged;
};

/**
 * Fetch ward features by ward numbers and a single type.
 */
export const fetchWardFeatures = async (
  wardNumbers: number[],
  type: 'ward_boundary' | 'parcel' | 'sector' | 'building' | 'road'
): Promise<Feature[]> => {
  return processWardFeaturesApiResponse(wardNumbers, type);
};

/**
 * Internal: call API and process response (geoJsonData flattening, conversion)
 */
async function processWardFeaturesApiResponse(
  wardNumbers: number[],
  type: 'ward_boundary' | 'parcel' | 'sector' | 'building' | 'road' | undefined
): Promise<Feature[]> {
  try {
    const data: any = await fetchMapLayerRaw(wardNumbers, type);

    // Handle the response format: { success: true, message: string, data: [...] }
    let featuresArray: any[] = [];
    
    if (data && data.success && Array.isArray(data.data)) {
      featuresArray = data.data;
    } else if (Array.isArray(data)) {
      featuresArray = data;
    } else if (data && Array.isArray(data.features)) {
      featuresArray = data.features;
    } else {
      return [];
    }

    // Process features - parse stringified GeoJSON safely and flatten FeatureCollections
    const flattened: any[] = [];

    const safeParseGeoJson = (raw: unknown): any | null => {
      if (typeof raw !== 'string') return null;
      try {
        return JSON.parse(raw);
      } catch {
        return null;
      }
    };

    featuresArray.forEach((item: any, itemIndex: number) => {
      // Helper to push a single GeoJSON Feature with merged properties
      const pushFeature = (featureLike: any, idx: number) => {
        if (!featureLike) return;
        const baseProps = featureLike.properties || {};

        flattened.push({
          type: 'Feature',
          geometry: featureLike.geometry ?? featureLike.geometry?.geometry,
          properties: {
            ...baseProps,
            // Preserve ward + file metadata from wrapper item
            // Important: when caller requests a specific `type` (e.g. "road"),
            // backend may return features with missing/incorrect fileType.
            // Force `fileType` to the requested type so UI styling & filtering work reliably.
            fileType: (type ?? item.fileType ?? baseProps.fileType) || '',
            wardNumber:
              item.wardNumber ||
              baseProps.wardNumber ||
              baseProps.WARD_ID ||
              baseProps.ward ||
              baseProps.Ward,
            sourceId: item.id,
            sourceName: item.name,
          },
          // Prefer BLD_ID / PCL_ID from GeoJSON properties so building/parcel API calls use real IDs
          id:
            baseProps.BLD_ID ||
            baseProps.PCL_ID ||
            featureLike.id ||
            baseProps.id ||
            `${item.id || 'item'}-${idx}-${itemIndex}`,
        });
      };

      // 1) Prefer fullGeoJson if present (stringified Feature or FeatureCollection)
      if (item.fullGeoJson && typeof item.fullGeoJson === 'string') {
        const parsedFull = safeParseGeoJson(item.fullGeoJson);
        if (parsedFull && parsedFull.type === 'FeatureCollection' && Array.isArray(parsedFull.features)) {
          parsedFull.features.forEach((f: any, idx: number) => pushFeature(f, idx));
          return;
        }
        if (parsedFull && parsedFull.type === 'Feature' && parsedFull.geometry) {
          pushFeature(parsedFull, 0);
          return;
        }
      }

      // 2) Fallback to geometry string/object payload from API row
      if (item.geometry) {
        const parsedGeometry =
          typeof item.geometry === 'string'
            ? safeParseGeoJson(item.geometry)
            : item.geometry;

        if (parsedGeometry && typeof parsedGeometry === 'object' && parsedGeometry.coordinates) {
          pushFeature(
            {
              type: 'Feature',
              geometry: parsedGeometry,
              properties: item.properties || {},
              id: item.id,
            },
            0
          );
          return;
        }
      }

      // 3) Legacy support: geoJsonData string
      if (item.geoJsonData && typeof item.geoJsonData === 'string') {
        try {
          const parsed = JSON.parse(item.geoJsonData);

          // Case 1: Full FeatureCollection in geoJsonData
          if (parsed && parsed.type === 'FeatureCollection' && Array.isArray(parsed.features)) {
            parsed.features.forEach((f: any, idx: number) => pushFeature(f, idx));
            return;
          }

          // Case 2: Single Feature in geoJsonData
          if (parsed && parsed.type === 'Feature' && parsed.geometry) {
            pushFeature(parsed, 0);
            return;
          }

          // Fallback: if parsed is not standard GeoJSON, keep original item
          pushFeature(item, 0);
          return;
        } catch {
          // If parsing fails, keep original item
          pushFeature(item, 0);
          return;
        }
      }

      // No geoJsonData string – treat item itself as a feature-like object
      pushFeature(item, 0);
    });

    featuresArray = flattened;

    if (featuresArray.length === 0) {
      return [];
    }

    // Normalize and convert features
    const normalizedGeoFeatures: GeoJSONFeature[] = featuresArray
      .map((feature, index) => normalizeApiFeature(feature as RawApiFeature, index))
      .filter((feature): feature is GeoJSONFeature => feature !== null);

    const features: Feature[] = normalizedGeoFeatures
      .map(convertGeoJSONFeatureToFeature)
      .filter((feature): feature is Feature => feature !== null);

    return features;
  } catch (error) {
    if (error instanceof Error) {
      throw error;
    }
    throw new Error('Unknown error occurred while fetching ward features');
  }
};
