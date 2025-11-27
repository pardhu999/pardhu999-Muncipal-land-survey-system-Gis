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
  FilePlus
} from 'lucide-react';
import { Button } from '../ui/button';
import { Separator } from '../ui/separator';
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
}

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
  onNewSession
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
              <p>Select Feature</p>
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
                <span className="text-xs">Draw Parcel</span>
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              <p>Draw Parcel Polygon</p>
              <p className="text-xs text-slate-400">Click to add points, double-click to finish</p>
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
                <span className="text-xs">Draw Building</span>
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              <p>Draw Building Polygon</p>
              <p className="text-xs text-slate-400">Draw inside a parcel</p>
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
              <p>Edit Geometry</p>
              <p className="text-xs text-slate-400">
                {selectedFeature?.status === 'pending_qaqc' ? 'Locked for QA/QC review' : 'Buildings stay inside parcels'}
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
              <p>Delete Feature</p>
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
              <p>Upload Photo</p>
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
                <span className="text-xs">Save</span>
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              <p>Save Changes (Ctrl+S)</p>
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
                <span className="text-xs">Submit</span>
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              <p>Submit All to QA/QC</p>
            </TooltipContent>
          </Tooltip>
          
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                onClick={onNewSession}
                className="h-9 gap-2 text-green-600 hover:text-green-700 hover:bg-green-50"
              >
                <FilePlus className="w-4 h-4" />
                <span className="text-xs">New Session</span>
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              <p>Start Fresh Map Session</p>
              <p className="text-xs text-slate-400">Clear all draft features</p>
            </TooltipContent>
          </Tooltip>
        </div>

        <Separator orientation="vertical" className="h-6 mx-1" />

        {/* Base Map Selector */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm" className="h-9 gap-2">
              <Layers className="w-4 h-4" />
              <span className="text-xs capitalize">{baseMap === 'osm' ? 'OpenStreetMap' : baseMap}</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => onBaseMapChange('osm')}>
              OpenStreetMap
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => onBaseMapChange('satellite')}>
              Satellite
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => onBaseMapChange('streets')}>
              Streets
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
              <h4 className="font-medium mb-3">How to Use</h4>
              
              <div className="space-y-2 text-sm">
                <div className="flex items-start gap-2">
                  <Info className="w-4 h-4 text-blue-600 mt-0.5 shrink-0" />
                  <div>
                    <p className="font-medium text-slate-700">Drawing Features:</p>
                    <ul className="text-slate-600 text-xs mt-1 space-y-1 list-disc list-inside">
                      <li>Click "Draw Parcel" and click on map to create points</li>
                      <li>Double-click to complete the polygon</li>
                      <li>Draw buildings inside parcels only</li>
                    </ul>
                  </div>
                </div>

                <div className="flex items-start gap-2">
                  <Info className="w-4 h-4 text-purple-600 mt-0.5 shrink-0" />
                  <div>
                    <p className="font-medium text-slate-700">Adding Portions:</p>
                    <p className="text-slate-600 text-xs mt-1">
                      Portions cannot be drawn. Select a building, then click "Add Portion" button in the right panel.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2">
                  <Info className="w-4 h-4 text-orange-600 mt-0.5 shrink-0" />
                  <div>
                    <p className="font-medium text-slate-700">Editing Features:</p>
                    <ul className="text-slate-600 text-xs mt-1 space-y-1 list-disc list-inside">
                      <li>Select a feature, click Edit (✏️), drag vertices</li>
                      <li>Buildings must stay inside their parent parcel</li>
                      <li>Blue dashed line = parcel boundary constraint</li>
                      <li>Red = constraint violation (edit prevented)</li>
                    </ul>
                  </div>
                </div>
              </div>

              <Separator />

              <div>
                <h5 className="text-sm font-medium mb-2">Keyboard Shortcuts</h5>
                <div className="space-y-1.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-600">Cancel / Deselect</span>
                    <kbd className="px-1.5 py-0.5 bg-slate-100 rounded border text-xs">Esc</kbd>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Delete Feature</span>
                    <kbd className="px-1.5 py-0.5 bg-slate-100 rounded border text-xs">Del</kbd>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Save All</span>
                    <kbd className="px-1.5 py-0.5 bg-slate-100 rounded border text-xs">Ctrl+S</kbd>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Pan Map</span>
                    <kbd className="px-1.5 py-0.5 bg-slate-100 rounded border text-xs">Shift+Drag</kbd>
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
