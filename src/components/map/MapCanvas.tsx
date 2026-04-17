import React, { useRef, useEffect, useState, useMemo, forwardRef, useImperativeHandle } from 'react';
import { Feature, Point, DrawMode, Layer, LatLngTuple } from '../types';
import L from 'leaflet';
import { GEOSERVER_WMS_URL, GEOSERVER_WMS_LAYERS, GEOSERVER_WMS_BOUNDS } from '../../constants/geoserver';

export interface MapCanvasRef {
  zoomIn: () => void;
  zoomOut: () => void;
  invalidateSize: () => void;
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
  /** Called when user clicks a special_polygon feature; receives the feature id (e.g. "special-polygon-1") */
  onSpecialPolygonClick?: (featureId: string) => void;
  /** Called when user clicks a special_line feature; receives the feature id (e.g. "special-line-1") */
  onSpecialLineClick?: (featureId: string) => void;
  /** Called when user clicks a special_point marker; receives the feature id (e.g. "special-point-1") */
  onSpecialPointClick?: (featureId: string) => void;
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
  onSpecialPolygonClick,
  onSpecialLineClick,
  onSpecialPointClick,
}, ref) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const [drawingPoints, setDrawingPoints] = useState<Point[]>([]);
  const [hoveredFeature, setHoveredFeature] = useState<Feature | null>(null);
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
  const geoJsonLayersRef = useRef<Map<string, L.GeoJSON>>(new Map());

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
          const projected = feature.latLngGeometry.map(([lat, lng]) => {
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

    const wgsFeatures = features.filter(
      feature =>
        feature.coordinateSystem === 'wgs84' &&
        feature.latLngGeometry &&
        feature.latLngGeometry.length > 0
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
    });
    osmLayer.addTo(map);
    baseLayerRef.current = osmLayer;

    mapRef.current = map;
    setIsMapReady(true);
    setZoomLevel(map.getZoom());

    // Update projection so vector overlay stays aligned with the map when zooming/panning.
    // Use requestAnimationFrame so we read map state after Leaflet has applied the new transform.
    const handleMapChanged = () => {
      requestAnimationFrame(() => {
        setMapTransformVersion(prev => prev + 1);
        if (mapRef.current) setZoomLevel(mapRef.current.getZoom());
      });
    };

    // During zoom, repaint so TIFF doesn't go grey mid-zoom
    const handleZoom = () => {
      map.invalidateSize();
    };

    // After zoom, repaint so TIFF stays visible and force one more projection update so vectors are stable.
    const handleZoomEnd = () => {
      map.invalidateSize();
      const tileLayer = tileLayerRef.current;
      if (tileLayer && typeof (tileLayer as L.TileLayer & { redraw?: () => void }).redraw === 'function') {
        (tileLayer as L.TileLayer & { redraw: () => void }).redraw();
      }
      requestAnimationFrame(() => {
        setMapTransformVersion(prev => prev + 1);
        if (mapRef.current) setZoomLevel(mapRef.current.getZoom());
        map.invalidateSize();
        requestAnimationFrame(() => {
          map.invalidateSize();
          if (tileLayer && typeof (tileLayer as L.TileLayer & { redraw?: () => void }).redraw === 'function') {
            (tileLayer as L.TileLayer & { redraw: () => void }).redraw();
          }
        });
      });
      setTimeout(() => map.invalidateSize(), 120);
    };

    const handleMoveEnd = () => {
      requestAnimationFrame(() => {
        setMapTransformVersion(prev => prev + 1);
        if (mapRef.current) setZoomLevel(mapRef.current.getZoom());
      });
    };

    map.on('move', handleMapChanged);
    map.on('zoom', handleMapChanged);
    map.on('zoom', handleZoom);
    map.on('zoomend', handleZoomEnd);
    map.on('moveend', handleMoveEnd);
    map.on('resize', handleMapChanged);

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
        mapRef.current.off('move', handleMapChanged);
        mapRef.current.off('zoom', handleMapChanged);
        mapRef.current.off('zoom', handleZoom);
        mapRef.current.off('zoomend', handleZoomEnd);
        mapRef.current.off('moveend', handleMoveEnd);
        mapRef.current.off('resize', handleMapChanged);
        if (tileLayerRef.current) {
          mapRef.current.removeLayer(tileLayerRef.current);
          tileLayerRef.current = null;
        }
        if (baseLayerRef.current) {
          mapRef.current.removeLayer(baseLayerRef.current);
          baseLayerRef.current = null;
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
      baseLayer = L.tileLayer.wms(GEOSERVER_WMS_URL, {
        layers: GEOSERVER_WMS_LAYERS,
        format: 'image/png',
        transparent: true,
        attribution: 'GeoServer WMS',
        maxZoom: 22,
        minZoom: 1,
        opacity: 1,
      });
      baseLayer.addTo(map);
      baseLayerRef.current = baseLayer;

      // So unloaded/transparent areas show white, not green or theme color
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
      });
      baseLayer.addTo(map);
      baseLayerRef.current = baseLayer;
    }

    const hideBaseForOverlay = Boolean(tileLayerUrl && baseMap === 'satellite');
    baseLayerRef.current?.setOpacity(hideBaseForOverlay ? 0 : 1);
    map.invalidateSize();

    // Restore view so zoom/pan stay the same when switching OSM ↔ Satellite
    requestAnimationFrame(() => {
      if (!mapRef.current) return;
      mapRef.current.setView(savedCenter, savedZoom, { animate: false });
    });
  }, [baseMap, tileLayerUrl]);

  // Port Blair / TIFF extent: fix map view to this area when TIFF is active so TIFF image stays fixed in UI
  const TIFF_BOUNDS = useMemo(
    () =>
      L.latLngBounds(
        [11.48, 92.62], // SW
        [11.88, 92.88]  // NE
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
      const transparentTile =
        'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
      const tiffTileLayer = L.tileLayer(tileLayerUrl, {
        // Show tiles for all higher zooms by scaling the highest available
        // native zoom, but never request tiles beyond nativeZoom.
        maxZoom: 22,
        maxNativeZoom: nativeZoom,
        minZoom: 0,
        // Your tiles are generated with the Y index starting from the bottom
        // (TMS scheme). Enable TMS so Leaflet flips Y and requests the correct
        // tile row (e.g. 15/24824/17444 instead of 15/24824/15313).
        tms: true,
        opacity: 1.0,
        attribution: 'TIFF Imagery',
        noWrap: true,
        updateWhenIdle: false,
        updateWhenZooming: true,
        errorTileUrl: transparentTile,
      });
      tiffTileLayer.addTo(map);
      tileLayerRef.current = tiffTileLayer;

      map.setMaxBounds(TIFF_BOUNDS);
      (map.options as L.MapOptions).maxBoundsViscosity = 1;

      // Preserve OSM → Satellite zoom/center as-is; only clamp center into TIFF bounds.
      // Do NOT force a higher minimum zoom here.
      map.setMinZoom(2);
      const clampedCenter = TIFF_BOUNDS.contains(savedCenter) ? savedCenter : TIFF_BOUNDS.getCenter();
      map.setView(clampedCenter, savedZoom, { animate: false });

      if (baseLayerRef.current) baseLayerRef.current.setOpacity(0);
      map.invalidateSize();
    } else {
      const map = mapRef.current;
      // Reset min zoom back to world view when TIFF/satellite overlay is off
      map.setMinZoom(2);
      if (baseLayerRef.current) baseLayerRef.current.setOpacity(1);
    }
  }, [tileLayerUrl, tileLayerMaxZoom, TIFF_BOUNDS]);

  // Add Leaflet GeoJSON layers for ward features (ward_boundary, road, sector)
  useEffect(() => {
    if (!mapRef.current || !isMapReady) return;

    // Clear existing GeoJSON layers
    geoJsonLayersRef.current.forEach(layer => {
      mapRef.current?.removeLayer(layer);
    });
    geoJsonLayersRef.current.clear();

    // Group features by type (use f.type so road/ward_boundary always get a group)
    const featuresByType = new Map<string, Feature[]>();
    features.forEach(f => {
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
    // Also include special_* layers so they actually render.
    const layerOrder = [
      'ward_boundary',
      'road',
      'sector',
      'parcel',
      'building',
      'special_line',
      'special_polygon',
      'special_point',
    ];
    const orderedTypes = layerOrder.filter(ft => featuresByType.has(ft));
    orderedTypes.forEach(fileType => {
      const typeFeatures = featuresByType.get(fileType)!;
      if (!typeFeatures.length) return;

      const toLngLat = (latLngs: Array<[number, number]>) => latLngs.map(([lat, lng]) => [lng, lat]);

      // Convert to GeoJSON FeatureCollection
      const geojson: any = {
        type: 'FeatureCollection',
        features: typeFeatures
          .filter(f => f.latLngGeometry && f.latLngGeometry.length > 0)
          .map(f => {
            const featureFileType = (f.properties?.fileType || f.type || '').toString().toLowerCase();
            const isRoad = f.type === 'road' || featureFileType.includes('road') || fileType.includes('road');
            const isSpecialPoint =
              f.type === 'special_point' || featureFileType.includes('special_point') || fileType.includes('special_point');
            const isSpecialLine =
              f.type === 'special_line' || featureFileType.includes('special_line') || fileType.includes('special_line');
            const isSpecialPolygon =
              f.type === 'special_polygon' || featureFileType.includes('special_polygon') || fileType.includes('special_polygon');
            const coords = toLngLat(f.latLngGeometry!);
            return {
              type: 'Feature',
              geometry: isSpecialPoint
                ? { type: 'Point', coordinates: coords[0] }
                : isRoad || isSpecialLine
                  ? { type: 'LineString', coordinates: coords }
                  : isSpecialPolygon
                    ? { type: 'Polygon', coordinates: [coords] }
                    : { type: 'Polygon', coordinates: [coords] },
              properties: { ...f.properties, featureId: f.id }
            };
          })
      };

      if (geojson.features.length === 0) return;

      // Determine color and highlight for ward boundaries
      let color = '#6b7280';
      let weight = 2;
      let fillOpacity = 0.1;
      
      if (fileType.includes('boundary') || fileType.includes('ward')) {
        color = '#ef4444'; // Red outline only
        weight = 3;
        fillOpacity = 0; // No fill - ward boundary is outline only
      }
      if (fileType.includes('road')) color = '#86efac'; // light green
      if (fileType.includes('sector')) color = '#93c5fd';
      if (fileType.includes('parcel')) color = '#ef4444';
      if (fileType.includes('building')) color = '#f97316';
      if (fileType.includes('special_line')) color = '#7c3aed';
      if (fileType.includes('special_polygon')) color = '#f59e0b';
      if (fileType.includes('special_point')) color = '#0284c7';

      // Create Leaflet GeoJSON layer with click handler
      const geoJsonLayer = L.geoJSON(geojson, {
        pointToLayer: (_feature, latlng) => {
          // Use a fixed-size marker so it does not shrink when zooming.
          const size = 20; // px
          const innerSize = 14; // px
          const html = `
            <div style="
              width:${innerSize}px;
              height:${innerSize}px;
              border-radius:9999px;
              background:${color};
              border:3px solid #ffffff;
              box-shadow:0 0 0 2px rgba(2,132,199,0.25);
            "></div>
          `;
          return L.marker(latlng, {
            icon: L.divIcon({
              className: '',
              html,
              iconSize: [size, size],
              iconAnchor: [size / 2, size / 2],
            }),
            interactive: true,
          });
        },
        style: {
          color,
          weight: fileType.includes('road') ? 3 : weight,
          fillOpacity,
          opacity: 0.8
        },
        pane: 'overlayPane',
        onEachFeature: (feature, layer) => {
          const isWardBoundary = fileType.includes('boundary') || fileType.includes('ward');
          const looksLikeRoad =
            fileType.includes('road') ||
            ((feature?.properties?.fileType || '').toString().toLowerCase().includes('road'));
          const isSpecialPolygonType =
            fileType.includes('special_polygon') ||
            ((feature?.properties?.fileType || '').toString().toLowerCase().includes('special_polygon'));
          const isSpecialLine =
            fileType.includes('special_line') ||
            ((feature?.properties?.fileType || '').toString().toLowerCase().includes('special_line'));
          const isSpecialPointType =
            fileType.includes('special_point') ||
            ((feature?.properties?.fileType || '').toString().toLowerCase().includes('special_point'));
          if (isWardBoundary || looksLikeRoad) return;
          if (isSpecialLine) {
            if (onSpecialLineClick) {
              layer.on('click', (e: L.LeafletMouseEvent) => {
                L.DomEvent.stopPropagation(e);
                onSpecialLineClick(feature.properties.featureId);
              });
            }
            return;
          }
          if (isSpecialPointType) {
            if (onSpecialPointClick) {
              layer.on('click', (e: L.LeafletMouseEvent) => {
                L.DomEvent.stopPropagation(e);
                onSpecialPointClick(feature.properties.featureId);
              });
            }
            return;
          }
          if (isSpecialPolygonType) {
            if (onSpecialPolygonClick) {
              layer.on('click', () => onSpecialPolygonClick(feature.properties.featureId));
            }
            return;
          }
          layer.on('click', () => {
            const featureId = feature.properties.featureId;
            const clickedFeature = features.find(f => f.id === featureId);
            if (clickedFeature) {
              onFeatureClick(clickedFeature);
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

    // Zoom to ward boundaries only on first load – do NOT fit on every re-render (e.g. when user clicks a parcel), so the map stays zoomed in
    if (allBounds && !hasFittedWardBoundsRef.current) {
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
    };
  }, [features, isMapReady, onFeatureClick, onSpecialPointClick, onSpecialPolygonClick, onSpecialLineClick]);

  // Keep TIFF visible after drawing: recalc map size and redraw tiles when features change
  useEffect(() => {
    if (!mapRef.current) return;
    mapRef.current.invalidateSize();
    const tileLayer = tileLayerRef.current;
    if (tileLayer && typeof (tileLayer as L.TileLayer & { redraw?: () => void }).redraw === 'function') {
      (tileLayer as L.TileLayer & { redraw: () => void }).redraw();
    }
    const t = setTimeout(() => mapRef.current?.invalidateSize(), 80);
    return () => clearTimeout(t);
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

    // Draw features - group by type
    // When a parcel or building is selected (e.g. from Layers panel),
    // hide ALL other parcels/buildings so only the clicked one is visible.
    const isSingleFeatureFocus =
      selectedFeature && (selectedFeature.type === 'parcel' || selectedFeature.type === 'building');
    const focusedId = isSingleFeatureFocus ? selectedFeature!.id : null;

    const parcels = features.filter(f => {
      if (f.type !== 'parcel' || !projectedGeometries.has(f.id)) return false;
      if (isSingleFeatureFocus) {
        // In focus mode, only draw the selected feature; if the selected feature
        // is a building, we still hide all parcels.
        return f.id === focusedId && selectedFeature?.type === 'parcel';
      }
      return true;
    });

    const buildings = features.filter(f => {
      if (f.type !== 'building' || !projectedGeometries.has(f.id)) return false;
      if (isSingleFeatureFocus) {
        return f.id === focusedId && selectedFeature?.type === 'building';
      }
      return true;
    });
    const others = features.filter(f =>
      f.type !== 'parcel' &&
      f.type !== 'building' &&
      projectedGeometries.has(f.id)
    );

    const activeSelected = disableFeatureHighlight ? null : selectedFeature;
    const activeHovered = disableFeatureHighlight ? null : hoveredFeature;

    // Draw other types first (ward_boundary, road, sector)
    others.forEach(feature => {
      const geometry = projectedGeometries.get(feature.id);
      if (!geometry) return;
      const fileType = (feature.properties?.fileType || '').toString().toLowerCase();
      let color = '#6b7280'; // gray default
      if (fileType.includes('boundary') || fileType.includes('ward')) color = '#ef4444'; // red outline only
      if (feature.type === 'road' || fileType.includes('road')) color = '#86efac'; // light green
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

    // Buildings should always be orange.
    // Parcels used to be forced red when coordinateSystem is wgs84.
    // Roads must NOT be forced red, otherwise they'd stay red even after we set road color.
    const baseColor =
      feature.type === 'building'
        ? '#f97316' // Orange for buildings
        : feature.type === 'sector'
          ? color // light blue (don't force red for wgs84 sectors)
        : feature.type === 'road'
          ? color // Use computed road color (e.g. light green)
          : feature.coordinateSystem === 'wgs84'
            ? '#ef4444' // Red for wgs84 parcels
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
    ctx.lineWidth = isSelected ? 3 : isHovered ? 2.5 : 2;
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

    // Handle panning - move both canvas offset and Leaflet map
    if (isPanning && lastPanPoint) {
      const dx = e.clientX - rect.left - lastPanPoint.x;
      const dy = e.clientY - rect.top - lastPanPoint.y;

      // Update canvas offset
      setViewOffset({ x: viewOffset.x + dx, y: viewOffset.y + dy });

      // Also pan the Leaflet map
      if (mapRef.current) {
        const map = mapRef.current;
        const currentCenter = map.getCenter();
        const zoom = map.getZoom();
        // Convert pixel movement to lat/lng movement
        const point = map.latLngToContainerPoint(currentCenter);
        const newPoint = L.point(point.x - dx, point.y - dy);
        const newLatLng = map.containerPointToLatLng(newPoint);
        map.panTo(newLatLng, { animate: false });
      }

      setLastPanPoint({ x: e.clientX - rect.left, y: e.clientY - rect.top });
      return;
    }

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
    // Pan only the map content (TIFF + overlay) inside the viewport; overall layout stays fixed
    if (e.button === 0 && !drawMode) {
      e.preventDefault();
      setIsPanning(true);
      const rect = canvasRef.current?.getBoundingClientRect();
      if (rect) {
        setLastPanPoint({ x: e.clientX - rect.left, y: e.clientY - rect.top });
      }
      return;
    }
    if (e.button === 1 || (e.button === 0 && e.shiftKey)) {
      e.preventDefault();
      setIsPanning(true);
      const rect = canvasRef.current?.getBoundingClientRect();
      if (rect) {
        setLastPanPoint({ x: e.clientX - rect.left, y: e.clientY - rect.top });
      }
      return;
    }

    // Handle vertex editing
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

  useImperativeHandle(ref, () => ({ zoomIn, zoomOut, invalidateSize }), []);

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
    mapContainerRef.current.style.backgroundColor = dark ? '#ffffff' : '#e5e7eb';
    if (mapRef.current) {
      const tilePane = mapRef.current.getPane('tilePane') as HTMLElement | undefined;
      if (tilePane) tilePane.style.backgroundColor = dark ? '#ffffff' : '';
    }
  }, [baseMap, tileLayerUrl]);

  return (
    <div className="relative w-full h-full">
      {/* Leaflet Map Background */}
      <div
        ref={mapContainerRef}
        className="absolute inset-0 w-full h-full min-h-0 z-0"
        style={{ pointerEvents: 'none' }}
      />

{/* Canvas Overlay for Drawing */}
      <canvas
        ref={canvasRef}
        onClick={handleCanvasClick}
        onDoubleClick={handleCanvasDoubleClick}
        onMouseMove={handleMouseMove}
        onMouseDown={handleMouseDown}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        className="absolute inset-0 w-full h-full z-10"
        style={{
          background: 'transparent',
          cursor: drawMode
            ? 'crosshair'
            : (!disableFeatureHighlight && hoveredFeature
                ? 'pointer'
                : (isPanning ? 'grabbing' : 'grab'))
        }}
      />



    </div>
  );
});

export default MapCanvas;
