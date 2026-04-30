import React, { useRef, useEffect, useState, useMemo, forwardRef, useImperativeHandle } from 'react';
import { Feature, Point, DrawMode, Layer, LatLngTuple } from '../types';
import L from 'leaflet';
import { GEOSERVER_WMS_URL, GEOSERVER_WMS_LAYERS, GEOSERVER_WMS_BOUNDS } from '../../constants/geoserver';

export interface MapCanvasRef {
  zoomIn: () => void;
  zoomOut: () => void;
  invalidateSize: () => void;
  flyToLatLng?: (latLng: [number, number], zoom?: number) => void;
  fitToFeatures?: (features: Feature[]) => void;
  latLngToContainerPixel?: (latLng: [number, number]) => { x: number; y: number } | null;
}

interface MapCanvasProps {
  features: Feature[];
  layers: Layer[];
  drawMode: DrawMode;
  selectedFeature: Feature | null;
  /** When set (e.g. from QA/QC "Edit in Map View"), map will zoom to this feature. When user clicks on map, this is null so zoom is not changed. */
  selectedFeatureId?: string | null;
  baseMap: 'osm' | 'satellite' | 'streets';
  tileLayerUrl: string | null;
  /** Server's max zoom for TIFF tiles; used as maxNativeZoom so zooming in further scales tiles instead of going grey */
  tileLayerMaxZoom?: number | null;
  onFeatureCreated: (feature: Feature) => void;
  onFeatureClick: (feature: Feature) => void;
  onFeatureUpdate?: (feature: Feature) => void;
  /** Drawn assign areas (border polygons) to show on map */
  assignAreas?: { id: string; latLngGeometry: LatLngTuple[] }[];
  /** Called when user completes drawing an assign area (double-click with 3+ points) */
  onAreaAssignComplete?: (latLngGeometry: LatLngTuple[]) => void;
  /** Called when user clicks an existing assign area polygon */
  onAssignAreaClick?: (assignId: string) => void;
  /** When true, suppress parcel/building hover/selection highlight (used when assign-area toolbar is active). */
  disableFeatureHighlight?: boolean;
  /** User status locations to plot as point markers */
  userStatusLocations?: Array<{
    userId: number;
    fullName: string;
    role: string;
    status: 'ONLINE' | 'OFFLINE';
    latitude: number | null;
    longitude: number | null;
    locationUpdatedAt: string | null;
  }>;
  /** Single-click on user status marker — show details panel */
  onUserStatusClick?: (userId: number) => void;
  /** Double-click on user status marker — dismiss details panel */
  onUserStatusDoubleClick?: (userId: number) => void;
  /** Called when a special point feature is clicked. */
  onSpecialPointClick?: (featureId: string, latLng: [number, number]) => void;
  /** Called when a special line feature is clicked. */
  onSpecialLineClick?: (featureId: string, latLng: [number, number]) => void;
  /** Called when a special polygon feature is clicked. */
  onSpecialPolygonClick?: (featureId: string, latLng: [number, number]) => void;
  /** Called when map viewport changes (pan/zoom/resize) to reposition anchored overlays. */
  onMapViewportChange?: () => void;
}

const MapCanvas = forwardRef<MapCanvasRef, MapCanvasProps>(function MapCanvas({
  features,
  layers,
  drawMode,
  selectedFeature,
  selectedFeatureId = null,
  baseMap,
  tileLayerUrl,
  tileLayerMaxZoom = null,
  onFeatureCreated,
  onFeatureClick,
  onFeatureUpdate,
  assignAreas = [],
  onAreaAssignComplete,
  onAssignAreaClick,
  disableFeatureHighlight = false,
  userStatusLocations = [],
  onUserStatusClick,
  onUserStatusDoubleClick,
  onSpecialPointClick,
  onSpecialLineClick,
  onSpecialPolygonClick,
  onMapViewportChange,
}, ref) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const onFeatureClickRef = useRef<MapCanvasProps['onFeatureClick']>(onFeatureClick);
  const featuresRef = useRef<Feature[]>(features);
  const [drawingPoints, setDrawingPoints] = useState<Point[]>([]);
  const [hoveredFeature, setHoveredFeature] = useState<Feature | null>(null);
  const [leafletHoveredFeatureId, setLeafletHoveredFeatureId] = useState<string | null>(null);
  const [geoJsonStyleVersion, setGeoJsonStyleVersion] = useState(0);
  const [viewOffset, setViewOffset] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [lastPanPoint, setLastPanPoint] = useState<Point | null>(null);

  // Edit mode state
  const [editingVertex, setEditingVertex] = useState<number | null>(null);
  const [hoveredVertex, setHoveredVertex] = useState<number | null>(null);
  const [isConstraintViolated, setIsConstraintViolated] = useState(false);
  const [isMapReady, setIsMapReady] = useState(false);
  const [mapTransformVersion, setMapTransformVersion] = useState(0);
  const [zoomLevel, setZoomLevel] = useState(0);
  const lastAutoFitKeyRef = useRef<string>('');
  const hasFittedWardBoundsRef = useRef(false);
  /** Once true, we never auto-fit again so user pan/zoom is not reset when features update (e.g. portions merged). */
  const initialFitDoneRef = useRef(false);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const baseLayerRef = useRef<L.TileLayer | null>(null);
  const tiffNativeZoomRef = useRef<number | null>(null);
  const geoJsonLayersRef = useRef<Map<string, L.GeoJSON>>(new Map());
  const userStatusLayerRef = useRef<L.LayerGroup | null>(null);
  const onUserStatusClickRef = useRef<MapCanvasProps['onUserStatusClick']>(onUserStatusClick);
  const onUserStatusDoubleClickRef = useRef<MapCanvasProps['onUserStatusDoubleClick']>(onUserStatusDoubleClick);
  const onSpecialPointClickRef = useRef<MapCanvasProps['onSpecialPointClick']>(onSpecialPointClick);
  const onSpecialLineClickRef = useRef<MapCanvasProps['onSpecialLineClick']>(onSpecialLineClick);
  const onSpecialPolygonClickRef = useRef<MapCanvasProps['onSpecialPolygonClick']>(onSpecialPolygonClick);
  const onMapViewportChangeRef = useRef<MapCanvasProps['onMapViewportChange']>(onMapViewportChange);
  const userStatusClickTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const userStatusPendingUserIdRef = useRef<number | null>(null);
  const TIFF_OVERLAY_OPACITY = 1;
  const TRANSPARENT_TILE =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

  // Keep latest callback without forcing Leaflet layer rebuilds.
  useEffect(() => {
    onFeatureClickRef.current = onFeatureClick;
  }, [onFeatureClick]);

  useEffect(() => {
    onUserStatusClickRef.current = onUserStatusClick;
    onUserStatusDoubleClickRef.current = onUserStatusDoubleClick;
  }, [onUserStatusClick, onUserStatusDoubleClick]);

  useEffect(() => {
    onSpecialPointClickRef.current = onSpecialPointClick;
    onSpecialLineClickRef.current = onSpecialLineClick;
    onSpecialPolygonClickRef.current = onSpecialPolygonClick;
  }, [onSpecialPointClick, onSpecialLineClick, onSpecialPolygonClick]);

  useEffect(() => {
    onMapViewportChangeRef.current = onMapViewportChange;
  }, [onMapViewportChange]);

  useEffect(() => {
    featuresRef.current = features;
  }, [features]);

  const geoJsonDataKey = useMemo(() => {
    return features
      .map((f) => {
        const fileType = (f.properties?.fileType || f.type || '').toString().toLowerCase();
        const latLngLen = f.latLngGeometry?.length ?? 0;
        return `${String(f.id)}:${String(f.type)}:${fileType}:${latLngLen}`;
      })
      .join('|');
  }, [features]);
  const isLikelyNoDataGreen = (r: number, g: number, b: number): boolean => {
    const isGreenDominant = g > r + 15 && g > b + 10;
    const inRange = g >= 130 && g <= 255 && r <= 190 && b <= 190;
    return isGreenDominant && inRange;
  };

  const scrubNoDataGreen = (img: HTMLImageElement): void => {
    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;
    if (!width || !height) return;

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    try {
      ctx.drawImage(img, 0, 0, width, height);
      const imageData = ctx.getImageData(0, 0, width, height);
      const data = imageData.data;
      let changed = false;

      for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        if (isLikelyNoDataGreen(r, g, b)) {
          data[i + 3] = 0;
          changed = true;
        }
      }

      if (!changed) return;
      ctx.putImageData(imageData, 0, 0);
      img.src = canvas.toDataURL('image/png');
    } catch {
      // Ignore tainted canvas/cors errors and keep default tile behavior.
    }
  };

  const convertPointsToLatLng = (points: Point[]): LatLngTuple[] | null => {
    if (!mapRef.current) return null;

    return points.map(point => {
      const containerPoint = L.point(point.x + viewOffset.x, point.y + viewOffset.y);
      const latLng = mapRef.current!.containerPointToLatLng(containerPoint);
      return [latLng.lat, latLng.lng] as LatLngTuple;
    });
  };

  /** Centroid of a polygon (lat/lng) for parcel form latitude/longitude fields */
  const getLatLngCentroid = (latLngs: LatLngTuple[]): { lat: number; lng: number } | null => {
    if (!latLngs || latLngs.length === 0) return null;
    const sumLat = latLngs.reduce((s, [lat]) => s + lat, 0);
    const sumLng = latLngs.reduce((s, [, lng]) => s + lng, 0);
    return { lat: sumLat / latLngs.length, lng: sumLng / latLngs.length };
  };

  // Helper function to check if a feature is a zone/boundary (should not be used as parcel)
  const isZoneOrBoundaryFeature = (feature: Feature | null | undefined): boolean => {
    if (!feature) return false;
    // Check the is_zone_boundary property first (set by API conversion)
    if (feature.properties?.is_zone_boundary === true) return true;
    // Fallback to checking ID/name patterns
    const idOrName = feature.id || feature.properties?.name || feature.properties?.parcel_id || feature.properties?.building_id || '';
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

  const getNormalizedParcelCode = (parcel: Feature | null | undefined): string => {
    if (!parcel) return 'PARCEL';

    const rawValue =
      parcel.properties?.parcel_id ||
      parcel.properties?.parcel_row_id ||
      parcel.properties?.name ||
      parcel.id ||
      '';

    const normalized = rawValue.toString().trim();
    const slug = normalized
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

    if (slug.length > 0) {
      return slug;
    }

    return `PARCEL-${parcel.id || 'UNKNOWN'}`;
  };

  const projectedGeometries = useMemo(() => {
    const geometryMap = new Map<string, Point[]>();
    const mapInstance = mapRef.current;

    features.forEach(feature => {
      if (feature.coordinateSystem === 'wgs84') {
        if (
          feature.latLngGeometry &&
          feature.latLngGeometry.length > 0 &&
          mapInstance &&
          isMapReady
        ) {
          const projected = feature.latLngGeometry
            .filter(([lat, lng]) => lat != null && lng != null && isFinite(lat) && isFinite(lng))
            .map(([lat, lng]) => {
            const containerPoint = mapInstance.latLngToContainerPoint([lat, lng]);
            return {
              x: containerPoint.x - viewOffset.x,
              y: containerPoint.y - viewOffset.y
            };
          });

          if (projected.length > 0) {
            geometryMap.set(feature.id, projected);
          }
        }
        return;
      }

      if (feature.geometry && feature.geometry.length > 0) {
        geometryMap.set(feature.id, feature.geometry);
      }
    });

    return geometryMap;
  }, [features, viewOffset, isMapReady, mapTransformVersion]);

  const projectedAssignAreas = useMemo(() => {
    const result: { id: string; geometry: Point[] }[] = [];
    if (!mapRef.current || !isMapReady) return result;
    assignAreas.forEach(area => {
      if (area.latLngGeometry && area.latLngGeometry.length >= 3) {
        const projected = area.latLngGeometry.map(([lat, lng]) => {
          const containerPoint = mapRef.current!.latLngToContainerPoint([lat, lng]);
          return { x: containerPoint.x - viewOffset.x, y: containerPoint.y - viewOffset.y };
        });
        result.push({ id: area.id, geometry: projected });
      }
    });
    return result;
  }, [assignAreas, viewOffset, isMapReady, mapTransformVersion]);

  const selectedFeatureGeometry = selectedFeature ? projectedGeometries.get(selectedFeature.id) ?? null : null;

  // Auto-fit all WGS84 features when map is ready (initial load).
  // When a specific feature is selected (e.g. from QA/QC "Edit in Map View"),
  // a separate effect below will zoom just to that feature instead.
  useEffect(() => {
    if (!isMapReady || !mapRef.current) return;

    // If a specific feature is selected with geometry, let the per-feature
    // effect handle centering/zoom instead of fitting to all features.
    if (selectedFeature && selectedFeature.latLngGeometry && selectedFeature.latLngGeometry.length > 0) {
      return;
    }

    const isSpecialFeature = (feature: Feature): boolean => {
      const fileType = (feature.properties?.fileType || feature.type || '').toString().toLowerCase();
      return (
        String(feature.type).startsWith('special_') ||
        fileType.includes('special_point') ||
        fileType.includes('special_line') ||
        fileType.includes('special_polygon')
      );
    };

    const wgsFeatures = features.filter(
      feature =>
        feature.coordinateSystem === 'wgs84' &&
        feature.latLngGeometry &&
        feature.latLngGeometry.length > 0 &&
        !isSpecialFeature(feature)
    );

    if (wgsFeatures.length === 0) {
      if (lastAutoFitKeyRef.current) {
        lastAutoFitKeyRef.current = '';
      }
      return;
    }

    let minLat = Infinity;
    let maxLat = -Infinity;
    let minLng = Infinity;
    let maxLng = -Infinity;

    wgsFeatures.forEach(feature => {
      feature.latLngGeometry?.forEach(([lat, lng]) => {
        if (lat < minLat) minLat = lat;
        if (lat > maxLat) maxLat = lat;
        if (lng < minLng) minLng = lng;
        if (lng > maxLng) maxLng = lng;
      });
    });

    const mapInstance = mapRef.current;

    if (!isFinite(minLat) || !isFinite(maxLat) || !isFinite(minLng) || !isFinite(maxLng)) {
      return;
    }

    const boundsKey = `${minLat.toFixed(6)}:${minLng.toFixed(6)}:${maxLat.toFixed(6)}:${maxLng.toFixed(6)}`;

    // Constrain map panning/zooming to the project area (always update when features change).
    const projectBounds = L.latLngBounds(
      [minLat, minLng],
      [maxLat, maxLng]
    ).pad(0.1);
    mapInstance.setMaxBounds(projectBounds);

    // Only fit view on first load. Do NOT fit again when features update (e.g. portions merged),
    // so the map does not jump back after the user has panned/zoomed.
    if (initialFitDoneRef.current) {
      return;
    }
    if (boundsKey === lastAutoFitKeyRef.current) {
      return;
    }
    lastAutoFitKeyRef.current = boundsKey;
    initialFitDoneRef.current = true;

    if (minLat === maxLat && minLng === maxLng) {
      const targetZoom = Math.max(mapInstance.getZoom(), 18);
      mapInstance.setView([minLat, minLng], targetZoom);
    } else {
      mapInstance.fitBounds(
        [
          [minLat, minLng],
          [maxLat, maxLng]
        ],
        { padding: [20, 20] } // Tighter padding to fill screen
      );
    }
  }, [features, isMapReady, selectedFeature]);

  // Only zoom to feature when navigating from QA/QC (selectedFeatureId set).
  // When user clicks a parcel/building on the map, selectedFeatureId is null so we do NOT zoom – map stays at current zoom.
  useEffect(() => {
    if (!isMapReady || !mapRef.current || !selectedFeatureId) return;
    // Spatial polygon mode should not force map zoom/pan.
    // Keep current map extent so users can zoom manually.
    if (String(selectedFeatureId).toLowerCase().startsWith('special-polygon-')) return;

    const featureToZoom = features.find(f => f.id === selectedFeatureId);
    if (!featureToZoom?.latLngGeometry?.length) return;

    const latLngs = featureToZoom.latLngGeometry;
    const mapInstance = mapRef.current;

    const TARGET_ZOOM = 18;

    if (latLngs.length === 1) {
      const [lat, lng] = latLngs[0];
      // Always focus selected feature at zoom level 18
      mapInstance.setView([lat, lng], TARGET_ZOOM);
    } else {
      const bounds = L.latLngBounds(latLngs.map(([lat, lng]) => [lat, lng] as [number, number]));
      const center = bounds.getCenter();
      // Fix zoom to 18 so view is consistent for all focused features
      mapInstance.setView(center, TARGET_ZOOM);
    }

    // Clear any in-progress drawing when focusing a feature from QA/QC
    if (drawingPoints.length > 0) {
      setDrawingPoints([]);
    }
  }, [selectedFeatureId, features, isMapReady, drawingPoints.length]);

  // Calculate area of polygon
  const calculateArea = (points: Point[]): number => {
    if (points.length < 3) return 0;
    let area = 0;
    for (let i = 0; i < points.length; i++) {
      const j = (i + 1) % points.length;
      area += points[i].x * points[j].y;
      area -= points[j].x * points[i].y;
    }
    return Math.abs(area / 2) * 10; // Multiply by 10 to get approximate m²
  };

  // Check if point is inside polygon
  const isPointInPolygon = (point: Point, polygon: Point[]): boolean => {
    let inside = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
      const xi = polygon[i].x, yi = polygon[i].y;
      const xj = polygon[j].x, yj = polygon[j].y;
      const intersect = ((yi > point.y) !== (yj > point.y))
        && (point.x < (xj - xi) * (point.y - yi) / (yj - yi) + xi);
      if (intersect) inside = !inside;
    }
    return inside;
  };

  // Check if point is near a vertex (for edit mode)
  const isNearVertex = (point: Point, vertex: Point, threshold: number = 8): boolean => {
    const dx = point.x - vertex.x;
    const dy = point.y - vertex.y;
    return Math.sqrt(dx * dx + dy * dy) <= threshold;
  };

  // Find vertex under cursor
  const findVertexUnderCursor = (point: Point, geometry: Point[]): number | null => {
    for (let i = 0; i < geometry.length; i++) {
      if (isNearVertex(point, geometry[i])) {
        return i;
      }
    }
    return null;
  };

  // Find parent parcel of a building
  const findParentParcel = (building: Feature): Feature | null => {
    if (building.type !== 'building') return null;

    const buildingGeometry = projectedGeometries.get(building.id);
    if (!buildingGeometry || buildingGeometry.length === 0) return null;

    // Check which parcel contains the building's center point
    const centerX = buildingGeometry.reduce((sum, p) => sum + p.x, 0) / buildingGeometry.length;
    const centerY = buildingGeometry.reduce((sum, p) => sum + p.y, 0) / buildingGeometry.length;
    const center = { x: centerX, y: centerY };

    return (
      features.find(f => {
        if (f.type !== 'parcel') return false;
        // Exclude zone/boundary features from being used as parent parcels
        if (isZoneOrBoundaryFeature(f)) return false;
        const parcelGeometry = projectedGeometries.get(f.id);
        return parcelGeometry ? isPointInPolygon(center, parcelGeometry) : false;
      }) || null
    );
  };

  // Check if entire building is inside parcel
  const isBuildingInsideParcel = (buildingGeometry: Point[], parcelGeometry: Point[]): boolean => {
    // All vertices of the building must be inside the parcel
    return buildingGeometry.every(vertex => isPointInPolygon(vertex, parcelGeometry));
  };

  // Initialize Leaflet map
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    // Initialize map with world view initially
    const map = L.map(mapContainerRef.current, {
      zoomControl: false,
      attributionControl: false,
        fadeAnimation: false,
      doubleClickZoom: true,
      boxZoom: true,
      keyboard: true,
      scrollWheelZoom: true,
      dragging: true, // Enable dragging for world map navigation
      touchZoom: true,
      minZoom: 2,     // Allow zooming out to see world map
      maxZoom: 22,
      crs: L.CRS.EPSG3857
    }).setView([20, 0], 2); // World view centered

    // Base layer so map is always visible
    const osmLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap contributors',
      maxZoom: 19,
      minZoom: 1,
      errorTileUrl: TRANSPARENT_TILE,
    });
    osmLayer.addTo(map);
    baseLayerRef.current = osmLayer;

    mapRef.current = map;
    setIsMapReady(true);
    setZoomLevel(map.getZoom());

    // Set white background so unloaded tile areas show white instead of Leaflet's default green
    if (mapContainerRef.current) mapContainerRef.current.style.backgroundColor = '#ffffff';
    const tilePane = map.getPane('tilePane') as HTMLElement | undefined;
    if (tilePane) tilePane.style.backgroundColor = '#ffffff';

    // Update projection for canvas overlay alignment.
    // IMPORTANT: do this on "end" events only to avoid heavy re-rendering during zoom animations,
    // which can look like layers are “remounting” / flashing.
    const handleViewChangedEnd = () => {
      requestAnimationFrame(() => {
        setMapTransformVersion(prev => prev + 1);
        if (mapRef.current) setZoomLevel(mapRef.current.getZoom());
      });
    };

    // After zoom: update projection and (if present) redraw TIFF tiles.
    // Avoid calling invalidateSize repeatedly during zoom — it can cause visible flashing/“remount” feel.
    const handleZoomEnd = () => {
      // Keep zoom transitions smooth: avoid force invalidate/redraw on every zoom end.
      requestAnimationFrame(() => {
        setMapTransformVersion(prev => prev + 1);
        if (mapRef.current) setZoomLevel(mapRef.current.getZoom());
      });
    };

    map.on('moveend', handleViewChangedEnd);
    map.on('zoomend', handleZoomEnd);
    map.on('resize', handleViewChangedEnd);

    // Invalidate size to ensure map renders correctly
    setTimeout(() => {
      map.invalidateSize();
    }, 100);

    // Handle window resize
    const handleResize = () => {
      if (mapRef.current) {
        mapRef.current.invalidateSize();
      }
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      if (mapRef.current) {
        mapRef.current.off('moveend', handleViewChangedEnd);
        mapRef.current.off('zoomend', handleZoomEnd);
        mapRef.current.off('resize', handleViewChangedEnd);
        if (tileLayerRef.current) {
          mapRef.current.removeLayer(tileLayerRef.current);
          tileLayerRef.current = null;
        }
        if (baseLayerRef.current) {
          mapRef.current.removeLayer(baseLayerRef.current);
          baseLayerRef.current = null;
        }
        if (userStatusLayerRef.current) {
          mapRef.current.removeLayer(userStatusLayerRef.current);
          userStatusLayerRef.current = null;
        }
        mapRef.current.remove();
        mapRef.current = null;
        setIsMapReady(false);
      }
    };
  }, []);

  // Update base layer when baseMap (osm / satellite / streets) changes.
  // Only one basemap at a time: remove previous base layer before adding the new one.
  // Preserve current center and zoom when switching so OSM ↔ Satellite keeps the same view.
  useEffect(() => {
    if (!mapRef.current) return;

    const map = mapRef.current;
    const savedCenter = map.getCenter();
    const savedZoom = map.getZoom();

    if (baseLayerRef.current) {
      map.removeLayer(baseLayerRef.current);
      baseLayerRef.current = null;
    }

    let baseLayer: L.TileLayer | L.TileLayer.WMS;

    if (baseMap === 'satellite') {
      // Keep OSM as a hidden fallback base so if TIFF has no tiles at deeper zooms,
      // we can smoothly show OSM instead of green/missing tiles.
      baseLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap contributors',
        maxZoom: 22,
        minZoom: 1,
        opacity: 1,
        errorTileUrl: TRANSPARENT_TILE,
      });
      baseLayer.addTo(map);
      baseLayerRef.current = baseLayer as L.TileLayer;

      const mapContainer = mapContainerRef.current;
      if (mapContainer) mapContainer.style.backgroundColor = '#ffffff';
      const tilePane = map.getPane('tilePane') as HTMLElement | undefined;
      if (tilePane) tilePane.style.backgroundColor = '#ffffff';

      const satelliteBounds = L.latLngBounds(
        L.latLng(GEOSERVER_WMS_BOUNDS[0][0], GEOSERVER_WMS_BOUNDS[0][1]),
        L.latLng(GEOSERVER_WMS_BOUNDS[1][0], GEOSERVER_WMS_BOUNDS[1][1])
      );
      map.setMaxBounds(satelliteBounds);
      (map.options as L.MapOptions).maxBoundsViscosity = 1;
      map.invalidateSize();
    } else {
      map.setMaxBounds(null as unknown as L.LatLngBoundsExpression);
      (map.options as L.MapOptions).maxBoundsViscosity = 0;
      const tilePane = map.getPane('tilePane') as HTMLElement | undefined;
      if (tilePane) tilePane.style.backgroundColor = '';
      const mapContainer = mapContainerRef.current;
      if (mapContainer) mapContainer.style.backgroundColor = '#e5e7eb';
      const tileUrls: Record<'osm' | 'streets', string> = {
        osm: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
        streets: 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png',
      };
      const attributions: Record<'osm' | 'streets', string> = {
        osm: '© OpenStreetMap contributors',
        streets: '© CARTO',
      };
      baseLayer = L.tileLayer(tileUrls[baseMap], {
        attribution: attributions[baseMap],
        maxZoom: 19,
        minZoom: 1,
        errorTileUrl: TRANSPARENT_TILE,
      });
      baseLayer.addTo(map);
      baseLayerRef.current = baseLayer;
    }

    map.invalidateSize();

    // Restore view so zoom/pan stay the same when switching OSM ↔ Satellite
    requestAnimationFrame(() => {
      if (!mapRef.current) return;
      mapRef.current.setView(savedCenter, savedZoom, { animate: false });
    });
  }, [baseMap]);

  // Use GeoServer-provided TIFF bounds so overlay is clipped to real data extent.
  const TIFF_BOUNDS = useMemo(
    () =>
      L.latLngBounds(
        [GEOSERVER_WMS_BOUNDS[0][0], GEOSERVER_WMS_BOUNDS[0][1]], // SW
        [GEOSERVER_WMS_BOUNDS[1][0], GEOSERVER_WMS_BOUNDS[1][1]]  // NE
      ),
    []
  );

  // Update TIFF overlay when tileLayerUrl changes. Only used when baseMap === 'satellite' (parent passes null for OSM).
  useEffect(() => {
    if (!mapRef.current) return;

    if (tileLayerRef.current) {
      mapRef.current.removeLayer(tileLayerRef.current);
      tileLayerRef.current = null;
    }

    if (tileLayerUrl) {
      const map = mapRef.current;
      const savedCenter = map.getCenter();
      const savedZoom = map.getZoom();
      const nativeZoom = tileLayerMaxZoom ?? 15;
      // TIFF pyramid quality drops after this practical level in current dataset.
      // Switch to OSM fallback beyond this threshold to avoid green block tiles.
      const effectiveNativeZoom = Math.min(nativeZoom, 18);
      tiffNativeZoomRef.current = effectiveNativeZoom;
      const tiffTileLayer = L.tileLayer(tileLayerUrl, {
        maxZoom: 22,
        maxNativeZoom: effectiveNativeZoom,
        minZoom: 0,
        tms: true,
        opacity: TIFF_OVERLAY_OPACITY,
        attribution: 'TIFF Imagery',
        noWrap: true,
        bounds: TIFF_BOUNDS,
        updateWhenIdle: true,
        updateWhenZooming: false,
        keepBuffer: 8,
        errorTileUrl: TRANSPARENT_TILE,
        crossOrigin: 'anonymous',
      });
      tiffTileLayer.on('tileload', (event: L.LeafletEvent) => {
        const tile = (event as L.TileEvent).tile as HTMLImageElement | undefined;
        if (!tile) return;
        scrubNoDataGreen(tile);
      });
      tiffTileLayer.addTo(map);
      tileLayerRef.current = tiffTileLayer;

      map.setMaxBounds(TIFF_BOUNDS);
      (map.options as L.MapOptions).maxBoundsViscosity = 1;

      map.setMinZoom(2);
      const clampedCenter = TIFF_BOUNDS.contains(savedCenter) ? savedCenter : TIFF_BOUNDS.getCenter();
      map.setView(clampedCenter, savedZoom, { animate: false });
      // Keep OSM visible behind TIFF so users can see base context.
      if (baseLayerRef.current) baseLayerRef.current.setOpacity(1);
      map.invalidateSize();
    } else {
      const map = mapRef.current;
      map.setMinZoom(2);
      tiffNativeZoomRef.current = null;
      if (baseLayerRef.current) baseLayerRef.current.setOpacity(1);
    }
  }, [tileLayerUrl, tileLayerMaxZoom, TIFF_BOUNDS]);

  // When user zooms beyond TIFF native zoom, show OSM fallback instead of green blocks.
  useEffect(() => {
    if (!mapRef.current) return;
    const map = mapRef.current;

    const syncTileFallback = () => {
      const tiffLayer = tileLayerRef.current;
      const baseLayer = baseLayerRef.current;
      const nativeZoom = tiffNativeZoomRef.current;

      if (!baseLayer) return;
      if (!tiffLayer || nativeZoom === null) {
        baseLayer.setOpacity(1);
        return;
      }

      const showFallback = map.getZoom() > nativeZoom;
      tiffLayer.setOpacity(showFallback ? 0 : TIFF_OVERLAY_OPACITY);
      baseLayer.setOpacity(1);
    };

    map.on('zoomend', syncTileFallback);
    syncTileFallback();
    return () => {
      map.off('zoomend', syncTileFallback);
    };
  }, [tileLayerUrl, tileLayerMaxZoom, baseMap]);

  // Notify parent when the map view changes so map-anchored popups can update screen position.
  useEffect(() => {
    if (!mapRef.current || !isMapReady) return;
    const map = mapRef.current;
    const bump = () => onMapViewportChangeRef.current?.();
    map.on('moveend', bump);
    map.on('zoomend', bump);
    map.on('resize', bump);
    bump();
    return () => {
      map.off('moveend', bump);
      map.off('zoomend', bump);
      map.off('resize', bump);
    };
  }, [isMapReady]);

  // Add Leaflet GeoJSON layers for ward features (ward_boundary, road, open_land, sector)
  useEffect(() => {
    if (!mapRef.current || !isMapReady) return;

    // Clear existing GeoJSON layers
    geoJsonLayersRef.current.forEach(layer => {
      mapRef.current?.removeLayer(layer);
    });
    geoJsonLayersRef.current.clear();

    // Group features by type (use f.type so road/ward_boundary always get a group)
    const sourceFeatures = featuresRef.current;
    const featuresByType = new Map<string, Feature[]>();
    sourceFeatures.forEach(f => {
      const fileType = (f.properties?.fileType || f.type || '').toString().toLowerCase();
      if (!fileType) return;
      if (!featuresByType.has(fileType)) {
        featuresByType.set(fileType, []);
      }
      featuresByType.get(fileType)!.push(f);
    });

    // Calculate bounds for all ward features to zoom to them
    let allBounds: L.LatLngBounds | null = null;

    // Add GeoJSON layers in fixed order so building is on top of parcel (building gets click when both overlap)
    const layerOrder = ['ward_boundary', 'road', 'open_land', 'sector', 'parcel', 'building', 'special_polygon', 'special_line', 'special_point'];
    const orderedTypes = layerOrder.filter(ft => featuresByType.has(ft));
    const getBaseWardStyle = (fileType: string) => {
      // Determine color and highlight for ward boundaries
      let color = '#6b7280';
      let weight = 2;
      let fillOpacity = 0.1;

      if (fileType.includes('boundary') || fileType.includes('ward')) {
        color = '#6b7280'; // Gray outline only
        weight = 3;
        fillOpacity = 0; // No fill - ward boundary is outline only
      }
      if (fileType.includes('road')) { color = '#facc15'; weight = 4; } // thick yellow
      if (fileType.includes('open_land')) { color = '#ec4899'; fillOpacity = 0.35; weight = 2; } // pink
      if (fileType.includes('sector')) {
        color = '#93c5fd';
        fillOpacity = 0; // sector as outline only
      }
      if (fileType.includes('parcel')) color = '#86efac'; // light green
      if (fileType.includes('building')) color = '#22c55e'; // green
      if (fileType.includes('special_polygon')) { color = '#3b82f6'; fillOpacity = 0.2; weight = 3; } // blue
      if (fileType.includes('special_line')) { color = '#ec4899'; weight = 6; fillOpacity = 0; } // pink line

      return { color, weight, fillOpacity };
    };

    orderedTypes.forEach(fileType => {
      const typeFeatures = featuresByType.get(fileType)!;
      if (!typeFeatures.length) return;

      const toLngLat = (latLngs: Array<[number, number]>) => latLngs.map(([lat, lng]) => [lng, lat]);

      // Convert to GeoJSON FeatureCollection (road = LineString, rest = Polygon)
      const geojson: any = {
        type: 'FeatureCollection',
        features: typeFeatures
          .filter(f => f.latLngGeometry && f.latLngGeometry.length > 0)
          .map(f => {
            const featureFileType = (f.properties?.fileType || f.type || '').toString().toLowerCase();
            const isRoad = f.type === 'road' || featureFileType.includes('road') || fileType.includes('road');
            const isSpecialPoint = f.type === 'special_point' || featureFileType.includes('special_point') || fileType.includes('special_point');
            const isSpecialLine = f.type === 'special_line' || featureFileType.includes('special_line') || fileType.includes('special_line');
            const coords = toLngLat(f.latLngGeometry!);
            if (!coords.length) return null;
            return {
              type: 'Feature',
              geometry: isSpecialPoint
                ? { type: 'Point', coordinates: coords[0] }
                : (isRoad || isSpecialLine)
                  ? { type: 'LineString', coordinates: coords }
                  : { type: 'Polygon', coordinates: [coords] },
              properties: { ...f.properties, featureId: String(f.id) }
            };
          }).filter(Boolean)
      };

      if (geojson.features.length === 0) return;

      const base = getBaseWardStyle(fileType);

      // Create Leaflet GeoJSON layer with click handler
      const geoJsonLayer = L.geoJSON(geojson, {
        style: {
          color: base.color,
          weight: fileType.includes('road') ? 4 : base.weight,
          fillOpacity: base.fillOpacity,
          opacity: 0.8,
        },
        pane: 'overlayPane',
        onEachFeature: (feature, layer) => {
          const isWardBoundary = fileType.includes('boundary') || fileType.includes('ward');
          const looksLikeRoad =
            fileType.includes('road') ||
            ((feature?.properties?.fileType || '').toString().toLowerCase().includes('road'));
          const looksLikeOpenLand =
            fileType.includes('open_land') ||
            ((feature?.properties?.fileType || '').toString().toLowerCase().includes('open_land'));
          if (isWardBoundary || looksLikeRoad) return; // no click/hover for ward boundary / road

          // Hover highlight (Leaflet-rendered features)
          layer.on('mouseover', () => {
            const featureId = String(feature?.properties?.featureId ?? '');
            if (!featureId) return;
            setLeafletHoveredFeatureId(featureId);
          });
          layer.on('mouseout', () => {
            setLeafletHoveredFeatureId(prev => {
              const featureId = String(feature?.properties?.featureId ?? '');
              return prev === featureId ? null : prev;
            });
          });

          layer.on('click', (e: L.LeafletMouseEvent) => {
            const featureId = String(feature.properties.featureId ?? '');
            const featureFileType = (feature?.properties?.fileType || '').toString().toLowerCase();
            const latLng: [number, number] = [e.latlng.lat, e.latlng.lng];
            if (featureFileType.includes('special_point')) {
              onSpecialPointClickRef.current?.(featureId, latLng);
              return;
            } else if (featureFileType.includes('special_line')) {
              onSpecialLineClickRef.current?.(featureId, latLng);
              return;
            } else if (featureFileType.includes('special_polygon')) {
              onSpecialPolygonClickRef.current?.(featureId, latLng);
              return;
            }
            const clickedFeature = featuresRef.current.find(f => String(f.id) === featureId);
            if (clickedFeature) {
              onFeatureClickRef.current(clickedFeature);
            }
          });
        }
      });

      geoJsonLayer.addTo(mapRef.current!);
      geoJsonLayersRef.current.set(fileType, geoJsonLayer);

      // Calculate bounds for ward boundaries to zoom to them
      if (fileType.includes('boundary') || fileType.includes('ward')) {
        const layerBounds = geoJsonLayer.getBounds();
        if (layerBounds.isValid()) {
          allBounds = allBounds ? allBounds.extend(layerBounds) : layerBounds;
        }
      }
    });

    // Leaflet GeoJSON layers were rebuilt; trigger style re-apply (selected/hover highlight)
    setGeoJsonStyleVersion(v => v + 1);

    // Do not auto-fit while special-feature overlays are active (point/line/polygon).
    // Users expect current zoom/position to stay unchanged when toggling those layers.
    const hasSpecialFeaturesActive = sourceFeatures.some((f) => {
      const fileType = (f.properties?.fileType || f.type || '').toString().toLowerCase();
      return (
        String(f.type).startsWith('special_') ||
        fileType.includes('special_point') ||
        fileType.includes('special_line') ||
        fileType.includes('special_polygon')
      );
    });

    // Zoom to ward boundaries only on first load – do NOT fit on every re-render (e.g. when user clicks a parcel), so the map stays zoomed in
    if (allBounds && !hasFittedWardBoundsRef.current && !hasSpecialFeaturesActive) {
      try {
        const b = allBounds as L.LatLngBounds;
        if (b.isValid()) {
          mapRef.current.fitBounds(b, { padding: [50, 50], animate: true });
          hasFittedWardBoundsRef.current = true;
        }
      } catch {
        // ignore
      }
    }

    return () => {
      geoJsonLayersRef.current.forEach(layer => {
        mapRef.current?.removeLayer(layer);
      });
      geoJsonLayersRef.current.clear();
      setGeoJsonStyleVersion(v => v + 1);
    };
  }, [geoJsonDataKey, isMapReady]);

  // Render user status markers using Leaflet's native marker system for smooth zoom animation.
  useEffect(() => {
    if (!mapRef.current || !isMapReady) return;

    const map = mapRef.current;

    // Create layer group once
    if (!userStatusLayerRef.current) {
      userStatusLayerRef.current = L.layerGroup().addTo(map);
    }

    const layerGroup = userStatusLayerRef.current;
    layerGroup.clearLayers();

    userStatusLocations
      .filter((u) => typeof u.latitude === 'number' && typeof u.longitude === 'number')
      .forEach((u) => {
        const isOnline = u.status === 'ONLINE';
        const color = isOnline ? '#16a34a' : '#ef4444';
        const latLng: [number, number] = [u.latitude as number, u.longitude as number];

        const pinIcon = L.divIcon({
          className: 'user-status-pin-icon',
          html: `<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="${color}" stroke="#ffffff" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" style="display:block;filter:drop-shadow(0 1px 3px rgba(0,0,0,0.4))"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3" fill="#ffffff"/></svg>`,
          iconSize: [28, 28],
          iconAnchor: [14, 28],
          tooltipAnchor: [0, -30],
        });

        const marker = L.marker(latLng, {
          icon: pinIcon,
          zIndexOffset: 1000,
        });

        marker.bindTooltip(`${u.fullName}`, {
          permanent: true,
          direction: 'top',
          offset: [0, -10],
          opacity: 1,
          className: 'user-status-name-label',
        });

        const SINGLE_CLICK_MS = 280;
        marker.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          if (userStatusClickTimerRef.current != null) {
            if (userStatusPendingUserIdRef.current === u.userId) {
              clearTimeout(userStatusClickTimerRef.current);
              userStatusClickTimerRef.current = null;
              userStatusPendingUserIdRef.current = null;
              return;
            }
            clearTimeout(userStatusClickTimerRef.current);
            userStatusClickTimerRef.current = null;
            userStatusPendingUserIdRef.current = null;
          }
          userStatusPendingUserIdRef.current = u.userId;
          userStatusClickTimerRef.current = window.setTimeout(() => {
            userStatusClickTimerRef.current = null;
            userStatusPendingUserIdRef.current = null;
            onUserStatusClickRef.current?.(u.userId);
          }, SINGLE_CLICK_MS);
        });
        marker.on('dblclick', (e) => {
          L.DomEvent.stopPropagation(e);
          if (userStatusClickTimerRef.current != null) {
            clearTimeout(userStatusClickTimerRef.current);
            userStatusClickTimerRef.current = null;
            userStatusPendingUserIdRef.current = null;
          }
          onUserStatusDoubleClickRef.current?.(u.userId);
        });

        marker.addTo(layerGroup);
      });

    return () => {
      if (userStatusClickTimerRef.current != null) {
        clearTimeout(userStatusClickTimerRef.current);
        userStatusClickTimerRef.current = null;
      }
      userStatusPendingUserIdRef.current = null;
      // Do NOT clear layers here — the effect body already clears before re-adding.
      // Clearing in cleanup causes markers to flash/disappear on every re-render.
    };
  }, [userStatusLocations, isMapReady]);

  // Update Leaflet GeoJSON styles for selected/hovered features (parcel/building/open_land/etc).
  useEffect(() => {
    if (!mapRef.current || !isMapReady) return;

    const isHighlightOff = disableFeatureHighlight;
    const selectedId = !isHighlightOff && selectedFeature?.id != null ? String(selectedFeature.id) : null;
    const hoveredId = !isHighlightOff ? leafletHoveredFeatureId : null;

    const computeStyle = (fileType: string, featureId: string | null): L.PathOptions => {
      const isOutlineOnly = fileType.includes('boundary') || fileType.includes('ward') || fileType.includes('sector');
      const base = (() => {
        let color = '#6b7280';
        let weight = 2;
        let fillOpacity = 0.1;
        if (fileType.includes('boundary') || fileType.includes('ward')) {
          color = '#6b7280';
          weight = 3;
          fillOpacity = 0;
        }
        if (fileType.includes('road')) { color = '#facc15'; weight = 4; }
        if (fileType.includes('open_land')) { color = '#ec4899'; fillOpacity = 0.35; weight = 2; }
        if (fileType.includes('sector')) {
          color = '#93c5fd';
          fillOpacity = 0;
        }
        if (fileType.includes('parcel')) color = '#86efac'; // light green
        if (fileType.includes('building')) color = '#22c55e'; // green
        if (fileType.includes('special_polygon')) { color = '#3b82f6'; fillOpacity = 0.2; weight = 3; }
        if (fileType.includes('special_line')) { color = '#ec4899'; weight = 6; fillOpacity = 0; }
        return { color, weight, fillOpacity };
      })();

      const isSelected = Boolean(featureId && selectedId && String(featureId) === selectedId);
      const isHovered = Boolean(featureId && hoveredId && String(featureId) === hoveredId);

      if (isSelected) {
        const lineWeight = fileType.includes('special_line') ? 14 : 4;
        return {
          color: fileType.includes('special_line') ? '#ec4899' : '#1e40af',
          weight: lineWeight,
          opacity: 0.95,
          fillOpacity: isOutlineOnly ? 0 : Math.min(0.6, Math.max(base.fillOpacity, 0.25)),
        };
      }
      if (isHovered) {
        const hoverWeight = fileType.includes('special_line')
          ? Math.max(base.weight + 2, 12)
          : Math.max(base.weight + 1, 3);
        return {
          color: base.color,
          weight: hoverWeight,
          opacity: 0.9,
          fillOpacity: base.fillOpacity,
        };
      }
      return {
        color: base.color,
        weight: fileType.includes('road') ? 4 : base.weight,
        opacity: 0.8,
        fillOpacity: base.fillOpacity,
      };
    };

    geoJsonLayersRef.current.forEach((geoJsonLayer, fileType) => {
      geoJsonLayer.eachLayer((layer: any) => {
        const f = layer?.feature as { properties?: Record<string, any> } | undefined;
        const featureId = f?.properties?.featureId ? String(f.properties.featureId) : null;
        if (typeof layer?.setStyle === 'function') {
          layer.setStyle(computeStyle(fileType, featureId));
        }
      });
    });
  }, [selectedFeature?.id, leafletHoveredFeatureId, disableFeatureHighlight, isMapReady, geoJsonStyleVersion]);

  // Keep TIFF visible after drawing: recalc map size and redraw tiles when features change
  useEffect(() => {
    const tileLayer = tileLayerRef.current;
    if (!mapRef.current || !tileLayer) return;
    if (tileLayer && typeof (tileLayer as L.TileLayer & { redraw?: () => void }).redraw === 'function') {
      (tileLayer as L.TileLayer & { redraw: () => void }).redraw();
    }
  }, [features.length]);

  // Draw everything
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Set canvas size
    canvas.width = canvas.offsetWidth;
    canvas.height = canvas.offsetHeight;

    // Clear canvas with transparent background (map shows through)
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Apply view offset
    ctx.save();
    ctx.translate(viewOffset.x, viewOffset.y);

    // WGS84 features (ward boundaries, parcels, buildings loaded from server) are rendered
    // by Leaflet's native GeoJSON layers – drawing them on canvas too causes double rendering
    // and makes pan/zoom feel laggy. Only draw locally-drawn (pixel-coord) features on canvas.
    const isSingleFeatureFocus =
      selectedFeature && (selectedFeature.type === 'parcel' || selectedFeature.type === 'building');
    const focusedId = isSingleFeatureFocus ? selectedFeature!.id : null;

    const parcels = features.filter(f => {
      if (f.type !== 'parcel' || !projectedGeometries.has(f.id)) return false;
      // Skip wgs84 features – already rendered by Leaflet GeoJSON layers
      if (f.coordinateSystem === 'wgs84') return false;
      if (isSingleFeatureFocus) {
        return f.id === focusedId && selectedFeature?.type === 'parcel';
      }
      return true;
    });

    const buildings = features.filter(f => {
      if (f.type !== 'building' || !projectedGeometries.has(f.id)) return false;
      // Skip wgs84 features – already rendered by Leaflet GeoJSON layers
      if (f.coordinateSystem === 'wgs84') return false;
      if (isSingleFeatureFocus) {
        return f.id === focusedId && selectedFeature?.type === 'building';
      }
      return true;
    });
    const others = features.filter(f =>
      f.type !== 'parcel' &&
      f.type !== 'building' &&
      f.coordinateSystem !== 'wgs84' &&
      projectedGeometries.has(f.id)
    );

    const activeSelected = disableFeatureHighlight ? null : selectedFeature;
    const activeHovered = disableFeatureHighlight ? null : hoveredFeature;

    // Draw other types first (ward_boundary, road, open_land, sector)
    others.forEach(feature => {
      const geometry = projectedGeometries.get(feature.id);
      if (!geometry) return;
      const fileType = (feature.properties?.fileType || '').toString().toLowerCase();
      let color = '#6b7280'; // gray default
      if (fileType.includes('boundary') || fileType.includes('ward')) color = '#6b7280'; // gray outline only
      if (feature.type === 'road' || fileType.includes('road')) color = '#facc15'; // yellow
      if (feature.type === 'open_land' || fileType.includes('open_land')) color = '#ec4899'; // pink
      if (fileType.includes('sector')) color = '#93c5fd'; // light blue
      drawPolygon(ctx, feature, geometry, color, feature.id === activeSelected?.id, feature.id === activeHovered?.id);
    });

    // Draw parcels
    parcels.forEach(feature => {
      const layer = layers.find(l => l.id === 'parcels');
      if (!layer?.visible) return;
      const geometry = projectedGeometries.get(feature.id);
      if (!geometry) return;
      drawPolygon(ctx, feature, geometry, layer.color, feature.id === activeSelected?.id, feature.id === activeHovered?.id);
    });

    // Draw buildings on top
    buildings.forEach(feature => {
      const layer = layers.find(l => l.id === 'buildings');
      if (!layer?.visible) return;
      const geometry = projectedGeometries.get(feature.id);
      if (!geometry) return;
      drawPolygon(ctx, feature, geometry, layer.color, feature.id === activeSelected?.id, feature.id === activeHovered?.id);
    });

    // Draw assign areas (solid blue border)
    projectedAssignAreas.forEach(({ id, geometry }) => {
      if (geometry.length < 3) return;
      ctx.beginPath();
      ctx.moveTo(geometry[0].x, geometry[0].y);
      geometry.forEach(p => ctx.lineTo(p.x, p.y));
      ctx.closePath();
      ctx.strokeStyle = '#2563eb'; // blue
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = 'rgba(37, 99, 235, 0.08)';
      ctx.fill();
    });

    // Draw current drawing (parcel, building, or area assign)
    if (drawingPoints.length > 0 && (drawMode === 'parcel' || drawMode === 'building' || drawMode === 'area_assign')) {
      const drawColor = drawMode === 'parcel' ? '#3b82f6' : drawMode === 'building' ? '#f97316' : '#2563eb';
      drawPolygon(
        ctx,
        {
          id: 'temp',
          type: (drawMode === 'area_assign' ? 'parcel' : drawMode) as any,
          geometry: drawingPoints,
          status: 'draft',
          properties: {}
        },
        drawingPoints,
        drawColor,
        false,
        false,
        true
      );

      // Draw area label
      if (drawingPoints.length >= 3) {
        const area = calculateArea(drawingPoints);
        const centerX = drawingPoints.reduce((sum, p) => sum + p.x, 0) / drawingPoints.length;
        const centerY = drawingPoints.reduce((sum, p) => sum + p.y, 0) / drawingPoints.length;

        ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
        ctx.font = '12px sans-serif';
        const text = `${area.toFixed(0)} m²`;
        const metrics = ctx.measureText(text);
        ctx.fillRect(centerX - metrics.width / 2 - 4, centerY - 10, metrics.width + 8, 20);
        ctx.fillStyle = 'white';
        ctx.fillText(text, centerX - metrics.width / 2, centerY + 4);
      }
    }

    // Draw parent parcel highlight in edit mode
    if (drawMode === 'edit' && selectedFeature?.type === 'building') {
      const parentParcel = findParentParcel(selectedFeature);
      const parentGeometry = parentParcel ? projectedGeometries.get(parentParcel.id) : null;
      if (parentParcel && parentGeometry && parentGeometry.length > 0) {
        ctx.save();
        ctx.translate(viewOffset.x, viewOffset.y);

        // Draw highlighted parcel boundary
        ctx.beginPath();
        ctx.moveTo(parentGeometry[0].x, parentGeometry[0].y);
        parentGeometry.forEach(point => {
          ctx.lineTo(point.x, point.y);
        });
        ctx.closePath();

        // Draw dashed boundary
        ctx.setLineDash([8, 4]);
        ctx.strokeStyle = isConstraintViolated ? '#ef4444' : '#3b82f6';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.restore();
      }
    }

    ctx.restore();
  }, [features, layers, drawingPoints, selectedFeature, hoveredFeature, drawMode, baseMap, viewOffset, hoveredVertex, editingVertex, isConstraintViolated, projectedGeometries, zoomLevel, projectedAssignAreas]);

  const drawPolygon = (
    ctx: CanvasRenderingContext2D,
    feature: Feature,
    geometry: Point[],
    color: string,
    isSelected: boolean,
    isHovered: boolean,
    isDrawing: boolean = false
  ) => {
    if (!geometry || geometry.length === 0) return;

    // Buildings should always be green.
    // Parcels should always be light green.
    // Roads must use computed road color.
    const baseColor =
      feature.type === 'building'
        ? '#22c55e' // Green for buildings
        : feature.type === 'parcel'
          ? '#86efac' // Light green for parcels
        : feature.type === 'sector'
          ? color // light blue (don't force red for wgs84 sectors)
        : feature.type === 'road'
          ? color // Use computed road color (e.g. light green)
          : feature.coordinateSystem === 'wgs84'
            ? '#86efac' // Light green for wgs84 parcels
            : color; // Layer color for other cases

    ctx.beginPath();
    ctx.moveTo(geometry[0].x, geometry[0].y);
    geometry.forEach(point => {
      ctx.lineTo(point.x, point.y);
    });
    ctx.closePath();

    // Only fill while actively drawing so completed features show outlines only
    if (isDrawing) {
      const centerX = geometry.reduce((sum, p) => sum + p.x, 0) / geometry.length;
      const centerY = geometry.reduce((sum, p) => sum + p.y, 0) / geometry.length;
      const maxDist = Math.max(
        ...geometry.map(p => Math.sqrt(Math.pow(p.x - centerX, 2) + Math.pow(p.y - centerY, 2)))
      );

      const gradient = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, maxDist);
      gradient.addColorStop(0, baseColor + '50');
      gradient.addColorStop(1, baseColor + '20');
      ctx.fillStyle = gradient;
      ctx.fill();
    }

    // Stroke with shadow for selected
    if (isSelected) {
      ctx.shadowColor = 'rgba(59, 130, 246, 0.5)';
      ctx.shadowBlur = 8;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 0;
    }
    ctx.strokeStyle = isSelected ? '#1e40af' : baseColor;
    const defaultWidth = feature.type === 'road' ? 4 : 2;
    ctx.lineWidth = isSelected ? 3 : isHovered ? Math.max(2.5, defaultWidth) : defaultWidth;
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Draw points (vertices) only while drawing, or when in edit mode for the SELECTED feature
    const shouldShowVertices =
      isDrawing ||
      (drawMode === 'edit' && selectedFeature && feature.id === selectedFeature.id);

    if (shouldShowVertices) {
      geometry.forEach((point, index) => {
        const isHovered = drawMode === 'edit' && hoveredVertex === index;
        const isEditing = drawMode === 'edit' && editingVertex === index;
        const isViolated = isEditing && isConstraintViolated;
        const vertexColor = baseColor;

        ctx.beginPath();
        ctx.arc(point.x, point.y, isHovered || isEditing ? 7 : isSelected ? 5 : 4, 0, Math.PI * 2);

        // Fill color
        if (isViolated) {
          ctx.fillStyle = '#ef4444'; // Red for constraint violation
        } else if (isEditing) {
          ctx.fillStyle = '#93c5fd'; // Light blue for dragging
        } else if (isHovered) {
          ctx.fillStyle = '#f59e0b'; // Orange for hover
        } else {
          ctx.fillStyle = isSelected ? '#1e40af' : vertexColor;
        }
        ctx.fill();

        // Stroke
        ctx.strokeStyle = 'white';
        ctx.lineWidth = isHovered || isEditing ? 3 : 2;
        ctx.stroke();

        // Add a cursor indicator
        if (isHovered || isEditing) {
          ctx.beginPath();
          ctx.arc(point.x, point.y, 10, 0, Math.PI * 2);
          ctx.strokeStyle = isViolated ? '#ef4444' : isEditing ? '#93c5fd' : '#f59e0b';
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      });
    }

    // Draw label for feature - only show when selected
    if (isSelected && feature.properties) {
      const centerX = geometry.reduce((sum, p) => sum + p.x, 0) / geometry.length;
      const centerY = geometry.reduce((sum, p) => sum + p.y, 0) / geometry.length;

      let label = '';
      if (feature.type === 'parcel') {
        // Always show a clear parcel identifier for users, similar to buildings.
        // Prefer backend parcel_id/PCL_ID, but fall back to normalized code (parcel_row_id, name, id, etc.).
        const submittedId =
          (feature.properties?.parcel_id && String(feature.properties.parcel_id).trim()) ||
          (feature.properties?.PCL_ID && String(feature.properties.PCL_ID).trim()) ||
          '';
        label = submittedId || getNormalizedParcelCode(feature);
      } else if (feature.type === 'building') {
        label =
          (feature.properties?.BLD_ID && String(feature.properties.BLD_ID).trim()) ||
          (feature.properties?.building_id && String(feature.properties.building_id).trim()) ||
          '';
      }

      if (label) {
        ctx.font = 'bold 14px sans-serif';
        const metrics = ctx.measureText(label);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.85)';
        ctx.fillRect(centerX - metrics.width / 2 - 6, centerY - 12, metrics.width + 12, 24);
        ctx.fillStyle = 'white';
        ctx.fillText(label, centerX - metrics.width / 2, centerY + 5);
      }
    }
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    // Don't handle click if we just finished panning
    if (isPanning) {
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left - viewOffset.x;
    const y = e.clientY - rect.top - viewOffset.y;

    // If in drawing mode (parcel, building, or area assign)
    if (drawMode === 'parcel' || drawMode === 'building' || drawMode === 'area_assign') {
      // Area assign: user draws border, then clicks ON the drawn area to finish
      // - As long as click is outside polygon, we keep adding vertices
      // - When click is inside polygon (after 3+ points), we treat it as complete and open popup
      if (drawMode === 'area_assign' && onAreaAssignComplete && drawingPoints.length >= 3) {
        const clickPoint = { x, y };
        const isInside = isPointInPolygon(clickPoint, drawingPoints);
        if (isInside) {
          const geometry = drawingPoints;
          const latLngGeometry = isMapReady && mapRef.current ? convertPointsToLatLng(geometry) : null;
          if (latLngGeometry && latLngGeometry.length >= 3) {
            onAreaAssignComplete(latLngGeometry);
            setDrawingPoints([]);
          }
          return;
        }
      }
      setDrawingPoints([...drawingPoints, { x, y }]);
    } else if (drawMode === 'edit') {
      // Edit mode - clicking doesn't select features, only dragging vertices
      return;
    } else if (drawMode === 'select' || !drawMode) {
      // First: check if clicking inside an existing assign area polygon
      if (onAssignAreaClick && projectedAssignAreas.length > 0) {
        const clickedAssign = projectedAssignAreas.find(({ geometry }) =>
          isPointInPolygon({ x, y }, geometry)
        );
        if (clickedAssign) {
          onAssignAreaClick(clickedAssign.id);
          return;
        }
      }

      // Then: check if clicking on a feature - buildings first (they're smaller and on top)
      const clickedFeature = features
        .filter(f => projectedGeometries.has(f.id))
        .reverse() // Check in reverse order so top features are checked first
        .find(f => {
          if (isZoneOrBoundaryFeature(f)) {
            return false;
          }
          const geometry = projectedGeometries.get(f.id);
          return geometry ? isPointInPolygon({ x, y }, geometry) : false;
        });

      if (clickedFeature) {
        onFeatureClick(clickedFeature);
      }
    }
  };

  const handleCanvasDoubleClick = () => {
    if (drawMode === 'area_assign' && drawingPoints.length >= 3 && onAreaAssignComplete) {
      const geometry = drawingPoints;
      let latLngGeometry: LatLngTuple[] | null = null;
      if (isMapReady && mapRef.current) {
        latLngGeometry = convertPointsToLatLng(geometry);
      }
      if (latLngGeometry && latLngGeometry.length >= 3) {
        onAreaAssignComplete(latLngGeometry);
        setDrawingPoints([]);
      }
      return;
    }
    if ((drawMode === 'parcel' || drawMode === 'building') && drawingPoints.length >= 3) {
      // Create feature
      const geometry = drawingPoints;
      const area = calculateArea(geometry);
      const timestamp = new Date().toISOString();

      // Generate ID
      let newId = '';
      let parentParcelForBuilding: Feature | null = null;
      let buildingParentParcelId = '';
      if (drawMode === 'parcel') {
        // Exclude zone/boundary features from parcel count
        const parcelCount = features.filter(f => f.type === 'parcel' && !isZoneOrBoundaryFeature(f)).length;
        newId = `P${String(parcelCount + 1).padStart(5, '0')}`;
      } else if (drawMode === 'building') {
        const containingParcels = features.filter(f => {
          if (f.type !== 'parcel') return false;
          // Exclude zone/boundary features from being used as parent parcels
          if (isZoneOrBoundaryFeature(f)) return false;
          const parcelGeometry = projectedGeometries.get(f.id);
          return parcelGeometry ? isBuildingInsideParcel(geometry, parcelGeometry) : false;
        });

        if (containingParcels.length === 0) {
          alert('Please draw the building completely inside an existing parcel before creating it.');
          return;
        }

        // Prefer the smallest parcel if multiple contain the building (temporary heuristic)
        parentParcelForBuilding = containingParcels.reduce((smallest, parcel) => {
          if (!smallest) return parcel;
          const smallestGeometry = projectedGeometries.get(smallest.id) ?? smallest.geometry ?? [];
          const parcelGeometry = projectedGeometries.get(parcel.id) ?? parcel.geometry ?? [];
          const smallestArea = smallest.area ?? calculateArea(smallestGeometry);
          const currentArea = parcel.area ?? calculateArea(parcelGeometry);
          return currentArea < smallestArea ? parcel : smallest;
        }, containingParcels[0]);

        const parcelCode = getNormalizedParcelCode(parentParcelForBuilding);
        const parentParcelPublicId =
          (parentParcelForBuilding?.properties?.parcel_id &&
            String(parentParcelForBuilding.properties.parcel_id).trim()) ||
          (parentParcelForBuilding?.properties?.parcel_row_id &&
            String(parentParcelForBuilding.properties.parcel_row_id).trim()) ||
          parcelCode;

        const siblingBuildings = features.filter(f => f.type === 'building' && (
          (f.parentId && parentParcelForBuilding && f.parentId === parentParcelForBuilding.id) ||
          (!f.parentId &&
            typeof f.properties?.building_id === 'string' &&
            f.properties.building_id.startsWith(`${parcelCode}-`))
        ));

        const siblingSequences = siblingBuildings
          .map(building => {
            const match = /-B(\d+)/.exec(building.properties?.building_id || '');
            return match ? parseInt(match[1], 10) : null;
          })
          .filter((value): value is number => value !== null);

        const nextSequence = siblingSequences.length > 0 ? Math.max(...siblingSequences) + 1 : 1;
        newId = `${parcelCode}-B${String(nextSequence).padStart(2, '0')}`;
        buildingParentParcelId = parentParcelPublicId;
      }

      // Always try to convert to lat/lng if map is ready
      let latLngGeometry: LatLngTuple[] | null = null;
      if (isMapReady && mapRef.current) {
        latLngGeometry = convertPointsToLatLng(geometry);
      }

      // If we have lat/lng, use WGS84 coordinate system, otherwise use pixel
      // But always store pixel geometry for immediate rendering
      const newFeature: Feature = {
        id: `${drawMode}-${Date.now()}`,
        type: drawMode,
        geometry, // Store pixel geometry for canvas rendering
        coordinateSystem: latLngGeometry && latLngGeometry.length > 0 ? 'wgs84' : 'pixel',
        latLngGeometry: latLngGeometry && latLngGeometry.length > 0 ? latLngGeometry : undefined,
        area,
        parentId: parentParcelForBuilding?.id,
        status: 'draft',
        properties: drawMode === 'parcel' ? (() => {
          const centroid = latLngGeometry && latLngGeometry.length > 0 ? getLatLngCentroid(latLngGeometry) : null;
          return {
            created_at: timestamp,
            created_by: 'John Surveyor',
            updated_at: timestamp,
            updated_by: 'John Surveyor',
            parcel_row_id: newId,
            parcel_type: '',
            parcel_id: '',
            plot_area: area,
            circle: '',
            colony: '',
            zone: '',
            ward: '',
            docket_no: '',
            send_to_qaqc: false,
            is_new_local: true,
            latitude: centroid ? String(Number(centroid.lat.toFixed(8))) : undefined,
            longitude: centroid ? String(Number(centroid.lng.toFixed(8))) : undefined
          };
        })() : {
          created_at: timestamp,
          created_by: 'John Surveyor',
          updated_at: timestamp,
          updated_by: 'John Surveyor',
          building_row_id: newId,
          building_id: newId,
          building_type: '',
          building_house_number: '',
          road_width: '',
          building_name: '',
          building_area: area,
          building_permission_number: '',
          number_of_properties: 0,
          no_of_floors_excluding_ground_cellar: 0,
          no_of_cellars: 0,
          lift: false,
          count_of_lift: 0,
          is_parking_area: false,
          parking_area: 0,
          parking_area_description: '',
          fire_safety: false,
          facilities_of_fire_safety: '',
          rain_water_harvesting: false,
          sewerage_connection: false,
          solar_panel: false,
          building_permission_date: '',
          solar_panel_area: 0,
          plantation_area: 0,
          number_of_pits: 0,
          property_status: '',
          no_of_form_collected: 0,
          total_floor_collected: 0,
          send_to_qaqc: false,
          parent_parcel_id: buildingParentParcelId || '',
          is_new_local: true
        }
      };

      onFeatureCreated(newFeature);
      setDrawingPoints([]);
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left - viewOffset.x;
    const y = e.clientY - rect.top - viewOffset.y;

    // Handle vertex dragging in edit mode
    if (drawMode === 'edit' && editingVertex !== null && selectedFeature && selectedFeatureGeometry) {
      const updatedGeometry = [...selectedFeatureGeometry];
      updatedGeometry[editingVertex] = { x, y };

      // Check constraint: buildings must stay inside their parent parcel
      if (selectedFeature.type === 'building') {
        const parentParcel = findParentParcel(selectedFeature);
        const parentGeometry = parentParcel ? projectedGeometries.get(parentParcel.id) : null;
        if (parentParcel && parentGeometry) {
          const isValid = isBuildingInsideParcel(updatedGeometry, parentGeometry);
          setIsConstraintViolated(!isValid);

          // Don't update if constraint is violated
          if (!isValid) {
            return;
          }
        }
      }

      // Update the feature with new geometry
      const updatedArea = calculateArea(updatedGeometry);
      let updatedLatLngGeometry = selectedFeature.latLngGeometry;

      if (selectedFeature.latLngGeometry && mapRef.current) {
        updatedLatLngGeometry = updatedGeometry.map(point => {
          const containerPoint = L.point(point.x + viewOffset.x, point.y + viewOffset.y);
          const latLng = mapRef.current!.containerPointToLatLng(containerPoint);
          return [latLng.lat, latLng.lng] as [number, number];
        });
      }

      const centroid = updatedLatLngGeometry && updatedLatLngGeometry.length > 0
        ? getLatLngCentroid(updatedLatLngGeometry)
        : null;
      const updatedFeature: Feature = {
        ...selectedFeature,
        geometry: updatedGeometry,
        latLngGeometry: updatedLatLngGeometry,
        area: updatedArea,
        properties: {
          ...selectedFeature.properties,
          updated_at: new Date().toISOString(),
          updated_by: 'John Surveyor',
          ...(selectedFeature.type === 'parcel'
            ? {
                plot_area: updatedArea,
                ...(centroid
                  ? {
                      latitude: String(Number(centroid.lat.toFixed(8))),
                      longitude: String(Number(centroid.lng.toFixed(8)))
                    }
                  : {})
              }
            : selectedFeature.type === 'building'
              ? {
                  building_area: updatedArea,
                  ...(centroid
                    ? {
                        latitude: String(Number(centroid.lat.toFixed(8))),
                        longitude: String(Number(centroid.lng.toFixed(8)))
                      }
                    : {})
                }
              : {})
        }
      };

      // Use onFeatureUpdate if available, otherwise use onFeatureClick
      if (onFeatureUpdate) {
        onFeatureUpdate(updatedFeature);
      }
      return;
    }

    // Check for vertex hover in edit mode
    if (drawMode === 'edit' && selectedFeature && selectedFeatureGeometry) {
      const vertexIndex = findVertexUnderCursor({ x, y }, selectedFeatureGeometry);
      setHoveredVertex(vertexIndex);
      canvas.style.cursor = vertexIndex !== null ? 'move' : 'default';
      return;
    }

    // Check for hover - check buildings first (they're on top)
    if (!disableFeatureHighlight && (!drawMode || drawMode === 'select')) {
      const hoveredFeature = features
        .filter(f => projectedGeometries.has(f.id))
        .reverse()
        .find(f => {
          if (isZoneOrBoundaryFeature(f)) {
            return false;
          }
          const geometry = projectedGeometries.get(f.id);
          return geometry ? isPointInPolygon({ x, y }, geometry) : false;
        });
      setHoveredFeature(hoveredFeature || null);
      canvas.style.cursor = hoveredFeature ? 'pointer' : (isPanning ? 'grabbing' : 'grab');
    } else {
      canvas.style.cursor = 'crosshair';
    }
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    // Handle vertex editing in edit mode
    if (drawMode === 'edit' && selectedFeature && selectedFeatureGeometry && e.button === 0) {
      const canvas = canvasRef.current;
      if (!canvas) return;

      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left - viewOffset.x;
      const y = e.clientY - rect.top - viewOffset.y;

      const vertexIndex = findVertexUnderCursor({ x, y }, selectedFeatureGeometry);
      if (vertexIndex !== null) {
        setEditingVertex(vertexIndex);
        e.preventDefault();
      }
    }
  };

  const handleMouseUp = () => {
    setIsPanning(false);
    setLastPanPoint(null);
    setEditingVertex(null);
    setIsConstraintViolated(false);
  };

  const zoomIn = () => {
    if (mapRef.current) mapRef.current.zoomIn();
  };
  const zoomOut = () => {
    if (mapRef.current) mapRef.current.zoomOut();
  };
  const invalidateSize = () => {
    if (mapRef.current) mapRef.current.invalidateSize();
  };
  const flyToLatLng = (latLng: [number, number], zoom?: number) => {
    if (!mapRef.current) return;
    const targetZoom = typeof zoom === 'number' ? zoom : mapRef.current.getZoom();
    mapRef.current.flyTo(latLng, targetZoom, { animate: true, duration: 1 });
  };
  const fitToFeatures = (targetFeatures: Feature[]) => {
    if (!mapRef.current || !Array.isArray(targetFeatures) || targetFeatures.length === 0) return;
    let minLat = Infinity;
    let maxLat = -Infinity;
    let minLng = Infinity;
    let maxLng = -Infinity;

    targetFeatures.forEach((feature) => {
      const latLngs = feature.latLngGeometry || [];
      latLngs.forEach(([lat, lng]) => {
        if (!isFinite(lat) || !isFinite(lng)) return;
        if (lat < minLat) minLat = lat;
        if (lat > maxLat) maxLat = lat;
        if (lng < minLng) minLng = lng;
        if (lng > maxLng) maxLng = lng;
      });
    });

    if (!isFinite(minLat) || !isFinite(maxLat) || !isFinite(minLng) || !isFinite(maxLng)) return;

    if (minLat === maxLat && minLng === maxLng) {
      mapRef.current.setView([minLat, minLng], Math.max(mapRef.current.getZoom(), 18));
      return;
    }

    mapRef.current.fitBounds(
      [
        [minLat, minLng],
        [maxLat, maxLng]
      ],
      { padding: [20, 20], animate: true }
    );
  };
  const latLngToContainerPixel = (latLng: [number, number]) => {
    if (!mapRef.current) return null;
    const p = mapRef.current.latLngToContainerPoint(latLng);
    return { x: p.x, y: p.y };
  };

  useImperativeHandle(
    ref,
    () => ({ zoomIn, zoomOut, invalidateSize, flyToLatLng, fitToFeatures, latLngToContainerPixel }),
    []
  );

  // Attach wheel event listener with passive: false to allow preventDefault
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const handleWheel = (e: WheelEvent) => {
      if (!mapRef.current) return;
      e.preventDefault();
      if (e.deltaY < 0) {
        mapRef.current.zoomIn(undefined);
      } else if (e.deltaY > 0) {
        mapRef.current.zoomOut(undefined);
      }
    };

    canvas.addEventListener('wheel', handleWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', handleWheel);
  }, []);


  // When TIFF is on, set map container background dark so left/right borders aren’t white
  useEffect(() => {
    if (!mapContainerRef.current) return;
    const dark = baseMap === 'satellite' || Boolean(tileLayerUrl);
    mapContainerRef.current.style.backgroundColor = dark ? '#000000' : '#e5e7eb';
    if (mapRef.current) {
      const tilePane = mapRef.current.getPane('tilePane') as HTMLElement | undefined;
      if (tilePane) tilePane.style.backgroundColor = dark ? '#000000' : '';
    }
  }, [baseMap, tileLayerUrl]);

  // Canvas is only interactive during draw/edit modes.
  // In view/select mode, pointer events pass through to Leaflet for native smooth pan/zoom.
  const isCanvasInteractive = Boolean(drawMode && drawMode !== 'select');

  return (
    <div className="relative w-full h-full">
      {/* Leaflet Map – full size, handles all native pan/zoom and marker rendering */}
      <div
        ref={mapContainerRef}
        className="absolute inset-0 w-full h-full min-h-0"
        style={{ pointerEvents: 'auto', zIndex: 0 }}
      />

      {/* Canvas Overlay – transparent, only intercepts events when drawing/editing */}
      <canvas
        ref={canvasRef}
        onClick={isCanvasInteractive ? handleCanvasClick : undefined}
        onDoubleClick={isCanvasInteractive ? handleCanvasDoubleClick : undefined}
        onMouseMove={isCanvasInteractive ? handleMouseMove : undefined}
        onMouseDown={isCanvasInteractive ? handleMouseDown : undefined}
        onMouseUp={isCanvasInteractive ? handleMouseUp : undefined}
        onMouseLeave={isCanvasInteractive ? handleMouseUp : undefined}
        className="absolute inset-0 w-full h-full"
        style={{
          background: 'transparent',
          pointerEvents: isCanvasInteractive ? 'auto' : 'none',
          cursor: drawMode ? 'crosshair' : 'default',
          zIndex: 1,
        }}
      />
    </div>
  );
});

export default MapCanvas;
