import React, { useEffect, useMemo, useState } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/table';
import { Input } from '../ui/input';
import { Button } from '../ui/button';
import { Search, Download, Filter } from 'lucide-react';
import { Badge } from '../ui/badge';
import { Feature } from '../types';
import { fetchParcels, ParcelFormResponse } from '../../api/parcelFormApi.js';

interface DataTableViewProps {
  features: Feature[];
}

export default function DataTableView({ features }: DataTableViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [parcelData, setParcelData] = useState<ParcelFormResponse[]>([]);
  const [parcelsLoading, setParcelsLoading] = useState(false);
  const [parcelsError, setParcelsError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    const loadParcels = async () => {
      setParcelsLoading(true);
      setParcelsError(null);
      try {
        const data = await fetchParcels();
        if (isMounted) {
          setParcelData(data);
        }
      } catch (error) {
        if (isMounted) {
          setParcelsError(error instanceof Error ? error.message : 'Failed to load parcels');
        }
      } finally {
        if (isMounted) {
          setParcelsLoading(false);
        }
      }
    };

    loadParcels();

    return () => {
      isMounted = false;
    };
  }, []);

  const buildingsLoading = false;
  const buildingsError: string | null = null;

  const normalizeParcelStatus = (status?: string): string => {
    if (!status) {
      return 'Draft';
    }
    const normalized = status.toLowerCase();
    switch (normalized) {
      case 'approved':
        return 'Approved';
      case 'pending':
      case 'pending_qaqc':
        return 'In QA/QC';
      case 'rejected':
        return 'Rejected';
      case 'active':
        return 'Active';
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
      return 'Unknown';
    }
    const normalized = status.toLowerCase();
    switch (normalized) {
      case 'occupied':
        return 'Occupied';
      case 'vacant':
        return 'Vacant';
      case 'construction':
      case 'under_construction':
        return 'Under Construction';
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

  const localParcels = features.filter((f: any) => f.type === 'parcel').map((f: any) => ({
    id: f.properties.parcel_id || f.properties.parcel_row_id || f.id,
    type: f.properties.parcel_type || 'N/A',
    area: f.properties.plot_area || 0,
    colony: f.properties.colony || 'N/A',
    zone: f.properties.zone || 'N/A',
    ward: f.properties.ward || 'N/A',
    status: f.status === 'approved' ? 'Approved' : f.status === 'pending_qaqc' ? 'In QA/QC' : f.status === 'rejected' ? 'Rejected' : 'Draft'
  }));

  const remoteParcels = useMemo(
    () =>
      parcelData.map((parcel) => ({
        id: parcel.parcelId ?? parcel.parcel_id ?? parcel.id ?? parcel.docketNo ?? 'N/A',
        type: parcel.parcelType ?? 'N/A',
        area: parcel.plotArea ?? 0,
        colony: parcel.colony ?? 'N/A',
        zone: parcel.zone ?? 'N/A',
        ward: parcel.ward ?? 'N/A',
        status: normalizeParcelStatus(parcel.status),
      })),
    [parcelData]
  );

  const parcels =
    parcelsError && localParcels.length > 0
      ? localParcels
      : remoteParcels.length > 0 || !parcelsError
        ? remoteParcels
        : localParcels;

  const filteredParcels = filterRows(parcels);

  const localBuildings = features.filter((f: any) => f.type === 'building').map((f: any) => ({
    id: f.properties.building_id,
    name: f.properties.building_name || 'Unnamed',
    type: f.properties.building_type || 'N/A',
    floors: f.properties.no_of_floors_excluding_ground_cellar || 0,
    properties: f.properties.number_of_properties || 0,
    status: f.properties.property_status || 'Unknown'
  }));

  const buildings = localBuildings;

  const filteredBuildings = filterRows(buildings);

  const portions = features.filter((f: any) => f.type === 'portion').map((f: any) => ({
    id: f.properties.assessment_form_row_id,
    owner: f.properties.owner_name || 'N/A',
    door: f.properties.door_no || 'N/A',
    floor: f.properties.floor_number || 'N/A',
    category: f.properties.category || 'N/A',
    area: f.properties.total_buildup_area_sq_ft || 0,
    status: f.properties.survey_status || 'Pending'
  }));

  const filteredPortions = filterRows(portions);

  return (
    <div className="h-full flex flex-col bg-slate-50">
      <div className="bg-white border-b border-slate-200 p-6 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-slate-800">Data Tables</h2>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" className="gap-2">
              <Filter className="w-4 h-4" />
              Filter
            </Button>
            <Button variant="outline" size="sm" className="gap-2">
              <Download className="w-4 h-4" />
              Export
            </Button>
          </div>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            placeholder="Search across all tables..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>
      </div>

      <Tabs defaultValue="parcels" className="flex-1 flex flex-col">
        <div className="bg-white border-b border-slate-200 px-4">
          <TabsList className="bg-transparent">
            <TabsTrigger value="parcels">
              Parcels <Badge variant="secondary" className="ml-2">{parcels.length}</Badge>
            </TabsTrigger>
            <TabsTrigger value="buildings">
              Buildings <Badge variant="secondary" className="ml-2">{buildings.length}</Badge>
            </TabsTrigger>
            <TabsTrigger value="portions">
              Portions <Badge variant="secondary" className="ml-2">{portions.length}</Badge>
            </TabsTrigger>
          </TabsList>
        </div>

        <div className="flex-1 overflow-auto p-4">
          <TabsContent value="parcels" className="m-0">
            <div className="bg-white rounded-lg border border-slate-200">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Parcel ID</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Area (m²)</TableHead>
                    <TableHead>Colony</TableHead>
                    <TableHead>Zone</TableHead>
                    <TableHead>Ward</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {parcelsLoading && (
                    <TableRow>
                      <TableCell colSpan={7}>Loading parcels...</TableCell>
                    </TableRow>
                  )}

                  {!parcelsLoading && parcelsError && (
                    <TableRow>
                      <TableCell colSpan={7} className="text-red-600">
                        Failed to load parcels: {parcelsError}
                      </TableCell>
                    </TableRow>
                  )}

                  {!parcelsLoading && !parcelsError && filteredParcels.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={7}>No parcels found</TableCell>
                    </TableRow>
                  )}

                  {!parcelsLoading &&
                    filteredParcels.map((parcel) => (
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

          <TabsContent value="buildings" className="m-0">
            <div className="bg-white rounded-lg border border-slate-200">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Building ID</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Floors</TableHead>
                    <TableHead>Properties</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {buildingsLoading && (
                    <TableRow>
                      <TableCell colSpan={6}>Loading buildings...</TableCell>
                    </TableRow>
                  )}

                  {!buildingsLoading && buildingsError && (
                    <TableRow>
                      <TableCell colSpan={6} className="text-red-600">
                        Failed to load buildings: {buildingsError}
                      </TableCell>
                    </TableRow>
                  )}

                  {!buildingsLoading && !buildingsError && filteredBuildings.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={6}>No buildings found</TableCell>
                    </TableRow>
                  )}

                  {!buildingsLoading &&
                    filteredBuildings.map((building) => (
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

          <TabsContent value="portions" className="m-0">
            <div className="bg-white rounded-lg border border-slate-200">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Portion ID</TableHead>
                    <TableHead>Owner</TableHead>
                    <TableHead>Door No.</TableHead>
                    <TableHead>Floor</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Area (sq.ft)</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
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
        </div>
      </Tabs>
    </div>
  );
}
