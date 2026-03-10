/**
 * GeoServer WMS configuration for Satellite (TIFF) basemap.
 * Set VITE_GEOSERVER_WMS_URL and VITE_GEOSERVER_WMS_LAYERS in .env for your GeoServer.
 * Bounds are [south, west], [north, east] in lat/lng (EPSG:4326); map uses EPSG:3857.
 */
const env = typeof import.meta !== 'undefined' ? (import.meta as { env?: Record<string, string> }).env : undefined;
export const GEOSERVER_WMS_URL = env?.VITE_GEOSERVER_WMS_URL ?? 'http://localhost:8080/geoserver/wms';
export const GEOSERVER_WMS_LAYERS = env?.VITE_GEOSERVER_WMS_LAYERS ?? 'cite:portblair_tiff';

/** Geographic extent of the satellite WMS layer [SW, NE] so map can fitBounds and fill viewport. */
export const GEOSERVER_WMS_BOUNDS: [[number, number], [number, number]] = [
  [11.48, 92.62], // SW lat, lng
  [11.88, 92.88], // NE lat, lng
];
