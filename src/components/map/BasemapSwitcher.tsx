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
  const osmLabelRaw = t('MAP_OPENSTREETMAP', 'OSM');
  const osmLabel = /open\s*street\s*map/i.test(osmLabelRaw)
    ? osmLabelRaw.replace(/open\s*street\s*map/i, 'Open Street\nMap')
    : osmLabelRaw;
  return (
    <div className={`flex items-stretch gap-1.5 ${className}`}>
      <Button
        type="button"
        variant={value === 'osm' ? 'default' : 'outline'}
        className={`flex-1 min-w-0 shrink h-auto min-h-10 px-3 py-2 whitespace-normal leading-snug ${value === 'osm' ? 'bg-blue-600 hover:bg-blue-700 text-white' : ''}`}
        onClick={() => onChange('osm')}
        title={t('MAP_OPENSTREETMAP', TOOLTIPS.OSM_STREETS)}
      >
        <MapIcon className="w-4 h-4 mr-1.5 shrink-0" />
        <span className="min-w-0 text-left leading-snug whitespace-pre-line break-words">{osmLabel}</span>
      </Button>
      <Button
        type="button"
        variant={value === 'satellite' ? 'default' : 'outline'}
        className={`flex-1 min-w-0 shrink h-auto min-h-10 px-3 py-2 whitespace-normal leading-snug ${value === 'satellite' ? 'bg-blue-600 hover:bg-blue-700 text-white' : ''}`}
        onClick={() => onChange('satellite')}
        title={t('MAP_SATELLITE', TOOLTIPS.SATELLITE_WMS)}
      >
        <Satellite className="w-4 h-4 mr-1.5 shrink-0" />
        <span className="min-w-0 text-left leading-snug whitespace-normal break-words">{t('MAP_SATELLITE', 'Satellite')}</span>
      </Button>
    </div>
  );
}
