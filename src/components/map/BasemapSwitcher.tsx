import React from 'react';
import { Button } from '../ui/button';
import { Map as MapIcon, Satellite } from 'lucide-react';
import { TOOLTIPS } from '../../constants/strings';

export type BasemapOption = 'osm' | 'satellite';

export interface BasemapSwitcherProps {
  /** Current basemap (React state from parent). */
  value: BasemapOption;
  /** Called when user selects a basemap; previous layer is removed in MapCanvas. */
  onChange: (baseMap: BasemapOption) => void;
  /** Optional class for the container. */
  className?: string;
}

/**
 * Basemap switcher: OSM (OpenStreetMap streets) and Satellite (GeoServer WMS TIFF).
 * Uses React state (useState in parent). Default basemap should be OSM.
 */
export default function BasemapSwitcher({ value, onChange, className = '' }: BasemapSwitcherProps) {
  return (
    <div className={`flex items-center gap-1 ${className}`}>
      <Button
        type="button"
        variant={value === 'osm' ? 'default' : 'outline'}
        size="sm"
        className={value === 'osm' ? 'bg-blue-600 hover:bg-blue-700 text-white' : ''}
        onClick={() => onChange('osm')}
        title={TOOLTIPS.OSM_STREETS}
      >
        <MapIcon className="w-4 h-4 mr-1.5" />
        OSM
      </Button>
      <Button
        type="button"
        variant={value === 'satellite' ? 'default' : 'outline'}
        size="sm"
        className={value === 'satellite' ? 'bg-blue-600 hover:bg-blue-700 text-white' : ''}
        onClick={() => onChange('satellite')}
        title={TOOLTIPS.SATELLITE_WMS}
      >
        <Satellite className="w-4 h-4 mr-1.5" />
        Satellite
      </Button>
    </div>
  );
}
