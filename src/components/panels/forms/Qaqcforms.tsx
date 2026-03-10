"use client";

import React, { useState, useMemo } from 'react';
import { Input } from '../../ui/input';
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '../../ui/dropdown-menu';
import { CheckCircle2, Save, RefreshCw, X, MoreVertical } from 'lucide-react';
import { Feature } from '../../types';
import MapView from '../../map/MapView';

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
  const [circle, setCircle] = useState('');
  const [ward, setWard] = useState('');
  const [colony, setColony] = useState('');
  const [status, setStatus] = useState<string>('Pending');
  const [compareType, setCompareType] = useState<string>('NONE');
  const [compareFor, setCompareFor] = useState('');
  const [dataTab, setDataTab] = useState<'parcel' | 'building' | 'property' | 'ptin'>('parcel');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [selectedFeatureIdForMap, setSelectedFeatureIdForMap] = useState<string | null>(null);

  const isZoneOrBoundary = (f: Feature) =>
    f.properties?.is_zone_boundary === true || f.type === 'ward_boundary';

  const filteredFeatures = useMemo(() => {
    let list = features.filter((f) => !isZoneOrBoundary(f));
    if (status === 'Pending') {
      list = list.filter((f) => f.status === 'pending_qaqc');
    } else if (status === 'Approved') {
      list = list.filter((f) => f.status === 'approved');
    } else if (status === 'Rejected') {
      list = list.filter((f) => f.status === 'rejected');
    }
    if (circle.trim()) {
      const c = circle.toLowerCase();
      list = list.filter(
        (f) => getProp(f.properties, 'circle', 'CIRCLE').toLowerCase().includes(c)
      );
    }
    if (ward.trim()) {
      const w = ward.toLowerCase();
      list = list.filter(
        (f) =>
          getProp(f.properties, 'ward', 'WARD_NAME', 'wardNumber', 'WRD_ID').toLowerCase().includes(w)
      );
    }
    if (colony.trim()) {
      const col = colony.toLowerCase();
      list = list.filter(
        (f) =>
          getProp(f.properties, 'colony', 'LOCALITY', 'COLONY').toLowerCase().includes(col)
      );
    }
    return list;
  }, [features, status, circle, ward, colony]);

  const parcelRows = useMemo(
    () => filteredFeatures.filter((f) => f.type === 'parcel'),
    [filteredFeatures]
  );
  const buildingRows = useMemo(
    () => filteredFeatures.filter((f) => f.type === 'building'),
    [filteredFeatures]
  );
  const portionRows = useMemo(
    () => filteredFeatures.filter((f) => f.type === 'portion'),
    [filteredFeatures]
  );

  const builtUpCount = buildingRows.length;
  const vacantLandCount = parcelRows.filter(
    (f) => getProp(f.properties, 'parcel_type', 'LUSE_DET', 'land_use').toLowerCase().includes('vacant') || false
  ).length;

  const handleClearFilters = () => {
    setCircle('');
    setWard('');
    setColony('');
    setCompareFor('');
  };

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

  const getPlotArea = (f: Feature) =>
    f.area != null ? f.area.toFixed(2) : getProp(f.properties, 'plot_area', 'PCL_AREA', 'building_area') || '0.00';

  const getCircle = (f: Feature) => getProp(f.properties, 'circle', 'CIRCLE');
  const getColony = (f: Feature) => getProp(f.properties, 'colony', 'LOCALITY', 'COLONY');
  const getZone = (f: Feature) => getProp(f.properties, 'zone', 'ZONE_ID', 'SEC_CODE');
  const getWard = (f: Feature) =>
    getProp(f.properties, 'ward', 'WARD_NAME', 'wardNumber', 'WRD_ID');
  const getDocketNo = (f: Feature) => getProp(f.properties, 'docket_no', 'DDN');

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
                  <TableCell>{getPlotArea(f)}</TableCell>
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
          <Label className="text-xs text-slate-600 whitespace-nowrap">Circle</Label>
          <Input
            placeholder="Circle"
            value={circle}
            onChange={(e) => setCircle(e.target.value)}
            className="h-8 w-32 text-sm"
          />
        </div>
        <div className="flex items-center gap-2">
          <Label className="text-xs text-slate-600 whitespace-nowrap">Ward</Label>
          <Input
            placeholder="Ward"
            value={ward}
            onChange={(e) => setWard(e.target.value)}
            className="h-8 w-32 text-sm"
          />
        </div>
        <div className="flex items-center gap-2">
          <Label className="text-xs text-slate-600 whitespace-nowrap">Colony</Label>
          <Input
            placeholder="Colony"
            value={colony}
            onChange={(e) => setColony(e.target.value)}
            className="h-8 w-32 text-sm"
          />
        </div>
        <div className="flex items-center gap-2">
          <Label className="text-xs text-slate-600 whitespace-nowrap">Status</Label>
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger className="h-8 w-32 text-sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="Pending">Pending</SelectItem>
              <SelectItem value="Approved">Approved</SelectItem>
              <SelectItem value="Rejected">Rejected</SelectItem>
              <SelectItem value="All">All</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-center gap-2">
          <Label className="text-xs text-slate-600 whitespace-nowrap">Compare Type</Label>
          <Select value={compareType} onValueChange={setCompareType}>
            <SelectTrigger className="h-8 w-28 text-sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="NONE">NONE</SelectItem>
              <SelectItem value="Parcel">Parcel</SelectItem>
              <SelectItem value="Building">Building</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-center gap-2">
          <Label className="text-xs text-slate-600 whitespace-nowrap">Compare For</Label>
          <Input
            placeholder="Compare For"
            value={compareFor}
            onChange={(e) => setCompareFor(e.target.value)}
            className="h-8 w-28 text-sm"
          />
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-8 w-8 text-red-600 hover:text-red-700 hover:bg-red-50"
          onClick={handleClearFilters}
          title="Clear filters"
        >
          <X className="h-4 w-4" />
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button type="button" variant="ghost" size="icon" className="h-8 w-8">
              <MoreVertical className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem>QAQC PTIN report download</DropdownMenuItem>
            <DropdownMenuItem>QAQC PTIN report download json</DropdownMenuItem>
            <DropdownMenuItem>Parcel Geojson download</DropdownMenuItem>
            <DropdownMenuItem>Building Geojson download</DropdownMenuItem>
            <DropdownMenuItem>Property Excel download</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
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
              <TabsTrigger value="property" className="text-xs">Property</TabsTrigger>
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
              {renderTable(parcelRows, 'Parcel')}
            </TabsContent>
            <TabsContent value="building" className="m-0">
              {renderTable(buildingRows, 'Building')}
            </TabsContent>
            <TabsContent value="property" className="m-0">
              {renderTable([...parcelRows, ...buildingRows], 'Property')}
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
