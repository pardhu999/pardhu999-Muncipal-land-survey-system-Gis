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
import { Feature } from '../../types';
import {
  getQaqcParcelsByStatus,
  updateQaqcParcelStatus,
  updateQaqcBuildingStatus,
  updateQaqcPortionStatus,
  type QaqcParcelStatus,
  type QaqcUpdateStatus,
} from '../../../api/config/Qaqcapi';
import { getQaqcBuildingsByStatus } from '../../../api/config/Buildingapi';
import { getPortionsByStatus, type PortionQaqcStatus } from '../../../api/config/Portionapi';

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

const QAQC_STATUS_KEY = 'qaqc_status';
const QAQC_DATA_TAB_KEY = 'qaqc_data_tab';
const VALID_STATUSES = ['INACTIVE', 'ACTIVE', 'PENDING', 'COMPLETED', 'REJECTED'];
const VALID_DATA_TABS = ['parcel', 'building', 'ptin'];

export default function Qaqcforms({
  features,
  onFeaturesChange,
  onEditFeature,
}: QaqcformsProps) {
  const [status, setStatus] = useState<string>(() => {
    if (typeof window === 'undefined') return 'PENDING';
    const saved = localStorage.getItem(QAQC_STATUS_KEY);
    return saved && VALID_STATUSES.includes(saved) ? saved : 'PENDING';
  });
  const [dataTab, setDataTab] = useState<'parcel' | 'building' | 'ptin'>(() => {
    if (typeof window === 'undefined') return 'parcel';
    const saved = localStorage.getItem(QAQC_DATA_TAB_KEY);
    return (saved && VALID_DATA_TABS.includes(saved) ? saved : 'parcel') as 'parcel' | 'building' | 'ptin';
  });
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [parcelApiRows, setParcelApiRows] = useState<Feature[]>([]);
  const [buildingApiRows, setBuildingApiRows] = useState<Feature[]>([]);
  const [portionApiRows, setPortionApiRows] = useState<Feature[]>([]);
  const [updatingParcelId, setUpdatingParcelId] = useState<string | null>(null);
  const [updatingBuildingId, setUpdatingBuildingId] = useState<string | null>(null);
  const [updatingPortionId, setUpdatingPortionId] = useState<string | null>(null);

  const isZoneOrBoundary = (f: Feature) =>
    f.properties?.is_zone_boundary === true || f.type === 'ward_boundary';

  // Persist status and data tab so they don't reset when leaving and re-entering QA/QC.
  useEffect(() => {
    localStorage.setItem(QAQC_STATUS_KEY, status);
  }, [status]);
  useEffect(() => {
    localStorage.setItem(QAQC_DATA_TAB_KEY, dataTab);
  }, [dataTab]);

  // Fetch QA/QC data only when status changes. Tab switch just shows already-fetched data (no extra API hit).
  const apiStatus = status as QaqcParcelStatus;
  const portionStatus = status as PortionQaqcStatus;

  useEffect(() => {
    let cancelled = false;
    getQaqcParcelsByStatus(apiStatus)
      .then((rows) => {
        if (!cancelled) setParcelApiRows(rows);
      })
      .catch((err) => {
        console.error('Failed to load QA/QC parcels', err);
        if (!cancelled) setParcelApiRows([]);
      });
    return () => { cancelled = true; };
  }, [apiStatus]);

  useEffect(() => {
    let cancelled = false;
    getQaqcBuildingsByStatus(apiStatus)
      .then((rows) => {
        if (!cancelled) setBuildingApiRows(rows);
      })
      .catch((err) => {
        console.error('Failed to load QA/QC buildings', err);
        if (!cancelled) setBuildingApiRows([]);
      });
    return () => { cancelled = true; };
  }, [apiStatus]);

  useEffect(() => {
    let cancelled = false;
    getPortionsByStatus(portionStatus)
      .then((data) => {
        if (cancelled) return;
        const rows: Feature[] = data.map((p) => ({
          id: p.portionId,
          type: 'portion' as const,
          properties: p as Record<string, unknown>,
          status: (p as Record<string, unknown>).status === 'COMPLETED' ? 'approved' : (p as Record<string, unknown>).status === 'REJECTED' ? 'rejected' : 'pending_qaqc',
        }));
        setPortionApiRows(rows);
      })
      .catch((err) => {
        console.error('Failed to load QA/QC portions', err);
        if (!cancelled) setPortionApiRows([]);
      });
    return () => { cancelled = true; };
  }, [portionStatus]);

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
  const portionRows = useMemo(() => portionApiRows, [portionApiRows]);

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
                const rowParcelId = String(p.pclId || (p as Record<string, unknown>).PCL_ID || f.id);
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
                    <TableCell onClick={(e) => e.stopPropagation()}>
                      <Select
                        value={(p.status === 'COMPLETED' || p.status === 'REJECTED' ? p.status : '') || undefined}
                        onValueChange={async (value) => {
                          if (value !== 'COMPLETED' && value !== 'REJECTED') return;
                          if (!rowParcelId || rowParcelId.startsWith('parcel-')) {
                            alert('Invalid parcel ID.');
                            return;
                          }
                          setUpdatingParcelId(rowParcelId);
                          try {
                            await updateQaqcParcelStatus(rowParcelId, value as QaqcUpdateStatus);
                            setParcelApiRows((prev) =>
                              prev.map((r) => {
                                const rp = r.properties || {};
                                const rPclId = String(rp.pclId || (rp as Record<string, unknown>).PCL_ID || r.id);
                                return rPclId === rowParcelId
                                  ? { ...r, properties: { ...r.properties, status: value } }
                                  : r;
                              })
                            );
                          } catch (err) {
                            alert(err instanceof Error ? err.message : 'Failed to update status.');
                          } finally {
                            setUpdatingParcelId(null);
                          }
                        }}
                        disabled={updatingParcelId === rowParcelId}
                      >
                        <SelectTrigger className="h-8 w-[120px] text-xs">
                          <SelectValue placeholder={p.status || 'Select'} />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="COMPLETED">Completed</SelectItem>
                          <SelectItem value="REJECTED">Rejected</SelectItem>
                        </SelectContent>
                      </Select>
                    </TableCell>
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
                const rowBuildingId = String((p as any).bldId || (p as any).buildingId || (p as any).BLD_ID || f.id);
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
                    <TableCell onClick={(e) => e.stopPropagation()}>
                      <Select
                        value={(p.status === 'COMPLETED' || p.status === 'REJECTED' ? p.status : '') || undefined}
                        onValueChange={async (value) => {
                          if (value !== 'COMPLETED' && value !== 'REJECTED') return;
                          if (!rowBuildingId || rowBuildingId.startsWith('building-')) {
                            alert('Invalid building ID.');
                            return;
                          }
                          setUpdatingBuildingId(rowBuildingId);
                          try {
                            await updateQaqcBuildingStatus(rowBuildingId, value as QaqcUpdateStatus);
                            setBuildingApiRows((prev) =>
                              prev.map((r) => {
                                const rp = r.properties || {};
                                const rBldId = String((rp as any).bldId || (rp as any).buildingId || (rp as any).BLD_ID || r.id);
                                return rBldId === rowBuildingId
                                  ? { ...r, properties: { ...r.properties, status: value } }
                                  : r;
                              })
                            );
                          } catch (err) {
                            alert(err instanceof Error ? err.message : 'Failed to update status.');
                          } finally {
                            setUpdatingBuildingId(null);
                          }
                        }}
                        disabled={updatingBuildingId === rowBuildingId}
                      >
                        <SelectTrigger className="h-8 w-[120px] text-xs">
                          <SelectValue placeholder={p.status || 'Select'} />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="COMPLETED">Completed</SelectItem>
                          <SelectItem value="REJECTED">Rejected</SelectItem>
                        </SelectContent>
                      </Select>
                    </TableCell>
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

  // PTIN table: portion fields with full names (images intentionally hidden)
  const portionColumns = [
    { key: 'pclId', label: 'Parcel ID' },
    { key: 'bldId', label: 'Building ID' },
    { key: 'portionId', label: 'Portion ID' },
    { key: 'assmNo', label: 'Assessment No' },
    { key: 'ownName', label: 'Owner Name' },
    { key: 'waterUsg', label: 'Water Usage' },
    { key: 'wcnType', label: 'Water Connection Type' },
    { key: 'wcnTapNo', label: 'Water Connection Number' },
    { key: 'elcNo', label: 'Electric Connection Number' },
    { key: 'floorNo', label: 'Floor No' },
    { key: 'occSt', label: 'Occupancy Status' },
    { key: 'consType', label: 'Construction Type' },
    { key: 'flUse', label: 'Floor Usage' },
    { key: 'flDet', label: 'Floor Details' },
    { key: 'floorAr', label: 'Floor Area' },
    { key: 'mobNo', label: 'Mobile Number' },
    { key: 'emailId', label: 'Mail ID' },
    { key: 'gisId', label: 'GIS ID' },
    { key: 'guardian', label: 'Guardian' },
    { key: 'gender', label: 'Gender' },
    { key: 'oaadharNo', label: 'OAADHAR No' },
    { key: 'tenName', label: 'Tenant Name' },
    { key: 'buildPNo', label: 'Building Permission' },
    { key: 'regDocNo', label: 'Registration Document Number' },
    { key: 'regPlAr', label: 'Registration Plinth Area' },
    { key: 'occDocNo', label: 'Occupancy Certificate Number' },
    { key: 'propCat', label: 'Property Category' },
    { key: 'catDet', label: 'Category Details' },
    { key: 'status', label: 'Status' },
    { key: 'recordStatus', label: 'Record Status' },
  ] as const;

  const renderPortionTable = (rows: Feature[]) => {
    const ids = rows.map((r) => r.id);
    const allSelected = ids.length > 0 && ids.every((id) => selectedIds.has(id));
    const getVal = (f: Feature, key: string) => {
      const v = f.properties && (f.properties as Record<string, unknown>)[key];
      return v === null || v === undefined ? '–' : String(v);
    };

    return (
      <div className="border border-slate-200 rounded-md overflow-x-auto">
        <Table className="min-w-[1600px]">
          <TableHeader>
            <TableRow className="bg-slate-50">
              <TableHead className="w-10 sticky left-0 bg-slate-50 z-10">
                <Checkbox
                  checked={allSelected}
                  onCheckedChange={() => toggleSelectAll(ids)}
                  aria-label="Select all"
                />
              </TableHead>
              {portionColumns.map((c) => (
                <TableHead key={c.key} className="whitespace-nowrap">
                  {c.label}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={portionColumns.length + 1} className="text-center text-slate-500 py-8">
                  No ptin data.
                </TableCell>
              </TableRow>
            ) : (
              rows.map((f) => (
                <TableRow
                  key={f.id}
                  className="hover:bg-slate-50"
                >
                  <TableCell className="sticky left-0 bg-white z-10" onClick={(e) => e.stopPropagation()}>
                    <Checkbox
                      checked={selectedIds.has(f.id)}
                      onCheckedChange={() => toggleSelect(f.id)}
                    />
                  </TableCell>
                  {portionColumns.map((c) => {
                    const key = c.key;
                    if (key !== 'status') {
                      return (
                        <TableCell key={key} className="whitespace-nowrap text-xs">
                          {getVal(f, key)}
                        </TableCell>
                      );
                    }

                    const p = (f.properties || {}) as Record<string, unknown>;
                    const rowPortionId = String((p as any).portionId || f.id);
                    const currentStatus = p.status;

                    return (
                      <TableCell key={key} className="whitespace-nowrap text-xs" onClick={(e) => e.stopPropagation()}>
                        <Select
                          value={(currentStatus === 'COMPLETED' || currentStatus === 'REJECTED' ? (currentStatus as string) : '') || undefined}
                          onValueChange={async (value) => {
                            if (value !== 'COMPLETED' && value !== 'REJECTED') return;
                            if (!rowPortionId || rowPortionId.startsWith('portion-')) {
                              alert('Invalid portion ID.');
                              return;
                            }
                            setUpdatingPortionId(rowPortionId);
                            try {
                              await updateQaqcPortionStatus(rowPortionId, value as QaqcUpdateStatus);
                              setPortionApiRows((prev) =>
                                prev.map((r) => {
                                  const rp = (r.properties || {}) as Record<string, unknown>;
                                  const rPortionId = String((rp as any).portionId || r.id);
                                  return rPortionId === rowPortionId
                                    ? { ...r, properties: { ...r.properties, status: value } }
                                    : r;
                                })
                              );
                            } catch (err) {
                              alert(err instanceof Error ? err.message : 'Failed to update status.');
                            } finally {
                              setUpdatingPortionId(null);
                            }
                          }}
                          disabled={updatingPortionId === rowPortionId}
                        >
                          <SelectTrigger className="h-8 w-[120px] text-xs">
                            <SelectValue placeholder={(currentStatus as string) || 'Select'} />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="COMPLETED">Completed</SelectItem>
                            <SelectItem value="REJECTED">Rejected</SelectItem>
                          </SelectContent>
                        </Select>
                      </TableCell>
                    );
                  })}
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

      {/* Data panel: tabs + table */}
      <div className="shrink-0 flex flex-col bg-white border-t border-slate-200">
        <Tabs value={dataTab} onValueChange={(v) => setDataTab(v as typeof dataTab)} className="w-full">
          <div className="px-4 pt-3 pb-2 flex flex-wrap items-center justify-between gap-2">
            <TabsList className="h-9">
              <TabsTrigger value="parcel" className="text-xs">Parcel</TabsTrigger>
              <TabsTrigger value="building" className="text-xs">Building</TabsTrigger>
              <TabsTrigger value="ptin" className="text-xs">PTIN</TabsTrigger>
            </TabsList>
          </div>
          <div className="px-4 pb-4 max-h-[55vh] min-h-[520px] overflow-auto">
            <TabsContent value="parcel" className="m-0">
              {renderParcelTable(parcelRows)}
            </TabsContent>
            <TabsContent value="building" className="m-0">
              {renderBuildingTable(buildingRows)}
            </TabsContent>
            <TabsContent value="ptin" className="m-0">
              {renderPortionTable(portionRows)}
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
