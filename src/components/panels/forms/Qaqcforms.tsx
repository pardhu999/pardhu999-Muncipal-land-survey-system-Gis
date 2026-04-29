import React, { useState, useMemo, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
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
  getQaqcBuildingsByStatus,
  getQaqcSpatialPolygons,
  updateQaqcParcelStatus,
  updateQaqcBuildingStatus,
  updateQaqcPortionStatus,
  type QaqcSpatialPointItem,
  type QaqcSpatialPolygonItem,
  type QaqcParcelStatus,
  type QaqcUpdateStatus,
} from '../../../api/config/Qaqcapi';
import { getPortionsByStatus, type PortionQaqcStatus } from '../../../api/config/Qaqcapi';
import { getSpatialLines, getSpatialPoints, type SpatialLineItem } from '../../../api/config/specialfeaturesapi';
import type { UiLanguageCode } from '../../../api/config/multilangapi';
import { QAQC_FORMS, COMMON, ERRORS, NOTIFICATIONS, DASHBOARD_CHARTS, A11Y, QAQC_TABLE, QAQC_TABLE_HEADERS } from '../../../constants/strings';

export interface QaqcformsProps {
  features: Feature[];
  onFeaturesChange?: (features: Feature[]) => void;
  onEditFeature?: (featureId: string) => void;
  uiLabels?: Record<string, string>;
  uiLanguage?: UiLanguageCode;
}

const QAQC_STATUS_KEY = 'qaqc_status';
const QAQC_DATA_TAB_KEY = 'qaqc_data_tab';
// Include "ALL" for PTIN (portion) QA/QC; other tabs will map it to a default internally.
const VALID_STATUSES = ['ALL', 'INACTIVE', 'ACTIVE', 'PENDING', 'COMPLETED', 'REJECTED'];
const VALID_DATA_TABS = ['parcel', 'building', 'ptin', 'point', 'line', 'polygon'];

export default function Qaqcforms({
  features,
  onFeaturesChange,
  onEditFeature,
  uiLabels = {},
  uiLanguage,
}: QaqcformsProps) {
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
  const tt = (keys: string[], fallback: string) => {
    for (const key of keys) {
      const value = uiLabels[key] || storedUiLabels[key];
      if (value && value.trim()) return value;
    }
    return fallback;
  };
  const [status, setStatus] = useState<string>(() => {
    if (typeof window === 'undefined') return 'ALL';
    const saved = localStorage.getItem(QAQC_STATUS_KEY);
    return saved && VALID_STATUSES.includes(saved) ? saved : 'ALL';
  });
  const [dataTab, setDataTab] = useState<'parcel' | 'building' | 'ptin' | 'point' | 'line' | 'polygon'>(() => {
    if (typeof window === 'undefined') return 'parcel';
    const saved = localStorage.getItem(QAQC_DATA_TAB_KEY);
    return (saved && VALID_DATA_TABS.includes(saved) ? saved : 'parcel') as 'parcel' | 'building' | 'ptin' | 'point' | 'line' | 'polygon';
  });
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [parcelApiRows, setParcelApiRows] = useState<Feature[]>([]);
  const [buildingApiRows, setBuildingApiRows] = useState<Feature[]>([]);
  const [portionApiRows, setPortionApiRows] = useState<Feature[]>([]);
  const [parcelLoading, setParcelLoading] = useState<boolean>(true);
  const [buildingLoading, setBuildingLoading] = useState<boolean>(true);
  const [portionLoading, setPortionLoading] = useState<boolean>(true);
  const [parcelError, setParcelError] = useState<string | null>(null);
  const [buildingError, setBuildingError] = useState<string | null>(null);
  const [portionError, setPortionError] = useState<string | null>(null);
  const [updatingParcelId, setUpdatingParcelId] = useState<string | null>(null);
  const [updatingBuildingId, setUpdatingBuildingId] = useState<string | null>(null);
  const [updatingPortionId, setUpdatingPortionId] = useState<string | null>(null);
  const effectiveUiLanguage = useMemo<UiLanguageCode>(() => {
    if (uiLanguage) return uiLanguage;
    if (typeof window === 'undefined') return 'en';
    const saved = localStorage.getItem('gis_ui_language');
    return (saved === 'hi' || saved === 'te' || saved === 'ta' || saved === 'en') ? saved : 'en';
  }, [uiLanguage]);

  // Persist status and data tab so they don't reset when leaving and re-entering QA/QC.
  useEffect(() => {
    localStorage.setItem(QAQC_STATUS_KEY, status);
  }, [status]);
  useEffect(() => {
    localStorage.setItem(QAQC_DATA_TAB_KEY, dataTab);
  }, [dataTab]);

  // Fetch QA/QC data only when status changes. Tab switch just shows already-fetched data (no extra API hit).
  // For parcel/building APIs, allow "ALL" to pass through so backend returns all records when supported.
  const apiStatus = status as QaqcParcelStatus | 'ALL';
  const portionStatus = status as PortionQaqcStatus;

  useEffect(() => {
    if (dataTab !== 'parcel') return;
    let cancelled = false;
    setParcelError(null);
    setParcelLoading(true);
    const request = getQaqcParcelsByStatus(apiStatus, effectiveUiLanguage)
      .then((rows) => {
        if (!cancelled) setParcelApiRows(rows);
      })
      .catch(() => {
        if (!cancelled) {
          setParcelApiRows([]);
          setParcelError(tt(['QAQC_TABLE_SOMETHING_WENT_WRONG', 'ERRORS_SOMETHING_WRONG'], QAQC_TABLE.SOMETHING_WENT_WRONG));
        }
      });
    request.finally(() => {
      if (!cancelled) setParcelLoading(false);
    });
    return () => { cancelled = true; };
  }, [apiStatus, effectiveUiLanguage, dataTab]);

  useEffect(() => {
    if (dataTab !== 'building') return;
    let cancelled = false;
    setBuildingError(null);
    setBuildingLoading(true);
    const request = getQaqcBuildingsByStatus(apiStatus, effectiveUiLanguage)
      .then((rows) => {
        if (!cancelled) setBuildingApiRows(rows);
      })
      .catch(() => {
        if (!cancelled) {
          setBuildingApiRows([]);
          setBuildingError(tt(['QAQC_TABLE_SOMETHING_WENT_WRONG', 'ERRORS_SOMETHING_WRONG'], QAQC_TABLE.SOMETHING_WENT_WRONG));
        }
      });
    request.finally(() => {
      if (!cancelled) setBuildingLoading(false);
    });
    return () => { cancelled = true; };
  }, [apiStatus, effectiveUiLanguage, dataTab]);

  useEffect(() => {
    if (dataTab !== 'ptin') return;
    let cancelled = false;
    setPortionError(null);
    setPortionLoading(true);
    const request = getPortionsByStatus(portionStatus, effectiveUiLanguage)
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
      .catch(() => {
        if (!cancelled) {
          setPortionApiRows([]);
          setPortionError(tt(['QAQC_TABLE_SOMETHING_WENT_WRONG', 'ERRORS_SOMETHING_WRONG'], QAQC_TABLE.SOMETHING_WENT_WRONG));
        }
      });
    request.finally(() => {
      if (!cancelled) setPortionLoading(false);
    });
    return () => { cancelled = true; };
  }, [portionStatus, effectiveUiLanguage, dataTab]);

  const {
    data: pointRows = [],
    isLoading: pointLoading,
    error: pointQueryError,
  } = useQuery<QaqcSpatialPointItem[]>({
    queryKey: ['qaqc', 'spatial-points', effectiveUiLanguage],
    queryFn: () => getSpatialPoints(effectiveUiLanguage),
    enabled: dataTab === 'point',
  });

  const {
    data: lineRows = [],
    isLoading: lineLoading,
    error: lineQueryError,
  } = useQuery<SpatialLineItem[]>({
    queryKey: ['qaqc', 'spatial-lines', effectiveUiLanguage],
    queryFn: () => getSpatialLines(effectiveUiLanguage),
    enabled: dataTab === 'line',
  });

  const {
    data: polygonRows = [],
    isLoading: polygonLoading,
    error: polygonQueryError,
  } = useQuery<QaqcSpatialPolygonItem[]>({
    queryKey: ['qaqc', 'spatial-polygons', effectiveUiLanguage],
    queryFn: () => getQaqcSpatialPolygons(effectiveUiLanguage),
    enabled: dataTab === 'polygon',
  });

  const pointError = pointQueryError instanceof Error ? pointQueryError.message : null;
  const lineError = lineQueryError instanceof Error ? lineQueryError.message : null;
  const polygonError = polygonQueryError instanceof Error ? polygonQueryError.message : null;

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

  const exportParcelRowsToCsv = () => {
    if (!parcelRows.length) {
      alert(NOTIFICATIONS.NO_PARCEL_DATA);
      return;
    }

    const headers = [
      QAQC_TABLE.PARCEL_ID,
      QAQC_TABLE.LOCALITY,
      QAQC_TABLE.REVENUE_WARD,
      QAQC_TABLE.ZONE_NO,
      QAQC_TABLE.LAND_TYPE,
      QAQC_TABLE.TOTAL_PLOT_AREA,
      QAQC_TABLE.ROAD_NAME,
      QAQC_TABLE.PIN_CODE,
      QAQC_TABLE.GOVERNMENT_TYPE,
      QAQC_TABLE.DEPARTMENT_NAME,
      QAQC_TABLE.LANDMARK,
      QAQC_TABLE.LATITUDE,
      QAQC_TABLE.LONGITUDE,
      QAQC_TABLE.ULB_CODE,
      QAQC_TABLE.TIME_STAMP,
      QAQC_TABLE.LAND_SUBTYPE,
      QAQC_TABLE.GIS_ID,
      QAQC_TABLE.PROPERTY_USAGE,
      QAQC_TABLE.SURVEY_NO,
      QAQC_TABLE.ELECTION_WARD,
      QAQC_TABLE.OLD_HOUSE_NUMBER,
      QAQC_TABLE.NEW_HOUSE_NUMBER,
      QAQC_TABLE.PLOT_NO,
      QAQC_TABLE.UNAUTHORISED,
      QAQC_TABLE.OTHER_DEPARTMENT,
      QAQC_TABLE.STATUS,
      QAQC_TABLE.RECORD_STATUS,
    ];

    const rows = parcelRows.map((f) => {
      const p = (f.properties || {}) as any;
      return [
        p.pclId || f.id,
        p.locality || '',
        p.revWard || '',
        p.zoneNo ?? '',
        p.landType || '',
        p.tpltAr ?? '',
        p.rdName || '',
        p.pinCode || '',
        p.govtType || '',
        p.deptName || '',
        p.landmark || '',
        p.latitude || '',
        p.longitude || '',
        p.ulbCode || '',
        p.timeSt || '',
        p.landStype || '',
        p.gisId || '',
        p.prpUsg || '',
        p.surveyNo || '',
        p.eleWard ?? '',
        p.oldHNo || '',
        p.newHNo || '',
        p.plotNo || '',
        p.unauth || '',
        p.othDep || '',
        p.status || '',
        p.recordStatus || '',
      ];
    });

    const csvContent =
      [headers, ...rows]
        .map((cols) =>
          cols
            .map((value) => {
              const s = String(value ?? '');
              if (s.includes('"') || s.includes(',') || s.includes('\n')) {
                return `"${s.replace(/"/g, '""')}"`;
              }
              return s;
            })
            .join(',')
        )
        .join('\r\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'parcels-qaqc.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const exportBuildingRowsToCsv = () => {
    if (!buildingRows.length) {
      alert(NOTIFICATIONS.NO_BUILDING_DATA);
      return;
    }

    const headers = [
      QAQC_TABLE.BUILDING_ID,
      'Building Name',
      QAQC_TABLE.BUILDING_TYPE,
      QAQC_TABLE.TOTAL_PLINTH_AREA,
      QAQC_TABLE.TOTAL_FLOORS,
      QAQC_TABLE.ASSESSMENT_COUNT,
      QAQC_TABLE.LIFT,
      QAQC_TABLE.PARKING,
      QAQC_TABLE.PARKING_AREA,
      QAQC_TABLE.FIRE_FIGHTING,
      QAQC_TABLE.RAIN_WATER_HARVESTING,
      QAQC_TABLE.SOLAR,
      QAQC_TABLE.POWER_BACKUP,
      QAQC_TABLE.HEIGHT,
      QAQC_TABLE.AGE,
      QAQC_TABLE.LATITUDE,
      QAQC_TABLE.LONGITUDE,
      QAQC_TABLE.ULB_CODE,
      QAQC_TABLE.TIME_STAMP,
      QAQC_TABLE.GROUND_FLOOR_PLINTH,
      QAQC_TABLE.TOTAL_RES_AREA,
      QAQC_TABLE.TOTAL_NON_RES_AREA,
      QAQC_TABLE.SEWERAGE,
      QAQC_TABLE.SEWER_NO,
      QAQC_TABLE.TOTAL_SELF_RES_AREA,
      QAQC_TABLE.TOTAL_SELF_NON_RES_AREA,
      QAQC_TABLE.REMARKS,
      QAQC_TABLE.STATUS,
      QAQC_TABLE.RECORD_STATUS,
    ];

    const rows = buildingRows.map((f) => {
      const p = (f.properties || {}) as any;
      return [
        p.bldId || f.id,
        p.bldName || '',
        p.bldType || '',
        p.totpAr ?? '',
        p.tflor ?? '',
        p.tassmNo ?? '',
        p.liftF || '',
        p.parkFac || '',
        p.parkingAr ?? '',
        p.ffFac || '',
        p.rwhs || '',
        p.solar || '',
        p.powBu || '',
        p.bldHgt || '',
        p.bldAge || '',
        p.latitude || '',
        p.longitude || '',
        p.ulbCode || '',
        p.timeSt || '',
        p.tpArGf ?? '',
        p.tsRAr ?? '',
        p.tsNrAr ?? '',
        p.sewCon || '',
        p.sewNo || '',
        p.tnrAr ?? '',
        p.trar ?? '',
        p.remark || '',
        p.status || '',
        p.recordStatus || '',
      ];
    });

    const csvContent =
      [headers, ...rows]
        .map((cols) =>
          cols
            .map((value) => {
              const s = String(value ?? '');
              if (s.includes('"') || s.includes(',') || s.includes('\n')) {
                return `"${s.replace(/"/g, '""')}"`;
              }
              return s;
            })
            .join(',')
        )
        .join('\r\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'buildings-qaqc.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const exportPortionRowsToCsv = () => {
    if (!portionRows.length) {
      alert(NOTIFICATIONS.NO_PTIN_DATA);
      return;
    }

    const headers = portionColumns.map((c) => c.label);

    const rows = portionRows.map((f) => {
      const p = (f.properties || {}) as any;
      return portionColumns.map((c) => String(p[c.key] ?? ''));
    });

    const csvContent =
      [headers, ...rows]
        .map((cols) =>
          cols
            .map((value) => {
              const s = String(value ?? '');
              if (s.includes('"') || s.includes(',') || s.includes('\n')) {
                return `"${s.replace(/"/g, '""')}"`;
              }
              return s;
            })
            .join(',')
        )
        .join('\r\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'ptin-qaqc.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const exportPointRowsToCsv = () => {
    if (!pointRows.length) {
      alert(QAQC_FORMS.NO_POINT_DATA);
      return;
    }

    const headers = [
      QAQC_TABLE.ID,
      QAQC_TABLE.FIELD_NAME,
      QAQC_TABLE.DESCRIPTION,
      QAQC_TABLE.LATITUDE,
      QAQC_TABLE.LONGITUDE,
      QAQC_TABLE.REMARKS,
      QAQC_TABLE.CREATED_BY,
      QAQC_TABLE.UPDATED_BY,
      QAQC_TABLE.CREATED_AT,
      QAQC_TABLE.UPDATED_AT,
    ];

    const rows = pointRows.map((row) => [
      row.id,
      row.fieldName || '',
      row.description || '',
      row.latitude || '',
      row.longitude || '',
      row.remarks || '',
      row.createdBy ?? '',
      row.updatedBy ?? '',
      row.createdAt || '',
      row.updatedAt || '',
    ]);

    const csvContent =
      [headers, ...rows]
        .map((cols) =>
          cols
            .map((value) => {
              const s = String(value ?? '');
              if (s.includes('"') || s.includes(',') || s.includes('\n')) {
                return `"${s.replace(/"/g, '""')}"`;
              }
              return s;
            })
            .join(',')
        )
        .join('\r\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'points-qaqc.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const exportLineRowsToCsv = () => {
    if (!lineRows.length) {
      alert(QAQC_FORMS.NO_LINE_DATA);
      return;
    }

    const headers = [
      QAQC_TABLE.ID,
      QAQC_TABLE.FIELD_NAME,
      QAQC_TABLE.DESCRIPTION,
      QAQC_TABLE.REMARKS,
      QAQC_TABLE.COORDINATES,
      QAQC_TABLE.CREATED_BY,
      QAQC_TABLE.UPDATED_BY,
      QAQC_TABLE.CREATED_AT,
      QAQC_TABLE.UPDATED_AT,
    ];

    const rows = lineRows.map((row) => [
      row.id,
      row.fieldName || '',
      row.description || '',
      row.remarks || '',
      row.coordinates || '',
      row.createdBy ?? '',
      row.updatedBy ?? '',
      row.createdAt || '',
      row.updatedAt || '',
    ]);

    const csvContent =
      [headers, ...rows]
        .map((cols) =>
          cols
            .map((value) => {
              const s = String(value ?? '');
              if (s.includes('"') || s.includes(',') || s.includes('\n')) {
                return `"${s.replace(/"/g, '""')}"`;
              }
              return s;
            })
            .join(',')
        )
        .join('\r\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'lines-qaqc.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const exportPolygonRowsToCsv = () => {
    if (!polygonRows.length) {
      alert(QAQC_FORMS.NO_POLYGON_DATA);
      return;
    }

    const headers = [
      QAQC_TABLE.ID,
      QAQC_TABLE.FIELD_NAME,
      QAQC_TABLE.DESCRIPTION,
      QAQC_TABLE.LATITUDE,
      QAQC_TABLE.LONGITUDE,
      QAQC_TABLE.REMARKS,
      QAQC_TABLE.CREATED_BY,
      QAQC_TABLE.UPDATED_BY,
      QAQC_TABLE.CREATED_AT,
      QAQC_TABLE.UPDATED_AT,
    ];

    const rows = polygonRows.map((row) => [
      row.id,
      row.fieldName || '',
      row.description || '',
      row.latitude || '',
      row.longitude || '',
      row.remarks || '',
      row.createdBy ?? '',
      row.updatedBy ?? '',
      row.createdAt || '',
      row.updatedAt || '',
    ]);

    const csvContent =
      [headers, ...rows]
        .map((cols) =>
          cols
            .map((value) => {
              const s = String(value ?? '');
              if (s.includes('"') || s.includes(',') || s.includes('\n')) {
                return `"${s.replace(/"/g, '""')}"`;
              }
              return s;
            })
            .join(',')
        )
        .join('\r\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'polygons-qaqc.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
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
                  aria-label={A11Y.SELECT_ALL}
                />
              </TableHead>
              <TableHead>{QAQC_TABLE.ID}</TableHead>
              <TableHead>{QAQC_TABLE.LOCALITY}</TableHead>
              <TableHead>{QAQC_TABLE.REVENUE_WARD}</TableHead>
              <TableHead>{QAQC_TABLE.ZONE_NO}</TableHead>
              <TableHead>{QAQC_TABLE.LAND_TYPE}</TableHead>
              <TableHead>{QAQC_TABLE.TOTAL_PLOT_AREA}</TableHead>
              <TableHead>{QAQC_TABLE.ROAD_NAME}</TableHead>
              <TableHead>{QAQC_TABLE.PIN_CODE}</TableHead>
              <TableHead>{QAQC_TABLE_HEADERS.GOVT_TYPE}</TableHead>
              <TableHead>{QAQC_TABLE_HEADERS.DEPT_NAME}</TableHead>
              <TableHead>{QAQC_TABLE.LANDMARK}</TableHead>
              <TableHead>{QAQC_TABLE.LATITUDE}</TableHead>
              <TableHead>{QAQC_TABLE.LONGITUDE}</TableHead>
              <TableHead>{QAQC_TABLE.ULB_CODE}</TableHead>
              <TableHead>{QAQC_TABLE.TIME_STAMP}</TableHead>
              <TableHead>{QAQC_TABLE_HEADERS.LAND_SUBTYPE}</TableHead>
              <TableHead>{QAQC_TABLE.GIS_ID}</TableHead>
              <TableHead>{QAQC_TABLE.PROPERTY_USAGE}</TableHead>
              <TableHead>{QAQC_TABLE.SURVEY_NO}</TableHead>
              <TableHead>{QAQC_TABLE_HEADERS.ELEC_WARD}</TableHead>
              <TableHead>{QAQC_TABLE_HEADERS.OLD_H_NO}</TableHead>
              <TableHead>{QAQC_TABLE_HEADERS.NEW_H_NO}</TableHead>
              <TableHead>{QAQC_TABLE.PLOT_NO}</TableHead>
              <TableHead>{QAQC_TABLE_HEADERS.UNAUTH}</TableHead>
              <TableHead>{QAQC_TABLE_HEADERS.OTHER_DEPT}</TableHead>
              <TableHead>{QAQC_TABLE.STATUS}</TableHead>
              <TableHead>{QAQC_TABLE.RECORD_STATUS}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {parcelLoading ? (
              <TableRow>
                <TableCell colSpan={29} className="text-center text-slate-500 py-8">
                  <div className="flex items-center justify-center gap-3">
                    <div className="h-5 w-5 rounded-full border-2 border-indigo-500 border-t-transparent animate-spin" />
                    <span className="text-sm font-medium">{t('COMMON_LOADING', COMMON.LOADING)}</span>
                  </div>
                </TableCell>
              </TableRow>
            ) : parcelError ? (
              <TableRow>
                <TableCell colSpan={29} className="text-center text-red-600 py-8 font-medium">
                  {parcelError}
                </TableCell>
              </TableRow>
            ) : rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={29} className="text-center text-slate-500 py-8">
                  {t('DATA_TABLE_NO_PARCELS', QAQC_FORMS.NO_PARCEL_DATA)}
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
                            alert(ERRORS.INVALID_PARCEL_ID);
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
                            alert(err instanceof Error ? err.message : ERRORS.FAILED_TO_UPDATE_STATUS);
                          } finally {
                            setUpdatingParcelId(null);
                          }
                        }}
                        disabled={updatingParcelId === rowParcelId}
                      >
                        <SelectTrigger className="h-8 w-[120px] text-xs">
                          <SelectValue placeholder={p.status || t('COMMON_STATUS', QAQC_FORMS.SELECT_STATUS)} />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="COMPLETED">{t('COMMON_COMPLETED', QAQC_TABLE_HEADERS.COMPLETED)}</SelectItem>
                          <SelectItem value="REJECTED">{t('COMMON_REJECTED', QAQC_TABLE_HEADERS.REJECTED)}</SelectItem>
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
                  aria-label={A11Y.SELECT_ALL}
                />
              </TableHead>
              <TableHead>{t('DATA_TABLE_BUILDING_ID', QAQC_TABLE_HEADERS.ID)}</TableHead>
              <TableHead>{tt(['QAQC_TABLE_BUILDING_NAME', 'FORM_BUILDING_NAME', 'MAP_PROPERTY_LABELS_BLD_NAME'], 'Building Name')}</TableHead>
              <TableHead>{t('DATA_TABLE_TYPE', QAQC_TABLE_HEADERS.TYPE)}</TableHead>
              <TableHead>{t('FORM_TOTAL_PLINTH_AREA', QAQC_TABLE.TOTAL_PLINTH_AREA)}</TableHead>
              <TableHead>{t('FORM_TOTAL_FLOORS', QAQC_TABLE.TOTAL_FLOORS)}</TableHead>
              <TableHead>{t('FORM_TOTAL_ASSESSMENT_COUNT', QAQC_TABLE.ASSESSMENT_COUNT)}</TableHead>
              <TableHead>{tt(['QAQC_TABLE_LIFT', 'MAP_PROPERTY_LABELS_LIFT', 'MAP_PROPERTY_LABELS_LIFT_F', 'BUILDING_FORM_LABELS_LIFT_FACILITY'], QAQC_TABLE.LIFT)}</TableHead>
              <TableHead>{tt(['QAQC_TABLE_PARKING', 'MAP_PROPERTY_LABELS_PARK_FAC', 'BUILDING_FORM_LABELS_PARKING_FACILITY'], QAQC_TABLE.PARKING)}</TableHead>
              <TableHead>{tt(['QAQC_TABLE_PARKING_AREA', 'MAP_PROPERTY_LABELS_PARKING_AR', 'MAP_PROPERTY_LABELS_PARKING_AREA', 'BUILDING_FORM_LABELS_PARKING_AREA'], QAQC_TABLE.PARKING_AREA)}</TableHead>
              <TableHead>{tt(['QAQC_TABLE_FIRE_FIGHTING', 'MAP_PROPERTY_LABELS_FF_FAC', 'MAP_PROPERTY_LABELS_FIRE_SAFETY', 'BUILDING_FORM_LABELS_FIRE_FIGHTING_FACILITY'], QAQC_TABLE.FIRE_FIGHTING)}</TableHead>
              <TableHead>{tt(['QAQC_TABLE_RAIN_WATER_HARVESTING', 'MAP_PROPERTY_LABELS_RWHS', 'BUILDING_FORM_LABELS_RAIN_WATER_HARVESTING'], QAQC_TABLE.RAIN_WATER_HARVESTING)}</TableHead>
              <TableHead>{tt(['QAQC_TABLE_SOLAR', 'MAP_PROPERTY_LABELS_SOLAR', 'BUILDING_FORM_LABELS_SOLAR_PANELS'], QAQC_TABLE.SOLAR)}</TableHead>
              <TableHead>{tt(['QAQC_TABLE_POWER_BACKUP', 'MAP_PROPERTY_LABELS_POW_BU', 'BUILDING_FORM_LABELS_POWER_BACKUP'], QAQC_TABLE.POWER_BACKUP)}</TableHead>
              <TableHead>{t('FORM_BUILDING_HEIGHT', QAQC_TABLE.HEIGHT)}</TableHead>
              <TableHead>{t('FORM_BUILDING_AGE', QAQC_TABLE.AGE)}</TableHead>
              <TableHead>{t('FORM_LATITUDE', QAQC_TABLE.LATITUDE)}</TableHead>
              <TableHead>{t('FORM_LONGITUDE', QAQC_TABLE.LONGITUDE)}</TableHead>
              <TableHead>{tt(['QAQC_TABLE_ULB_CODE', 'MAP_PROPERTY_LABELS_ULB_CODE'], QAQC_TABLE.ULB_CODE)}</TableHead>
              <TableHead>{t('FORM_TIME_STAMP', QAQC_TABLE.TIME_STAMP)}</TableHead>
              <TableHead>{tt(['QAQC_TABLE_GROUND_FLOOR_PLINTH', 'MAP_PROPERTY_LABELS_TP_AR_GF', 'BUILDING_FORM_LABELS_TOTAL_PLINTH_AREA_GROUND_FLOOR'], QAQC_TABLE.GROUND_FLOOR_PLINTH)}</TableHead>
              <TableHead>{tt(['QAQC_TABLE_TOTAL_RES_AREA', 'MAP_PROPERTY_LABELS_TRAR'], QAQC_TABLE.TOTAL_RES_AREA)}</TableHead>
              <TableHead>{tt(['QAQC_TABLE_TOTAL_NON_RES_AREA', 'MAP_PROPERTY_LABELS_TNR_AR'], QAQC_TABLE.TOTAL_NON_RES_AREA)}</TableHead>
              <TableHead>{tt(['QAQC_TABLE_SEWERAGE', 'MAP_PROPERTY_LABELS_SEW_CON'], QAQC_TABLE.SEWERAGE)}</TableHead>
              <TableHead>{tt(['QAQC_TABLE_SEWER_NO', 'MAP_PROPERTY_LABELS_SEW_NO'], QAQC_TABLE.SEWER_NO)}</TableHead>
              <TableHead>{tt(['QAQC_TABLE_TOTAL_SELF_RES_AREA', 'MAP_PROPERTY_LABELS_TS_R_AR', 'BUILDING_FORM_LABELS_TOTAL_SELF_RES_AREA'], QAQC_TABLE.TOTAL_SELF_RES_AREA)}</TableHead>
              <TableHead>{tt(['QAQC_TABLE_TOTAL_SELF_NON_RES_AREA', 'MAP_PROPERTY_LABELS_TS_NR_AR', 'BUILDING_FORM_LABELS_TOTAL_SELF_NON_RES_AREA'], QAQC_TABLE.TOTAL_SELF_NON_RES_AREA)}</TableHead>
              <TableHead>{tt(['QAQC_TABLE_REMARKS', 'FORM_REMARKS', 'MAP_PROPERTY_LABELS_REMARK'], QAQC_TABLE.REMARKS)}</TableHead>
              <TableHead>{t('COMMON_STATUS', QAQC_TABLE.STATUS)}</TableHead>
              <TableHead>{tt(['QAQC_TABLE_RECORD_STATUS', 'QAQC_FORMS_RECORD_STATUS'], QAQC_TABLE.RECORD_STATUS)}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {buildingLoading ? (
              <TableRow>
                <TableCell colSpan={30} className="text-center text-slate-500 py-8">
                  <div className="flex items-center justify-center gap-3">
                    <div className="h-5 w-5 rounded-full border-2 border-indigo-500 border-t-transparent animate-spin" />
                    <span className="text-sm font-medium">{t('COMMON_LOADING', COMMON.LOADING)}</span>
                  </div>
                </TableCell>
              </TableRow>
            ) : buildingError ? (
              <TableRow>
                <TableCell colSpan={30} className="text-center text-red-600 py-8 font-medium">
                  {buildingError}
                </TableCell>
              </TableRow>
            ) : rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={30} className="text-center text-slate-500 py-8">
                  {t('DATA_TABLE_NO_BUILDINGS', QAQC_FORMS.NO_BUILDING_DATA)}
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
                    <TableCell>{(p as any).bldName || '–'}</TableCell>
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
                    <TableCell>{(p as any).remark || '–'}</TableCell>
                    <TableCell onClick={(e) => e.stopPropagation()}>
                      <Select
                        value={(p.status === 'COMPLETED' || p.status === 'REJECTED' ? p.status : '') || undefined}
                        onValueChange={async (value) => {
                          if (value !== 'COMPLETED' && value !== 'REJECTED') return;
                          if (!rowBuildingId || rowBuildingId.startsWith('building-')) {
                            alert(ERRORS.INVALID_BUILDING_ID);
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
                            alert(err instanceof Error ? err.message : ERRORS.FAILED_TO_UPDATE_STATUS);
                          } finally {
                            setUpdatingBuildingId(null);
                          }
                        }}
                        disabled={updatingBuildingId === rowBuildingId}
                      >
                        <SelectTrigger className="h-8 w-[120px] text-xs">
                          <SelectValue placeholder={p.status || t('COMMON_STATUS', QAQC_FORMS.SELECT_STATUS)} />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="COMPLETED">{t('COMMON_COMPLETED', QAQC_TABLE_HEADERS.COMPLETED)}</SelectItem>
                          <SelectItem value="REJECTED">{t('COMMON_REJECTED', QAQC_TABLE_HEADERS.REJECTED)}</SelectItem>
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
    { key: 'pclId', label: QAQC_TABLE.PARCEL_ID },
    { key: 'bldId', label: QAQC_TABLE.BUILDING_ID },
    { key: 'portionId', label: 'Portion ID' },
    { key: 'assmNo', label: QAQC_TABLE_HEADERS.ASSESSMENT_NO },
    { key: 'ownName', label: QAQC_TABLE_HEADERS.OWNER_NAME },
    { key: 'waterUsg', label: QAQC_TABLE_HEADERS.WATER_USAGE },
    { key: 'wcnType', label: QAQC_TABLE_HEADERS.WATER_CONNECTION_TYPE },
    { key: 'wcnTapNo', label: QAQC_TABLE_HEADERS.WATER_CONNECTION_NUMBER },
    { key: 'elcNo', label: QAQC_TABLE_HEADERS.ELECTRIC_CONNECTION_NUMBER },
    { key: 'floorNo', label: QAQC_TABLE_HEADERS.FLOOR_NO },
    { key: 'occSt', label: QAQC_TABLE_HEADERS.OCCUPANCY_STATUS },
    { key: 'consType', label: QAQC_TABLE_HEADERS.CONSTRUCTION_TYPE },
    { key: 'flUse', label: QAQC_TABLE_HEADERS.FLOOR_USAGE },
    { key: 'flDet', label: QAQC_TABLE_HEADERS.FLOOR_DETAILS },
    { key: 'floorAr', label: QAQC_TABLE_HEADERS.FLOOR_AREA },
    { key: 'mobNo', label: QAQC_TABLE_HEADERS.MOBILE_NUMBER },
    { key: 'emailId', label: QAQC_TABLE_HEADERS.MAIL_ID },
    { key: 'gisId', label: QAQC_TABLE_HEADERS.GIS_ID },
    { key: 'guardian', label: QAQC_TABLE_HEADERS.GUARDIAN },
    { key: 'gender', label: QAQC_TABLE_HEADERS.GENDER },
    { key: 'oaadharNo', label: QAQC_TABLE_HEADERS.OAADHAR_NO },
    { key: 'tenName', label: QAQC_TABLE_HEADERS.TENANT_NAME },
    { key: 'buildPNo', label: QAQC_TABLE_HEADERS.BUILDING_PERMISSION },
    { key: 'regDocNo', label: QAQC_TABLE_HEADERS.REGISTRATION_DOCUMENT_NUMBER },
    { key: 'regPlAr', label: QAQC_TABLE_HEADERS.REGISTRATION_PLINTH_AREA },
    { key: 'occDocNo', label: QAQC_TABLE_HEADERS.OCCUPANCY_CERTIFICATE_NUMBER },
    { key: 'propCat', label: QAQC_TABLE_HEADERS.PROPERTY_CATEGORY },
    { key: 'catDet', label: QAQC_TABLE_HEADERS.CATEGORY_DETAILS },
    { key: 'status', label: QAQC_TABLE_HEADERS.STATUS },
    { key: 'recordStatus', label: QAQC_TABLE_HEADERS.RECORD_STATUS },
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
                  aria-label={A11Y.SELECT_ALL}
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
            {portionLoading ? (
              <TableRow>
                <TableCell
                  colSpan={portionColumns.length + 1}
                  className="text-center text-slate-500 py-8"
                >
                  <div className="flex items-center justify-center gap-3">
                    <div className="h-5 w-5 rounded-full border-2 border-indigo-500 border-t-transparent animate-spin" />
                    <span className="text-sm font-medium">{t('COMMON_LOADING', COMMON.LOADING)}</span>
                  </div>
                </TableCell>
              </TableRow>
            ) : portionError ? (
              <TableRow>
                <TableCell
                  colSpan={portionColumns.length + 1}
                  className="text-center text-red-600 py-8 font-medium"
                >
                  {portionError}
                </TableCell>
              </TableRow>
            ) : rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={portionColumns.length + 1} className="text-center text-slate-500 py-8">
                  {t('DATA_TABLE_NO_PORTIONS', QAQC_FORMS.NO_PTIN_DATA)}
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
                              alert(ERRORS.INVALID_PORTION_ID);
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
                              alert(err instanceof Error ? err.message : ERRORS.FAILED_TO_UPDATE_STATUS);
                            } finally {
                              setUpdatingPortionId(null);
                            }
                          }}
                          disabled={updatingPortionId === rowPortionId}
                        >
                          <SelectTrigger className="h-8 w-[120px] text-xs">
                            <SelectValue placeholder={(currentStatus as string) || t('QAQC_FORMS_SELECT_STATUS', QAQC_FORMS.SELECT_STATUS)} />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="COMPLETED">{t('COMMON_COMPLETED', QAQC_TABLE_HEADERS.COMPLETED)}</SelectItem>
                            <SelectItem value="REJECTED">{t('COMMON_REJECTED', QAQC_TABLE_HEADERS.REJECTED)}</SelectItem>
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

  const renderLineTable = (rows: SpatialLineItem[]) => {
    const ids = rows.map((r) => String(r.id));
    const allSelected = ids.length > 0 && ids.every((id) => selectedIds.has(id));

    return (
      <div className="border border-slate-200 rounded-md overflow-x-auto">
        <Table className="min-w-[1500px]">
          <TableHeader>
            <TableRow className="bg-slate-50">
              <TableHead className="w-10 sticky left-0 bg-slate-50 z-10">
                <Checkbox
                  checked={allSelected}
                  onCheckedChange={() => toggleSelectAll(ids)}
                  aria-label={A11Y.SELECT_ALL}
                />
              </TableHead>
              <TableHead>{QAQC_TABLE.ID}</TableHead>
              <TableHead>{QAQC_TABLE.FIELD_NAME}</TableHead>
              <TableHead>{QAQC_TABLE.DESCRIPTION}</TableHead>
              <TableHead>{QAQC_TABLE.REMARKS}</TableHead>
              <TableHead>{QAQC_TABLE.COORDINATES}</TableHead>
              <TableHead>{QAQC_TABLE.CREATED_BY}</TableHead>
              <TableHead>{QAQC_TABLE.UPDATED_BY}</TableHead>
              <TableHead>{QAQC_TABLE.CREATED_AT}</TableHead>
              <TableHead>{QAQC_TABLE.UPDATED_AT}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {lineLoading ? (
              <TableRow>
                <TableCell colSpan={10} className="text-center text-slate-500 py-8">
                  <div className="flex items-center justify-center gap-3">
                    <div className="h-5 w-5 rounded-full border-2 border-indigo-500 border-t-transparent animate-spin" />
                    <span className="text-sm font-medium">{COMMON.LOADING}</span>
                  </div>
                </TableCell>
              </TableRow>
            ) : lineError ? (
              <TableRow>
                <TableCell colSpan={10} className="text-center text-red-600 py-8 font-medium">
                  {lineError}
                </TableCell>
              </TableRow>
            ) : rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={10} className="text-center text-slate-500 py-8">
                  {QAQC_FORMS.NO_LINE_DATA}
                </TableCell>
              </TableRow>
            ) : (
              rows.map((row) => (
                <TableRow key={row.id} className="hover:bg-slate-50">
                  <TableCell className="sticky left-0 bg-white z-10" onClick={(e) => e.stopPropagation()}>
                    <Checkbox
                      checked={selectedIds.has(String(row.id))}
                      onCheckedChange={() => toggleSelect(String(row.id))}
                    />
                  </TableCell>
                  <TableCell className="font-medium">{row.id}</TableCell>
                  <TableCell>{row.fieldName || '–'}</TableCell>
                  <TableCell>{row.description || '–'}</TableCell>
                  <TableCell>{row.remarks || '–'}</TableCell>
                  <TableCell className="max-w-[420px] whitespace-normal break-all text-xs">{row.coordinates || '–'}</TableCell>
                  <TableCell>{row.createdBy ?? '–'}</TableCell>
                  <TableCell>{row.updatedBy ?? '–'}</TableCell>
                  <TableCell>{row.createdAt || '–'}</TableCell>
                  <TableCell>{row.updatedAt || '–'}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    );
  };

  const renderPointTable = (rows: QaqcSpatialPointItem[]) => {
    const ids = rows.map((r) => String(r.id));
    const allSelected = ids.length > 0 && ids.every((id) => selectedIds.has(id));

    return (
      <div className="border border-slate-200 rounded-md overflow-x-auto">
        <Table className="min-w-[1400px]">
          <TableHeader>
            <TableRow className="bg-slate-50">
              <TableHead className="w-10 sticky left-0 bg-slate-50 z-10">
                <Checkbox
                  checked={allSelected}
                  onCheckedChange={() => toggleSelectAll(ids)}
                  aria-label={A11Y.SELECT_ALL}
                />
              </TableHead>
              <TableHead>{QAQC_TABLE_HEADERS.ID}</TableHead>
              <TableHead>{QAQC_TABLE.FIELD_NAME}</TableHead>
              <TableHead>{QAQC_TABLE.DESCRIPTION}</TableHead>
              <TableHead>{QAQC_TABLE.LATITUDE}</TableHead>
              <TableHead>{QAQC_TABLE.LONGITUDE}</TableHead>
              <TableHead>{QAQC_TABLE.REMARKS}</TableHead>
              <TableHead>{QAQC_TABLE.CREATED_BY}</TableHead>
              <TableHead>{QAQC_TABLE.UPDATED_BY}</TableHead>
              <TableHead>{QAQC_TABLE.CREATED_AT}</TableHead>
              <TableHead>{QAQC_TABLE.UPDATED_AT}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {pointLoading ? (
              <TableRow>
                <TableCell colSpan={11} className="text-center text-slate-500 py-8">
                  <div className="flex items-center justify-center gap-3">
                    <div className="h-5 w-5 rounded-full border-2 border-indigo-500 border-t-transparent animate-spin" />
                    <span className="text-sm font-medium">{COMMON.LOADING}</span>
                  </div>
                </TableCell>
              </TableRow>
            ) : pointError ? (
              <TableRow>
                <TableCell colSpan={11} className="text-center text-red-600 py-8 font-medium">
                  {pointError}
                </TableCell>
              </TableRow>
            ) : rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={11} className="text-center text-slate-500 py-8">
                  {QAQC_FORMS.NO_POINT_DATA}
                </TableCell>
              </TableRow>
            ) : (
              rows.map((row) => (
                <TableRow key={row.id} className="hover:bg-slate-50">
                  <TableCell className="sticky left-0 bg-white z-10" onClick={(e) => e.stopPropagation()}>
                    <Checkbox
                      checked={selectedIds.has(String(row.id))}
                      onCheckedChange={() => toggleSelect(String(row.id))}
                    />
                  </TableCell>
                  <TableCell className="font-medium">{row.id}</TableCell>
                  <TableCell>{row.fieldName || '–'}</TableCell>
                  <TableCell>{row.description || '–'}</TableCell>
                  <TableCell>{row.latitude || '–'}</TableCell>
                  <TableCell>{row.longitude || '–'}</TableCell>
                  <TableCell>{row.remarks || '–'}</TableCell>
                  <TableCell>{row.createdBy ?? '–'}</TableCell>
                  <TableCell>{row.updatedBy ?? '–'}</TableCell>
                  <TableCell>{row.createdAt || '–'}</TableCell>
                  <TableCell>{row.updatedAt || '–'}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    );
  };

  const renderPolygonTable = (rows: QaqcSpatialPolygonItem[]) => {
    const ids = rows.map((r) => String(r.id));
    const allSelected = ids.length > 0 && ids.every((id) => selectedIds.has(id));

    return (
      <div className="border border-slate-200 rounded-md overflow-x-auto">
        <Table className="min-w-[1800px]">
          <TableHeader>
            <TableRow className="bg-slate-50">
              <TableHead className="w-10 sticky left-0 bg-slate-50 z-10">
                <Checkbox
                  checked={allSelected}
                  onCheckedChange={() => toggleSelectAll(ids)}
                  aria-label={A11Y.SELECT_ALL}
                />
              </TableHead>
              <TableHead>{QAQC_TABLE.ID}</TableHead>
              <TableHead>{QAQC_TABLE.FIELD_NAME}</TableHead>
              <TableHead>{QAQC_TABLE.DESCRIPTION}</TableHead>
              <TableHead>{QAQC_TABLE.LATITUDE}</TableHead>
              <TableHead>{QAQC_TABLE.LONGITUDE}</TableHead>
              <TableHead>{QAQC_TABLE.REMARKS}</TableHead>
              <TableHead>{QAQC_TABLE.CREATED_BY}</TableHead>
              <TableHead>{QAQC_TABLE.UPDATED_BY}</TableHead>
              <TableHead>{QAQC_TABLE.CREATED_AT}</TableHead>
              <TableHead>{QAQC_TABLE.UPDATED_AT}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {polygonLoading ? (
              <TableRow>
                <TableCell colSpan={11} className="text-center text-slate-500 py-8">
                  <div className="flex items-center justify-center gap-3">
                    <div className="h-5 w-5 rounded-full border-2 border-indigo-500 border-t-transparent animate-spin" />
                    <span className="text-sm font-medium">{COMMON.LOADING}</span>
                  </div>
                </TableCell>
              </TableRow>
            ) : polygonError ? (
              <TableRow>
                <TableCell colSpan={11} className="text-center text-red-600 py-8 font-medium">
                  {polygonError}
                </TableCell>
              </TableRow>
            ) : rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={11} className="text-center text-slate-500 py-8">
                  {QAQC_FORMS.NO_POLYGON_DATA}
                </TableCell>
              </TableRow>
            ) : (
              rows.map((row) => (
                <TableRow key={row.id} className="hover:bg-slate-50">
                  <TableCell className="sticky left-0 bg-white z-10" onClick={(e) => e.stopPropagation()}>
                    <Checkbox
                      checked={selectedIds.has(String(row.id))}
                      onCheckedChange={() => toggleSelect(String(row.id))}
                    />
                  </TableCell>
                  <TableCell className="font-medium">{row.id}</TableCell>
                  <TableCell>{row.fieldName || '–'}</TableCell>
                  <TableCell>{row.description || '–'}</TableCell>
                  <TableCell>{row.latitude || '–'}</TableCell>
                  <TableCell>{row.longitude || '–'}</TableCell>
                  <TableCell>{row.remarks || '–'}</TableCell>
                  <TableCell>{row.createdBy ?? '–'}</TableCell>
                  <TableCell>{row.updatedBy ?? '–'}</TableCell>
                  <TableCell>{row.createdAt || '–'}</TableCell>
                  <TableCell>{row.updatedAt || '–'}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    );
  };

  return (
    <div className="h-full flex flex-col bg-slate-50 overflow-auto">
      {/* Filter bar */}
      <div className="shrink-0 flex flex-wrap items-center gap-3 px-4 py-3 bg-white border-b border-slate-200">
        {dataTab !== 'line' && dataTab !== 'point' && dataTab !== 'polygon' && (
          <div className="flex items-center gap-2">
            <Label className="text-xs text-slate-600 whitespace-nowrap">
              {t('QAQC_FORMS_RECORD_STATUS', QAQC_FORMS.RECORD_STATUS)}
            </Label>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger className="h-8 w-32 text-sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {/* "All" means no filter (calls API without status param) */}
                <SelectItem value="ALL">{t('QAQC_FORMS_ALL', QAQC_FORMS.ALL)}</SelectItem>
                <SelectItem value="ACTIVE">{t('QAQC_FORMS_ACTIVE', QAQC_FORMS.ACTIVE)}</SelectItem>
                <SelectItem value="INACTIVE">{t('QAQC_FORMS_INACTIVE', QAQC_FORMS.INACTIVE)}</SelectItem>
                <SelectItem value="PENDING">{t('QAQC_FORMS_PENDING', QAQC_FORMS.PENDING)}</SelectItem>
                <SelectItem value="COMPLETED">{t('QAQC_FORMS_COMPLETED', QAQC_FORMS.COMPLETED)}</SelectItem>
                <SelectItem value="REJECTED">{t('QAQC_FORMS_REJECTED', QAQC_FORMS.REJECTED)}</SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}
      </div>

      {/* Data panel: tabs + table */}
      <div className="shrink-0 flex flex-col bg-white border-t border-slate-200">
        <Tabs value={dataTab} onValueChange={(v) => setDataTab(v as typeof dataTab)} className="w-full">
          <div className="px-4 pt-3 pb-2 flex flex-wrap items-center justify-between gap-2">
            <TabsList className="h-9">
              <TabsTrigger value="parcel" className="text-xs">{t('QAQC_FORMS_PARCEL_TAB', QAQC_FORMS.PARCEL_TAB)}</TabsTrigger>
              <TabsTrigger value="building" className="text-xs">{t('QAQC_FORMS_BUILDING_TAB', QAQC_FORMS.BUILDING_TAB)}</TabsTrigger>
              <TabsTrigger value="ptin" className="text-xs">{t('QAQC_FORMS_PTIN_TAB', QAQC_FORMS.PTIN_TAB)}</TabsTrigger>
              <TabsTrigger value="point" className="text-xs">{t('QAQC_FORMS_POINT_TAB', QAQC_FORMS.POINT_TAB)}</TabsTrigger>
              <TabsTrigger value="line" className="text-xs">{t('QAQC_FORMS_LINE_TAB', QAQC_FORMS.LINE_TAB)}</TabsTrigger>
              <TabsTrigger value="polygon" className="text-xs">{t('QAQC_FORMS_POLYGON_TAB', QAQC_FORMS.POLYGON_TAB)}</TabsTrigger>
            </TabsList>
            {dataTab === 'parcel' && (
              <button
                type="button"
                onClick={exportParcelRowsToCsv}
                className="inline-flex items-center px-3 py-1.5 rounded-md text-xs font-medium border border-slate-300 text-slate-700 bg-white hover:bg-slate-50 cursor-pointer"
              >
                {t('COMMON_EXPORT', QAQC_FORMS.EXPORT_CSV)}
              </button>
            )}
            {dataTab === 'building' && (
              <button
                type="button"
                onClick={exportBuildingRowsToCsv}
                className="inline-flex items-center px-3 py-1.5 rounded-md text-xs font-medium border border-slate-300 text-slate-700 bg-white hover:bg-slate-50 cursor-pointer"
              >
                {t('COMMON_EXPORT', QAQC_FORMS.EXPORT_CSV)}
              </button>
            )}
            {dataTab === 'ptin' && (
              <button
                type="button"
                onClick={exportPortionRowsToCsv}
                className="inline-flex items-center px-3 py-1.5 rounded-md text-xs font-medium border border-slate-300 text-slate-700 bg-white hover:bg-slate-50 cursor-pointer"
              >
                {t('COMMON_EXPORT', QAQC_FORMS.EXPORT_CSV)}
              </button>
            )}
            {dataTab === 'point' && (
              <button
                type="button"
                onClick={exportPointRowsToCsv}
                className="inline-flex items-center px-3 py-1.5 rounded-md text-xs font-medium border border-slate-300 text-slate-700 bg-white hover:bg-slate-50 cursor-pointer"
              >
                {t('COMMON_EXPORT', QAQC_FORMS.EXPORT_CSV)}
              </button>
            )}
            {dataTab === 'line' && (
              <button
                type="button"
                onClick={exportLineRowsToCsv}
                className="inline-flex items-center px-3 py-1.5 rounded-md text-xs font-medium border border-slate-300 text-slate-700 bg-white hover:bg-slate-50 cursor-pointer"
              >
                {t('COMMON_EXPORT', QAQC_FORMS.EXPORT_CSV)}
              </button>
            )}
            {dataTab === 'polygon' && (
              <button
                type="button"
                onClick={exportPolygonRowsToCsv}
                className="inline-flex items-center px-3 py-1.5 rounded-md text-xs font-medium border border-slate-300 text-slate-700 bg-white hover:bg-slate-50 cursor-pointer"
              >
                {t('COMMON_EXPORT', QAQC_FORMS.EXPORT_CSV)}
              </button>
            )}
          </div>
          <div className="px-4 pb-4 overflow-auto">
            <TabsContent value="parcel" className="m-0">
              {renderParcelTable(parcelRows)}
            </TabsContent>
            <TabsContent value="building" className="m-0">
              {renderBuildingTable(buildingRows)}
            </TabsContent>
            <TabsContent value="ptin" className="m-0">
              {renderPortionTable(portionRows)}
            </TabsContent>
            <TabsContent value="point" className="m-0">
              {renderPointTable(pointRows)}
            </TabsContent>
            <TabsContent value="line" className="m-0">
              {renderLineTable(lineRows)}
            </TabsContent>
            <TabsContent value="polygon" className="m-0">
              {renderPolygonTable(polygonRows)}
            </TabsContent>
          </div>
        </Tabs>
        <div className="px-4 pb-2 text-right text-[10px] text-slate-400">
          {DASHBOARD_CHARTS.POWERED_BY}
        </div>
      </div>

    </div>
  );
}
