import React, { useState } from 'react';
import { Layer, Feature } from '../types';
import { ChevronLeft, Eye, EyeOff, Layers, Search, Info, Shield } from 'lucide-react';
import { Input } from '../ui/input';
import { ScrollArea } from '../ui/scroll-area';
import { Badge } from '../ui/badge';
import { Separator } from '../ui/separator';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '../ui/collapsible';
import { LAYER_PANEL, COMMON } from '../../constants/strings';

interface LayerPanelProps {
  layers: Layer[];
  features: Feature[];
  isOpen: boolean;
  onToggle: () => void;
  onLayerToggle: (layerId: string) => void;
  onFeatureSelect: (feature: Feature) => void;
}

export default function LayerPanel({
  layers,
  features,
  isOpen,
  onToggle,
  onLayerToggle,
  onFeatureSelect
}: LayerPanelProps) {
  const storedUiLabels = (() => {
    if (typeof window === 'undefined') return {};
    const raw = localStorage.getItem('gis_ui_labels');
    if (!raw) return {};
    try {
      const parsed = JSON.parse(raw) as Record<string, string>;
      return parsed ?? {};
    } catch {
      return {};
    }
  })();
  const t = (key: string, fallback: string) => storedUiLabels[key] || fallback;
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedLayers, setExpandedLayers] = useState<string[]>(['parcels', 'buildings']);
  const SHOW_BOUNDARY_LAYERS = false;

  const toggleLayerExpand = (layerId: string) => {
    setExpandedLayers(prev =>
      prev.includes(layerId)
        ? prev.filter(id => id !== layerId)
        : [...prev, layerId]
    );
  };

  // Helper to check if feature is a zone/boundary (should not be shown in parcel list)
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

  // Helper to extract parcel ID (e.g. PL00000029, PA00001, etc.)
  const getParcelId = (feature: Feature): string => {
    if (feature.type !== 'parcel') return '';
    const id =
      feature.properties?.parcel_id ||
      feature.properties?.parcel_row_id ||
      feature.properties?.PCL_ID ||
      feature.properties?.pclId ||
      feature.id ||
      '';
    const idStr = String(id).trim();
    return idStr;
  };

  // Helper to extract building ID (e.g. BL00000003, parcel-based IDs, etc.)
  const getBuildingId = (feature: Feature): string => {
    if (feature.type !== 'building') return '';
    const id =
      feature.properties?.BLD_ID ||
      feature.properties?.bldId ||
      feature.properties?.building_id ||
      feature.properties?.building_row_id ||
      feature.id ||
      '';
    const idStr = String(id).trim();
    return idStr;
  };

  // Helper to extract portion ID (e.g. AS0000546, assessment_form_row_id/PTIN formats)
  const getPortionId = (feature: Feature): string => {
    if (feature.type !== 'portion') return '';
    // Check for portion ID in various formats
    const id =
      feature.properties?.portion_id ||
      feature.properties?.portionId ||
      feature.properties?.assessment_form_row_id ||
      feature.properties?.ASSESSMENT_FORM_ROW_ID ||
      feature.properties?.ptin ||
      feature.properties?.PTIN ||
      feature.id ||
      '';
    const idStr = String(id).trim();
    return idStr;
  };

  // Helper to get the correct area for each feature type
  const getFeatureArea = (feature: Feature): number | undefined => {
    if (feature.type === 'building') {
      // For buildings, check building_area first, then area
      const buildingArea = feature.properties?.building_area;
      if (typeof buildingArea === 'number' && Number.isFinite(buildingArea) && buildingArea > 0) {
        return buildingArea;
      }
      // Fallback to feature.area
      if (typeof feature.area === 'number' && Number.isFinite(feature.area) && feature.area > 0) {
        return feature.area;
      }
      return undefined;
    } else if (feature.type === 'parcel') {
      // For parcels, check plot_area first, then area
      const plotArea = feature.properties?.plot_area;
      if (typeof plotArea === 'number' && Number.isFinite(plotArea) && plotArea > 0) {
        return plotArea;
      }
      // Fallback to feature.area
      if (typeof feature.area === 'number' && Number.isFinite(feature.area) && feature.area > 0) {
        return feature.area;
      }
      return undefined;
    } else {
      // For portions, just use feature.area
      return feature.area;
    }
  };

  const getLayerFeatures = (layerId: string) => {
    return features.filter(f => {
      if (layerId === 'parcels') {
        // Only show parcels (exclude zone/boundary and ensure it has valid parcel ID)
        if (f.type !== 'parcel' || isZoneOrBoundaryFeature(f)) return false;
        const parcelId = getParcelId(f);
        return parcelId.length > 0; // Only show if has valid parcel ID
      }
      if (layerId === 'buildings') {
        // Only show buildings with valid building ID
        if (f.type !== 'building') return false;
        const buildingId = getBuildingId(f);
        return buildingId.length > 0; // Only show if has valid building ID
      }
      if (layerId === 'portions') {
        // Only show portions with valid portion ID
        if (f.type !== 'portion') return false;
        return true; // Show all portions (they might have owner_name as fallback)
      }
      return false;
    });
  };

  const filteredFeatures = (layerFeatures: Feature[]) => {
    if (!searchQuery) return layerFeatures;
    return layerFeatures.filter(f => {
      const searchLower = searchQuery.toLowerCase();
      if (f.type === 'parcel') {
        const parcelId = getParcelId(f).toLowerCase();
        return parcelId.includes(searchLower) ||
               f.properties.colony?.toLowerCase().includes(searchLower);
      }
      if (f.type === 'building') {
        const buildingId = getBuildingId(f).toLowerCase();
        return buildingId.includes(searchLower) ||
               f.properties.building_name?.toLowerCase().includes(searchLower);
      }
      if (f.type === 'portion') {
        const portionId = getPortionId(f).toLowerCase();
        return portionId.includes(searchLower) ||
               f.properties.owner_name?.toLowerCase().includes(searchLower) ||
               f.properties.door_no?.toLowerCase().includes(searchLower) ||
               f.properties.ptin?.toLowerCase().includes(searchLower);
      }
      return false;
    });
  };

  const boundaryFeatures = features.filter(
    (f) => f.type === 'parcel' && isZoneOrBoundaryFeature(f)
  );
  const filteredBoundaryFeatures = filteredFeatures(boundaryFeatures);

  return (
    <>
      {isOpen && (
        <div className="w-80 min-h-0 bg-white border-r border-slate-200 flex flex-col shadow-lg overflow-hidden">
          {/* Panel Header */}
          <div className="px-4 py-4 border-b border-slate-200 bg-linear-to-r from-slate-50 to-white">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className="p-1.5 bg-blue-100 rounded-lg">
                  <Layers className="w-4 h-4 text-blue-600" />
                </div>
                <h2 className="text-slate-800">{t('LAYER_PANEL_LAYERS', LAYER_PANEL.LAYERS)}</h2>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onToggle();
                }}
                className="p-1.5 hover:bg-slate-100 rounded-lg transition-colors"
              >
                <ChevronLeft className="w-4 h-4 text-slate-600" />
              </button>
            </div>
            
            {/* Search */}
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                placeholder={t('LAYER_PANEL_SEARCH_FEATURES', LAYER_PANEL.SEARCH_FEATURES)}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 h-9"
              />
            </div>
          </div>

          {/* Layers List - only this area scrolls; map stays fixed */}
          <ScrollArea className="flex-1 min-h-0 overflow-hidden">
            <div className="flex flex-col">
            <div className="p-2">
              {layers.map((layer) => {
                const layerFeatures = getLayerFeatures(layer.id);
                const filtered = filteredFeatures(layerFeatures);
                const isExpanded = expandedLayers.includes(layer.id);

                return (
                  <Collapsible
                    key={layer.id}
                    open={isExpanded}
                    onOpenChange={() => toggleLayerExpand(layer.id)}
                    className="mb-1"
                  >
                    <div className="rounded-lg border border-slate-200 bg-white">
                      {/* Layer Header */}
                      <div className="flex items-center gap-2 p-2">
                        <button
                          onClick={() => onLayerToggle(layer.id)}
                          className="p-1 hover:bg-slate-100 rounded"
                        >
                          {layer.visible ? (
                            <Eye className="w-4 h-4 text-slate-600" />
                          ) : (
                            <EyeOff className="w-4 h-4 text-slate-400" />
                          )}
                        </button>
                        
                        <div
                          className="w-4 h-4 rounded border border-slate-300"
                          style={{ backgroundColor: layer.color + '40' }}
                        />
                        
                        <CollapsibleTrigger className="flex-1 flex items-center justify-between hover:bg-slate-50 px-2 py-1 rounded">
                          <span className="text-sm text-slate-700">
                            {layer.id === 'parcels'
                              ? t('MAP_PARCEL', layer.name)
                              : layer.id === 'buildings'
                                ? t('MAP_BUILDING', layer.name)
                                : layer.id === 'portions'
                                  ? t('DATA_TABLE_PORTIONS', layer.name)
                                  : layer.name}
                          </span>
                          <Badge variant="secondary" className="text-xs">
                            {layerFeatures.length}
                          </Badge>
                        </CollapsibleTrigger>
                      </div>

                      {/* Layer Features */}
                      <CollapsibleContent>
                        <Separator />
                        <div className="p-2 bg-slate-50">
                          {filtered.length === 0 ? (
                            <div className="text-xs text-slate-400 text-center py-2">
                              {t('LAYER_PANEL_NO_FEATURES', LAYER_PANEL.NO_FEATURES)}
                            </div>
                          ) : (
                            <div className="space-y-1 max-h-60 overflow-y-auto">
                              {filtered.map((feature) => {
                                // Get the correct ID based on feature type
                                let displayId = '';
                                if (feature.type === 'parcel') {
                                  displayId = getParcelId(feature) || t('FEATURE_PANEL_NEW_PARCEL', 'Unnamed Parcel');
                                } else if (feature.type === 'building') {
                                  displayId = getBuildingId(feature) || t('FEATURE_PANEL_UNNAMED_BUILDING', 'Unnamed Building');
                                } else if (feature.type === 'portion') {
                                  // For portions, show ID if available, otherwise owner name
                                  const portionId = getPortionId(feature);
                                  displayId = portionId || feature.properties?.owner_name || feature.properties?.ptin || t('FEATURE_PANEL_PORTION_DETAILS', 'Unnamed Portion');
                                }

                                // Get the correct area for this feature type
                                const featureArea = getFeatureArea(feature);

                                return (
                                  <button
                                    key={feature.id}
                                    onClick={() => onFeatureSelect(feature)}
                                    className="w-full text-left px-3 py-2 rounded hover:bg-white border border-transparent hover:border-slate-200 transition-colors"
                                  >
                                    <div className="flex items-center justify-between">
                                      <span className="text-xs text-slate-700 font-medium">
                                        {displayId}
                                      </span>
                                      {featureArea !== undefined && featureArea > 0 ? (
                                        <span className="text-xs text-slate-500">
                                          {featureArea.toFixed(0)} m²
                                        </span>
                                      ) : feature.type !== 'portion' ? (
                                        <span className="text-xs text-slate-400">
                                          0 m²
                                        </span>
                                      ) : null}
                                    </div>
                                    {feature.type === 'building' && feature.properties.building_name && (
                                      <div className="text-xs text-slate-500 mt-0.5">
                                        {feature.properties.building_name}
                                      </div>
                                    )}
                                    {feature.type === 'portion' && (
                                      <>
                                        {getPortionId(feature) && (
                                          <div className="text-xs text-slate-500 mt-0.5">
                                            {feature.properties?.owner_name && `${LAYER_PANEL.OWNER} ${feature.properties.owner_name}`}
                                          </div>
                                        )}
                                        {feature.properties.door_no && (
                                          <div className="text-xs text-slate-500 mt-0.5">
                                            {LAYER_PANEL.DOOR} {feature.properties.door_no}
                                          </div>
                                        )}
                                      </>
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      </CollapsibleContent>
                    </div>
                  </Collapsible>
                );
              })}

              {SHOW_BOUNDARY_LAYERS && boundaryFeatures.length > 0 && (
                <div className="mt-4 p-3 border border-dashed border-slate-300 rounded-xl bg-slate-50/80">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2 text-slate-700 font-medium">
                      <Shield className="w-4 h-4 text-blue-600" />
                      {LAYER_PANEL.BOUNDARY_LAYERS}
                    </div>
                    <Badge variant="secondary" className="text-xs">
                      {boundaryFeatures.length}
                    </Badge>
                  </div>
                  <p className="text-xs text-slate-500 mb-3">
                    {LAYER_PANEL.BOUNDARY_DESCRIPTION}
                  </p>
                  <div className="space-y-1">
                    {filteredBoundaryFeatures.length === 0 ? (
                      <div className="text-xs text-slate-400 text-center py-2 bg-white rounded-lg border border-slate-200">
                        {LAYER_PANEL.NO_MATCHING_BOUNDARIES}
                      </div>
                    ) : (
                      filteredBoundaryFeatures.map((feature) => (
                        <button
                          key={feature.id}
                          onClick={() => onFeatureSelect(feature)}
                          className="w-full text-left px-3 py-2 rounded-lg bg-white border border-slate-200 hover:border-blue-300 hover:bg-blue-50 transition-colors"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-medium text-slate-700">
                              {feature.properties?.name ||
                                feature.properties?.parcel_id ||
                                feature.id}
                            </span>
                            <Badge variant="outline" className="text-[10px] uppercase tracking-wide">
                              {LAYER_PANEL.BOUNDARY_BADGE}
                            </Badge>
                          </div>
                          {feature.area && (
                            <div className="text-[11px] text-slate-500 mt-1">
                              {LAYER_PANEL.APPROX_AREA_COVERAGE} {feature.area.toFixed(0)} m²
                            </div>
                          )}
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Legend - inside scroll area so it scrolls with the form */}
            <div className="border-t border-slate-200 p-3 mt-2">
              <div className="flex items-center gap-2 mb-2">
                <Info className="w-4 h-4 text-slate-500" />
                <span className="text-xs text-slate-600">{t('LAYER_PANEL_LEGEND', LAYER_PANEL.LEGEND)}</span>
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-xs">
                  <div className="w-3 h-3 border-2 border-blue-500 bg-blue-500/20 rounded"></div>
                  <span className="text-slate-600">{t('LAYER_PANEL_PARCELS_DRAW', LAYER_PANEL.PARCELS_DRAW)}</span>
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <div className="w-3 h-3 border-2 border-orange-500 bg-orange-500/40 rounded"></div>
                  <span className="text-slate-600">{t('LAYER_PANEL_BUILDINGS_DRAW', LAYER_PANEL.BUILDINGS_DRAW)}</span>
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <div className="w-3 h-3 bg-purple-500 rounded"></div>
                  <span className="text-slate-600">{t('LAYER_PANEL_PORTIONS_DATA_ONLY', LAYER_PANEL.PORTIONS_DATA_ONLY)}</span>
                </div>
              </div>
            </div>
          </div>
          </ScrollArea>
        </div>
      )}
    </>
  );
}
