import { Feature, LatLngTuple, CoordinateSystem } from '../components/types';
import { API_BASE_URL, getAuthHeaders } from "../constants/api";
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
  status?: string;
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
        name: rawFeature.properties?.name || rawFeature.name || `Feature-${index + 1}`
      },
      id: rawFeature.id
    };
  }

  const baseProperties = (rawFeature.properties && typeof rawFeature.properties === 'object')
    ? rawFeature.properties
    : {};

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
      name: rawFeature.name || baseProperties.name || `Feature-${index + 1}`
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
      'building_id',
      'buildingId',
      'building_row_id',
      'buildingRowId',
      'id',
      'name'
    ]) ?? undefined;

  if (buildingId) {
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
    let featureType: 'parcel' | 'building' | 'portion' = 'parcel';

    if (rawProperties.building_id || rawProperties.building_row_id || rawProperties.buildingId) {
      featureType = 'building';
    } else if (rawProperties.ptin || rawProperties.assessment_form_row_id) {
      featureType = 'portion';
    } else if (rawProperties.parcel_id || rawProperties.parcel_row_id || rawProperties.parcelId) {
      featureType = 'parcel';
    }

    const properties = normalizeFeatureProperties(featureType, rawProperties);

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
              return second[0]; // Return the first polygon's first ring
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
          const [lng, lat] = pair;
          if (typeof lat !== 'number' || typeof lng !== 'number') return null;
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

    // Generate ID if not present (handle both string and number IDs)
    const id = geoFeature.id !== undefined && geoFeature.id !== null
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

const GEOJSON_ENDPOINT = `${API_BASE_URL}/api/geojson`;
const JOBS_ENDPOINT = `${API_BASE_URL}/api/jobs`;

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
 * Fetch GeoJSON data from the API with timeout
 * @param timeoutMs Timeout in milliseconds (default: 30000 - 30 seconds)
 * @returns Promise<Feature[]> Array of converted features
 */
export const fetchGeoJSONData = async (timeoutMs: number = 30000): Promise<Feature[]> => {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    // Construct the full API URL
    const apiUrl = GEOJSON_ENDPOINT;

    const response = await fetch(apiUrl, {
      method: 'GET',
      headers: {
        accept: '*/*',
        ...getAuthHeaders(),
      },
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status} - ${response.statusText}`);
    }

    const data: any = await response.json();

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
      return [];
    }

    // Normalize incoming data to GeoJSON features if necessary
    const normalizedGeoFeatures: GeoJSONFeature[] = featuresArray
      .map((feature, index) => normalizeApiFeature(feature as RawApiFeature, index))
      .filter((feature): feature is GeoJSONFeature => feature !== null);

    // Convert all GeoJSON features to app features
    const features: Feature[] = normalizedGeoFeatures
      .map(convertGeoJSONFeatureToFeature)
      .filter((feature): feature is Feature => feature !== null);

    return features;
  } catch (error) {
    clearTimeout(timeoutId);

    if (error instanceof Error) {
      if (error.name === 'AbortError') {
        throw new Error(
          `Request timeout: The server did not respond within ${timeoutMs / 1000} seconds.\n\n` +
          `Trying to reach: ${GEOJSON_ENDPOINT}\n` +
          `Please check:\n` +
          `1. The backend server is running at ${API_BASE_URL}\n` +
          `2. The server is accessible from your network\n` +
          `3. The API endpoint /api/geojson exists on the server\n` +
          `4. Try accessing ${GEOJSON_ENDPOINT} directly in your browser`
        );
      }
      if (error.message.includes('Failed to fetch') || error.message.includes('NetworkError')) {
        throw new Error(
          `Connection failed: Unable to reach the server.\n\n` +
          `Trying to reach: ${GEOJSON_ENDPOINT}\n` +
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
 * Fetch GeoJSON data with error handling and retry logic
 * @param retries Number of retry attempts (default: 2)
 * @param timeoutMs Timeout per request in milliseconds (default: 30000 - 30 seconds)
 * @returns Promise<Feature[]> Array of converted features
 */
export const fetchGeoJSONDataWithRetry = async (retries: number = 2, timeoutMs: number = 30000): Promise<Feature[]> => {
  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      return await fetchGeoJSONData(timeoutMs);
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
