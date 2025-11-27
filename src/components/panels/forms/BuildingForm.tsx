import React, { forwardRef, useCallback, useImperativeHandle, useRef, useState } from 'react';
import { Feature } from '../../types';
import { Input } from '../../ui/input';
import { Label } from '../../ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../ui/select';
import { Switch } from '../../ui/switch';
import { Textarea } from '../../ui/textarea';
<<<<<<< HEAD
import { Camera, FileText, Home } from 'lucide-react';
=======
import { Camera, FileText, Home, Edit3 } from 'lucide-react';
>>>>>>> fab4c1b557ca2ba827f217ba72fb36e77abef129
import { Button } from '../../ui/button';
import { Badge } from '../../ui/badge';
import { Separator } from '../../ui/separator';
import {
  BuildingFormRequest,
  createBuilding,
  extractBuildingId,
  uploadBuildingAttachments
} from '../../../api/buildingFormApi';
const toNumber = (value: unknown): number => {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : 0;
  }
  if (typeof value === 'string') {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
};

interface BuildingFormProps {
  feature: Feature;
  onUpdate: (feature: Feature) => void;
  portions: Feature[];
  parentParcel?: Feature | null;
  readOnly?: boolean;
  isEditModeActive?: boolean;
<<<<<<< HEAD
=======
  onManagePortions?: () => void;
>>>>>>> fab4c1b557ca2ba827f217ba72fb36e77abef129
}

interface BuildingSubmitOptions {
  sendToQaqc?: boolean;
}

export type BuildingFormHandle = {
  submit: (options?: BuildingSubmitOptions) => Promise<boolean>;
};

<<<<<<< HEAD
const BuildingForm = forwardRef<BuildingFormHandle, BuildingFormProps>(
  ({ feature, onUpdate, portions, parentParcel = null, readOnly = false, isEditModeActive = false }, ref) => {
=======
const isSyncedBuildingId = (value: unknown): value is string => {
  if (typeof value !== 'string') {
    return false;
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return false;
  }

  const normalized = trimmed.toLowerCase();
  if (normalized.startsWith('parcel-id') || normalized.startsWith('parcel_row_id')) {
    return false;
  }

  return true;
};

const BuildingForm = forwardRef<BuildingFormHandle, BuildingFormProps>(
  ({
    feature,
    onUpdate,
    portions,
    parentParcel = null,
    readOnly = false,
    isEditModeActive = false,
    onManagePortions
  }, ref) => {
>>>>>>> fab4c1b557ca2ba827f217ba72fb36e77abef129
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [apiSuccess, setApiSuccess] = useState(false);
  const [buildingPhotoFile, setBuildingPhotoFile] = useState<File | null>(null);
  const [permitPhotoFile, setPermitPhotoFile] = useState<File | null>(null);
  const [permitCertificateFile, setPermitCertificateFile] = useState<File | null>(null);

  const buildingPhotoInputRef = useRef<HTMLInputElement | null>(null);
  const permitPhotoInputRef = useRef<HTMLInputElement | null>(null);
  const permitCertificateInputRef = useRef<HTMLInputElement | null>(null);

  const resetAttachmentInputs = useCallback(() => {
    if (buildingPhotoInputRef.current) {
      buildingPhotoInputRef.current.value = '';
    }
    if (permitPhotoInputRef.current) {
      permitPhotoInputRef.current.value = '';
    }
    if (permitCertificateInputRef.current) {
      permitCertificateInputRef.current.value = '';
    }
  }, []);

  const handleChange = (field: string, value: any) => {
    const updatedFeature = {
      ...feature,
      properties: {
        ...feature.properties,
        [field]: value,
        updated_at: new Date().toISOString()
      }
    };
    onUpdate(updatedFeature);
  };

  // Helper function to check if an ID should be ignored (zones, generated placeholders, etc.)
  const shouldIgnoreIdentifier = useCallback((idOrName: string | number | undefined | null): boolean => {
    if (!idOrName) return false;
    const str = String(idOrName).toUpperCase();
    if (
      str.includes('ZONE-BOUNDARY') ||
      str.includes('ZONE_BOUNDARY') ||
      str.includes('BOUNDARY') ||
      str.startsWith('ZONE-') ||
      str.startsWith('ZONE_') ||
      str.includes('SECTOR-BOUNDARY') ||
      str.includes('SECTOR_BOUNDARY')
    ) {
      return true;
    }

    const lower = str.toLowerCase();
    return lower.startsWith('parcel-');
  }, []);

  const determineParcelId = useCallback((): string | null => {
    // Prefer parcel_id stored on the feature itself
    const parcelIdFromProps = feature.properties?.parcel_id;
    if (typeof parcelIdFromProps === 'string' && parcelIdFromProps.trim().length > 0) {
      const trimmed = parcelIdFromProps.trim();
      if (!shouldIgnoreIdentifier(trimmed)) {
        return trimmed;
      }
    }

    // Fallback to parentId (still guard against ignored identifiers)
    if (typeof feature.parentId === 'string' && feature.parentId.trim().length > 0) {
      const trimmed = feature.parentId.trim();
      if (!shouldIgnoreIdentifier(trimmed)) {
        return trimmed;
      }
    }

    // Check parent parcel properties
    const derivedFromParent =
      parentParcel?.properties?.parcel_id ||
      parentParcel?.properties?.parcel_row_id ||
      parentParcel?.id;

    if (typeof derivedFromParent === 'string') {
      const trimmed = derivedFromParent.trim();
      if (trimmed.length > 0 && !shouldIgnoreIdentifier(trimmed)) {
        return trimmed;
      }
    }

    return null;
  }, [
    feature.parentId,
    feature.properties.parcel_id,
    parentParcel?.id,
    parentParcel?.properties?.parcel_id,
    parentParcel?.properties?.parcel_row_id,
    shouldIgnoreIdentifier
  ]);

  const resolveBuildingArea = useCallback((): number => {
    const primary = feature.properties.building_area;
    if (typeof primary === 'number' && Number.isFinite(primary)) {
      return primary;
    }

    const fallback = feature.area;
    if (typeof fallback === 'number' && Number.isFinite(fallback)) {
      return fallback;
    }

    return 0;
  }, [feature]);

  const buildBuildingPayload = useCallback(
    (parcelId: string, sendToQaqc: boolean): BuildingFormRequest => {
      let coordinates: BuildingFormRequest['coordinates'] = [];

      if (feature.latLngGeometry && feature.latLngGeometry.length > 0) {
        coordinates = feature.latLngGeometry.map(([lat, lng]) => ({
          longitude: Number(lng) || 0,
          latitude: Number(lat) || 0
        }));
      } else if (feature.geometry && feature.geometry.length > 0) {
        coordinates = feature.geometry.map(point => ({
          longitude: Number(point.x) || 0,
          latitude: Number(point.y) || 0
        }));
      }

      return {
        parcelId,
        buildingType: feature.properties.building_type || '',
        houseNumber: feature.properties.building_house_number || '',
        roadWidth: toNumber(feature.properties.road_width),
        buildingName: feature.properties.building_name || '',
        numberOfProperties: toNumber(feature.properties.number_of_properties),
        noOfFloorsExcludingGroundCellar: toNumber(feature.properties.no_of_floors_excluding_ground_cellar),
        noOfCellars: toNumber(feature.properties.no_of_cellars),
        noOfFormCollected: toNumber(feature.properties.no_of_form_collected),
        plantationArea: toNumber(feature.properties.plantation_area),
        numberOfPits: toNumber(feature.properties.number_of_pits),
        propertyStatus: feature.properties.property_status || '',
        sendToQaqc,
        buildingArea: resolveBuildingArea(),
        lift: Boolean(feature.properties.lift),
        countOfLift: toNumber(feature.properties.count_of_lift),
        isParkingArea: Boolean(feature.properties.is_parking_area),
        parkingArea: toNumber(feature.properties.parking_area),
        parkingAreaDescription: feature.properties.parking_area_description || '',
        fireSafety: Boolean(feature.properties.fire_safety),
        facilitiesOfFireSafety: feature.properties.facilities_of_fire_safety || '',
        rainWaterHarvesting: Boolean(feature.properties.rain_water_harvesting),
        sewerageConnection: Boolean(feature.properties.sewerage_connection),
        solarPanel: Boolean(feature.properties.solar_panel),
        solarPanelArea: toNumber(feature.properties.solar_panel_area),
        buildingPermissionNumber: feature.properties.building_permission_number || '',
        buildingPermissionDate: feature.properties.building_permission_date || '',
        coordinates
      };
    },
    [feature, resolveBuildingArea]
  );

  const handleSubmitToApi = useCallback(async (options?: BuildingSubmitOptions): Promise<boolean> => {
    if (!feature.geometry || feature.geometry.length === 0) {
      setApiError('Building geometry is missing. Draw the building before submitting.');
      setApiSuccess(false);
      return false;
    }
    
    // Warn if latLngGeometry is missing (coordinates might not be in correct format)
    if (!feature.latLngGeometry || feature.latLngGeometry.length === 0) {
      setApiError('Building coordinates are not in the correct format. Please redraw the building on the map.');
      setApiSuccess(false);
      return false;
    }

    const parcelId = determineParcelId();
    if (!parcelId) {
      setApiError('Parent parcel ID is missing. Select a parcel before submitting.');
      setApiSuccess(false);
      return false;
    }

    setIsSubmitting(true);
    setApiError(null);
    setApiSuccess(false);

    try {
      const shouldOverrideQaqc = typeof options?.sendToQaqc !== 'undefined';
      const sendToQaqc = shouldOverrideQaqc ? Boolean(options?.sendToQaqc) : Boolean(feature.properties.send_to_qaqc);

<<<<<<< HEAD
      const needsBuildingCreate = !feature.properties.building_id || feature.properties.is_new_local;
=======
      const existingBuildingId = isSyncedBuildingId(feature.properties.building_id)
        ? feature.properties.building_id
        : isSyncedBuildingId(feature.properties.building_row_id)
          ? feature.properties.building_row_id
          : null;

      const needsBuildingCreate = !existingBuildingId || feature.properties.is_new_local;
>>>>>>> fab4c1b557ca2ba827f217ba72fb36e77abef129
      const payload = buildBuildingPayload(parcelId, sendToQaqc);

      let buildingIdFromResponse: string | null = needsBuildingCreate
        ? null
<<<<<<< HEAD
        : feature.properties.building_id || feature.properties.building_row_id || null;
=======
        : existingBuildingId;
>>>>>>> fab4c1b557ca2ba827f217ba72fb36e77abef129

      if (needsBuildingCreate) {
        const response = await createBuilding(payload);
        buildingIdFromResponse = extractBuildingId(response);
        if (!buildingIdFromResponse) {
          console.warn('Building ID not found in response:', response);
        }
      }

<<<<<<< HEAD
      const finalBuildingId = buildingIdFromResponse || feature.properties.building_id || feature.properties.building_row_id || null;
=======
      const finalBuildingId = buildingIdFromResponse || existingBuildingId || null;
>>>>>>> fab4c1b557ca2ba827f217ba72fb36e77abef129

      if (sendToQaqc && finalBuildingId && (buildingPhotoFile || permitPhotoFile || permitCertificateFile)) {
        await uploadBuildingAttachments(finalBuildingId, {
          buildingPhoto: buildingPhotoFile,
          permitPhoto: permitPhotoFile,
          permitCertificate: permitCertificateFile
        });
        setBuildingPhotoFile(null);
        setPermitPhotoFile(null);
        setPermitCertificateFile(null);
        resetAttachmentInputs();
      }

      const updatedFeature: Feature = {
        ...feature,
        properties: {
          ...feature.properties,
          parcel_id: parcelId,
          building_id: finalBuildingId ?? feature.properties.building_id,
          building_row_id: finalBuildingId ?? feature.properties.building_row_id,
          send_to_qaqc: sendToQaqc,
          updated_at: new Date().toISOString(),
          is_new_local: buildingIdFromResponse ? false : feature.properties.is_new_local
        }
      };
      onUpdate(updatedFeature);
      setApiSuccess(true);
      return true;
    } catch (error) {
      setApiError(error instanceof Error ? error.message : 'Failed to submit building.');
      setApiSuccess(false);
      return false;
    } finally {
      setIsSubmitting(false);
    }
  }, [
    feature,
    determineParcelId,
    buildBuildingPayload,
    buildingPhotoFile,
    permitPhotoFile,
    permitCertificateFile,
    onUpdate,
    resetAttachmentInputs
  ]);

  useImperativeHandle(
    ref,
    () => ({
      submit: handleSubmitToApi
    }),
    [handleSubmitToApi]
  );

  const resolvedParcelId = determineParcelId();
<<<<<<< HEAD
  const buildingIdentifier = feature.properties.building_id;
  const buildingIdDisplay =
    buildingIdentifier && buildingIdentifier.startsWith('parcel-id')
      ? ''
      : buildingIdentifier;
=======
  const buildingIdentifier = isSyncedBuildingId(feature.properties.building_id)
    ? feature.properties.building_id
    : isSyncedBuildingId(feature.properties.building_row_id)
      ? feature.properties.building_row_id
      : '';
  const buildingIdDisplay = buildingIdentifier;
>>>>>>> fab4c1b557ca2ba827f217ba72fb36e77abef129
  const buildingAreaValue = resolveBuildingArea();
  const containerStyle = readOnly
    ? { pointerEvents: 'none' as const, opacity: 0.6 }
    : undefined;

  return (
    <div className="space-y-4" style={containerStyle}>
      {readOnly && (
        <div className="mb-4 p-2 bg-amber-50 border border-amber-200 rounded-lg text-center">
          <p className="text-xs text-amber-800">🔒 Read-only mode - Form is locked</p>
        </div>
      )}
      {/* Portions Summary */}
      <div className="bg-linear-to-r from-purple-50 to-indigo-50 border border-purple-200 rounded-lg p-4">
        <div className="flex items-center gap-2 mb-3">
          <div className="p-1.5 bg-purple-100 rounded-lg">
            <Home className="w-4 h-4 text-purple-600" />
          </div>
          <div className="flex-1">
            <span className="text-sm text-purple-900 font-medium">Property Units (Portions)</span>
            <p className="text-xs text-purple-600">Data-only records within this building</p>
          </div>
<<<<<<< HEAD
          <Badge variant="secondary" className="bg-purple-200 text-purple-900">{portions.length}</Badge>
=======
          <div className="flex items-center gap-2">
            <Badge variant="secondary" className="bg-purple-200 text-purple-900">{portions.length}</Badge>
            {onManagePortions && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-xs text-purple-700 hover:text-purple-900 hover:bg-purple-100 px-2"
                onClick={onManagePortions}
                disabled={readOnly}
              >
                <Edit3 className="w-3.5 h-3.5" />
                Edit
              </Button>
            )}
          </div>
>>>>>>> fab4c1b557ca2ba827f217ba72fb36e77abef129
        </div>
        
        {portions.length > 0 ? (
          <div className="space-y-1.5">
            {portions.slice(0, 3).map(portion => (
              <div key={portion.id} className="text-xs bg-white rounded p-2 border border-purple-100">
                <div className="flex justify-between items-center">
                  <span className="text-purple-900 font-medium">
                    {portion.properties.owner_name || 'Unnamed'}
                  </span>
                  <span className="text-purple-600">
                    {portion.properties.door_no || 'N/A'}
                  </span>
                </div>
                <div className="text-purple-500 text-xs mt-0.5">
                  Floor: {portion.properties.floor_number || 'N/A'}
                </div>
              </div>
            ))}
            {portions.length > 3 && (
              <div className="text-xs text-purple-600 text-center py-1">
                +{portions.length - 3} more portions
              </div>
            )}
          </div>
        ) : (
          <div className="text-xs text-purple-600 text-center py-2 bg-white rounded border border-purple-100">
            No portions added yet. Click "Add Portion" button below to create property units.
          </div>
        )}
      </div>

      {/* Metadata Section */}
      <div>
        <h3 className="text-sm text-slate-700 mb-3">Metadata</h3>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label className="text-xs">Created At</Label>
            <Input
              type="text"
              value={new Date(feature.properties.created_at).toLocaleDateString()}
              disabled
              className="h-9 text-xs"
            />
          </div>
          
          <div className="space-y-1.5">
            <Label className="text-xs">Created By</Label>
            <Input
              type="text"
              value={feature.properties.created_by}
              disabled
              className="h-9 text-xs"
            />
          </div>
        </div>
      </div>

      {/* Building Information */}
      <div>
        <h3 className="text-sm text-slate-700 mb-3">Building Information</h3>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label className="text-xs">Parcel ID</Label>
            <Input
              type="text"
              value={resolvedParcelId ?? ''}
              placeholder="Auto-filled from selected parcel"
              disabled
              className="h-9 text-xs bg-slate-50"
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">Building ID</Label>
            <Input
              type="text"
              value={buildingIdDisplay ?? ''}
              placeholder="Auto-generated after submission"
              disabled
              className="h-9 text-xs bg-slate-50"
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">Building Type</Label>
            <Select
              value={feature.properties.building_type}
              onValueChange={(value) => handleChange('building_type', value)}
            >
              <SelectTrigger className="h-9 text-xs">
                <SelectValue placeholder="Select type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="residential">Residential</SelectItem>
                <SelectItem value="commercial">Commercial</SelectItem>
                <SelectItem value="mixed">Mixed Use</SelectItem>
                <SelectItem value="industrial">Industrial</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">Building Area (m²)</Label>
            <Input
              type="text"
              value={
                Number.isFinite(buildingAreaValue)
                  ? buildingAreaValue.toLocaleString(undefined, { maximumFractionDigits: 0 })
                  : ''
              }
              readOnly
              className="h-9 text-xs bg-slate-50"
              placeholder="Auto-calculated from drawing"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs">House Number</Label>
              <Input
                type="text"
                value={feature.properties.building_house_number}
                onChange={(e) => handleChange('building_house_number', e.target.value)}
                className="h-9 text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Road Width (m)</Label>
              <Input
                type="text"
                value={feature.properties.road_width}
                onChange={(e) => handleChange('road_width', e.target.value)}
                className="h-9 text-xs"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">Building Name</Label>
            <Input
              type="text"
              value={feature.properties.building_name}
              onChange={(e) => handleChange('building_name', e.target.value)}
              className="h-9 text-xs"
              placeholder="Enter building name"
            />
          </div>
        </div>
      </div>

      <Separator />

      {/* Floor Details */}
      <div>
        <h3 className="text-sm text-slate-700 mb-3">Floor Details</h3>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label className="text-xs">Number of Properties</Label>
            <Input
              type="number"
              value={feature.properties.number_of_properties}
              onChange={(e) => handleChange('number_of_properties', parseInt(e.target.value) || 0)}
              className="h-9 text-xs"
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">Floors (excl. ground/cellar)</Label>
            <Input
              type="number"
              value={feature.properties.no_of_floors_excluding_ground_cellar}
              onChange={(e) => handleChange('no_of_floors_excluding_ground_cellar', parseInt(e.target.value) || 0)}
              className="h-9 text-xs"
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">Number of Cellars</Label>
            <Input
              type="number"
              value={feature.properties.no_of_cellars}
              onChange={(e) => handleChange('no_of_cellars', parseInt(e.target.value) || 0)}
              className="h-9 text-xs"
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">Forms Collected</Label>
            <Input
              type="number"
              value={feature.properties.no_of_form_collected}
              onChange={(e) => handleChange('no_of_form_collected', parseInt(e.target.value) || 0)}
              className="h-9 text-xs"
            />
          </div>
        </div>
      </div>

      {/* Amenities */}
      <div>
        <h3 className="text-sm text-slate-700 mb-3">Amenities & Features</h3>
        <div className="space-y-3">
          <div className="flex items-center justify-between p-2 bg-slate-50 rounded">
            <Label className="text-xs">Lift</Label>
            <Switch
              checked={feature.properties.lift}
              onCheckedChange={(checked) => handleChange('lift', checked)}
            />
          </div>

          {feature.properties.lift && (
            <div className="space-y-1.5 pl-4">
              <Label className="text-xs">Number of Lifts</Label>
              <Input
                type="number"
                value={feature.properties.count_of_lift}
                onChange={(e) => handleChange('count_of_lift', parseInt(e.target.value) || 0)}
                className="h-9 text-xs"
              />
            </div>
          )}

          <div className="flex items-center justify-between p-2 bg-slate-50 rounded">
            <Label className="text-xs">Parking Area</Label>
            <Switch
              checked={feature.properties.is_parking_area}
              onCheckedChange={(checked) => handleChange('is_parking_area', checked)}
            />
          </div>

          {feature.properties.is_parking_area && (
            <div className="pl-4 space-y-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Parking Area (m²)</Label>
                <Input
                  type="number"
                  value={feature.properties.parking_area}
                  onChange={(e) => handleChange('parking_area', parseFloat(e.target.value) || 0)}
                  className="h-9 text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Description</Label>
                <Textarea
                  value={feature.properties.parking_area_description}
                  onChange={(e) => handleChange('parking_area_description', e.target.value)}
                  className="text-xs min-h-[60px]"
                />
              </div>
            </div>
          )}

          <div className="flex items-center justify-between p-2 bg-slate-50 rounded">
            <Label className="text-xs">Fire Safety</Label>
            <Switch
              checked={feature.properties.fire_safety}
              onCheckedChange={(checked) => handleChange('fire_safety', checked)}
            />
          </div>

          {feature.properties.fire_safety && (
            <div className="space-y-1.5 pl-4">
              <Label className="text-xs">Fire Safety Facilities</Label>
              <Textarea
                value={feature.properties.facilities_of_fire_safety}
                onChange={(e) => handleChange('facilities_of_fire_safety', e.target.value)}
                className="text-xs min-h-[60px]"
              />
            </div>
          )}

          <div className="flex items-center justify-between p-2 bg-slate-50 rounded">
            <Label className="text-xs">Rain Water Harvesting</Label>
            <Switch
              checked={feature.properties.rain_water_harvesting}
              onCheckedChange={(checked) => handleChange('rain_water_harvesting', checked)}
            />
          </div>

          <div className="flex items-center justify-between p-2 bg-slate-50 rounded">
            <Label className="text-xs">Sewerage Connection</Label>
            <Switch
              checked={feature.properties.sewerage_connection}
              onCheckedChange={(checked) => handleChange('sewerage_connection', checked)}
            />
          </div>

          <div className="flex items-center justify-between p-2 bg-slate-50 rounded">
            <Label className="text-xs">Solar Panel</Label>
            <Switch
              checked={feature.properties.solar_panel}
              onCheckedChange={(checked) => handleChange('solar_panel', checked)}
            />
          </div>

          {feature.properties.solar_panel && (
            <div className="space-y-1.5 pl-4">
              <Label className="text-xs">Solar Panel Area (m²)</Label>
              <Input
                type="number"
                value={feature.properties.solar_panel_area}
                onChange={(e) => handleChange('solar_panel_area', parseFloat(e.target.value) || 0)}
                className="h-9 text-xs"
              />
            </div>
          )}
        </div>
      </div>

      {/* Additional Details */}
      <div>
        <h3 className="text-sm text-slate-700 mb-3">Additional Details</h3>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label className="text-xs">Plantation Area (m²)</Label>
            <Input
              type="number"
              value={feature.properties.plantation_area}
              onChange={(e) => handleChange('plantation_area', parseFloat(e.target.value) || 0)}
              className="h-9 text-xs"
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">Number of Pits</Label>
            <Input
              type="number"
              value={feature.properties.number_of_pits}
              onChange={(e) => handleChange('number_of_pits', parseInt(e.target.value) || 0)}
              className="h-9 text-xs"
            />
          </div>

          <div className="space-y-1.5 col-span-2">
            <Label className="text-xs">Property Status</Label>
            <Select
              value={feature.properties.property_status}
              onValueChange={(value) => handleChange('property_status', value)}
            >
              <SelectTrigger className="h-9 text-xs">
                <SelectValue placeholder="Select status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="occupied">Occupied</SelectItem>
                <SelectItem value="vacant">Vacant</SelectItem>
                <SelectItem value="under_construction">Under Construction</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {/* Building Permit */}
      <div>
        <h3 className="text-sm text-slate-700 mb-3">Building Permit</h3>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label className="text-xs">Permit Number</Label>
            <Input
              type="text"
              value={feature.properties.building_permission_number}
              onChange={(e) => handleChange('building_permission_number', e.target.value)}
              className="h-9 text-xs"
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">Permit Date</Label>
            <Input
              type="date"
              value={feature.properties.building_permission_date}
              onChange={(e) => handleChange('building_permission_date', e.target.value)}
              className="h-9 text-xs"
            />
          </div>

          <div className="space-y-2">
            <Label className="text-xs">Permit Certificate</Label>
            <input
              type="file"
              accept=".pdf,.doc,.docx,image/*"
              className="hidden"
              ref={permitCertificateInputRef}
              onChange={(e) => setPermitCertificateFile(e.target.files?.[0] ?? null)}
              disabled={readOnly}
            />
            <Button
              type="button"
              variant="outline"
              className="w-full h-20 flex flex-col gap-2"
              onClick={() => permitCertificateInputRef.current?.click()}
              disabled={readOnly}
            >
              <FileText className="w-5 h-5 text-slate-400" />
              <span className="text-xs text-slate-500">
                {permitCertificateFile ? permitCertificateFile.name : 'Upload Document'}
              </span>
            </Button>
          </div>
        </div>
      </div>

      {/* Photos */}
      <div>
        <h3 className="text-sm text-slate-700 mb-3">Photos</h3>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-2">
            <Label className="text-xs">Building Photo</Label>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              ref={buildingPhotoInputRef}
              onChange={(e) => setBuildingPhotoFile(e.target.files?.[0] ?? null)}
              disabled={readOnly}
            />
            <Button
              type="button"
              variant="outline"
              className="w-full h-20 flex flex-col gap-2"
              onClick={() => buildingPhotoInputRef.current?.click()}
              disabled={readOnly}
            >
              <Camera className="w-5 h-5 text-slate-400" />
              <span className="text-xs text-slate-500">
                {buildingPhotoFile ? buildingPhotoFile.name : 'Upload'}
              </span>
            </Button>
          </div>

          <div className="space-y-2">
            <Label className="text-xs">Permit Photo</Label>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              ref={permitPhotoInputRef}
              onChange={(e) => setPermitPhotoFile(e.target.files?.[0] ?? null)}
              disabled={readOnly}
            />
            <Button
              type="button"
              variant="outline"
              className="w-full h-20 flex flex-col gap-2"
              onClick={() => permitPhotoInputRef.current?.click()}
              disabled={readOnly}
            >
              <Camera className="w-5 h-5 text-slate-400" />
              <span className="text-xs text-slate-500">
                {permitPhotoFile ? permitPhotoFile.name : 'Upload'}
              </span>
            </Button>
          </div>
        </div>
      </div>

      {/* QA/QC */}
      <div className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
        <Label className="text-xs">Send to QA/QC</Label>
        <Switch
          checked={feature.properties.send_to_qaqc}
          onCheckedChange={(checked) => handleChange('send_to_qaqc', checked)}
        />
      </div>

      <div className="space-y-3">
        {apiError && (
          <div className="rounded-md border border-red-200 bg-red-50 p-3 text-xs text-red-700">
            {apiError}
          </div>
        )}

        {apiSuccess && !apiError && (
          <div className="rounded-md border border-green-200 bg-green-50 p-3 text-xs text-green-800">
            <p>Building submitted successfully.</p>
            {buildingIdentifier && (
              <p className="mt-1 font-semibold text-green-900">
                ID: {buildingIdentifier}
              </p>
            )}
          </div>
        )}

        {isSubmitting && (
          <div className="rounded-md border border-blue-200 bg-blue-50 p-3 text-xs text-blue-800">
            Submitting building...
          </div>
        )}
      </div>
    </div>
  );
});

BuildingForm.displayName = 'BuildingForm';

export default BuildingForm;
