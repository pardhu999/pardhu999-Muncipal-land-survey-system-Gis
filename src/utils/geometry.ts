/**
 * GeoJSON Polygon geometry types and utilities.
 * See: https://datatracker.ietf.org/doc/html/rfc7946#section-3.1.6
 *
 * @example Usage in a React component before POST request
 * ```tsx
 * const latLngs = feature.latLngGeometry; // [lat, lng][] from map
 * const lngLatPositions = latLngs.map(([latVal, lngVal]) => [lngVal, latVal]);
 * const geometry = formatPolygonGeometry(lngLatPositions);
 * const payload = { tpltAr: 43790, latitude: "11.66", longitude: "92.72", geometry, ... };
 * const response = await createParcel(payload);
 * ```
 */

/** A single [longitude, latitude] pair (GeoJSON order) */
export type LngLat = [number, number];

/** Ring = array of [lng, lat] positions */
export type Ring = LngLat[];

/** GeoJSON Polygon: coordinates is array of rings; first ring = exterior, must be closed */
export interface GeoJSONPolygon {
  type: 'Polygon';
  coordinates: number[][][]; // [ exteriorRing, ...holeRings ]
}

/** Input coordinate: number or string (will be normalized to number) */
export type CoordinateInput = number | string;

/** Input position: [lng, lat] or [lng, lat] with string/number values */
export type PositionInput = [CoordinateInput, CoordinateInput];

/**
 * Normalizes a single coordinate value to a number.
 * @throws Error if value cannot be parsed to a finite number
 */
function toNumber(value: CoordinateInput): number {
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      throw new Error(`Invalid coordinate: ${value} is not a finite number`);
    }
    return value;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (trimmed === '') {
      throw new Error('Invalid coordinate: empty string');
    }
    const num = Number(trimmed);
    if (!Number.isFinite(num)) {
      throw new Error(`Invalid coordinate: "${value}" could not be parsed as number`);
    }
    return num;
  }
  throw new Error(`Invalid coordinate type: ${typeof value}`);
}

/**
 * Checks if the ring is closed (first point equals last point within tolerance).
 */
function isRingClosed(ring: LngLat[], tolerance = 1e-10): boolean {
  if (ring.length < 2) return true;
  const [first, last] = [ring[0], ring[ring.length - 1]];
  return (
    Math.abs(first[0] - last[0]) < tolerance &&
    Math.abs(first[1] - last[1]) < tolerance
  );
}

/**
 * Formats a flat array of [lng, lat] positions into a proper GeoJSON Polygon.
 *
 * - Wraps coordinates in the required double-array format (one exterior ring).
 * - Closes the polygon by appending the first coordinate at the end if not already closed.
 * - Converts string lat/lng values to numbers.
 * - Does not mutate the input array.
 *
 * @param coordinates - Array of [lng, lat] (or [lng, lat] with string/number values)
 * @returns GeoJSON Polygon object
 * @throws Error if coordinates are invalid (e.g. fewer than 4 positions, invalid numbers)
 */
export function formatPolygonGeometry(coordinates: PositionInput[]): GeoJSONPolygon {
  if (!Array.isArray(coordinates)) {
    throw new Error('coordinates must be an array');
  }
  if (coordinates.length < 4) {
    throw new Error(
      `Polygon must have at least 4 positions (got ${coordinates.length}). ` +
        'First and last must be equal for a closed ring.'
    );
  }

  const ring: LngLat[] = coordinates.map((pos, index) => {
    if (!Array.isArray(pos) || pos.length < 2) {
      throw new Error(`Position at index ${index} must be [lng, lat]`);
    }
    const lng = toNumber(pos[0]);
    const lat = toNumber(pos[1]);
    return [lng, lat];
  });

  const closedRing: LngLat[] = isRingClosed(ring)
    ? [...ring]
    : [...ring, [ring[0][0], ring[0][1]]];

  return {
    type: 'Polygon',
    coordinates: [closedRing],
  };
}

/** [lat, lng] as from map */
export type LatLngTuple = [number, number];

/**
 * Ray-casting: is point [lat, lng] inside polygon (array of [lat, lng])?
 */
export function isPointInPolygonLatLng(
  point: LatLngTuple,
  polygon: LatLngTuple[]
): boolean {
  if (!polygon || polygon.length < 3) return false;
  const [lat, lng] = point;
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [latI, lngI] = polygon[i];
    const [latJ, lngJ] = polygon[j];
    const intersect =
      latI > lat !== latJ > lat &&
      lng < ((lngJ - lngI) * (lat - latI)) / (latJ - latI) + lngI;
    if (intersect) inside = !inside;
  }
  return inside;
}
