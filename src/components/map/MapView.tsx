import React, { useState, useEffect } from 'react';
import LayerPanel from '../panels/LayerPanel';
import MapToolbar from './MapToolbar';
import FeaturePanel from '../panels/FeaturePanel';
import MapCanvas from './MapCanvas';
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
import { CheckCircle2, MapIcon, ClipboardCheckIcon, Loader2 } from 'lucide-react';
import { fetchGeoJSONDataWithRetry, fetchJobs } from '../../api/mapViewapi';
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
        const apiFeatures = await fetchGeoJSONDataWithRetry(1, 30000); // Single attempt with 30s timeout
        const enrichedFeatures = await mergePortionFeatures(apiFeatures);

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
    onFeaturesChange([...features, feature]);
    setSelectedFeature(feature);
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
    // Save functionality removed - data is managed by backend API only
    // Features are loaded from API and should be saved through API endpoints
    alert('ℹ Data is managed by the backend API. Use API endpoints to save features.');
  };

  const handleSubmit = () => {
    const itemsToSubmit = features.filter(f => f.status === 'draft');
    if (itemsToSubmit.length === 0) {
      alert('ℹ No new items to submit. All items are already in QA/QC queue.');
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

  const handleNewSession = () => {
    // Reload data from API to get fresh data
    if (confirm(`🆕 Start a new map session?\n\nThis will reload data from the backend API and reset the canvas.`)) {
      // Clear selection and drawing state
      setSelectedFeature(null);
      setIsFeaturePanelOpen(false);
      setDrawMode(null);

      // Force canvas remount to clear any drawing state
      setCanvasKey(prev => prev + 1);

      // Reload data from API
      setHasLoadedGeoJSON(false);
      handleReloadGeoJSON();
    }
  };

  // Function to manually reload GeoJSON data from API
  const handleReloadGeoJSON = async () => {
    setIsLoadingGeoJSON(true);
    setGeoJSONError(null);
    setHasLoadedGeoJSON(false); // Reset flag to allow reload

    try {
      const apiFeatures = await fetchGeoJSONDataWithRetry(1, 30000); // Single attempt with 30s timeout
      const enrichedFeatures = await mergePortionFeatures(apiFeatures);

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

  // Helper to check if feature is a zone/boundary (should not be counted as parcel)
  const isZoneOrBoundaryFeature = (f: Feature): boolean => {
    if (f.properties?.is_zone_boundary === true) return true;
    const idOrName = f.id || f.properties?.name || f.properties?.parcel_id || '';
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

  const parcelCount = features.filter(f => f.type === 'parcel' && !isZoneOrBoundaryFeature(f)).length;
  const buildingCount = features.filter(f => f.type === 'building').length;
  const portionCount = features.filter(f => f.type === 'portion').length;

  const handleWelcomeClose = () => {
    localStorage.setItem('gis_welcome_seen', 'true');
    setShowWelcome(false);
  };

  return (
    <div className="flex h-full min-h-0 relative flex-col overflow-hidden">
      {/* Welcome Guide */}
      <WelcomeGuide isOpen={showWelcome} onClose={handleWelcomeClose} />

      {/* Loading Indicator */}
      {isLoadingGeoJSON && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 z-50 bg-white rounded-lg shadow-lg px-4 py-3 flex items-center gap-3 border border-blue-200">
          <Loader2 className="w-5 h-5 text-blue-600 animate-spin" />
          <span className="text-sm font-medium text-slate-700">Loading GeoJSON data from API...</span>
        </div>
      )}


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
        {/* Left Sidebar - Layer Panel */}
        <LayerPanel
          layers={layers}
          features={features}
          isOpen={isPanelOpen}
          onToggle={() => setIsPanelOpen(!isPanelOpen)}
          onLayerToggle={toggleLayer}
          onFeatureSelect={handleFeatureClick}
        />

        {/* Main Map Area - static, no scroll */}
        <div className="flex-1 flex flex-col min-h-0 overflow-hidden relative">
          {/* Top Toolbar */}
          <MapToolbar
            drawMode={drawMode}
            onDrawModeChange={setDrawMode}
            selectedFeature={selectedFeature}
            baseMap={baseMap}
            onBaseMapChange={setBaseMap}
            onDelete={handleToolbarDelete}
            onSave={handleSave}
            onSubmit={handleSubmit}
            onUploadPhoto={handleUploadPhoto}
            onNewSession={handleNewSession}
          />

          {/* Map Canvas - fills remaining space, does not scroll */}
          <div className="flex-1 min-h-0 relative">
          <MapCanvas
            key={canvasKey}
            features={features}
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

      {/* Status Bar */}
      <div className="bg-slate-800 border-t border-slate-700 px-4 py-2 flex items-center justify-between text-xs text-slate-300">
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
            <span>Parcels: {parcelCount}</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 bg-orange-500 rounded-full"></div>
            <span>Buildings: {buildingCount}</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 bg-purple-500 rounded-full"></div>
            <span>Portions: {portionCount}</span>
          </div>
          <div className="h-4 w-px bg-slate-600 mx-2"></div>
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 bg-slate-500 rounded-full"></div>
            <span>Draft: {features.filter(f => f.status === 'draft').length}</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 bg-yellow-500 rounded-full animate-pulse"></div>
            <span>Pending: {features.filter(f => f.status === 'pending_qaqc').length}</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 bg-green-500 rounded-full"></div>
            <span>Approved: {features.filter(f => f.status === 'approved').length}</span>
          </div>
        </div>
        <div className="flex items-center gap-6">
          {selectedFeature && (
            <span className="text-blue-400">
              Selected:{' '}
              {selectedFeature.type === 'parcel'
                ? selectedFeature.properties.parcel_id ||
                selectedFeature.properties.parcel_row_id ||
                selectedFeature.id
                : selectedFeature.type === 'building'
                  ? selectedFeature.properties.building_id
                  : 'Portion'}
            </span>
          )}
          {drawMode && (
            <span className="text-green-400 flex items-center gap-2">
              <span className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></span>
              Drawing {drawMode}
            </span>
          )}
          <span className="text-slate-400">
            Base Map: {baseMap === 'osm' ? 'OpenStreetMap' : baseMap === 'satellite' ? 'Satellite' : 'Streets'}
          </span>
        </div>
      </div>
    </div>
  );
}
