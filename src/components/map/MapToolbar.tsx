import React from 'react';
import { DrawMode, Feature } from '../types';
import {
  Pentagon,
  Square,
  Edit3,
  Trash2,
  MousePointer,
  Camera,
  Save,
  Send,
  Layers,
  HelpCircle,
  Info,
  FilePlus,
  MapPinned,
  ChevronDown,
} from 'lucide-react';
import { Button } from '../ui/button';
import { Separator } from '../ui/separator';
import { Checkbox } from '../ui/checkbox';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '../ui/dropdown-menu';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '../ui/tooltip';
import { cn } from '../ui/utils';
import { UI_STATE, MAP_TOOLBAR_TOP } from '../../constants/strings';

export type WardLayerKey = 'ward_boundary' | 'parcel' | 'sector' | 'building' | 'road' | 'open_land';

export interface WardLayerVisibility {
  ward_boundary: boolean;
  parcel: boolean;
  sector: boolean;
  building: boolean;
  road: boolean;
  open_land: boolean;
}

interface MapToolbarProps {
  drawMode: DrawMode;
  onDrawModeChange: (mode: DrawMode) => void;
  selectedFeature: Feature | null;
  baseMap: 'osm' | 'satellite' | 'streets';
  onBaseMapChange: (baseMap: 'osm' | 'satellite' | 'streets') => void;
  onDelete?: () => void;
  onSave?: () => void;
  onSubmit?: () => void;
  onUploadPhoto?: () => void;
  onNewSession?: () => void;
  wardLayerVisibility?: WardLayerVisibility;
  onWardLayerVisibilityChange?: (layer: WardLayerKey, visible: boolean) => void;
  selectedWardCount?: number;
  onLoadWards?: () => void;
  isLoadingWards?: boolean;
}

const defaultWardLayerVisibility: WardLayerVisibility = {
  ward_boundary: true,
  parcel: false,
  sector: true,
  building: false,
  road: false,
  open_land: false,
};

export default function MapToolbar({
  drawMode,
  onDrawModeChange,
  selectedFeature,
  baseMap,
  onBaseMapChange,
  onDelete,
  onSave,
  onSubmit,
  onUploadPhoto,
  wardLayerVisibility = defaultWardLayerVisibility,
  onWardLayerVisibilityChange,
  selectedWardCount = 1,
  onLoadWards,
  isLoadingWards = false,
}: MapToolbarProps) {
  return (
    <TooltipProvider>
      <div className="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 z-20">
        <div className="pointer-events-auto bg-white rounded-xl shadow-xl border border-slate-200/80 backdrop-blur-sm px-3 py-2.5 flex items-center gap-1.5">
        {/* Drawing Tools */}
        <div className="flex items-center gap-1">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant={drawMode === 'select' ? 'default' : 'ghost'}
                size="sm"
                onClick={() => onDrawModeChange(drawMode === 'select' ? null : 'select')}
                className={cn(
                  'h-9 w-9 p-0',
                  drawMode === 'select' && 'bg-blue-600 text-white hover:bg-blue-700'
                )}
              >
                <MousePointer className="w-4 h-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              <p>{MAP_TOOLBAR_TOP.SELECT_FEATURE}</p>
            </TooltipContent>
          </Tooltip>
          
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant={drawMode === 'parcel' ? 'default' : 'ghost'}
                size="sm"
                onClick={() => onDrawModeChange(drawMode === 'parcel' ? null : 'parcel')}
                className={cn(
                  'h-9 gap-2 relative',
                  drawMode === 'parcel' && 'bg-blue-600 text-white hover:bg-blue-700'
                )}
              >
                {drawMode === 'parcel' && (
                  <span className="absolute -top-1 -right-1 w-2 h-2 bg-green-500 rounded-full animate-pulse"></span>
                )}
                <Pentagon className="w-4 h-4" />
                <span className="text-xs">{MAP_TOOLBAR_TOP.DRAW_PARCEL}</span>
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              <p>{MAP_TOOLBAR_TOP.DRAW_PARCEL_TOOLTIP}</p>
              <p className="text-xs text-slate-400">{MAP_TOOLBAR_TOP.DRAW_PARCEL_HINT}</p>
            </TooltipContent>
          </Tooltip>
          
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant={drawMode === 'building' ? 'default' : 'ghost'}
                size="sm"
                onClick={() => onDrawModeChange(drawMode === 'building' ? null : 'building')}
                className={cn(
                  'h-9 gap-2 relative',
                  drawMode === 'building' && 'bg-blue-600 text-white hover:bg-blue-700'
                )}
              >
                {drawMode === 'building' && (
                  <span className="absolute -top-1 -right-1 w-2 h-2 bg-green-500 rounded-full animate-pulse"></span>
                )}
                <Square className="w-4 h-4" />
                <span className="text-xs">{MAP_TOOLBAR_TOP.DRAW_BUILDING}</span>
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              <p>{MAP_TOOLBAR_TOP.DRAW_BUILDING_TOOLTIP}</p>
              <p className="text-xs text-slate-400">{MAP_TOOLBAR_TOP.DRAW_BUILDING_HINT}</p>
            </TooltipContent>
          </Tooltip>
        </div>

        <Separator orientation="vertical" className="h-6 mx-1" />

        {/* Edit Tools */}
        <div className="flex items-center gap-1">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant={drawMode === 'edit' ? 'default' : 'ghost'}
                size="sm"
                onClick={() => onDrawModeChange(drawMode === 'edit' ? null : 'edit')}
                disabled={!selectedFeature || selectedFeature.type === 'portion' || selectedFeature.status === 'pending_qaqc'}
                className={cn(
                  'h-9 w-9 p-0',
                  drawMode === 'edit' && 'bg-blue-600 text-white hover:bg-blue-700'
                )}
              >
                <Edit3 className="w-4 h-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              <p>{MAP_TOOLBAR_TOP.EDIT_GEOMETRY}</p>
              <p className="text-xs text-slate-400">
                {selectedFeature?.status === 'pending_qaqc' ? UI_STATE.LOCKED_FOR_QAQC : UI_STATE.BUILDINGS_STAY_INSIDE}
              </p>
            </TooltipContent>
          </Tooltip>
          
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                disabled={!selectedFeature}
                onClick={onDelete}
                className="h-9 w-9 p-0 hover:bg-red-50 hover:text-red-600"
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              <p>{MAP_TOOLBAR_TOP.DELETE_FEATURE}</p>
            </TooltipContent>
          </Tooltip>
        </div>

        <Separator orientation="vertical" className="h-6 mx-1" />

        {/* Action Tools */}
        <div className="flex items-center gap-1">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                onClick={onUploadPhoto}
                className="h-9 w-9 p-0"
              >
                <Camera className="w-4 h-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              <p>{MAP_TOOLBAR_TOP.UPLOAD_PHOTO}</p>
            </TooltipContent>
          </Tooltip>
          
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                onClick={onSave}
                className="h-9 gap-2"
              >
                <Save className="w-4 h-4" />
                <span className="text-xs">{MAP_TOOLBAR_TOP.SAVE}</span>
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              <p>{MAP_TOOLBAR_TOP.SAVE_TOOLTIP}</p>
            </TooltipContent>
          </Tooltip>
          
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                onClick={onSubmit}
                className="h-9 gap-2"
              >
                <Send className="w-4 h-4" />
                <span className="text-xs">{MAP_TOOLBAR_TOP.SUBMIT}</span>
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              <p>{MAP_TOOLBAR_TOP.SUBMIT_TOOLTIP}</p>
            </TooltipContent>
          </Tooltip>
          
          {/* Map Layers: Ward Numbers, layer checkboxes, Load wards */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                className="h-9 gap-2 text-blue-600 hover:text-blue-700 hover:bg-blue-50"
              >
                <MapPinned className="w-4 h-4" />
                <span className="text-xs">{MAP_TOOLBAR_TOP.MAP_LAYERS}</span>
                <ChevronDown className="w-3.5 h-3.5 opacity-70" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-72 p-0" onCloseAutoFocus={(e) => e.preventDefault()}>
              <div className="p-4 space-y-4">
                <h4 className="font-medium text-slate-800">{MAP_TOOLBAR_TOP.MAP_LAYERS}</h4>

                <div className="space-y-2">
                  <label className="text-xs font-medium text-slate-600">{MAP_TOOLBAR_TOP.WARD_NUMBERS}</label>
                  <div className="flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700">
                    <span>{selectedWardCount === 0 ? MAP_TOOLBAR_TOP.NO_WARDS_SELECTED : selectedWardCount === 1 ? MAP_TOOLBAR_TOP.ONE_WARD_SELECTED : `${selectedWardCount} ${MAP_TOOLBAR_TOP.WARDS_SELECTED_COUNT}`}</span>
                    <ChevronDown className="w-4 h-4 opacity-50" />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-medium text-slate-600">{MAP_TOOLBAR_TOP.LAYERS}</label>
                  <div className="space-y-2">
                    {([
                      { key: 'ward_boundary' as const, label: MAP_TOOLBAR_TOP.WARD_BOUNDARY },
                      { key: 'parcel' as const, label: MAP_TOOLBAR_TOP.PARCEL },
                      { key: 'sector' as const, label: MAP_TOOLBAR_TOP.SECTOR },
                      { key: 'building' as const, label: MAP_TOOLBAR_TOP.BUILDING },
                      { key: 'road' as const, label: MAP_TOOLBAR_TOP.ROAD },
                      { key: 'open_land' as const, label: MAP_TOOLBAR_TOP.OPEN_LAND },
                    ]).map(({ key, label }) => (
                      <label
                        key={key}
                        className="flex items-center gap-2 cursor-pointer text-sm text-slate-700"
                      >
                        <Checkbox
                          checked={wardLayerVisibility[key]}
                          onCheckedChange={(checked: boolean | 'indeterminate') => onWardLayerVisibilityChange?.(key, checked === true)}
                        />
                        <span>{label}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <Button
                  type="button"
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white"
                  onClick={onLoadWards}
                  disabled={isLoadingWards}
                >
                  {isLoadingWards ? MAP_TOOLBAR_TOP.LOADING : MAP_TOOLBAR_TOP.LOAD_WARDS}
                </Button>
              </div>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <Separator orientation="vertical" className="h-6 mx-1" />

        {/* Base Map Selector */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm" className="h-9 gap-2">
              <Layers className="w-4 h-4" />
              <span className="text-xs capitalize">{baseMap === 'osm' ? MAP_TOOLBAR_TOP.BASEMAP_OSM : baseMap}</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => onBaseMapChange('osm')}>
              {MAP_TOOLBAR_TOP.BASEMAP_OSM}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => onBaseMapChange('satellite')}>
              {MAP_TOOLBAR_TOP.BASEMAP_SATELLITE}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => onBaseMapChange('streets')}>
              {MAP_TOOLBAR_TOP.BASEMAP_STREETS}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <Separator orientation="vertical" className="h-6 mx-1" />

        {/* Help */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm" className="h-9 w-9 p-0">
              <HelpCircle className="w-4 h-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-80">
            <div className="p-4 space-y-3">
              <h4 className="font-medium mb-3">{MAP_TOOLBAR_TOP.HOW_TO_USE}</h4>
              
              <div className="space-y-2 text-sm">
                <div className="flex items-start gap-2">
                  <Info className="w-4 h-4 text-blue-600 mt-0.5 shrink-0" />
                  <div>
                    <p className="font-medium text-slate-700">{MAP_TOOLBAR_TOP.DRAWING_FEATURES}</p>
                    <ul className="text-slate-600 text-xs mt-1 space-y-1 list-disc list-inside">
                      <li>{MAP_TOOLBAR_TOP.DRAWING_HELP_1}</li>
                      <li>{MAP_TOOLBAR_TOP.DRAWING_HELP_2}</li>
                      <li>{MAP_TOOLBAR_TOP.DRAWING_HELP_3}</li>
                    </ul>
                  </div>
                </div>

                <div className="flex items-start gap-2">
                  <Info className="w-4 h-4 text-purple-600 mt-0.5 shrink-0" />
                  <div>
                    <p className="font-medium text-slate-700">{MAP_TOOLBAR_TOP.ADDING_PORTIONS}</p>
                    <p className="text-slate-600 text-xs mt-1">
                      {MAP_TOOLBAR_TOP.PORTIONS_HELP}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2">
                  <Info className="w-4 h-4 text-orange-600 mt-0.5 shrink-0" />
                  <div>
                    <p className="font-medium text-slate-700">{MAP_TOOLBAR_TOP.EDITING_FEATURES}</p>
                    <ul className="text-slate-600 text-xs mt-1 space-y-1 list-disc list-inside">
                      <li>{MAP_TOOLBAR_TOP.EDITING_HELP_1}</li>
                      <li>{MAP_TOOLBAR_TOP.EDITING_HELP_2}</li>
                      <li>{MAP_TOOLBAR_TOP.EDITING_HELP_3}</li>
                      <li>{MAP_TOOLBAR_TOP.EDITING_HELP_4}</li>
                    </ul>
                  </div>
                </div>
              </div>

              <Separator />

              <div>
                <h5 className="text-sm font-medium mb-2">{MAP_TOOLBAR_TOP.KEYBOARD_SHORTCUTS}</h5>
                <div className="space-y-1.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-600">{MAP_TOOLBAR_TOP.CANCEL_DESELECT}</span>
                    <kbd className="px-1.5 py-0.5 bg-slate-100 rounded border text-xs">{MAP_TOOLBAR_TOP.KEY_ESC}</kbd>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">{MAP_TOOLBAR_TOP.DELETE_FEATURE_SHORTCUT}</span>
                    <kbd className="px-1.5 py-0.5 bg-slate-100 rounded border text-xs">{MAP_TOOLBAR_TOP.KEY_DEL}</kbd>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">{MAP_TOOLBAR_TOP.SAVE_ALL}</span>
                    <kbd className="px-1.5 py-0.5 bg-slate-100 rounded border text-xs">{MAP_TOOLBAR_TOP.KEY_CTRL_S}</kbd>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">{MAP_TOOLBAR_TOP.PAN_MAP}</span>
                    <kbd className="px-1.5 py-0.5 bg-slate-100 rounded border text-xs">{MAP_TOOLBAR_TOP.KEY_SHIFT_DRAG}</kbd>
                  </div>
                </div>
              </div>
            </div>
          </DropdownMenuContent>
        </DropdownMenu>
        </div>
      </div>
    </TooltipProvider>
  );
}
