import React, { useState, useEffect, useRef } from 'react';
import LayerPanel from '../panels/LayerPanel';
import MapLeftToolbar from './MapLeftToolbar';
import { type WardLayerVisibility, type WardLayerKey } from './MapToolbar';
import FeaturePanel from '../panels/FeaturePanel';
import MapCanvas, { type MapCanvasRef } from './MapCanvas';
import WelcomeGuide from '../dashboard/WelcomeGuide';
import { Feature, DrawMode, Layer } from '../types';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from '../ui/alert-dialog';
import { Button } from '../ui/button';
import { CheckCircle2, MapIcon, ClipboardCheckIcon, Search, Maximize2, X } from 'lucide-react';
import { fetchGeoJSONDataWithRetry, fetchJobs, extractWardNumbers, fetchWardFeaturesByTypes } from '../../api/mapViewapi';
import { mergePortionFeatures } from '../../utils/portionFeatures';
import { getParcelsWithStatusNew, getParcelById, type ParcelResponse } from '../../api/config/parcelapi';
import {
  getBuildingsWithStatusNew,
  getBuildingById,
  type BuildingResponse,
  type BuildingDetailsResponse,
} from '../../api/config/Buildingapi';

interface MapViewProps {
  features: Feature[];
  onFeaturesChange: (features: Feature[]) => void;
  selectedFeatureId?: string | null;
}

export default function MapView({ features, onFeaturesChange, selectedFeatureId }: MapViewProps) {
  const [layers, setLayers] = useState<Layer[]>([
    { id: 'parcels', name: 'Parcels', visible: true, type: 'polygon', color: '#3b82f6' },
    { id: 'buildings', name: 'Buildings', visible: true, type: 'polygon', color: '#f97316' },
    { id: 'portions', name: 'Portions', visible: true, type: 'data', color: '#8b5cf6' }
  ]);
  const [selectedFeature, setSelectedFeature] = useState<Feature | null>(null);
  const [drawMode, setDrawMode] = useState<DrawMode>(null);
  const [isPanelOpen, setIsPanelOpen] = useState(true);
  const [isFeaturePanelOpen, setIsFeaturePanelOpen] = useState(false);
  const [baseMap, setBaseMap] = useState<'osm' | 'satellite' | 'streets'>('osm');
  const [showWelcome, setShowWelcome] = useState(() => {
    // Show welcome guide only on first visit
    return !localStorage.getItem('gis_welcome_seen');
  });
  const [showSubmissionDialog, setShowSubmissionDialog] = useState(false);
  const [submittedCount, setSubmittedCount] = useState(0);
  const [canvasKey, setCanvasKey] = useState(0); // Key to force canvas remount on new session
  const [infoMode, setInfoMode] = useState(false);
  const [infoPopupFeature, setInfoPopupFeature] = useState<Feature | null>(null);

  const handleInfoModeChange = (on: boolean) => {
    setInfoMode(on);
    if (on) setDrawMode(null);
    if (!on) {
      setInfoPopupFeature(null);
      setBuildingInfoDetails(null);
      setBuildingInfoError(null);
      setIsBuildingInfoLoading(false);
      setParcelInfoDetails(null);
      setParcelInfoError(null);
      setIsParcelInfoLoading(false);
    }
  };
  const [isLoadingGeoJSON, setIsLoadingGeoJSON] = useState(false);
  const [geoJSONError, setGeoJSONError] = useState<string | null>(null);
  const [hasLoadedGeoJSON, setHasLoadedGeoJSON] = useState(() => features.length > 0);
  const [tileLayerUrl, setTileLayerUrl] = useState<string | null>(null);
  const [tileLayerMaxZoom, setTileLayerMaxZoom] = useState<number | null>(null);

  // Map Layers: ward boundary, parcel, sector, building, road (from /api/geojson)
  const [wardLayerVisibility, setWardLayerVisibility] = useState<WardLayerVisibility>(() => {
    const saved = localStorage.getItem('wardLayerVisibility');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        return {
          ward_boundary: true,
          parcel: false,
          sector: false,
          building: false,
          road: false,
        };
      }
    }
    return {
      ward_boundary: true,
      parcel: false,
      sector: true,
      building: false,
      road: false,
    };
  });
  const [selectedWardNumbers, setSelectedWardNumbers] = useState<number[]>([]);
  const [availableWardNumbers, setAvailableWardNumbers] = useState<number[]>([]);
  const [isLoadingWards, setIsLoadingWards] = useState(false);
  const [wardBoundaryFeatures, setWardBoundaryFeatures] = useState<Feature[]>([]);
  const [isLoadingBoundaries, setIsLoadingBoundaries] = useState(false);
  const [newParcelFeatures, setNewParcelFeatures] = useState<Feature[]>([]);
  const [newBuildingFeatures, setNewBuildingFeatures] = useState<Feature[]>([]);
  const [buildingInfoDetails, setBuildingInfoDetails] = useState<BuildingDetailsResponse | null>(null);
  const [isBuildingInfoLoading, setIsBuildingInfoLoading] = useState(false);
  const [buildingInfoError, setBuildingInfoError] = useState<string | null>(null);
  const [parcelInfoDetails, setParcelInfoDetails] = useState<ParcelResponse | null>(null);
  const [isParcelInfoLoading, setIsParcelInfoLoading] = useState(false);
  const [parcelInfoError, setParcelInfoError] = useState<string | null>(null);
  const mapCanvasRef = useRef<MapCanvasRef>(null);
  const onFeaturesChangeRef = useRef(onFeaturesChange);
  onFeaturesChangeRef.current = onFeaturesChange;

  // When Layers panel opens/closes, map container size changes; tell Leaflet to reflow after layout
  useEffect(() => {
    const id = requestAnimationFrame(() => mapCanvasRef.current?.invalidateSize());
    return () => cancelAnimationFrame(id);
  }, [isPanelOpen]);

  const handleWardLayerVisibilityChange = (layer: WardLayerKey, visible: boolean) => {
    setWardLayerVisibility(prev => {
      const updated = { ...prev, [layer]: visible };
      localStorage.setItem('wardLayerVisibility', JSON.stringify(updated));
      return updated;
    });
  };

  const handleSelectedWardNumbersChange = (wards: number[]) => {
    // Allow empty selection (will show all features when no wards selected)
    setSelectedWardNumbers(wards);
  };

  // No API call when layer checkboxes or ward selection change – only when "Load wards" is clicked (see handleLoadWards).

  // Helper function to extract ward number from a feature
  const getFeatureWardNumber = (feature: Feature): number | null => {
    const raw =
      feature.properties?.wardNumber ||
      feature.properties?.ward ||
      feature.properties?.Ward;

    if (!raw) return null;

    if (typeof raw === 'number') {
      return Number.isFinite(raw) ? raw : null;
    }

    if (typeof raw === 'string') {
      // Accept formats like "Ward 06", "06", "6"
      const match = raw.match(/\d+/);
      if (match) {
        const num = parseInt(match[0], 10);
        return !isNaN(num) ? num : null;
      }
    }

    return null;
  };

  // Filter loaded ward features by selected wards and visible layer types (no API call – client-side only)
  const visibleTypes: Array<'ward_boundary' | 'parcel' | 'sector' | 'building' | 'road'> = [];
  if (wardLayerVisibility.ward_boundary) visibleTypes.push('ward_boundary');
  if (wardLayerVisibility.parcel) visibleTypes.push('parcel');
  if (wardLayerVisibility.sector) visibleTypes.push('sector');
  if (wardLayerVisibility.building) visibleTypes.push('building');
  if (wardLayerVisibility.road) visibleTypes.push('road');

  const visibleWardFeatures = wardBoundaryFeatures.filter(f => {
    const wardNum = getFeatureWardNumber(f);
    if (wardNum === null || !selectedWardNumbers.includes(wardNum)) return false;
    const fType = (f.properties?.fileType || f.type || '').toString().toLowerCase();
    if (!fType) return false;
    return visibleTypes.some(t => fType.includes(t) || t.includes(fType));
  });

  const locallyDrawnFeatures = features.filter(f =>
    !wardBoundaryFeatures.some(wf => wf.id === f.id)
  );
  const filteredFeatures = [
    ...visibleWardFeatures,
    ...locallyDrawnFeatures,
    ...newParcelFeatures,
    ...newBuildingFeatures,
  ];

  const handleLoadWards = async () => {
    setIsLoadingWards(true);
    try {
      // 1. Get ward list (single API hit for ward numbers)
      const { features: apiFeatures, wardNumbers } = await fetchGeoJSONDataWithRetry(
        1,
        undefined,
        undefined
      );
      const enrichedFeatures = await mergePortionFeatures(apiFeatures);
      const extractedWards = wardNumbers.length > 0 ? wardNumbers : extractWardNumbers(enrichedFeatures);

      if (extractedWards.length === 0) {
        setIsLoadingWards(false);
        return;
      }

      setAvailableWardNumbers(extractedWards);
      if (selectedWardNumbers.length === 0) {
        setSelectedWardNumbers([extractedWards[0]]);
      }

      // 2. Fetch all layer types for all wards – only time layer API is hit; after this, layer/ward changes are client-side filter only
      const allTypes: Array<'ward_boundary' | 'parcel' | 'sector' | 'building' | 'road'> = [
        'ward_boundary', 'parcel', 'sector', 'building', 'road'
      ];
      setIsLoadingBoundaries(true);
      const allFeatures = await fetchWardFeaturesByTypes(extractedWards, allTypes);
      setWardBoundaryFeatures(allFeatures);
      onFeaturesChangeRef.current(allFeatures);

      // 3. Fetch parcels with status "new" after ward data loads
      try {
        const newParcels = await getParcelsWithStatusNew();
        
        // Convert parcel responses to Feature format and add to map
        const parcelFeatures: Feature[] = newParcels
          .filter(p => p.geometry?.coordinates && Array.isArray(p.geometry.coordinates))
          .map(parcel => {
            const coords = parcel.geometry!.coordinates[0];
            const latLngGeometry: [number, number][] = coords.map(([lng, lat]) => [lat, lng]);
            
            return {
              id: parcel.pclId,
              type: 'parcel',
              geometry: coords.map(([lng, lat]) => ({ x: lng, y: lat })),
              latLngGeometry,
              area: parcel.tpltAr || 0,
              properties: {
                parcel_id: parcel.pclId,
                PCL_ID: parcel.pclId,
                locality: parcel.locality,
                tpltAr: parcel.tpltAr,
                plot_area: parcel.tpltAr,
                latitude: parcel.latitude,
                longitude: parcel.longitude,
                created_at: parcel.timeSt || new Date().toISOString(),
                created_by: 'System',
                updated_at: parcel.timeSt || new Date().toISOString(),
                updated_by: 'System',
                fileType: 'parcel',
              },
              status: 'approved' as const,
              coordinateSystem: 'wgs84' as const,
            };
          });

        setNewParcelFeatures(parcelFeatures);
      } catch (parcelError) {
        console.error('Failed to fetch parcels:', parcelError);
      }

      // 4. Fetch buildings with status "new" after parcels load
      try {
        const newBuildings: BuildingResponse[] = await getBuildingsWithStatusNew();

        const buildingFeatures: Feature[] = newBuildings
          .filter(b => b.geometry?.coordinates && Array.isArray(b.geometry.coordinates))
          .map(building => {
            const coords = building.geometry!.coordinates[0] || [];
            const latLngGeometry: [number, number][] = coords.map(([lng, lat]) => [lat, lng]);

            return {
              id: building.bldId,
              type: 'building',
              geometry: coords.map(([lng, lat]) => ({ x: lng, y: lat })),
              latLngGeometry,
              area: building.totpAr || 0,
              parentId: building.pclId,
              properties: {
                building_id: building.bldId,
                BLD_ID: building.bldId,
                parent_parcel_id: building.pclId,
                parcel_id: building.pclId,
                PCL_ID: building.pclId,
                building_type: building.bldType,
                latitude: building.latitude,
                longitude: building.longitude,
                created_at: building.timeSt || new Date().toISOString(),
                created_by: 'System',
                updated_at: building.timeSt || new Date().toISOString(),
                updated_by: 'System',
                fileType: 'building',
              },
              status: 'approved' as const,
              coordinateSystem: 'wgs84' as const,
            };
          });

        setNewBuildingFeatures(buildingFeatures);
      } catch (buildingError) {
        console.error('Failed to fetch buildings:', buildingError);
      }

      // Show all layers when load succeeds
      setWardLayerVisibility({
        ward_boundary: true,
        parcel: true,
        sector: true,
        building: true,
        road: true,
      });
      localStorage.setItem('wardLayerVisibility', JSON.stringify({
        ward_boundary: true,
        parcel: true,
        sector: true,
        building: true,
        road: true,
      }));
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load wards';
      console.error('Load wards failed:', msg, err);
      // Error logged only; no popup so UX is not interrupted when server is unreachable
    } finally {
      setIsLoadingWards(false);
      setIsLoadingBoundaries(false);
    }
  };

  // Load jobs to get tile layer URL and zoom range (so zoom-in doesn't go grey)
  useEffect(() => {
    const loadJobs = async () => {
      try {
        const jobs = await fetchJobs();
        const completedJob = jobs.find(job => job.status === 'COMPLETED' && job.tilesBaseUrlPattern);
        if (completedJob) {
          setTileLayerUrl(completedJob.tilesBaseUrlPattern);
          setTileLayerMaxZoom(completedJob.maxZoom ?? null);
        }
      } catch (error) {
        // Don't set error state, just log - tile layer is optional
      }
    };

    loadJobs();
  }, []);

  // Auto-load ward list + layer data on first mount/refresh (same as Load wards button); user can click Load wards again to reload after backend adds data
  const hasAutoLoadedWardsRef = useRef(false);
  useEffect(() => {
    if (hasAutoLoadedWardsRef.current) return;
    hasAutoLoadedWardsRef.current = true;
    handleLoadWards();
  }, []);

  // Handle programmatic feature selection from QA/QC view
  useEffect(() => {
    if (selectedFeatureId) {
      const feature = features.find(f => f.id === selectedFeatureId);
      if (feature) {
        setSelectedFeature(feature);
        setIsFeaturePanelOpen(true);
      }
    }
  }, [selectedFeatureId, features]);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Escape to cancel drawing or deselect
      if (e.key === 'Escape') {
        setDrawMode(null);
        setSelectedFeature(null);
        setIsFeaturePanelOpen(false);
      }
      // Delete key to delete selected feature
      if (e.key === 'Delete' && selectedFeature) {
        const featureName = selectedFeature.type === 'parcel' ? selectedFeature.properties.parcel_id :
          selectedFeature.type === 'building' ? selectedFeature.properties.building_id :
            'Portion';

        // Count children that will also be deleted
        let childrenCount = 0;
        let childrenText = '';

        if (selectedFeature.type === 'parcel') {
          const buildings = features.filter(f => f.type === 'building' && f.parentId === selectedFeature.id);
          const portions = features.filter(f => f.type === 'portion' && buildings.some(b => b.id === f.parentId));
          childrenCount = buildings.length + portions.length;
          if (childrenCount > 0) {
            childrenText = `\n\nThis will also delete ${buildings.length} building(s) and ${portions.length} portion(s).`;
          }
        } else if (selectedFeature.type === 'building') {
          const portions = features.filter(f => f.type === 'portion' && f.parentId === selectedFeature.id);
          childrenCount = portions.length;
          if (childrenCount > 0) {
            childrenText = `\n\nThis will also delete ${portions.length} portion(s).`;
          }
        }

        if (confirm(`⚠️ Delete ${selectedFeature.type} "${featureName}"?${childrenText}\n\nThis action cannot be undone.`)) {
          handleFeatureDelete(selectedFeature.id);
        }
      }
      // Ctrl/Cmd + S to save (disabled - data comes from API only)
      // if ((e.ctrlKey || e.metaKey) && e.key === 's') {
      //   e.preventDefault();
      //   // Save functionality removed - data is managed by backend API
      // }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedFeature, features]);

  const handleFeatureCreated = (feature: Feature) => {
    // Assign the currently selected ward number to the new feature
    const featureWithWard: Feature = {
      ...feature,
      properties: {
        ...feature.properties,
        wardNumber: selectedWardNumbers.length > 0 
          ? `Ward ${String(selectedWardNumbers[0]).padStart(2, '0')}` 
          : feature.properties.wardNumber || undefined,
        ward: selectedWardNumbers.length > 0 
          ? selectedWardNumbers[0] 
          : feature.properties.ward || undefined
      }
    };
    
    onFeaturesChange([...features, featureWithWard]);
    setSelectedFeature(featureWithWard);
    setIsFeaturePanelOpen(true);
    setDrawMode(null);
  };

  const handleFeatureClick = async (feature: Feature) => {
    if (String(feature.type) === 'ward_boundary') return; // Don't open details panel for ward boundary
    // Parcel or building: show info popup only when Info button is ON; when OFF, do nothing
    if (feature.type === 'parcel' || feature.type === 'building') {
      if (infoMode) {
        setInfoPopupFeature(feature);
        if (feature.type === 'building') {
          setBuildingInfoDetails(null);
          setBuildingInfoError(null);
          const bldId =
            feature.properties?.building_id ||
            feature.properties?.BLD_ID ||
            feature.id;
          if (!bldId) {
            setBuildingInfoError('Building ID is missing.');
            return;
          }
          try {
            setIsBuildingInfoLoading(true);
            const details = await getBuildingById(String(bldId));
            setBuildingInfoDetails(details);
          } catch (error) {
            const msg =
              error instanceof Error ? error.message : 'Failed to load building details.';
            setBuildingInfoError(msg);
          } finally {
            setIsBuildingInfoLoading(false);
          }
        }
        if (feature.type === 'parcel') {
          setParcelInfoDetails(null);
          setParcelInfoError(null);
          const pclId =
            feature.properties?.parcel_id ||
            feature.properties?.PCL_ID ||
            feature.id;
          if (!pclId) {
            setParcelInfoError('Parcel ID is missing.');
            return;
          }
          try {
            setIsParcelInfoLoading(true);
            const details = await getParcelById(String(pclId));
            setParcelInfoDetails(details);
          } catch (error) {
            const msg =
              error instanceof Error ? error.message : 'Failed to load parcel details.';
            setParcelInfoError(msg);
          } finally {
            setIsParcelInfoLoading(false);
          }
        }
      }
      return;
    }
    // Other types (e.g. portion): open right panel as before
    setSelectedFeature(feature);
    setIsFeaturePanelOpen(true);
  };

  const handleAreaAssignOff = () => {
    setSelectedFeature(null);
    setIsFeaturePanelOpen(false);
    setDrawMode(null);
  };

  const handleFeatureUpdate = (updatedFeature: Feature) => {
    onFeaturesChange(features.map(f => f.id === updatedFeature.id ? updatedFeature : f));
    setSelectedFeature(updatedFeature);
  };

  const handleFeatureDelete = (featureId: string) => {
    // Also delete child features (buildings when deleting parcel, portions when deleting building)
    const featureToDelete = features.find(f => f.id === featureId);
    const idsToDelete = [featureId];

    if (featureToDelete?.type === 'parcel') {
      // Find all buildings in this parcel
      const buildingIds = features
        .filter(f => f.type === 'building' && f.parentId === featureId)
        .map(b => b.id);
      idsToDelete.push(...buildingIds);

      // Find all portions in those buildings
      const portionIds = features
        .filter(f => f.type === 'portion' && buildingIds.includes(f.parentId || ''))
        .map(p => p.id);
      idsToDelete.push(...portionIds);
    } else if (featureToDelete?.type === 'building') {
      // Find all portions in this building
      const portionIds = features
        .filter(f => f.type === 'portion' && f.parentId === featureId)
        .map(p => p.id);
      idsToDelete.push(...portionIds);
    }

    onFeaturesChange(features.filter(f => !idsToDelete.includes(f.id)));
    setSelectedFeature(null);
    setIsFeaturePanelOpen(false);
  };

  const handleAddPortion = (portion: Feature) => {
    const portionIdCandidates = [
      portion.id,
      portion.properties?.portion_id,
      portion.properties?.assessment_form_row_id
    ].filter(Boolean);

    const existingIndex = features.findIndex(f => {
      if (f.type !== 'portion') {
        return false;
      }
      const existingIds = [
        f.id,
        f.properties?.portion_id,
        f.properties?.assessment_form_row_id
      ].filter(Boolean);
      return existingIds.some(id => portionIdCandidates.includes(id));
    });

    if (existingIndex !== -1) {
      const updatedFeatures = [...features];
      updatedFeatures[existingIndex] = portion;
      onFeaturesChange(updatedFeatures);
    } else {
      onFeaturesChange([...features, portion]);
    }
  };

  const toggleLayer = (layerId: string) => {
    setLayers(layers.map(layer =>
      layer.id === layerId ? { ...layer, visible: !layer.visible } : layer
    ));
  };

  const handleToolbarDelete = () => {
    if (!selectedFeature) return;

    const featureName = selectedFeature.type === 'parcel' ? selectedFeature.properties.parcel_id :
      selectedFeature.type === 'building' ? selectedFeature.properties.building_id :
        'Portion';

    // Count children that will also be deleted
    let childrenCount = 0;
    let childrenText = '';

    if (selectedFeature.type === 'parcel') {
      const buildings = features.filter(f => f.type === 'building' && f.parentId === selectedFeature.id);
      const portions = features.filter(f => f.type === 'portion' && buildings.some(b => b.id === f.parentId));
      childrenCount = buildings.length + portions.length;
      if (childrenCount > 0) {
        childrenText = `\n\nThis will also delete ${buildings.length} building(s) and ${portions.length} portion(s).`;
      }
    } else if (selectedFeature.type === 'building') {
      const portions = features.filter(f => f.type === 'portion' && f.parentId === selectedFeature.id);
      childrenCount = portions.length;
      if (childrenCount > 0) {
        childrenText = `\n\nThis will also delete ${portions.length} portion(s).`;
      }
    }

    if (confirm(`⚠️ Delete ${selectedFeature.type} "${featureName}"?${childrenText}\n\nThis action cannot be undone.`)) {
      handleFeatureDelete(selectedFeature.id);
    }
  };

  const handleSave = () => {
    // Save functionality - data is managed by backend API only
    // No-op: no UI popup
  };

  const handleSubmit = () => {
    const itemsToSubmit = features.filter(f => f.status === 'draft');
    if (itemsToSubmit.length === 0) {
      return;
    }

    if (confirm(`📤 Submit ${itemsToSubmit.length} item(s) to QA/QC for review?`)) {
      const updatedFeatures = features.map(f =>
        f.status === 'draft' ? {
          ...f,
          status: 'pending_qaqc' as const,
          properties: {
            ...f.properties,
            send_to_qaqc: true,
            updated_at: new Date().toISOString(),
            updated_by: f.properties.created_by || 'John Surveyor'
          }
        } : f
      );
      onFeaturesChange(updatedFeatures);

      // Clear selection and drawing state for fresh start
      setSelectedFeature(null);
      setIsFeaturePanelOpen(false);
      setDrawMode(null);

      // Show submission success dialog
      setSubmittedCount(itemsToSubmit.length);
      setShowSubmissionDialog(true);
    }
  };

  const handleContinueMapping = () => {
    setShowSubmissionDialog(false);
    // User stays on map view with cleared state
  };

  const handleViewQAQC = () => {
    setShowSubmissionDialog(false);
    // Parent component will handle tab switching
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('switchToQAQC'));
    }
  };

  // Function to manually reload GeoJSON data from API
  const handleReloadGeoJSON = async () => {
    setIsLoadingGeoJSON(true);
    setGeoJSONError(null);
    setHasLoadedGeoJSON(false); // Reset flag to allow reload

    try {
      // Get visible layer types - fetch the first visible type, or undefined to get all
      const visibleTypes: Array<'ward_boundary' | 'parcel' | 'sector' | 'building' | 'road'> = [];
      if (wardLayerVisibility.ward_boundary) visibleTypes.push('ward_boundary');
      if (wardLayerVisibility.parcel) visibleTypes.push('parcel');
      if (wardLayerVisibility.sector) visibleTypes.push('sector');
      if (wardLayerVisibility.building) visibleTypes.push('building');
      if (wardLayerVisibility.road) visibleTypes.push('road');
      
      const typeToFetch = visibleTypes.length > 0 ? visibleTypes[0] : undefined;
      
      const { features: apiFeatures, wardNumbers } = await fetchGeoJSONDataWithRetry(
        1,
        selectedWardNumbers.length > 0 ? selectedWardNumbers : undefined,
        typeToFetch
      );
      const enrichedFeatures = await mergePortionFeatures(apiFeatures);

      // Update ward numbers from API response
      if (wardNumbers.length > 0) {
        setAvailableWardNumbers(wardNumbers);
        if (selectedWardNumbers.length === 0 || !wardNumbers.includes(selectedWardNumbers[0])) {
          setSelectedWardNumbers([wardNumbers[0]]);
        }
      } else {
        const fallbackWardNumbers = extractWardNumbers(enrichedFeatures);
        if (fallbackWardNumbers.length > 0) {
          setAvailableWardNumbers(fallbackWardNumbers);
        }
      }

      // Replace all features with API data only (no merging)
      onFeaturesChange(enrichedFeatures);
      setHasLoadedGeoJSON(true);

      if (enrichedFeatures.length > 0) {
        alert(`✓ Successfully loaded ${enrichedFeatures.length} feature(s) from API`);
      } else {
        alert('ℹ No features found in API response');
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to load GeoJSON data';
      setGeoJSONError(errorMessage);
      // Clear features on error
      onFeaturesChange([]);
      // Show alert with troubleshooting info
      alert(`✗ Error loading GeoJSON data\n\n${errorMessage}\n\nPlease check:\n1. Backend server is running at http://192.168.100.154:8080\n2. Vite dev server terminal for proxy logs\n3. Browser Network tab for request details`);
    } finally {
      setIsLoadingGeoJSON(false);
    }
  };

  const handleWelcomeClose = () => {
    localStorage.setItem('gis_welcome_seen', 'true');
    setShowWelcome(false);
  };

  return (
    <div className="flex h-full min-h-0 relative flex-col overflow-hidden">
      {/* Welcome Guide */}
      <WelcomeGuide isOpen={showWelcome} onClose={handleWelcomeClose} />

      {/* Submission Success Dialog */}
      <AlertDialog open={showSubmissionDialog} onOpenChange={setShowSubmissionDialog}>
        <AlertDialogContent className="sm:max-w-md">
          <AlertDialogHeader>
            <div className="flex items-center gap-3 mb-2">
              <div className="p-3 bg-green-50 rounded-full">
                <CheckCircle2 className="w-6 h-6 text-green-600" />
              </div>
              <div>
                <AlertDialogTitle>Submission Successful!</AlertDialogTitle>
                <AlertDialogDescription className="mt-1">
                  {submittedCount} item(s) submitted to QA/QC for review
                </AlertDialogDescription>
              </div>
            </div>
          </AlertDialogHeader>

          <div className="py-4 px-4 bg-slate-50 rounded-lg">
            <p className="text-sm text-slate-600">
              Your features have been submitted for quality assurance review.
              You can now continue creating new features or review submitted items.
            </p>
          </div>

          <AlertDialogFooter className="flex-col sm:flex-row gap-2">
            <Button
              variant="outline"
              onClick={handleContinueMapping}
              className="gap-2 flex-1"
            >
              <MapIcon className="w-4 h-4" />
              Continue Mapping
            </Button>
            <Button
              onClick={handleViewQAQC}
              className="gap-2 flex-1 bg-blue-600 hover:bg-blue-700"
            >
              <ClipboardCheckIcon className="w-4 h-4" />
              View QA/QC Review
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <div className="flex-1 flex relative overflow-hidden min-h-0">
        {/* Layer panel (collapsible, toggled from left toolbar) - in flow so map shifts when open */}
        <LayerPanel
          layers={layers}
          features={filteredFeatures}
          isOpen={isPanelOpen}
          onToggle={() => setIsPanelOpen(!isPanelOpen)}
          onLayerToggle={toggleLayer}
          onFeatureSelect={handleFeatureClick}
        />

        {/* Main Map Area - full width; toolbar overlays on top */}
        <div className="flex-1 flex flex-col min-h-0 min-w-0 overflow-hidden relative">
          {/* Left toolbar overlays the map (absolute, so map runs full width underneath) */}
          <div className="absolute left-0 top-0 bottom-0 z-20 pointer-events-none">
            <div className="pointer-events-auto h-full">
              <MapLeftToolbar
                onZoomIn={() => mapCanvasRef.current?.zoomIn()}
                onZoomOut={() => mapCanvasRef.current?.zoomOut()}
                onLayersToggle={() => setIsPanelOpen((o) => !o)}
                drawMode={drawMode}
                onDrawModeChange={setDrawMode}
                selectedFeature={selectedFeature}
                onDelete={handleToolbarDelete}
                onSubmit={handleSubmit}
                baseMap={baseMap}
                onBaseMapChange={setBaseMap}
                wardLayerVisibility={wardLayerVisibility}
                onWardLayerVisibilityChange={handleWardLayerVisibilityChange}
                selectedWardNumbers={selectedWardNumbers}
                onSelectedWardNumbersChange={handleSelectedWardNumbersChange}
                availableWardNumbers={availableWardNumbers}
                onLoadWards={handleLoadWards}
                isLoadingWards={isLoadingWards}
                onAreaAssignOff={handleAreaAssignOff}
                infoMode={infoMode}
                onInfoModeChange={handleInfoModeChange}
              />
            </div>
          </div>

          {/* Search bar - top left of map (Portblair style) - offset so not under toolbar */}
          <div className="absolute top-4 left-20 z-20 w-80 max-w-[calc(100%-8rem)]">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
              <input
                type="text"
                placeholder="Search anything..."
                className="w-full h-10 pl-10 pr-4 bg-white/95 border border-slate-200 rounded-lg shadow-lg text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
          </div>

          {/* Fullscreen - top right of map */}
          <button
            type="button"
            className="absolute top-4 right-4 z-20 p-2.5 bg-white/95 border border-slate-200 rounded-lg shadow-lg text-slate-600 hover:bg-slate-50 hover:text-slate-800 transition-colors"
            title="Fullscreen"
          >
            <Maximize2 className="w-5 h-5" />
          </button>

          {/* Map Canvas */}
          <div className="flex-1 min-h-0 relative">
            {/* Info popup card (left side of map, first screenshot style) when user clicks parcel/building in info mode */}
            {infoPopupFeature && (infoPopupFeature.type === 'parcel' || infoPopupFeature.type === 'building') && (
              <div className="absolute top-4 left-4 z-30 w-80 max-h-[70vh] flex flex-col rounded-lg border border-slate-200 bg-white shadow-lg overflow-hidden">
                <div className="flex items-center justify-between px-4 py-2.5 bg-[#1e3a5f] shrink-0">
                  <h3 className="font-semibold text-white text-sm">
                    {infoPopupFeature.type === 'parcel' ? 'Parcels Info' : 'Building Info'}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setInfoPopupFeature(null)}
                    className="p-1 rounded hover:bg-white/20 text-white transition-colors"
                    aria-label="Close"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="overflow-y-auto p-3 text-sm">
                  {infoPopupFeature.type === 'building' ? (
                    <>
                      {isBuildingInfoLoading && (
                        <p className="text-xs text-slate-500">Loading building details...</p>
                      )}
                      {buildingInfoError && (
                        <p className="text-xs text-red-600">{buildingInfoError}</p>
                      )}
                      {buildingInfoDetails && !isBuildingInfoLoading && !buildingInfoError && (
                        <>
                          {Object.entries(buildingInfoDetails)
                            .filter(([key]) => {
                              if (key.startsWith('_')) return false;
                              if (key === 'geometry' || key === 'coordinates') return false;
                              return true;
                            })
                            .map(([key, value]) => {
                              const label = key
                                .replace(/_/g, ' ')
                                .replace(/([A-Z])/g, ' $1')
                                .replace(/^\w/, c => c.toUpperCase())
                                .trim();
                              const display =
                                value === null || value === undefined
                                  ? '—'
                                  : typeof value === 'object'
                                    ? JSON.stringify(value)
                                    : String(value);
                              return (
                                <div
                                  key={key}
                                  className="flex justify-between gap-2 py-1.5 border-b border-slate-100 last:border-0"
                                >
                                  <span className="text-slate-600 shrink-0">{label}:</span>
                                  <span className="text-slate-800 text-right break-all">
                                    {display || '—'}
                                  </span>
                                </div>
                              );
                            })}
                        </>
                      )}
                    </>
                  ) : (
                    <>
                      {isParcelInfoLoading && (
                        <p className="text-xs text-slate-500">Loading parcel details...</p>
                      )}
                      {parcelInfoError && (
                        <p className="text-xs text-red-600">{parcelInfoError}</p>
                      )}
                      {parcelInfoDetails && !isParcelInfoLoading && !parcelInfoError && (
                        <>
                          {Object.entries(parcelInfoDetails)
                            .filter(([key]) => {
                              if (key.startsWith('_')) return false;
                              if (key === 'geometry' || key === 'coordinates') return false;
                              return true;
                            })
                            .map(([key, value]) => {
                              const label = key
                                .replace(/_/g, ' ')
                                .replace(/([A-Z])/g, ' $1')
                                .replace(/^\w/, c => c.toUpperCase())
                                .trim();
                              const display =
                                value === null || value === undefined
                                  ? '—'
                                  : typeof value === 'object'
                                    ? JSON.stringify(value)
                                    : String(value);
                              return (
                                <div
                                  key={key}
                                  className="flex justify-between gap-2 py-1.5 border-b border-slate-100 last:border-0"
                                >
                                  <span className="text-slate-600 shrink-0">{label}:</span>
                                  <span className="text-slate-800 text-right break-all">
                                    {display || '—'}
                                  </span>
                                </div>
                              );
                            })}
                        </>
                      )}
                    </>
                  )}
                </div>
              </div>
            )}
            <MapCanvas
              ref={mapCanvasRef}
              key={canvasKey}
              features={filteredFeatures}
              layers={layers}
              drawMode={drawMode}
              selectedFeature={selectedFeature}
              selectedFeatureId={selectedFeatureId}
              baseMap={baseMap}
              tileLayerUrl={tileLayerUrl}
              tileLayerMaxZoom={tileLayerMaxZoom}
              onFeatureCreated={handleFeatureCreated}
              onFeatureClick={handleFeatureClick}
              onFeatureUpdate={handleFeatureUpdate}
            />
          </div>

          {/* Attribution - bottom right of map (Portblair style) */}
          <div className="absolute bottom-2 right-2 z-10 flex items-center gap-2 text-[10px] text-slate-500 bg-white/80 px-2 py-1 rounded shadow">
            <span>© OpenStreetMap contributors</span>
          </div>
        </div>

        {/* Right Panel - Feature Details (only this panel scrolls) */}
        <FeaturePanel
          feature={selectedFeature}
          isOpen={isFeaturePanelOpen}
          onClose={() => {
            setIsFeaturePanelOpen(false);
            setSelectedFeature(null);
          }}
          onUpdate={handleFeatureUpdate}
          onDelete={handleFeatureDelete}
          onAddPortion={handleAddPortion}
          features={features}
          isEditModeActive={drawMode === 'edit'}
        />
      </div>
    </div>
  );
}
