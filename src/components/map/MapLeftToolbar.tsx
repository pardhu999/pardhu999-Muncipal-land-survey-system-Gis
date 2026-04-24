import React, { useState } from 'react';
import { DrawMode, Feature } from '../types';
import {
  ZoomIn,
  ZoomOut,
  Layers,
  Stars,
  CircleDot,
  Route,
  Pentagon,
  Square,
  Edit3,
  Trash2,
  UserMinus,
  MapPinned,
  HelpCircle,
  Info,
  UserCircle2,
  Loader2,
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
import BasemapSwitcher from './BasemapSwitcher';
import { hasPrivilege } from '../../constants/api';
import { TOOLTIPS, UI_STATE, MAP_TOOLBAR } from '../../constants/strings';

const defaultWardLayerVisibility: WardLayerVisibility = {
  ward_boundary: true,
  parcel: false,
  sector: true,
  building: false,
  road: false,
  open_land: false,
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
  /** Whether delete assign area mode is on (click drawn area to delete) */
  isAssignDeleteOn?: boolean;
  /** Toggle delete assign area mode */
  onToggleAssignDelete?: () => void;
  /** Open special features view */
  onOpenSpecialFeatures?: () => void;
  /** Special feature toggles selected from toolbar */
  specialFeatureModes?: { point: boolean; line: boolean; polygon: boolean };
  /** Toggle individual special feature mode */
  onSpecialFeatureModeToggle?: (mode: 'point' | 'line' | 'polygon') => void;
  /** Called when user clicks the user status icon */
  onUserStatusToggle?: () => void;
  /** Whether user status markers are currently shown on map */
  userStatusMarkersOn?: boolean;
  /** True while user status request is in progress */
  userStatusLoading?: boolean;
  /** Optional UI label overrides from API */
  uiLabels?: Record<string, string>;
}

const formatWardLabel = (n: number) => `Ward ${String(n).padStart(2, '0')}`;

function UserStatusButton({ onToggle, isOn, isLoading }: { onToggle?: () => void; isOn?: boolean; isLoading?: boolean }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          onClick={onToggle}
          disabled={isLoading}
          className={cn(ICON_BTN, isOn && 'bg-blue-500! hover:bg-blue-600!')}
          title={isLoading ? MAP_TOOLBAR.USER_STATUS_SHOWING : MAP_TOOLBAR.USER_STATUS}
        >
          {isLoading ? <Loader2 className={cn(ICON_SZ, 'animate-spin')} /> : <UserCircle2 className={ICON_SZ} />}
        </button>
      </TooltipTrigger>
      <TooltipContent side="right">
        <p>
          {isLoading
            ? MAP_TOOLBAR.USER_STATUS_SHOWING
            : isOn
              ? MAP_TOOLBAR.USER_STATUS_HIDE_LOCATIONS
              : MAP_TOOLBAR.USER_STATUS_SHOW_LOCATIONS}
        </p>
      </TooltipContent>
    </Tooltip>
  );
}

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
  isAssignDeleteOn = false,
  onToggleAssignDelete,
  onOpenSpecialFeatures,
  specialFeatureModes = { point: false, line: false, polygon: false },
  onSpecialFeatureModeToggle,
  onUserStatusToggle,
  userStatusMarkersOn = false,
  userStatusLoading = false,
  uiLabels = {},
}: MapLeftToolbarProps) {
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
  const t = (key: string, fallback: string) => uiLabels[key] || storedUiLabels[key] || fallback;
  const canCreateParcel = hasPrivilege('PARCEL_CREATE');
  const canUpdateParcel = hasPrivilege('PARCEL_UPDATE');
  const canDeleteParcel = hasPrivilege('PARCEL_DELETE');
  const canCreateBuilding = hasPrivilege('BUILDING_CREATE');
  const canUpdateBuilding = hasPrivilege('BUILDING_UPDATE');
  const canDeleteBuilding = hasPrivilege('BUILDING_DELETE');
  const canAssignArea = hasPrivilege('ASSIGN_AREA_ASSIGN') || hasPrivilege('ASSIGN_AREA_CREATE') || hasPrivilege('ASSIGN_AREA_UPDATE') || hasPrivilege('ASSIGN_AREA_DELETE');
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
          <button type="button" onClick={onZoomIn} className={ICON_BTN} title={t('MAP_ZOOM_IN', TOOLTIPS.ZOOM_IN)}>
            <ZoomIn className={ICON_SZ} />
          </button>
          <button type="button" onClick={onZoomOut} className={ICON_BTN} title={t('MAP_ZOOM_OUT', TOOLTIPS.ZOOM_OUT)}>
            <ZoomOut className={ICON_SZ} />
          </button>
        </div>

        <div className="w-6 h-px bg-slate-400/40 mx-auto my-0.5" />

        {/* Tools + Map Layers */}
        <div className="flex flex-col gap-1">
        <div className="flex flex-col items-center gap-2">
          {/* Map Layers / Basemap - moved to top */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button type="button" className={ICON_BTN} title={t('MAP_MAP_LAYERS', TOOLTIPS.MAP_LAYERS)}>
                <MapPinned className={ICON_SZ} />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent side="right" align="start" className="w-72 p-0">
              <div className="p-4 space-y-4">
                <h4 className="font-medium text-slate-800">{t('MAP_MAP_LAYERS', TOOLTIPS.MAP_LAYERS)}</h4>
                <div className="space-y-2">
                  <label className="text-xs font-medium text-slate-600">{t('MAP_WARD_NUMBERS', MAP_TOOLBAR.WARD_NUMBERS)}</label>
                  <Collapsible open={wardNumbersOpen} onOpenChange={setWardNumbersOpen}>
                    <CollapsibleTrigger asChild>
                      <button
                        type="button"
                        className="flex items-center justify-between w-full rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700 hover:bg-slate-100"
                      >
                        <span>
                          {selectedCount === 0
                            ? t('MAP_NO_WARDS_SELECTED', MAP_TOOLBAR.NO_WARDS_SELECTED)
                            : selectedCount === 1
                              ? t('MAP_ONE_WARD_SELECTED', MAP_TOOLBAR.ONE_WARD_SELECTED)
                              : `${selectedCount} ${t('MAP_WARDS_SELECTED_COUNT', MAP_TOOLBAR.WARDS_SELECTED_COUNT)}`}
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
                            {t('MAP_NO_WARDS_AVAILABLE', MAP_TOOLBAR.NO_WARDS_AVAILABLE)}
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
                      <label className="text-xs font-medium text-slate-600">{t('MAP_LAYERS', TOOLTIPS.LAYERS)}</label>
                      <div className="space-y-2">
                        {([
                          { key: 'ward_boundary' as const, label: t('MAP_WARD_BOUNDARY', MAP_TOOLBAR.WARD_BOUNDARY) },
                          { key: 'parcel' as const, label: t('MAP_PARCEL', MAP_TOOLBAR.PARCEL) },
                          { key: 'sector' as const, label: t('MAP_SECTOR', MAP_TOOLBAR.SECTOR) },
                          { key: 'building' as const, label: t('MAP_BUILDING', MAP_TOOLBAR.BUILDING) },
                          { key: 'road' as const, label: t('MAP_ROAD', MAP_TOOLBAR.ROAD) },
                          { key: 'open_land' as const, label: t('MAP_OPEN_LAND', MAP_TOOLBAR.OPEN_LAND) },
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
                        {isLoadingWards ? t('MAP_LOADING_WARDS', MAP_TOOLBAR.LOADING) : t('MAP_LOAD_WARDS', MAP_TOOLBAR.LOAD_WARDS)}
                      </Button>
                    )}
                  </>
                )}
                <div className="space-y-2">
                  <label className="text-xs font-medium text-slate-600">{t('MAP_BASE_MAP', MAP_TOOLBAR.BASE_MAP_LABEL)}</label>
                  <BasemapSwitcher
                    value={baseMap === 'streets' ? 'osm' : baseMap}
                    onChange={(m) => onBaseMapChange(m)}
                  />
                </div>
              </div>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Info – click parcel/building to show details popup */}
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={() => onInfoModeChange?.(!infoMode)}
                className={cn(ICON_BTN, infoMode && 'bg-blue-500! hover:bg-blue-600!')}
                title={infoMode ? t('MAP_INFO_ON', MAP_TOOLBAR.INFO_ON) : t('MAP_INFO', MAP_TOOLBAR.INFO_OFF)}
              >
                <Info className={ICON_SZ} />
              </button>
            </TooltipTrigger>
            <TooltipContent side="right">
              <p>{infoMode ? t('MAP_INFO_ON', MAP_TOOLBAR.INFO_ON) : t('MAP_INFO', MAP_TOOLBAR.INFO_OFF)}</p>
              <p className="text-xs text-slate-400 mt-0.5">{t('MAP_INFO_CLICK_HINT', MAP_TOOLBAR.INFO_CLICK_HINT)}</p>
            </TooltipContent>
          </Tooltip>

          {/* Spatial Feature */}
          <DropdownMenu>
            <Tooltip>
              <TooltipTrigger asChild>
                <span>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      className={cn(
                        ICON_BTN,
                        (specialFeatureModes.point || specialFeatureModes.line || specialFeatureModes.polygon) &&
                          'bg-pink-500! hover:bg-pink-600!'
                      )}
                      title={t('SPECIAL_FEATURES_SPATIAL_FEATURE', TOOLTIPS.SPATIAL_FEATURE)}
                    >
                      <Stars className={ICON_SZ} />
                    </button>
                  </DropdownMenuTrigger>
                </span>
              </TooltipTrigger>
              <TooltipContent side="right"><p>{t('SPECIAL_FEATURES_SPATIAL_FEATURE', TOOLTIPS.SPATIAL_FEATURE)}</p></TooltipContent>
            </Tooltip>
            <DropdownMenuContent side="right" align="start" className="w-40 p-0">
              <div className="py-2">
                <button
                  type="button"
                  className="w-full text-left px-3 py-1.5 text-xs hover:bg-slate-100 flex items-center gap-2"
                  onClick={() => onSpecialFeatureModeToggle?.('point')}
                >
                  <CircleDot className="w-3.5 h-3.5 shrink-0" />
                  {specialFeatureModes.point ? t('SPECIAL_FEATURES_POINT', MAP_TOOLBAR.POINT_ON) : t('SPECIAL_FEATURES_POINT', MAP_TOOLBAR.POINT_OFF)}
                </button>
                <button
                  type="button"
                  className="w-full text-left px-3 py-1.5 text-xs hover:bg-slate-100 flex items-center gap-2"
                  onClick={() => onSpecialFeatureModeToggle?.('line')}
                >
                  <Route className="w-3.5 h-3.5 shrink-0" />
                  {specialFeatureModes.line ? t('SPECIAL_FEATURES_LINE', MAP_TOOLBAR.LINE_ON) : t('SPECIAL_FEATURES_LINE', MAP_TOOLBAR.LINE_OFF)}
                </button>
                <button
                  type="button"
                  className="w-full text-left px-3 py-1.5 text-xs hover:bg-slate-100 flex items-center gap-2"
                  onClick={() => onSpecialFeatureModeToggle?.('polygon')}
                >
                  <Pentagon className="w-3.5 h-3.5 shrink-0" />
                  {specialFeatureModes.polygon ? t('SPECIAL_FEATURES_POLYGON', MAP_TOOLBAR.POLYGON_ON) : t('SPECIAL_FEATURES_POLYGON', MAP_TOOLBAR.POLYGON_OFF)}
                </button>
              </div>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* User Status - keep as 4th icon in main stack */}
          <UserStatusButton onToggle={onUserStatusToggle} isOn={userStatusMarkersOn} isLoading={userStatusLoading} />

          {/* Draw / Edit – one icon with dropdown (Draw Parcel, Draw Building, Edit) */}
          {(canCreateParcel || canCreateBuilding || canUpdateParcel || canUpdateBuilding) && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className={cn(
                    ICON_BTN,
                    (drawMode === 'parcel' || drawMode === 'building' || drawMode === 'edit') && 'bg-pink-500! hover:bg-pink-600!'
                  )}
                  title={t('MAP_EDIT_GEOMETRY', TOOLTIPS.DRAW_AND_EDIT)}
                >
                  <Pentagon className={ICON_SZ} />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent side="right" align="start" className="w-44 p-0">
                <div className="py-2">
                  {canCreateParcel && (
                    <button
                      type="button"
                      className="w-full text-left px-3 py-1.5 text-xs hover:bg-slate-100 flex items-center gap-2"
                      onClick={() => onDrawModeChange(drawMode === 'parcel' ? null : 'parcel')}
                    >
                      <Pentagon className="w-3.5 h-3.5 shrink-0" />
                      {drawMode === 'parcel' ? t('MAP_DRAW_PARCEL', MAP_TOOLBAR.DRAW_PARCEL_ON) : t('MAP_DRAW_PARCEL', MAP_TOOLBAR.DRAW_PARCEL_OFF)}
                    </button>
                  )}
                  {canCreateBuilding && (
                    <button
                      type="button"
                      className="w-full text-left px-3 py-1.5 text-xs hover:bg-slate-100 flex items-center gap-2"
                      onClick={() => onDrawModeChange(drawMode === 'building' ? null : 'building')}
                    >
                      <Square className="w-3.5 h-3.5 shrink-0" />
                      {drawMode === 'building' ? t('MAP_DRAW_BUILDING', MAP_TOOLBAR.DRAW_BUILDING_ON) : t('MAP_DRAW_BUILDING', MAP_TOOLBAR.DRAW_BUILDING_OFF)}
                    </button>
                  )}
                  {(canUpdateParcel || canUpdateBuilding) && (
                    <button
                      type="button"
                      className="w-full text-left px-3 py-1.5 text-xs hover:bg-slate-100 flex items-center gap-2 disabled:opacity-50 disabled:pointer-events-none"
                      disabled={!selectedFeature || selectedFeature.type === 'portion' || selectedFeature.status === 'pending_qaqc'}
                      onClick={() => onDrawModeChange(drawMode === 'edit' ? null : 'edit')}
                    >
                      <Edit3 className="w-3.5 h-3.5 shrink-0" />
                      {drawMode === 'edit' ? t('MAP_EDIT_GEOMETRY', MAP_TOOLBAR.EDIT_ON) : t('MAP_EDIT_GEOMETRY', MAP_TOOLBAR.EDIT_OFF)}
                    </button>
                  )}
                </div>
              </DropdownMenuContent>
            </DropdownMenu>
          )}

          {/* Area Assign - menu with View & Draw */}
          {canAssignArea && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className={cn(
                    ICON_BTN,
                    (isAssignViewOn || isAssignDrawOn || isAssignDeleteOn) && 'bg-pink-500! hover:bg-pink-600!'
                  )}
                  title={t('ASSIGN_AREA_AREA_ASSIGN', TOOLTIPS.AREA_ASSIGN)}
                >
                  <UserMinus className={ICON_SZ} />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent side="right" align="start" className="w-40 p-0">
                <div className="py-2">
                  <button
                    type="button"
                    className="w-full text-left px-2 py-1 text-xs hover:bg-slate-100"
                    onClick={() => onOpenAssignAreas?.()}
                  >
                    {isAssignViewOn ? t('ASSIGN_AREA_VIEW_ASSIGN_AREAS', MAP_TOOLBAR.VIEW_ASSIGN_AREAS_ON) : t('ASSIGN_AREA_VIEW_ASSIGN_AREAS', MAP_TOOLBAR.VIEW_ASSIGN_AREAS_OFF)}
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
                    {isAssignDrawOn
                      ? `${t('ASSIGN_AREA_DRAW_ASSIGN_AREA', UI_STATE.DRAW_ASSIGN_AREA_ON)} (${t('COMMON_ACTIVE', 'On')})`
                      : `${t('ASSIGN_AREA_DRAW_ASSIGN_AREA', UI_STATE.DRAW_ASSIGN_AREA_OFF)} (${t('COMMON_INACTIVE', 'Off')})`}
                  </button>
                  <button
                    type="button"
                    className="w-full text-left px-3 py-1.5 text-xs hover:bg-slate-100"
                    onClick={() => onToggleAssignDelete?.()}
                  >
                    {isAssignDeleteOn ? t('ASSIGN_AREA_DELETE_ASSIGN_AREA', MAP_TOOLBAR.DELETE_ASSIGN_AREA_ON) : t('ASSIGN_AREA_DELETE_ASSIGN_AREA', MAP_TOOLBAR.DELETE_ASSIGN_AREA_OFF)}
                  </button>
                </div>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>

          <div className="w-6 h-px bg-slate-400/40 mx-auto" />
          {/* Layers panel toggle + Help - at the bottom */}
          <div className="flex flex-col items-center gap-2">
          <Tooltip>
            <TooltipTrigger asChild>
              <button type="button" onClick={onLayersToggle} className={ICON_BTN} title={t('MAP_LAYERS', TOOLTIPS.LAYERS)}>
                <Layers className={ICON_SZ} />
              </button>
            </TooltipTrigger>
            <TooltipContent side="right"><p>{t('MAP_LAYERS', TOOLTIPS.LAYERS)}</p></TooltipContent>
          </Tooltip>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button type="button" className={ICON_BTN} title={t('MAP_HELP', TOOLTIPS.HELP)}>
                <HelpCircle className={ICON_SZ} />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent side="right" align="start" className="w-80">
              <div className="p-4 space-y-3 text-sm">
                <h4 className="font-medium">{t('MAP_HELP', TOOLTIPS.HELP)}</h4>
                <p className="text-slate-600 text-xs">
                  {t('MAP_DRAWING_FEATURES', MAP_TOOLBAR.HELP_DRAW_HINT)}
                </p>
                <p className="text-slate-600 text-xs">
                  <kbd className="px-1.5 py-0.5 bg-slate-100 rounded border text-xs">{MAP_TOOLBAR.HELP_KEYBOARD_ESC}</kbd> {t('MAP_CANCEL_DESELECT', MAP_TOOLBAR.HELP_KEYBOARD_HINT)}<kbd className="px-1.5 py-0.5 bg-slate-100 rounded border text-xs">{MAP_TOOLBAR.HELP_KEYBOARD_DEL}</kbd> {t('MAP_DELETE_FEATURE', MAP_TOOLBAR.HELP_KEYBOARD_DELETE_HINT)}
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
