import React, { useState } from 'react';
import { DrawMode, Feature } from '../types';
import {
  ZoomIn,
  ZoomOut,
  Layers,
  Pentagon,
  Square,
  PenLine,
  Edit3,
  Trash2,
  MousePointer,
  Send,
  UserMinus,
  MapPinned,
  HelpCircle,
  Info,
} from 'lucide-react';
import { Button } from '../ui/button';
import { Checkbox } from '../ui/checkbox';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '../ui/dropdown-menu';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '../ui/collapsible';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '../ui/tooltip';
import { cn } from '../ui/utils';
import type { WardLayerVisibility, WardLayerKey } from './MapToolbar';

const defaultWardLayerVisibility: WardLayerVisibility = {
  ward_boundary: true,
  parcel: false,
  sector: true,
  building: false,
  road: false,
};

const ICON_BTN =
  'flex items-center justify-center w-7 h-7 rounded-full bg-slate-600 text-white transition-colors shadow-sm hover:bg-slate-700 active:bg-pink-500 active:hover:bg-pink-600';
const ICON_SZ = 'w-3.5 h-3.5';

interface MapLeftToolbarProps {
  onZoomIn: () => void;
  onZoomOut: () => void;
  onLayersToggle: () => void;
  drawMode: DrawMode;
  onDrawModeChange: (mode: DrawMode) => void;
  selectedFeature: Feature | null;
  onDelete?: () => void;
  onSubmit?: () => void;
  baseMap: 'osm' | 'satellite' | 'streets';
  onBaseMapChange: (baseMap: 'osm' | 'satellite' | 'streets') => void;
  wardLayerVisibility?: WardLayerVisibility;
  onWardLayerVisibilityChange?: (layer: WardLayerKey, visible: boolean) => void;
  selectedWardNumbers?: number[];
  onSelectedWardNumbersChange?: (wards: number[]) => void;
  availableWardNumbers?: number[];
  onLoadWards?: () => void;
  isLoadingWards?: boolean;
  infoMode?: boolean;
  onInfoModeChange?: (on: boolean) => void;
  /** Toggle visibility of saved assign areas on the map */
  onOpenAssignAreas?: () => void;
  /** Whether saved assign areas are currently visible */
  isAssignViewOn?: boolean;
  /** Whether assign draw mode is currently active */
  isAssignDrawOn?: boolean;
}

const formatWardLabel = (n: number) => `Ward ${String(n).padStart(2, '0')}`;

export default function MapLeftToolbar({
  onZoomIn,
  onZoomOut,
  onLayersToggle,
  drawMode,
  onDrawModeChange,
  selectedFeature,
  onDelete,
  onSubmit,
  baseMap,
  onBaseMapChange,
  wardLayerVisibility = defaultWardLayerVisibility,
  onWardLayerVisibilityChange,
  selectedWardNumbers = [],
  onSelectedWardNumbersChange,
  availableWardNumbers = [],
  onLoadWards,
  isLoadingWards = false,
  infoMode = false,
  onInfoModeChange,
  onOpenAssignAreas,
  isAssignViewOn = false,
  isAssignDrawOn = false,
}: MapLeftToolbarProps) {
  const [wardNumbersOpen, setWardNumbersOpen] = useState(false);
  const selectedCount = selectedWardNumbers.length;
  const toggleWard = (wardNum: number) => {
    if (!onSelectedWardNumbersChange) return;
    const next = selectedWardNumbers.includes(wardNum)
      ? selectedWardNumbers.filter((w) => w !== wardNum)
      : [...selectedWardNumbers, wardNum].sort((a, b) => a - b);
    // Allow empty selection (will show all features)
    onSelectedWardNumbersChange(next);
  };
  return (
    <TooltipProvider>
      <div className="flex flex-col w-12 shrink-0 py-1.5 bg-transparent gap-2">
        {/* Zoom */}
        <div className="flex flex-col items-center gap-2 mb-1">
          <button type="button" onClick={onZoomIn} className={ICON_BTN} title="Zoom In">
            <ZoomIn className={ICON_SZ} />
          </button>
          <button type="button" onClick={onZoomOut} className={ICON_BTN} title="Zoom Out">
            <ZoomOut className={ICON_SZ} />
          </button>
        </div>

        <div className="w-6 h-px bg-slate-400/40 mx-auto my-0.5" />

        {/* Tools + Map Layers with smaller gap between Submit and Map Layers */}
        <div className="flex flex-col gap-1">
        {/* Layers panel toggle */}
        <div className="flex flex-col items-center gap-2">
          {/* Layers */}
          <Tooltip>
            <TooltipTrigger asChild>
              <button type="button" onClick={onLayersToggle} className={ICON_BTN} title="Layers">
                <Layers className={ICON_SZ} />
              </button>
            </TooltipTrigger>
            <TooltipContent side="right"><p>Layers</p></TooltipContent>
          </Tooltip>

          {/* Select */}
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={() => onDrawModeChange(drawMode === 'select' ? null : 'select')}
                className={cn(ICON_BTN, drawMode === 'select' && 'bg-pink-500! hover:bg-pink-600!')}
                title="Select"
              >
                <MousePointer className={ICON_SZ} />
              </button>
            </TooltipTrigger>
            <TooltipContent side="right"><p>Select</p></TooltipContent>
          </Tooltip>

          {/* Info – click parcel/building to show details popup */}
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={() => onInfoModeChange?.(!infoMode)}
                className={cn(ICON_BTN, infoMode && 'bg-blue-500! hover:bg-blue-600!')}
                title={infoMode ? 'Info On' : 'Info'}
              >
                <Info className={ICON_SZ} />
              </button>
            </TooltipTrigger>
            <TooltipContent side="right">
              <p>{infoMode ? 'Info On' : 'Info'}</p>
              <p className="text-xs text-slate-400 mt-0.5">Click a parcel or building for details</p>
            </TooltipContent>
          </Tooltip>

          {/* Area Draw (not connected – for future use) */}
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                className={cn(ICON_BTN, 'opacity-70')}
                title="Area Draw"
                disabled
              >
                <PenLine className={ICON_SZ} />
              </button>
            </TooltipTrigger>
            <TooltipContent side="right"><p>Area Draw</p></TooltipContent>
          </Tooltip>

          {/* Draw Parcel */}
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={() => onDrawModeChange(drawMode === 'parcel' ? null : 'parcel')}
                className={cn(ICON_BTN, drawMode === 'parcel' && 'bg-pink-500! hover:bg-pink-600!')}
                title="Draw Parcel"
              >
                <Pentagon className={ICON_SZ} />
              </button>
            </TooltipTrigger>
            <TooltipContent side="right"><p>Draw Parcel</p></TooltipContent>
          </Tooltip>

          {/* Draw Building */}
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={() => onDrawModeChange(drawMode === 'building' ? null : 'building')}
                className={cn(ICON_BTN, drawMode === 'building' && 'bg-pink-500! hover:bg-pink-600!')}
                title="Draw Building"
              >
                <Square className={ICON_SZ} />
              </button>
            </TooltipTrigger>
            <TooltipContent side="right"><p>Draw Building</p></TooltipContent>
          </Tooltip>

          {/* Edit */}
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={() => onDrawModeChange(drawMode === 'edit' ? null : 'edit')}
                disabled={!selectedFeature || selectedFeature.type === 'portion' || selectedFeature.status === 'pending_qaqc'}
                className={cn(ICON_BTN, drawMode === 'edit' && 'bg-pink-500! hover:bg-pink-600!', 'disabled:opacity-50 disabled:pointer-events-none')}
                title="Edit"
              >
                <Edit3 className={ICON_SZ} />
              </button>
            </TooltipTrigger>
            <TooltipContent side="right"><p>Edit</p></TooltipContent>
          </Tooltip>

          {/* Delete */}
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                disabled={!selectedFeature}
                onClick={onDelete}
                className={cn(ICON_BTN, 'disabled:opacity-50 disabled:pointer-events-none')}
                title="Delete"
              >
                <Trash2 className={ICON_SZ} />
              </button>
            </TooltipTrigger>
            <TooltipContent side="right"><p>Delete</p></TooltipContent>
          </Tooltip>

          {/* Submit */}
          <Tooltip>
            <TooltipTrigger asChild>
              <button type="button" onClick={onSubmit} className={ICON_BTN} title="Submit to QA/QC">
                <Send className={ICON_SZ} />
              </button>
            </TooltipTrigger>
            <TooltipContent side="right"><p>Submit</p></TooltipContent>
          </Tooltip>

          {/* Area Assign - menu with View & Draw */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className={cn(
                  ICON_BTN,
                  (isAssignViewOn || isAssignDrawOn) && 'bg-pink-500! hover:bg-pink-600!'
                )}
                title="Area Assign"
              >
                <UserMinus className={ICON_SZ} />
              </button>
            </DropdownMenuTrigger>
            {/* Slightly narrower menu so white box doesn't extend too far to the right */}
            <DropdownMenuContent side="right" align="start" className="w-40 p-0">
              <div className="py-2">
                <button
                  type="button"
                  className="w-full text-left px-2 py-1 text-xs hover:bg-slate-100"
                  onClick={() => {
                    // Toggle showing existing assign areas from API
                    onOpenAssignAreas?.();
                  }}
                >
                  View assign areas {isAssignViewOn ? '(On)' : '(Off)'}
                </button>
                <button
                  type="button"
                  className="w-full text-left px-3 py-1.5 text-xs hover:bg-slate-100"
                  onClick={() => {
                    const nextMode: DrawMode =
                      drawMode === 'area_assign' ? null : 'area_assign';
                    onDrawModeChange(nextMode);
                  }}
                >
                  {isAssignDrawOn ? 'Draw assign area (On)' : 'Draw assign area (Off)'}
                </button>
              </div>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

          <div className="w-6 h-px bg-slate-400/40 mx-auto" />
          {/* Map Layers / Basemap */}
          <div className="flex flex-col items-center gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button type="button" className={ICON_BTN} title="Map Layers">
                <MapPinned className={ICON_SZ} />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent side="right" align="start" className="w-72 p-0">
              <div className="p-4 space-y-4">
                <h4 className="font-medium text-slate-800">Map Layers</h4>

                {/* Ward Numbers - expandable like screenshot */}
                <div className="space-y-2">
                  <label className="text-xs font-medium text-slate-600">Ward Numbers</label>
                  <Collapsible open={wardNumbersOpen} onOpenChange={setWardNumbersOpen}>
                    <CollapsibleTrigger asChild>
                      <button
                        type="button"
                        className="flex items-center justify-between w-full rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700 hover:bg-slate-100"
                      >
                        <span>
                          {selectedCount === 0
                            ? 'No wards selected'
                            : selectedCount === 1
                              ? '1 ward selected'
                              : `${selectedCount} wards selected`}
                        </span>
                        {wardNumbersOpen ? (
                          <ChevronUp className="w-4 h-4 opacity-50" />
                        ) : (
                          <ChevronDown className="w-4 h-4 opacity-50" />
                        )}
                      </button>
                    </CollapsibleTrigger>
                    <CollapsibleContent>
                      <div className="mt-2 max-h-48 overflow-y-auto space-y-1.5 pr-1">
                        {availableWardNumbers.length === 0 ? (
                          <div className="text-xs text-slate-400 text-center py-4">
                            No ward numbers available. Load data to see wards.
                          </div>
                        ) : (
                          availableWardNumbers.map((wardNum) => (
                            <label
                              key={wardNum}
                              className="flex items-center gap-2 cursor-pointer text-sm text-slate-700 hover:bg-slate-50 rounded px-2 py-1"
                            >
                              <Checkbox
                                checked={selectedWardNumbers.includes(wardNum)}
                                onCheckedChange={() => toggleWard(wardNum)}
                                className="data-[state=checked]:bg-blue-600 data-[state=checked]:border-blue-600 data-[state=checked]:text-white"
                              />
                              <span>{formatWardLabel(wardNum)}</span>
                            </label>
                          ))
                        )}
                      </div>
                    </CollapsibleContent>
                  </Collapsible>
                </div>

                {onWardLayerVisibilityChange && wardLayerVisibility && (
                  <>
                    <div className="space-y-2">
                      <label className="text-xs font-medium text-slate-600">Layers</label>
                      <div className="space-y-2">
                        {([
                          { key: 'ward_boundary' as const, label: 'Ward boundary' },
                          { key: 'parcel' as const, label: 'Parcel' },
                          { key: 'sector' as const, label: 'Sector' },
                          { key: 'building' as const, label: 'Building' },
                          { key: 'road' as const, label: 'Road' },
                        ]).map(({ key, label }) => (
                          <label key={key} className="flex items-center gap-2 cursor-pointer text-sm text-slate-700">
                            <Checkbox
                              checked={wardLayerVisibility[key]}
                              onCheckedChange={(c: boolean | 'indeterminate') => onWardLayerVisibilityChange(key, c === true)}
                              className="data-[state=checked]:bg-blue-600 data-[state=checked]:border-blue-600 data-[state=checked]:text-white"
                            />
                            <span>{label}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                    {onLoadWards && (
                      <Button
                        type="button"
                        className="w-full bg-blue-600 hover:bg-blue-700 text-white"
                        onClick={onLoadWards}
                        disabled={isLoadingWards}
                      >
                        {isLoadingWards ? 'Loading…' : 'Load wards'}
                      </Button>
                    )}
                  </>
                )}
                <div className="space-y-2">
                  <label className="text-xs font-medium text-slate-600">Base Map</label>
                  <div className="flex gap-2">
                    {(['osm', 'satellite', 'streets'] as const).map((m) => (
                      <Button
                        key={m}
                        variant={baseMap === m ? 'default' : 'outline'}
                        size="sm"
                        className={baseMap === m ? 'bg-blue-600 hover:bg-blue-700 text-white' : ''}
                        onClick={() => onBaseMapChange(m)}
                      >
                        {m === 'osm' ? 'OSM' : m === 'satellite' ? 'Satellite' : 'Streets'}
                      </Button>
                    ))}
                  </div>
                </div>
              </div>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Help */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button type="button" className={ICON_BTN} title="Help">
                <HelpCircle className={ICON_SZ} />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent side="right" align="start" className="w-80">
              <div className="p-4 space-y-3 text-sm">
                <h4 className="font-medium">How to Use</h4>
                <p className="text-slate-600 text-xs">
                  Draw parcels and buildings on the map. Select a feature to edit or add portions. Use Submit to send items to QA/QC.
                </p>
                <p className="text-slate-600 text-xs">
                  <kbd className="px-1.5 py-0.5 bg-slate-100 rounded border text-xs">Esc</kbd> deselect · <kbd className="px-1.5 py-0.5 bg-slate-100 rounded border text-xs">Del</kbd> delete
                </p>
              </div>
            </DropdownMenuContent>
          </DropdownMenu>
          </div>
        </div>
      </div>
    </TooltipProvider>
  );
}
