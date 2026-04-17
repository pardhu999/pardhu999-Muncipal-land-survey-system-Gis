import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Card } from '../ui/card';
import { Button } from '../ui/button';
import { Layers, ChevronDown, ChevronUp, ArrowLeft } from 'lucide-react';
import { MapContainer, TileLayer, GeoJSON as LeafletGeoJSON } from 'react-leaflet';
import { FeatureCollection } from 'geojson';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { apiService, Job } from '../../api/mapViewapi';
import { hasPrivilege, getFriendlyApiError } from '../../constants/api';
import { A11Y, GIS_MAP_UI } from '../../constants/strings';


interface GISMapProps {
  onNavigate?: (page: string) => void;
}

export function GISMap({ onNavigate }: GISMapProps) {
  const canReadTile = hasPrivilege('TILE_READ');
  const canReadGeoJson = hasPrivilege('GEOJSON_READ');

  useMemo(() => {
    L.Icon.Default.mergeOptions({
      iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
      iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
      shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
    });
  }, []);


  const [wardOptions, setWardOptions] = useState<string[]>([]);
  const [selectedWards, setSelectedWards] = useState<string[]>([]);
  const [wardDropdownOpen, setWardDropdownOpen] = useState(false);
  const [wardLoading, setWardLoading] = useState(false);
  const [wardError, setWardError] = useState<string | null>(null);
  const [wardOptionsLoading, setWardOptionsLoading] = useState(false);
  const [wardOptionsError, setWardOptionsError] = useState<string | null>(null);
  const [wardGeoLayers, setWardGeoLayers] = useState<Record<string, FeatureCollection | null>>({});
  const [wardTypeVisibility, setWardTypeVisibility] = useState<Record<string, boolean>>({
    ward_boundary: false,
    parcel: false,
    sector: false,
    building: false,
    road: false,
  });
  const [jobs, setJobs] = useState<Job[]>([]);
  const [selectedJob, setSelectedJob] = useState<Job | null>(null);
  const [jobsLoading, setJobsLoading] = useState(false);
  const [jobsError, setJobsError] = useState<string | null>(null);

  const [tileBounds, setTileBounds] = useState<L.LatLngBounds | null>(null);

  const mapRef = useRef<L.Map | null>(null);
  const GEOJSON_PANE = 'geojson-overlay';

  const normalizeRoadMultiLineToLineString = (fc: FeatureCollection): FeatureCollection => {
    return {
      ...fc,
      features: (fc.features || []).map((f: any) => {
        const geom = f?.geometry;
        if (!geom) return f;

        // Leaflet renders MultiLineString as separate segments.
        // Requirement: flatten to a single LineString for roads.
        if (geom.type === 'MultiLineString' && Array.isArray(geom.coordinates)) {
          const flattenedCoords = geom.coordinates
            .flatMap((line: any) => (Array.isArray(line) ? line : []))
            .filter((p: any) => Array.isArray(p) && p.length >= 2);

          return {
            ...f,
            geometry: {
              type: 'LineString',
              coordinates: flattenedCoords,
            },
          };
        }

        return f;
      }),
    };
  };

  const toggleWardType = (type: string) => {
    setWardTypeVisibility(prev => ({ ...prev, [type]: !prev[type] }));
  };

  useEffect(() => {
    if (selectedWards.length > 0 && wardOptions.length > 0 && !wardLoading) {
      handleLoadWards();
    }
  }, [selectedWards, wardOptions]);

  useEffect(() => {
    if (selectedWards.length === 0) {
      setWardGeoLayers({});
    }
  }, [selectedWards]);



  const handleLoadWards = async () => {
    if (selectedWards.length === 0) {
      setWardError('Please select at least one ward.');
      return;
    }

    try {
      setWardLoading(true);
      setWardError(null);

      const types = ['ward_boundary', 'parcel', 'sector', 'building', 'road'];

      const responses = await Promise.all(
        types.map(type =>
          apiService
            .getWardGeoJson(selectedWards, type)
            .catch(() => {
              return null;
            })
        )
      );

      const nextWardGeoLayers: Record<string, FeatureCollection | null> = {};

      types.forEach((type, index) => {
        const res = responses[index];
        if (!res || !res.success || !res.data) {
          nextWardGeoLayers[type] = null;
          return;
        }

        const records = Array.isArray(res.data) ? res.data : [res.data];
        const collections: FeatureCollection[] = [];

        for (const rec of records as any[]) {
          if (!rec || !rec.geoJsonData) {
            continue;
          }

          try {
            let parsed: any;
            if (typeof rec.geoJsonData === 'string') {
              parsed = JSON.parse(rec.geoJsonData);
            } else {
              parsed = rec.geoJsonData;
            }

            if (parsed && parsed.type === 'FeatureCollection' && Array.isArray(parsed.features)) {
              delete parsed.crs;
              collections.push(parsed as FeatureCollection);
            } else if (parsed && parsed.type === 'Feature') {
              delete parsed.crs;
              collections.push({
                type: 'FeatureCollection',
                features: [parsed],
              });
            }
          } catch (parseError) {
          }
        }

        if (collections.length === 0) {
          nextWardGeoLayers[type] = null;
          return;
        }

        const merged: FeatureCollection = {
          type: 'FeatureCollection',
          features: collections.flatMap(fc => fc.features || []),
        };

        // Normalize roads: convert MultiLineString to LineString
        if (type === 'road') {
          nextWardGeoLayers[type] = normalizeRoadMultiLineToLineString(merged);
        } else {
          nextWardGeoLayers[type] = merged;
        }
      });

      setWardGeoLayers(nextWardGeoLayers);

      const fitTypes = ['ward_boundary', 'parcel', 'sector', 'building', 'road'];
      if (mapRef.current) {
        for (const t of fitTypes) {
          const data = nextWardGeoLayers[t];
          if (!data || !data.features || data.features.length === 0) continue;

          try {
            const bounds = L.geoJSON(data as any).getBounds();
            if (bounds.isValid()) {
              const currentMinZoom = mapRef.current.getMinZoom();
              mapRef.current.fitBounds(bounds, {
                padding: [20, 20],
                maxZoom: mapRef.current.getMaxZoom()
              });
              const currentZoom = mapRef.current.getZoom();
              if (currentZoom < currentMinZoom) {
                mapRef.current.setZoom(currentMinZoom);
              }
              break;
            }
          } catch (boundsError) {
          }
        }
      }
    } catch (error) {
      setWardError(GIS_MAP_UI.UNABLE_TO_LOAD_WARD_DATA);
    } finally {
      setWardLoading(false);
    }
  };


  useEffect(() => {
    if (!mapRef.current) return;
    if (!mapRef.current.getPane(GEOJSON_PANE)) {
      mapRef.current.createPane(GEOJSON_PANE);
    }
    const pane = mapRef.current.getPane(GEOJSON_PANE);
    if (pane) {
      pane.style.zIndex = '450';
      pane.style.pointerEvents = 'auto';
    }
  }, [mapRef.current]);

  useEffect(() => {
    if (!canReadGeoJson) return;

    const fetchWards = async () => {
      try {
        setWardOptionsLoading(true);
        setWardOptionsError(null);
        const res = await apiService.getWardGeoJson([], 'ward_boundary');
        if (!res.success || !res.data) {
          setWardOptionsError(GIS_MAP_UI.UNABLE_TO_LOAD_WARDS);
          return;
        }

        const wardSet = new Set<string>();
        const records = Array.isArray(res.data) ? res.data : [res.data];
        records.forEach((rec: any) => {
          if (rec?.wardNumber) {
            wardSet.add(rec.wardNumber);
          } else if (rec?.name) {
            wardSet.add(rec.name);
          }
        });

        const sorted = Array.from(wardSet).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
        setWardOptions(sorted);
        
        if (sorted.length > 0) {
          setSelectedWards([sorted[0]]);
          setWardTypeVisibility({
            ward_boundary: true,
            parcel: false,
            sector: false,
            building: false,
            road: false,
          });
        }
      } catch (error) {
        setWardOptionsError(getFriendlyApiError(error, GIS_MAP_UI.UNABLE_TO_LOAD_WARDS));
      } finally {
        setWardOptionsLoading(false);
      }
    };

    fetchWards();
  }, [canReadGeoJson]);

  useEffect(() => {
    if (!canReadTile) return;

    const fetchJobs = async () => {
      try {
        setJobsLoading(true);
        setJobsError(null);
        const jobsList = await apiService.getJobs();
        const completedJobs = jobsList.filter((job: Job) => 
          job.status === 'COMPLETED' && 
          job.tilesBaseUrlPattern &&
          job.tilesBaseUrlPattern.startsWith('http') &&
          typeof job.minLat === 'number' &&
          typeof job.minLon === 'number' &&
          typeof job.maxLat === 'number' &&
          typeof job.maxLon === 'number' &&
          typeof job.minZoom === 'number' &&
          typeof job.maxZoom === 'number' &&
          !isNaN(job.minLat) &&
          !isNaN(job.minLon) &&
          !isNaN(job.maxLat) &&
          !isNaN(job.maxLon) &&
          !isNaN(job.minZoom) &&
          !isNaN(job.maxZoom)
        );
        setJobs(completedJobs);
        if (completedJobs.length > 0) {
          setSelectedJob(completedJobs[0]);
        }
      } catch (error) {
        setJobsError(getFriendlyApiError(error, GIS_MAP_UI.UNABLE_TO_LOAD_JOBS));
      } finally {
        setJobsLoading(false);
      }
    };

    fetchJobs();
  }, [canReadTile]);



  useEffect(() => {
    if (selectedJob && mapRef.current) {
      const map = mapRef.current;
      
      map.whenReady(() => {
        map.setMinZoom(13);
        map.setMaxZoom(18);
        
        const bounds = L.latLngBounds(
          [selectedJob.minLat, selectedJob.minLon],
          [selectedJob.maxLat, selectedJob.maxLon]
        );
        
        setTileBounds(bounds);
        
        map.fitBounds(bounds, {
          padding: [20, 20],
          maxZoom: 18
        });
        
        if (map.getZoom() < 13) {
          map.setZoom(13);
        }
      });
    }
  }, [selectedJob]);

  useEffect(() => {
    if (mapRef.current) {
      const updateZoomControlPosition = () => {
        const zoomControl = mapRef.current?.getContainer().querySelector('.leaflet-control-zoom') as HTMLElement;
        if (zoomControl) {
          zoomControl.style.top = '80px';
          zoomControl.style.left = '10px';
          zoomControl.style.marginTop = '0';
          zoomControl.style.marginLeft = '0';
        }
      };

      setTimeout(updateZoomControlPosition, 100);

      mapRef.current.whenReady(() => {
        updateZoomControlPosition();
      });
    }
  }, [selectedJob]);

  if (!canReadTile && !canReadGeoJson) {
    return (
      <div className="flex-1 flex items-center justify-center bg-slate-50">
        <p className="text-sm text-slate-600">{GIS_MAP_UI.NO_PERMISSION}</p>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 top-0 bg-[#F5F7FA]">
      <style>{`
        .leaflet-control-zoom {
          top: 80px !important;
          left: 10px !important;
          margin-top: 0 !important;
          margin-left: 0 !important;
        }
      `}</style>

      <div className="absolute top-0 left-0 right-0 h-16 bg-white border-b border-[#E1E4E8] z-[1000] flex items-center px-6">
        <button
          onClick={() => onNavigate?.('dashboard')}
          aria-label={A11Y.GO_BACK}
          className="flex items-center justify-center w-9 h-9 text-[#4E5D78] hover:text-[#1F2937] hover:bg-[#F5F7FA] rounded-lg transition-colors mr-4 relative z-[1001]"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h2 className="text-lg font-semibold text-[#1F2937] relative z-[1001]">{GIS_MAP_UI.TITLE}</h2>
      </div>

      <div className="relative h-full pt-16">
        <MapContainer
          center={[11.6, 92.7]}
          zoom={13}
          minZoom={13}
          maxZoom={18}
          ref={mapRef as React.MutableRefObject<L.Map | null>}
          className="absolute inset-0"
          style={{ height: '100%', width: '100%' }}
          zoomControl={true}
        >
          {selectedJob && selectedJob.tilesBaseUrlPattern && (
            <TileLayer
              attribution={`${GIS_MAP_UI.TIFF_TILES_PREFIX}${selectedJob.originalFilename}`}
              url={selectedJob.tilesBaseUrlPattern}
              tileSize={512}
              zoomOffset={-1}
              minNativeZoom={13}
              maxNativeZoom={18}
              minZoom={13}
              maxZoom={18}
              bounds={tileBounds || undefined}
              opacity={1.0}
              errorTileUrl={'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'}
            />
          )}
          {selectedWards.length > 0 && Object.entries(wardGeoLayers).map(([type, data]) => {
            if (!data || !wardTypeVisibility[type]) return null;

            const styleConfig = {
              ward_boundary: { color: '#3B82F6', weight: 3, fillOpacity: 0.05, fillColor: '#3B82F6' },
              parcel: { color: '#EF4444', weight: 2, fillOpacity: 0.2, fillColor: '#EF4444' },
              sector: { color: '#93C5FD', weight: 2, fillOpacity: 0.15, fillColor: '#93C5FD' },
              building: { color: '#F97316', weight: 2, fillOpacity: 0.25, fillColor: '#F97316' },
              road: { color: '#86EFAC', weight: 4, fillOpacity: 0, fillColor: '#86EFAC' }
            };

            const style = styleConfig[type as keyof typeof styleConfig];
            const roadStyle = styleConfig.road;
            const sectorStyle = styleConfig.sector;

            return (
              <LeafletGeoJSON
                key={`WARD_${type}`}
                data={data}
                pane={GEOJSON_PANE}
                style={(feature: any) => {
                  // Backend response sometimes mixes/mislabels feature types across
                  // the requested `type` calls. Ensure road-like and sector-like
                  // geometries always render with their intended colors.
                  const props = feature?.properties || {};
                  const fileType = (props.fileType || '').toString().toLowerCase();
                  const geomType = feature?.geometry?.type;

                  const looksLikeSector =
                    fileType.includes('sector') || feature?.type === 'sector';

                  const looksLikeRoad =
                    geomType === 'LineString' ||
                    geomType === 'MultiLineString' ||
                    fileType.includes('road');

                  if (looksLikeSector) return { ...sectorStyle, opacity: 1 };
                  if (looksLikeRoad) return { ...roadStyle, opacity: 1 };
                  return { ...style, opacity: 1 };
                }}
              />
            );
          })}

        </MapContainer>

        <div
          className="fixed top-20 right-6 w-72"
          style={{ zIndex: 1200, pointerEvents: 'auto' }}
        >
          <Card>
            <div className="flex items-center gap-2 mb-4">
              <Layers className="w-5 h-5 text-[#1B4DFF]" />
              <h4>{GIS_MAP_UI.MAP_LAYERS}</h4>
            </div>
            
            <div className="mb-4 space-y-2">
              <div className="text-sm font-medium text-[#1F2937]">{GIS_MAP_UI.WARD_NUMBERS}</div>
              <div className="space-y-2 relative">
                {wardOptionsLoading ? (
                  <div className="text-xs text-gray-600">{GIS_MAP_UI.LOADING_WARDS}</div>
                ) : wardOptionsError ? (
                  <div className="text-xs text-red-600">{wardOptionsError}</div>
                ) : (
                  <div className="relative">
                    <button
                      type="button"
                      className="w-full rounded border border-gray-300 px-2 py-2 text-sm text-left focus:outline-none focus:ring-2 focus:ring-[#1B4DFF] flex items-center justify-between"
                      onClick={() => setWardDropdownOpen(open => !open)}
                    >
                      <span>
                        {selectedWards.length === 0
                          ? GIS_MAP_UI.SELECT_WARD
                          : `${selectedWards.length} ward${selectedWards.length > 1 ? 's' : ''} selected`}
                      </span>
                      <span className="text-gray-500">
                        {wardDropdownOpen ? (
                          <ChevronUp className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </span>
                    </button>
                    {wardDropdownOpen && (
                      <div className="mt-1 w-full rounded border border-gray-200 bg-white shadow-sm max-h-44 overflow-auto">
                        {wardOptions.map(ward => (
                          <label
                            key={ward}
                            className="flex items-center gap-2 px-2 py-1 text-sm cursor-pointer hover:bg-gray-50"
                          >
                            <input
                              type="checkbox"
                              checked={selectedWards.includes(ward)}
                              onChange={() =>
                                setSelectedWards(prev =>
                                  prev.includes(ward)
                                    ? prev.filter(w => w !== ward)
                                    : [...prev, ward]
                                )
                              }
                              className="w-4 h-4"
                            />
                            <span>{ward}</span>
                          </label>
                        ))}
                        {wardOptions.length === 0 && (
                          <div className="px-2 py-2 text-xs text-gray-500">{GIS_MAP_UI.NO_WARDS_AVAILABLE}</div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
              {wardError && (
                <div className="text-xs text-red-600">
                  {wardError}
                </div>
              )}
              <div className="mt-2 space-y-1 text-sm">
                <label className={`flex items-center gap-2 ${selectedWards.length === 0 ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'}`}>
                  <input
                    type="checkbox"
                    checked={wardTypeVisibility['ward_boundary']}
                    onChange={() => toggleWardType('ward_boundary')}
                    disabled={selectedWards.length === 0}
                    className="w-4 h-4"
                  />
                  <span>{GIS_MAP_UI.WARD_BOUNDARY}</span>
                </label>
                <label className={`flex items-center gap-2 ${selectedWards.length === 0 ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'}`}>
                  <input
                    type="checkbox"
                    checked={wardTypeVisibility['parcel']}
                    onChange={() => toggleWardType('parcel')}
                    disabled={selectedWards.length === 0}
                    className="w-4 h-4"
                  />
                  <span>{GIS_MAP_UI.PARCEL}</span>
                </label>
                <label className={`flex items-center gap-2 ${selectedWards.length === 0 ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'}`}>
                  <input
                    type="checkbox"
                    checked={wardTypeVisibility['sector']}
                    onChange={() => toggleWardType('sector')}
                    disabled={selectedWards.length === 0}
                    className="w-4 h-4"
                  />
                  <span>{GIS_MAP_UI.SECTOR}</span>
                </label>
                <label className={`flex items-center gap-2 ${selectedWards.length === 0 ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'}`}>
                  <input
                    type="checkbox"
                    checked={wardTypeVisibility['building']}
                    onChange={() => toggleWardType('building')}
                    disabled={selectedWards.length === 0}
                    className="w-4 h-4"
                  />
                  <span>{GIS_MAP_UI.BUILDING}</span>
                </label>
                <label className={`flex items-center gap-2 ${selectedWards.length === 0 ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'}`}>
                  <input
                    type="checkbox"
                    checked={wardTypeVisibility['road']}
                    onChange={() => toggleWardType('road')}
                    disabled={selectedWards.length === 0}
                    className="w-4 h-4"
                  />
                  <span>{GIS_MAP_UI.ROAD}</span>
                </label>
              </div>
              <Button
                size="sm"
                className="w-full"
                onClick={handleLoadWards}
                disabled={wardLoading || wardOptionsLoading || wardOptions.length === 0}
              >
                {wardLoading ? GIS_MAP_UI.LOADING_WARDS : GIS_MAP_UI.LOAD_WARDS}
              </Button>
            </div>
          </Card>
        </div>

      </div>
    </div>
  );
}
