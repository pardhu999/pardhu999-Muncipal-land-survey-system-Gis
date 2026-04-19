import React, { useState } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/table';
import { Input } from '../ui/input';
import { Button } from '../ui/button';
import { Search, Download, Filter } from 'lucide-react';
import { Badge } from '../ui/badge';
import { Feature } from '../types';
import { hasPrivilege } from '../../constants/api';
import { DATA_TABLE, COMMON, FORM } from '../../constants/strings';

interface DataTableViewProps {
  features: Feature[];
}

export default function DataTableView({ features }: DataTableViewProps) {
  const [searchQuery, setSearchQuery] = useState('');

  const canReadParcel = hasPrivilege('PARCEL_READ');
  const canReadBuilding = hasPrivilege('BUILDING_READ');
  const canReadPortion = hasPrivilege('PORTION_READ');

  const normalizeParcelStatus = (status?: string): string => {
    if (!status) {
      return DATA_TABLE.DRAFT;
    }
    const normalized = status.toLowerCase();
    switch (normalized) {
      case 'approved':
        return COMMON.APPROVED;
      case 'pending':
      case 'pending_qaqc':
        return DATA_TABLE.IN_QAQC;
      case 'rejected':
        return COMMON.REJECTED;
      case 'active':
        return COMMON.ACTIVE;
      default:
        return status;
    }
  };

  const getParcelBadgeVariant = (status: string) => {
    switch (status) {
      case 'Approved':
      case 'Active':
        return 'default';
      case 'Rejected':
        return 'destructive';
      default:
        return 'secondary';
    }
  };

  const normalizeBuildingStatus = (status?: string): string => {
    if (!status) {
      return DATA_TABLE.UNKNOWN;
    }
    const normalized = status.toLowerCase();
    switch (normalized) {
      case 'occupied':
        return DATA_TABLE.OCCUPIED;
      case 'vacant':
        return DATA_TABLE.VACANT;
      case 'construction':
      case 'under_construction':
        return FORM.UNDER_CONSTRUCTION;
      default:
        return status;
    }
  };

const getBuildingBadgeVariant = (status: string) => {
  switch (status) {
    case 'Occupied':
      return 'default';
    case 'Rejected':
      return 'destructive';
    default:
      return 'secondary';
  }
};

const normalizePortionStatus = (status?: string): string => {
  if (!status) {
    return COMMON.PENDING;
  }
  const normalized = status.toLowerCase();
  switch (normalized) {
    case 'approved':
      return COMMON.APPROVED;
    case 'rejected':
      return COMMON.REJECTED;
    case 'in_progress':
    case 'survey_in_progress':
      return DATA_TABLE.SURVEY_IN_PROGRESS;
    case 'completed':
      return COMMON.COMPLETED;
    default:
      return status;
  }
};
  const searchTerm = searchQuery.trim().toLowerCase();
  const filterRows = <T extends Record<string, unknown>>(rows: T[]): T[] => {
    if (!searchTerm) {
      return rows;
    }

    return rows.filter((row) =>
      Object.values(row).some((value) => {
        if (value === null || value === undefined) {
          return false;
        }
        return String(value).toLowerCase().includes(searchTerm);
      })
    );
  };

  const parcels = canReadParcel
    ? features.filter((f: Feature) => f.type === 'parcel').map((f: Feature) => ({
        id: f.properties.parcel_id || f.properties.parcel_row_id || f.id,
        type: f.properties.parcel_type || DATA_TABLE.N_A,
        area: f.properties.plot_area || 0,
        colony: f.properties.colony || DATA_TABLE.N_A,
        zone: f.properties.zone || DATA_TABLE.N_A,
        ward: f.properties.ward || DATA_TABLE.N_A,
        status: f.status === 'approved' ? COMMON.APPROVED : f.status === 'pending_qaqc' ? DATA_TABLE.IN_QAQC : f.status === 'rejected' ? COMMON.REJECTED : DATA_TABLE.DRAFT
      }))
    : [];

  const filteredParcels = filterRows(parcels);

  const buildings = canReadBuilding
    ? features.filter((f: Feature) => f.type === 'building').map((f: Feature) => ({
        id: f.properties.building_id || f.id,
        name: f.properties.building_name || DATA_TABLE.N_A,
        type: f.properties.building_type || DATA_TABLE.N_A,
        floors: f.properties.no_of_floors_excluding_ground_cellar || 0,
        properties: f.properties.number_of_properties || 0,
        status: normalizeBuildingStatus(f.properties.property_status || DATA_TABLE.UNKNOWN)
      }))
    : [];

  const filteredBuildings = filterRows(buildings);

  const portions = canReadPortion
    ? features.filter((f: Feature) => f.type === 'portion').map((f: Feature) => ({
        id: f.properties.assessment_form_row_id || f.id,
        owner: f.properties.owner_name || DATA_TABLE.N_A,
        door: f.properties.door_no || DATA_TABLE.N_A,
        floor: f.properties.floor_number || DATA_TABLE.N_A,
        category: f.properties.category || DATA_TABLE.N_A,
        area: f.properties.total_buildup_area_sq_ft || 0,
        status: normalizePortionStatus(f.properties.survey_status || COMMON.PENDING)
      }))
    : [];
  const filteredPortions = filterRows(portions);

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-slate-50 overflow-hidden">
      <div className="bg-white border-b border-slate-200 p-6 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-slate-800">{DATA_TABLE.TITLE}</h2>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" className="gap-2">
              <Filter className="w-4 h-4" />
              {COMMON.FILTER}
            </Button>
            <Button variant="outline" size="sm" className="gap-2">
              <Download className="w-4 h-4" />
              {COMMON.EXPORT}
            </Button>
          </div>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            placeholder={DATA_TABLE.SEARCH_PLACEHOLDER}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>
      </div>

      <Tabs defaultValue="parcels" className="flex-1 min-h-0 flex flex-col">
        <div className="bg-white border-b border-slate-200 px-4">
          <TabsList className="bg-transparent">
            {canReadParcel && (
              <TabsTrigger value="parcels">
                {DATA_TABLE.PARCELS} <Badge variant="secondary" className="ml-2">{parcels.length}</Badge>
              </TabsTrigger>
            )}
            {canReadBuilding && (
              <TabsTrigger value="buildings">
                {DATA_TABLE.BUILDINGS} <Badge variant="secondary" className="ml-2">{buildings.length}</Badge>
              </TabsTrigger>
            )}
            {canReadPortion && (
              <TabsTrigger value="portions">
                {DATA_TABLE.PORTIONS} <Badge variant="secondary" className="ml-2">{portions.length}</Badge>
              </TabsTrigger>
            )}
          </TabsList>
        </div>

        <div className="flex-1 overflow-auto p-4">
          {canReadParcel && (
          <TabsContent value="parcels" className="m-0">
            <div className="bg-white rounded-lg border border-slate-200">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{DATA_TABLE.PARCEL_ID}</TableHead>
                    <TableHead>{DATA_TABLE.TYPE}</TableHead>
                    <TableHead>{DATA_TABLE.AREA_M2}</TableHead>
                    <TableHead>{DATA_TABLE.COLONY}</TableHead>
                    <TableHead>{DATA_TABLE.ZONE}</TableHead>
                    <TableHead>{DATA_TABLE.WARD}</TableHead>
                    <TableHead>{COMMON.STATUS}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredParcels.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={7}>{DATA_TABLE.NO_PARCELS}</TableCell>
                    </TableRow>
                  )}

                  {filteredParcels.map((parcel) => (
                      <TableRow key={parcel.id}>
                        <TableCell>{parcel.id}</TableCell>
                        <TableCell>{parcel.type}</TableCell>
                        <TableCell>{parcel.area}</TableCell>
                        <TableCell>{parcel.colony}</TableCell>
                        <TableCell>{parcel.zone}</TableCell>
                        <TableCell>{parcel.ward}</TableCell>
                        <TableCell>
                          <Badge variant={getParcelBadgeVariant(parcel.status)}>{parcel.status}</Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                </TableBody>
              </Table>
            </div>
          </TabsContent>
          )}

          {canReadBuilding && (
          <TabsContent value="buildings" className="m-0">
            <div className="bg-white rounded-lg border border-slate-200">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{DATA_TABLE.BUILDING_ID}</TableHead>
                    <TableHead>{DATA_TABLE.NAME}</TableHead>
                    <TableHead>{DATA_TABLE.TYPE}</TableHead>
                    <TableHead>{DATA_TABLE.FLOORS}</TableHead>
                    <TableHead>{DATA_TABLE.PROPERTIES}</TableHead>
                    <TableHead>{COMMON.STATUS}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredBuildings.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={6}>{DATA_TABLE.NO_BUILDINGS}</TableCell>
                    </TableRow>
                  )}

                  {filteredBuildings.map((building) => (
                      <TableRow key={building.id}>
                        <TableCell>{building.id}</TableCell>
                        <TableCell>{building.name}</TableCell>
                        <TableCell>{building.type}</TableCell>
                        <TableCell>{building.floors}</TableCell>
                        <TableCell>{building.properties}</TableCell>
                        <TableCell>
                          <Badge variant={getBuildingBadgeVariant(building.status)}>
                            {building.status}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                </TableBody>
              </Table>
            </div>
          </TabsContent>
          )}

          {canReadPortion && (
          <TabsContent value="portions" className="m-0">
            <div className="bg-white rounded-lg border border-slate-200">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{DATA_TABLE.PORTION_ID}</TableHead>
                    <TableHead>{DATA_TABLE.OWNER}</TableHead>
                    <TableHead>{DATA_TABLE.DOOR_NO}</TableHead>
                    <TableHead>{DATA_TABLE.FLOOR}</TableHead>
                    <TableHead>{DATA_TABLE.CATEGORY}</TableHead>
                    <TableHead>{DATA_TABLE.AREA_SQFT}</TableHead>
                    <TableHead>{COMMON.STATUS}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredPortions.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={7}>{DATA_TABLE.NO_PORTIONS}</TableCell>
                    </TableRow>
                  )}

                  {filteredPortions.map((portion) => (
                      <TableRow key={portion.id}>
                        <TableCell>{portion.id}</TableCell>
                        <TableCell>{portion.owner}</TableCell>
                        <TableCell>{portion.door}</TableCell>
                        <TableCell>{portion.floor}</TableCell>
                        <TableCell>{portion.category}</TableCell>
                        <TableCell>{portion.area}</TableCell>
                        <TableCell>
                          <Badge variant="default">{portion.status}</Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                </TableBody>
              </Table>
            </div>
          </TabsContent>
          )}
        </div>
      </Tabs>
    </div>
  );
}
