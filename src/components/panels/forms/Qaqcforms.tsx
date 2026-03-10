"use client";

import React, { useState, useMemo, useEffect } from 'react';
import { Label } from '../../ui/label';
import { Button } from '../../ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../ui/tabs';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../ui/table';
import { Checkbox } from '../../ui/checkbox';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../../ui/select';
import { CheckCircle2, Save, RefreshCw } from 'lucide-react';
import { Feature } from '../../types';
import MapView from '../../map/MapView';
import { getQaqcParcelsByStatus, type QaqcParcelStatus } from '../../../api/config/Qaqcapi';
import { getQaqcBuildingsByStatus } from '../../../api/config/Buildingapi';

export interface QaqcformsProps {
  features: Feature[];
  onFeaturesChange?: (features: Feature[]) => void;
  onEditFeature?: (featureId: string) => void;
}

function getProp(obj: Record<string, unknown> | undefined, ...keys: string[]): string {
  if (!obj) return '';
  for (const k of keys) {
    const v = obj[k];
    if (v != null && String(v).trim() !== '') return String(v);
  }
  return '';
}

export default function Qaqcforms({
  features,
  onFeaturesChange,
  onEditFeature,
}: QaqcformsProps) {
  const [status, setStatus] = useState<string>('PENDING');
  const [dataTab, setDataTab] = useState<'parcel' | 'building' | 'ptin'>('parcel');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [selectedFeatureIdForMap, setSelectedFeatureIdForMap] = useState<string | null>(null);
  const [parcelApiRows, setParcelApiRows] = useState<Feature[]>([]);
  const [buildingApiRows, setBuildingApiRows] = useState<Feature[]>([]);

  const isZoneOrBoundary = (f: Feature) =>
    f.properties?.is_zone_boundary === true || f.type === 'ward_boundary';

  // Load parcel QA/QC rows from backend whenever status or active tab changes.
  useEffect(() => {
    // Only hit parcel QA/QC API when Parcel tab is active
    if (dataTab !== 'parcel') {
      return;
    }

    const apiStatus = status as QaqcParcelStatus;

    let cancelled = false;

    getQaqcParcelsByStatus(apiStatus)
      .then((rows) => {
        if (!cancelled) {
          setParcelApiRows(rows);
        }
      })
      .catch((err) => {
        console.error('Failed to load QA/QC parcels', err);
        if (!cancelled) {
          setParcelApiRows([]);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [status, dataTab]);

  // Load building QA/QC rows from backend whenever status or active tab changes.
  useEffect(() => {
    if (dataTab !== 'building') {
      return;
    }

    const apiStatus = status as QaqcParcelStatus;
    let cancelled = false;

    getQaqcBuildingsByStatus(apiStatus)
      .then((rows) => {
        if (!cancelled) {
          setBuildingApiRows(rows);
        }
      })
      .catch((err) => {
        console.error('Failed to load QA/QC buildings', err);
        if (!cancelled) {
          setBuildingApiRows([]);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [status, dataTab]);

  const filteredFeatures = useMemo(() => {
    let list = features.filter((f) => !isZoneOrBoundary(f));
    if (status === 'PENDING') {
      list = list.filter((f) => f.status === 'pending_qaqc');
    } else if (status === 'COMPLETED') {
      list = list.filter((f) => f.status === 'approved');
    } else if (status === 'REJECTED') {
      list = list.filter((f) => f.status === 'rejected');
    }
    return list;
  }, [features, status]);

  // For Parcel tab, rely ONLY on API data (no local mock/fallback),
  // so UI reflects exactly what backend returns.
  const parcelRows = useMemo(
    () => parcelApiRows,
    [parcelApiRows]
  );
  // For Building tab, rely ONLY on API data as well.
  const buildingRows = useMemo(
    () => buildingApiRows,
    [buildingApiRows]
  );
  const portionRows = useMemo(
    () => filteredFeatures.filter((f) => f.type === 'portion'),
    [filteredFeatures]
  );

  const builtUpCount = buildingRows.length;
  const vacantLandCount = parcelRows.filter(
    (f) => getProp(f.properties, 'parcel_type', 'LUSE_DET', 'land_use').toLowerCase().includes('vacant') || false
  ).length;

  const handleRefresh = () => {
    onFeaturesChange?.(features);
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = (ids: string[]) => {
    const allSelected = ids.every((id) => selectedIds.has(id));
    if (allSelected) {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        ids.forEach((id) => next.delete(id));
        return next;
      });
    } else {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        ids.forEach((id) => next.add(id));
        return next;
      });
    }
  };

  const getRowId = (f: Feature) =>
    f.type === 'parcel'
      ? getProp(f.properties, 'parcel_id', 'PCL_ID') || f.id
      : f.type === 'building'
        ? getProp(f.properties, 'building_id', 'BLD_ID') || f.id
        : getProp(f.properties, 'assessment_form_row_id', 'ptin') || f.id;

  const getCircle = (f: Feature) => getProp(f.properties, 'circle', 'CIRCLE');
  const getColony = (f: Feature) => getProp(f.properties, 'colony', 'LOCALITY', 'COLONY');
  const getZone = (f: Feature) => getProp(f.properties, 'zone', 'ZONE_ID', 'SEC_CODE');
  const getWard = (f: Feature) =>
    getProp(f.properties, 'ward', 'WARD_NAME', 'wardNumber', 'WRD_ID');
  const getDocketNo = (f: Feature) => getProp(f.properties, 'docket_no', 'DDN');

  // Parcel QA/QC table: show backend fields for parcels-by-status API
  const renderParcelTable = (rows: Feature[]) => {
    const ids = rows.map((r) => r.id);
    const allSelected = ids.length > 0 && ids.every((id) => selectedIds.has(id));

    return (
      <div className="border border-slate-200 rounded-md overflow-x-auto">
        <Table className="min-w-[1400px]">
          <TableHeader>
            <TableRow className="bg-slate-50">
              <TableHead className="w-10 sticky left-0 bg-slate-50">
                <Checkbox
                  checked={allSelected}
                  onCheckedChange={() => toggleSelectAll(ids)}
                  aria-label="Select all"
                />
              </TableHead>
              <TableHead>ID</TableHead>
              <TableHead>Locality</TableHead>
              <TableHead>Ward</TableHead>
              <TableHead>Zone No</TableHead>
              <TableHead>Land Type</TableHead>
              <TableHead>Total Plot Area</TableHead>
              <TableHead>Road Name</TableHead>
              <TableHead>PIN Code</TableHead>
              <TableHead>Govt Type</TableHead>
              <TableHead>Dept Name</TableHead>
              <TableHead>Landmark</TableHead>
              <TableHead>Latitude</TableHead>
              <TableHead>Longitude</TableHead>
              <TableHead>ULB Code</TableHead>
              <TableHead>Time Stamp</TableHead>
              <TableHead>Land Sub-type</TableHead>
              <TableHead>GIS Id</TableHead>
              <TableHead>Property Usage</TableHead>
              <TableHead>Survey No</TableHead>
              <TableHead>Elec Ward</TableHead>
              <TableHead>Old H.No</TableHead>
              <TableHead>New H.No</TableHead>
              <TableHead>Plot No</TableHead>
              <TableHead>Unauth</TableHead>
              <TableHead>Other Dept</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Record Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={29} className="text-center text-slate-500 py-8">
                  No parcel data.
                </TableCell>
              </TableRow>
            ) : (
              rows.map((f) => {
                const p = f.properties || {};
                return (
                  <TableRow
                    key={f.id}
                    className="hover:bg-slate-50"
                  >
                    <TableCell
                      className="sticky left-0 bg-white"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Checkbox
                        checked={selectedIds.has(f.id)}
                        onCheckedChange={() => toggleSelect(f.id)}
                      />
                    </TableCell>
                    <TableCell className="font-medium">{p.pclId || f.id}</TableCell>
                    <TableCell>{p.locality || '–'}</TableCell>
                    <TableCell>{p.revWard || '–'}</TableCell>
                    <TableCell>{p.zoneNo ?? '–'}</TableCell>
                    <TableCell>{p.landType || '–'}</TableCell>
                    <TableCell>{p.tpltAr ?? '0'}</TableCell>
                    <TableCell>{p.rdName || '–'}</TableCell>
                    <TableCell>{p.pinCode || '–'}</TableCell>
                    <TableCell>{p.govtType || '–'}</TableCell>
                    <TableCell>{p.deptName || '–'}</TableCell>
                    <TableCell>{p.landmark || '–'}</TableCell>
                    <TableCell>{p.latitude || '–'}</TableCell>
                    <TableCell>{p.longitude || '–'}</TableCell>
                    <TableCell>{p.ulbCode || '–'}</TableCell>
                    <TableCell>{p.timeSt || '–'}</TableCell>
                    <TableCell>{p.landStype || '–'}</TableCell>
                    <TableCell>{p.gisId || '–'}</TableCell>
                    <TableCell>{p.prpUsg || '–'}</TableCell>
                    <TableCell>{p.surveyNo || '–'}</TableCell>
                    <TableCell>{p.eleWard ?? '–'}</TableCell>
                    <TableCell>{p.oldHNo || '–'}</TableCell>
                    <TableCell>{p.newHNo || '–'}</TableCell>
                    <TableCell>{p.plotNo || '–'}</TableCell>
                    <TableCell>{p.unauth || '–'}</TableCell>
                    <TableCell>{p.othDep || '–'}</TableCell>
                    <TableCell>{p.status || '–'}</TableCell>
                    <TableCell>{p.recordStatus || '–'}</TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>
    );
  };

  // Building QA/QC table: show backend fields from buildings-by-status API
  const renderBuildingTable = (rows: Feature[]) => {
    const ids = rows.map((r) => r.id);
    const allSelected = ids.length > 0 && ids.every((id) => selectedIds.has(id));

    return (
      <div className="border border-slate-200 rounded-md overflow-x-auto">
        <Table className="min-w-[1200px]">
          <TableHeader>
            <TableRow className="bg-slate-50">
              <TableHead className="w-10 sticky left-0 bg-slate-50">
                <Checkbox
                  checked={allSelected}
                  onCheckedChange={() => toggleSelectAll(ids)}
                  aria-label="Select all"
                />
              </TableHead>
              <TableHead>ID</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Total Plinth Area</TableHead>
              <TableHead>Total Floors</TableHead>
              <TableHead>Assessment Count</TableHead>
              <TableHead>Lift</TableHead>
              <TableHead>Parking</TableHead>
              <TableHead>Parking Area</TableHead>
              <TableHead>Fire Fighting</TableHead>
              <TableHead>Rain Water Harvesting</TableHead>
              <TableHead>Solar</TableHead>
              <TableHead>Power Backup</TableHead>
              <TableHead>Height</TableHead>
              <TableHead>Age</TableHead>
              <TableHead>Latitude</TableHead>
              <TableHead>Longitude</TableHead>
              <TableHead>ULB Code</TableHead>
              <TableHead>Time Stamp</TableHead>
              <TableHead>Ground Floor Plinth</TableHead>
              <TableHead>Total Res Area</TableHead>
              <TableHead>Total Non-Res Area</TableHead>
              <TableHead>Sewerage</TableHead>
              <TableHead>Sewer No</TableHead>
              <TableHead>Total Self Res Area</TableHead>
              <TableHead>Total Self Non-Res Area</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Record Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={28} className="text-center text-slate-500 py-8">
                  No building data.
                </TableCell>
              </TableRow>
            ) : (
              rows.map((f) => {
                const p = f.properties || {};
                return (
                  <TableRow key={f.id} className="hover:bg-slate-50">
                    <TableCell
                      className="sticky left-0 bg-white"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Checkbox
                        checked={selectedIds.has(f.id)}
                        onCheckedChange={() => toggleSelect(f.id)}
                      />
                    </TableCell>
                    <TableCell className="font-medium">{p.bldId || f.id}</TableCell>
                    <TableCell>{p.bldType || '–'}</TableCell>
                    <TableCell>{p.totpAr ?? '0'}</TableCell>
                    <TableCell>{p.tflor ?? '–'}</TableCell>
                    <TableCell>{p.tassmNo ?? '–'}</TableCell>
                    <TableCell>{p.liftF || '–'}</TableCell>
                    <TableCell>{p.parkFac || '–'}</TableCell>
                    <TableCell>{p.parkingAr ?? '–'}</TableCell>
                    <TableCell>{p.ffFac || '–'}</TableCell>
                    <TableCell>{p.rwhs || '–'}</TableCell>
                    <TableCell>{p.solar || '–'}</TableCell>
                    <TableCell>{p.powBu || '–'}</TableCell>
                    <TableCell>{p.bldHgt || '–'}</TableCell>
                    <TableCell>{p.bldAge || '–'}</TableCell>
                    <TableCell>{p.latitude || '–'}</TableCell>
                    <TableCell>{p.longitude || '–'}</TableCell>
                    <TableCell>{p.ulbCode || '–'}</TableCell>
                    <TableCell>{p.timeSt || '–'}</TableCell>
                    <TableCell>{p.tpArGf ?? '–'}</TableCell>
                    <TableCell>{p.tsRAr ?? '–'}</TableCell>
                    <TableCell>{p.tsNrAr ?? '–'}</TableCell>
                    <TableCell>{p.sewCon || '–'}</TableCell>
                    <TableCell>{p.sewNo || '–'}</TableCell>
                    <TableCell>{p.tnrAr ?? '–'}</TableCell>
                    <TableCell>{p.trar ?? '–'}</TableCell>
                    <TableCell>{p.status || '–'}</TableCell>
                    <TableCell>{p.recordStatus || '–'}</TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>
    );
  };

  // Default table used for PTIN tab (legacy fields)
  const renderTable = (rows: Feature[], typeLabel: string) => {
    const ids = rows.map((r) => r.id);
    const allSelected = ids.length > 0 && ids.every((id) => selectedIds.has(id));

    return (
      <div className="border border-slate-200 rounded-md overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="bg-slate-50">
              <TableHead className="w-10">
                <Checkbox
                  checked={allSelected}
                  onCheckedChange={() => toggleSelectAll(ids)}
                  aria-label="Select all"
                />
              </TableHead>
              <TableHead>ID</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Plot Area</TableHead>
              <TableHead>Circle</TableHead>
              <TableHead>Colony</TableHead>
              <TableHead>Zone</TableHead>
              <TableHead>Ward</TableHead>
              <TableHead>Docket No</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} className="text-center text-slate-500 py-8">
                  No {typeLabel.toLowerCase()} data.
                </TableCell>
              </TableRow>
            ) : (
              rows.map((f) => (
                <TableRow
                  key={f.id}
                  className="cursor-pointer hover:bg-slate-50"
                  onClick={() => {
                    setSelectedFeatureIdForMap(f.id);
                    onEditFeature?.(f.id);
                  }}
                >
                  <TableCell onClick={(e) => e.stopPropagation()}>
                    <Checkbox
                      checked={selectedIds.has(f.id)}
                      onCheckedChange={() => toggleSelect(f.id)}
                    />
                  </TableCell>
                  <TableCell className="font-medium">{getRowId(f)}</TableCell>
                  <TableCell className="capitalize">{f.type}</TableCell>
                  <TableCell>
                    {f.area != null
                      ? f.area.toFixed(2)
                      : getProp(f.properties, 'plot_area', 'PCL_AREA', 'building_area') || '0.00'}
                  </TableCell>
                  <TableCell>{getCircle(f) || '–'}</TableCell>
                  <TableCell>{getColony(f) || '–'}</TableCell>
                  <TableCell>{getZone(f) || '–'}</TableCell>
                  <TableCell>{getWard(f) || '–'}</TableCell>
                  <TableCell>{getDocketNo(f) || '–'}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    );
  };

  return (
    <div className="h-full flex flex-col bg-slate-50 overflow-hidden">
      {/* Filter bar */}
      <div className="shrink-0 flex flex-wrap items-center gap-3 px-4 py-3 bg-white border-b border-slate-200">
        <div className="flex items-center gap-2">
          <Label className="text-xs text-slate-600 whitespace-nowrap">Status</Label>
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger className="h-8 w-32 text-sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="INACTIVE">Inactive</SelectItem>
              <SelectItem value="ACTIVE">Active</SelectItem>
              <SelectItem value="PENDING">Pending</SelectItem>
              <SelectItem value="COMPLETED">Completed</SelectItem>
              <SelectItem value="REJECTED">Rejected</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Map view - same map as main Map tab */}
      <div className="flex-1 min-h-0 flex flex-col overflow-hidden border-b border-slate-200">
        <MapView
          features={features}
          onFeaturesChange={onFeaturesChange ?? (() => {})}
          selectedFeatureId={selectedFeatureIdForMap}
          embedded
        />
      </div>

      {/* Data panel: tabs + table */}
      <div className="shrink-0 flex flex-col bg-white border-t border-slate-200">
        <Tabs value={dataTab} onValueChange={(v) => setDataTab(v as typeof dataTab)} className="w-full">
          <div className="px-4 pt-3 pb-2 flex flex-wrap items-center justify-between gap-2">
            <TabsList className="h-9">
              <TabsTrigger value="parcel" className="text-xs">Parcel</TabsTrigger>
              <TabsTrigger value="building" className="text-xs">Building</TabsTrigger>
              <TabsTrigger value="ptin" className="text-xs">PTIN</TabsTrigger>
            </TabsList>
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-600">
                BuiltUp Count: {builtUpCount} | Vacant Land Count: {vacantLandCount}
              </span>
              <Button type="button" variant="ghost" size="icon" className="h-8 w-8" title="Approve">
                <CheckCircle2 className="h-4 w-4 text-green-600" />
              </Button>
              <Button type="button" variant="ghost" size="icon" className="h-8 w-8" title="Save">
                <Save className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                title="Refresh"
                onClick={handleRefresh}
              >
                <RefreshCw className="h-4 w-4" />
              </Button>
            </div>
          </div>
          <div className="px-4 pb-4 max-h-[280px] overflow-auto">
            <TabsContent value="parcel" className="m-0">
              {renderParcelTable(parcelRows)}
            </TabsContent>
            <TabsContent value="building" className="m-0">
              {renderBuildingTable(buildingRows)}
            </TabsContent>
            <TabsContent value="ptin" className="m-0">
              {renderTable(portionRows, 'PTIN')}
            </TabsContent>
          </div>
        </Tabs>
        <div className="px-4 pb-2 text-right text-[10px] text-slate-400">
          Powered By NSUSPATIAL
        </div>
      </div>
    </div>
  );
}
