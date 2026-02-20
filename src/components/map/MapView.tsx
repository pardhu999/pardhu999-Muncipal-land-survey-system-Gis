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
import { CheckCircle2, MapIcon, ClipboardCheckIcon, Search, Maximize2 } from 'lucide-react';
import { fetchGeoJSONDataWithRetry, fetchJobs, extractWardNumbers, fetchWardFeaturesAllTypes } from '../../api/mapViewapi';
import { mergePortionFeatures } from '../../utils/portionFeatures';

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
  const [isLoadingGeoJSON, setIsLoadingGeoJSON] = useState(false);
  const [geoJSONError, setGeoJSONError] = useState<string | null>(null);
  const [hasLoadedGeoJSON, setHasLoadedGeoJSON] = useState(() => features.length > 0);
  const [tileLayerUrl, setTileLayerUrl] = useState<string | null>(null);
  const [tileLayerMaxZoom, setTileLayerMaxZoom] = useState<number | null>(null);

  // Map Layers: ward boundary, parcel, sector, building, road (from /api/geojson)
  const [wardLayerVisibility, setWardLayerVisibility] = useState<WardLayerVisibility>({
    ward_boundary: true,
    parcel: false,
    sector: true,
    building: false,
    road: false,
  });
  const [selectedWardNumbers, setSelectedWardNumbers] = useState<number[]>([6]);
  const [availableWardNumbers, setAvailableWardNumbers] = useState<number[]>([]);
  const [isLoadingWards, setIsLoadingWards] = useState(false);
  const [wardBoundaryFeatures, setWardBoundaryFeatures] = useState<Feature[]>([]);
  const [isLoadingBoundaries, setIsLoadingBoundaries] = useState(false);
  const mapCanvasRef = useRef<MapCanvasRef>(null);

  // When Layers panel opens/closes, map container size changes; tell Leaflet to reflow after layout
  useEffect(() => {
    const id = requestAnimationFrame(() => mapCanvasRef.current?.invalidateSize());
    return () => cancelAnimationFrame(id);
  }, [isPanelOpen]);

  const handleWardLayerVisibilityChange = (layer: WardLayerKey, visible: boolean) => {
    setWardLayerVisibility(prev => ({ ...prev, [layer]: visible }));
  };

  const handleSelectedWardNumbersChange = (wards: number[]) => {
    // Allow empty selection (will show all features when no wards selected)
    setSelectedWardNumbers(wards);
  };

  // Fetch ALL ward features in ONE API call when wards are selected
  useEffect(() => {
    const loadWardFeatures = async () => {
      if (selectedWardNumbers.length === 0) {
        setWardBoundaryFeatures([]);
        return;
      }

      setIsLoadingBoundaries(true);
      try {
        // Single API call – fetches all types (boundary, parcel, sector, building, road)
        const allFeatures = await fetchWardFeaturesAllTypes(selectedWardNumbers);

        setWardBoundaryFeatures(allFeatures);

        if (allFeatures.length > 0) {
          onFeaturesChange(allFeatures);
        }
      } catch (error) {
        console.error('Failed to load ward features:', error);
        setWardBoundaryFeatures([]);
      } finally {
        setIsLoadingBoundaries(false);
      }
    };

    loadWardFeatures();
  }, [selectedWardNumbers, onFeaturesChange]);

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

  // Filter features by selected ward numbers and visible layer types (client-side)
  const getFilteredFeatures = (): Feature[] => {
    if (selectedWardNumbers.length === 0) {
      return features;
    }

    return wardBoundaryFeatures.filter((feature) => {
      const featureWard = getFeatureWardNumber(feature);
      if (featureWard !== null && !selectedWardNumbers.includes(featureWard)) {
        return false;
      }

      // Filter by visible layer types
      const fileType = (feature.properties?.fileType ?? feature.type ?? '').toString().toLowerCase();
      if (fileType.includes('boundary') || fileType.includes('ward_boundary')) {
        return wardLayerVisibility.ward_boundary;
      }
      if (fileType.includes('parcel')) return wardLayerVisibility.parcel;
      if (fileType.includes('sector')) return wardLayerVisibility.sector;
      if (fileType.includes('building')) return wardLayerVisibility.building;
      if (fileType.includes('road')) return wardLayerVisibility.road;

      // Fallback by feature.type
      if (feature.type === 'building') return wardLayerVisibility.building;
      if (feature.type === 'parcel') return wardLayerVisibility.parcel;

      return true; // Include if type unknown
    });
  };

  const filteredFeatures = getFilteredFeatures();

  const handleLoadWards = async () => {
    setIsLoadingWards(true);
    try {
      // Single API call – fetches all types for selected ward(s)
      const apiFeatures = await fetchWardFeaturesAllTypes(
        selectedWardNumbers.length > 0 ? selectedWardNumbers : [6]
      );
      const enrichedFeatures = await mergePortionFeatures(apiFeatures);

      setWardBoundaryFeatures(enrichedFeatures);

      const wardNumbers = extractWardNumbers(enrichedFeatures);
      if (wardNumbers.length > 0) {
        setAvailableWardNumbers(wardNumbers);
        if (selectedWardNumbers.length === 0 || !wardNumbers.includes(selectedWardNumbers[0])) {
          setSelectedWardNumbers([wardNumbers[0]]);
        }
      }

      onFeaturesChange(enrichedFeatures);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load wards';
      alert(`Could not load wards: ${msg}`);
    } finally {
      setIsLoadingWards(false);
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

  // Load GeoJSON data from API on component mount
  // Only show data from backend API, no localStorage or mock data
  useEffect(() => {
    const loadGeoJSONData = async () => {
      // Only load once
      if (hasLoadedGeoJSON) {
        return;
      }

      setIsLoadingGeoJSON(true);
      setGeoJSONError(null);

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

        // Use ward numbers from API response (extracted from raw data)
        if (wardNumbers.length > 0) {
          setAvailableWardNumbers(wardNumbers);
          // Auto-select first ward if none selected or selected ward not available
          if (selectedWardNumbers.length === 0 || !wardNumbers.includes(selectedWardNumbers[0])) {
            setSelectedWardNumbers([wardNumbers[0]]);
          }
        } else {
          // Fallback: extract from converted features
          const fallbackWardNumbers = extractWardNumbers(enrichedFeatures);
          if (fallbackWardNumbers.length > 0) {
            setAvailableWardNumbers(fallbackWardNumbers);
            if (selectedWardNumbers.length === 0 || !fallbackWardNumbers.includes(selectedWardNumbers[0])) {
              setSelectedWardNumbers([fallbackWardNumbers[0]]);
            }
          }
        }

        // Replace all features with API data only (no merging with localStorage)
        onFeaturesChange(enrichedFeatures);

        setHasLoadedGeoJSON(true);
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Failed to load GeoJSON data';
        setGeoJSONError(errorMessage);
        // Clear features on error to ensure only API data is shown
        onFeaturesChange([]);
      } finally {
        setIsLoadingGeoJSON(false);
      }
    };

    loadGeoJSONData();
  }, [hasLoadedGeoJSON, onFeaturesChange]); // Only run on mount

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

  const handleFeatureClick = (feature: Feature) => {
    setSelectedFeature(feature);
    setIsFeaturePanelOpen(true);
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

  const handleUploadPhoto = () => {
    if (!selectedFeature) {
      alert('ℹ Please select a feature first to upload a photo.');
      return;
    }
    // In real app, would open file picker
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (file) {
        alert(`✓ Photo "${file.name}" would be uploaded for ${selectedFeature.type} ${selectedFeature.type === 'parcel' ? selectedFeature.properties.parcel_id : selectedFeature.properties.building_id}`);
      }
    };
    input.click();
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
                onUploadPhoto={handleUploadPhoto}
                baseMap={baseMap}
                onBaseMapChange={setBaseMap}
                wardLayerVisibility={wardLayerVisibility}
                onWardLayerVisibilityChange={handleWardLayerVisibilityChange}
                selectedWardNumbers={selectedWardNumbers}
                onSelectedWardNumbersChange={handleSelectedWardNumbersChange}
                availableWardNumbers={availableWardNumbers}
                onLoadWards={handleLoadWards}
                isLoadingWards={isLoadingWards}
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
            <MapCanvas
              ref={mapCanvasRef}
              key={canvasKey}
              features={filteredFeatures}
              layers={layers}
              drawMode={drawMode}
              selectedFeature={selectedFeature}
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
