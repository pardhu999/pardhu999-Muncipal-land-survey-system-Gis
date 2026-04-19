import React, { forwardRef, useCallback, useImperativeHandle, useRef, useState } from 'react';
import { Feature } from '../../types';
import { Input } from '../../ui/input';
import { Label } from '../../ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../ui/select';
import { Switch } from '../../ui/switch';
import { Textarea } from '../../ui/textarea';
import { Camera, Edit3, FileText, Home, ChevronDown, ChevronUp } from 'lucide-react';
import { Button } from '../../ui/button';
import { Badge } from '../../ui/badge';
import { Separator } from '../../ui/separator';
import {
  createBuilding,
  type BuildingCreatePayload,
  type BuildingResponse,
  uploadBuildingAttachments
} from '../../../api/config/Buildingapi';
import { formatPolygonGeometry, type PositionInput } from '../../../utils/geometry';
import { FORM, COMMON, FEATURE_PANEL, ERRORS, BUILDING_FORM, QAQC_ITEM_CARD, BUILDING_FORM_LABELS } from '../../../constants/strings';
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
  onEditPortion?: (portion: Feature) => void;
  onManagePortions?: () => void;
}

interface BuildingSubmitOptions {
  sendToQaqc?: boolean;
}

export type BuildingFormHandle = {
  submit: (options?: BuildingSubmitOptions) => Promise<boolean>;
};

const BuildingForm = forwardRef<BuildingFormHandle, BuildingFormProps>(
  ({
    feature,
    onUpdate,
    portions,
    parentParcel = null,
    readOnly = false,
    isEditModeActive = false,
    onEditPortion,
    onManagePortions,
  }, ref) => {
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [apiError, setApiError] = useState<string | null>(null);
    const [apiSuccess, setApiSuccess] = useState(false);
    const [buildingPhotoFile, setBuildingPhotoFile] = useState<File | null>(null);
    const [permitPhotoFile, setPermitPhotoFile] = useState<File | null>(null);
    const [permitCertificateFile, setPermitCertificateFile] = useState<File | null>(null);
    const [buildingTypeError, setBuildingTypeError] = useState<string | null>(null);
    const [assessmentCountError, setAssessmentCountError] = useState<string | null>(null);
    const [totalFloorsError, setTotalFloorsError] = useState<string | null>(null);
    const [totalPlinthAreaError, setTotalPlinthAreaError] = useState<string | null>(null);
    const [buildingPhotoError, setBuildingPhotoError] = useState<string | null>(null);
    const [isCollapsed, setIsCollapsed] = useState(true);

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

    const dedupeConsecutiveLatLng = useCallback(
      (coords: [number, number][]): [number, number][] => {
        if (!coords.length) return [];
        const result: [number, number][] = [];
        for (const [lat, lng] of coords) {
          const last = result[result.length - 1];
          if (!last || last[0] !== lat || last[1] !== lng) {
            result.push([lat, lng]);
          }
        }
        return result;
      },
      []
    );

    const buildBuildingPayload = useCallback(
      (parcelId: string, sendToQaqc: boolean): BuildingCreatePayload => {
        // Build GeoJSON polygon for building footprint from latLngGeometry, same as parcel
        let geometry: BuildingCreatePayload['geometry'];

        if (feature.latLngGeometry && feature.latLngGeometry.length >= 3) {
          const cleanedLatLng = dedupeConsecutiveLatLng(feature.latLngGeometry);
          if (cleanedLatLng.length >= 3) {
            // latLngGeometry is [lat, lng] from map; convert to [lng, lat] for GeoJSON
            const lngLatPositions: PositionInput[] = cleanedLatLng.map(
              ([latVal, lngVal]) => [lngVal, latVal]
            );
            geometry = formatPolygonGeometry(lngLatPositions);
          }
        }

        // Map current building form fields to backend payload shape
        return {
          pclId: parcelId,
          bldType: feature.properties.building_type || undefined,
          photoId: undefined,
          bldName: feature.properties.building_name || undefined,
          tassmNo: feature.properties.total_assessment_count
            ? String(feature.properties.total_assessment_count)
            : undefined,
          tflor: feature.properties.total_floors
            ? toNumber(feature.properties.total_floors)
            : undefined,
          totpAr: feature.properties.total_plinth_area
            ? toNumber(feature.properties.total_plinth_area)
            : undefined,
          liftF: feature.properties.lift_facility ? 'Y' : 'N',
          parkFac: feature.properties.parking_facility ? 'Y' : 'N',
          parkingAr: feature.properties.parking_area
            ? String(feature.properties.parking_area)
            : undefined,
          ffFac: feature.properties.fire_fighting_facility ? 'Y' : 'N',
          rwhs: feature.properties.rain_water_harvesting_system ? 'Y' : 'N',
          solar: feature.properties.solar_panels ? 'Y' : 'N',
          powBu: feature.properties.power_backup ? 'Y' : 'N',
          bldHgt: feature.properties.building_height || undefined,
          bldAge: feature.properties.building_age || undefined,
          latitude: feature.properties.latitude || undefined,
          longitude: feature.properties.longitude || undefined,
          distCode: feature.properties.dist_code || undefined,
          ulbCode: feature.properties.ulb_code || undefined,
          timeSt: feature.properties.time_st || new Date().toISOString(),
          gisId: feature.properties.gis_id || undefined,
          tpArGf: feature.properties.total_plinth_area_ground_floor
            ? toNumber(feature.properties.total_plinth_area_ground_floor)
            : undefined,
          tsRAr: feature.properties.total_residential_area
            ? toNumber(feature.properties.total_residential_area)
            : undefined,
          tsNrAr: feature.properties.total_non_residential_area
            ? toNumber(feature.properties.total_non_residential_area)
            : undefined,
          sewCon: feature.properties.sewerage_connection ? 'Y' : 'N',
          sewNo: feature.properties.sewerage_connection_number || undefined,
          geometry,
          tnrAr: feature.properties.total_self_occupied_residential_area
            ? toNumber(feature.properties.total_self_occupied_residential_area)
            : undefined,
          trar: feature.properties.total_self_occupied_non_residential_area
            ? toNumber(feature.properties.total_self_occupied_non_residential_area)
            : undefined,
        };
      },
      [feature, dedupeConsecutiveLatLng]
    );

    const handleSubmitToApi = useCallback(
      async (options?: BuildingSubmitOptions): Promise<boolean> => {
        const existingBuildingId =
          feature.properties.building_id || feature.properties.building_row_id || null;

        // Phase 1: create building in backend (no ID yet)
        const needsBuildingCreate = !existingBuildingId || feature.properties.is_new_local;

        // Field-level validation: required fields must be present before any API call.
        // This prevents posting partial building data.
        const buildingType = String(feature.properties.building_type ?? '').trim();
        const assessmentCount = String(feature.properties.total_assessment_count ?? '').trim();
        const totalFloors = String(feature.properties.total_floors ?? '').trim();
        const totalPlinthArea = String(feature.properties.total_plinth_area ?? '').trim();

        setBuildingTypeError(null);
        setAssessmentCountError(null);
        setTotalFloorsError(null);
        setTotalPlinthAreaError(null);
        setBuildingPhotoError(null);

        if (!buildingType) {
          setBuildingTypeError(BUILDING_FORM.BUILDING_TYPE_REQUIRED);
          return false;
        }
        if (!assessmentCount) {
          setAssessmentCountError(BUILDING_FORM.ASSESSMENT_COUNT_REQUIRED);
          return false;
        }
        if (!totalFloors) {
          setTotalFloorsError(BUILDING_FORM.TOTAL_FLOORS_REQUIRED);
          return false;
        }
        if (!totalPlinthArea) {
          setTotalPlinthAreaError(BUILDING_FORM.TOTAL_PLINTH_AREA_REQUIRED);
          return false;
        }
        if (!buildingPhotoFile) {
          setBuildingPhotoError(BUILDING_FORM.BUILDING_PHOTO_REQUIRED);
          return false;
        }

        if (needsBuildingCreate) {
          if (!feature.geometry || feature.geometry.length === 0) {
            setApiError(BUILDING_FORM.GEOMETRY_MISSING);
            setApiSuccess(false);
            return false;
          }

          if (!feature.latLngGeometry || feature.latLngGeometry.length === 0) {
            setApiError(BUILDING_FORM.COORDINATES_INVALID);
            setApiSuccess(false);
            return false;
          }

          const parcelId = determineParcelId();
          if (!parcelId) {
            setApiError(BUILDING_FORM.PARENT_PARCEL_MISSING);
            setApiSuccess(false);
            return false;
          }

          setIsSubmitting(true);
          setApiError(null);
          setApiSuccess(false);

          try {
            const shouldOverrideQaqc = typeof options?.sendToQaqc !== 'undefined';
            const sendToQaqc = shouldOverrideQaqc
              ? Boolean(options?.sendToQaqc)
              : Boolean(feature.properties.send_to_qaqc);

            const payload = buildBuildingPayload(parcelId, sendToQaqc);
            const response: BuildingResponse = await createBuilding(payload);
            const finalBuildingId = response.bldId;

            const updatedFeature: Feature = {
              ...feature,
              properties: {
                ...feature.properties,
                parcel_id: parcelId,
                building_id: finalBuildingId,
                building_row_id: finalBuildingId,
                send_to_qaqc: sendToQaqc,
                updated_at: new Date().toISOString(),
                is_new_local: false
              }
            };
            onUpdate(updatedFeature);
            window.dispatchEvent(new CustomEvent('dashboardRefresh'));
            setApiSuccess(true);
            return true;
          } catch (error) {
            setApiError(error instanceof Error ? error.message : BUILDING_FORM.FAILED_TO_SUBMIT);
            setApiSuccess(false);
            return false;
          } finally {
            setIsSubmitting(false);
          }
        }

        // Phase 2: building already exists, upload attachments if any
        const finalBuildingId = existingBuildingId;
        if (!finalBuildingId) {
          setApiError(BUILDING_FORM.BUILDING_ID_MISSING);
          setApiSuccess(false);
          return false;
        }

        if (buildingPhotoFile || permitPhotoFile || permitCertificateFile) {
          if (!buildingPhotoFile) {
            setApiError(BUILDING_FORM.SELECT_PHOTO_FIRST);
            setApiSuccess(false);
            return false;
          }

          setIsSubmitting(true);
          setApiError(null);
          setApiSuccess(false);

          try {
            await uploadBuildingAttachments(
              finalBuildingId,
              buildingPhotoFile,
              permitPhotoFile,
              permitCertificateFile
            );

            setBuildingPhotoFile(null);
            setPermitPhotoFile(null);
            setPermitCertificateFile(null);
            resetAttachmentInputs();
            setApiSuccess(true);
            return true;
          } catch (error) {
            setApiError(
              error instanceof Error
                ? error.message
                : BUILDING_FORM.FAILED_TO_UPLOAD_ATTACHMENTS
            );
            setApiSuccess(false);
            return false;
          } finally {
            setIsSubmitting(false);
          }
        }

        setApiError(BUILDING_FORM.NO_NEW_ATTACHMENTS);
        setApiSuccess(false);
        return false;
      },
      [
        feature,
        determineParcelId,
        buildBuildingPayload,
        buildingPhotoFile,
        permitPhotoFile,
        permitCertificateFile,
        onUpdate,
        resetAttachmentInputs
      ]
    );

    useImperativeHandle(
      ref,
      () => ({
        submit: handleSubmitToApi
      }),
      [handleSubmitToApi]
    );

    const resolvedParcelId = determineParcelId();
    const rawBuildingIdentifier =
      feature.properties.building_id || feature.properties.building_row_id || '';
    const buildingIdentifier =
      rawBuildingIdentifier && rawBuildingIdentifier.toString().startsWith('parcel-id')
        ? ''
        : rawBuildingIdentifier;
    const buildingAreaValue = resolveBuildingArea();
    const containerStyle = readOnly
      ? { pointerEvents: 'none' as const, opacity: 0.6 }
      : undefined;

    return (
      <div className="space-y-4" style={containerStyle}>
        {readOnly && (
          <div className="mb-4 p-2 bg-amber-50 border border-amber-200 rounded-lg text-center">
            <p className="text-xs text-amber-800">{FEATURE_PANEL.READ_ONLY_MODE}</p>
          </div>
        )}
        {/* Portions Summary */}
        <div className="bg-linear-to-r from-purple-50 to-indigo-50 border border-purple-200 rounded-lg p-4">
          <div className="flex items-center gap-2 mb-3">
            <div className="p-1.5 bg-purple-100 rounded-lg">
              <Home className="w-4 h-4 text-purple-600" />
            </div>
            <div className="flex-1">
              <span className="text-sm text-purple-900 font-medium">{FEATURE_PANEL.PROPERTY_UNITS}</span>
              <p className="text-xs text-purple-600">{FEATURE_PANEL.DATA_ONLY_RECORDS}</p>
            </div>
            <Badge variant="secondary" className="bg-purple-200 text-purple-900">{portions.length}</Badge>
            <Badge variant="secondary" className="bg-purple-200 text-purple-900">{portions.length}</Badge>

          </div>

          {portions.length > 0 ? (
            <div className="space-y-1.5">
              {portions.slice(0, 3).map(portion => (
                <div key={portion.id} className="text-xs bg-white rounded p-2 border border-purple-100">
                  <div className="flex justify-between items-center gap-2">
                    <div>
                      <span className="text-purple-900 font-medium block">
                        {portion.properties.owner_name || FEATURE_PANEL.UNNAMED}
                      </span>
                      <span className="text-purple-600">
                        {portion.properties.door_no || QAQC_ITEM_CARD.N_A}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-purple-500 text-xs">
                        {FEATURE_PANEL.FLOOR} {portion.properties.floor_number || QAQC_ITEM_CARD.N_A}
                      </span>
                      {onEditPortion && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6 text-purple-600 hover:text-purple-900"
                          onClick={() => onEditPortion(portion)}
                          disabled={readOnly}
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
              {portions.length > 3 && (
                <div className="text-xs text-purple-600 text-center py-1">
                  +{portions.length - 3} {FEATURE_PANEL.MORE_PORTIONS}
                </div>
              )}
            </div>
          ) : (
            <div className="text-xs text-purple-600 text-center py-2 bg-white rounded border border-purple-100">
              {FEATURE_PANEL.NO_PORTIONS_YET}
            </div>
          )}
        </div>

        {/* Building Information */}
        <div>
          <h3 className="text-sm text-slate-700 mb-3">{FORM.BUILDING_INFORMATION}</h3>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label className="text-xs">{FORM.PARCEL_ID}</Label>
              <Input
                type="text"
                value={resolvedParcelId ?? ''}
                placeholder={FORM.PARCEL_ID_PLACEHOLDER}
                disabled
                className="h-9 text-xs bg-slate-50"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">{FORM.BUILDING_ID}</Label>
              <Input
                type="text"
                value={buildingIdentifier ?? ''}
                placeholder={FORM.BUILDING_ID_PLACEHOLDER}
                disabled
                className="h-9 text-xs bg-slate-50"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">
                {FORM.BUILDING_TYPE} <span className="text-red-600">*</span>
              </Label>
              <Select
                value={feature.properties.building_type}
                onValueChange={(value) => {
                  handleChange('building_type', value);
                  if (buildingTypeError && value.trim()) setBuildingTypeError(null);
                }}
              >
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue placeholder={COMMON.SELECT} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Residential">{FORM.RESIDENTIAL}</SelectItem>
                  <SelectItem value="Non-Residential">{FORM.NON_RESIDENTIAL}</SelectItem>
                  <SelectItem value="MIXED">{FORM.MIXED}</SelectItem>
                  <SelectItem value="Apartment/Group Housing">{FORM.APARTMENT_GROUP_HOUSING}</SelectItem>
                  <SelectItem value="Religious">{FORM.RELIGIOUS}</SelectItem>
                  <SelectItem value="State or Central Govt property">{FORM.STATE_CENTRAL_GOVT}</SelectItem>
                  <SelectItem value="Under construction">{FORM.UNDER_CONSTRUCTION}</SelectItem>
                </SelectContent>
              </Select>
              {buildingTypeError && (
                <p className="text-red-600 text-xs font-medium -mt-1">{buildingTypeError}</p>
              )}
            </div>

           

           

            <div className="space-y-1.5">
              <Label className="text-xs">{FORM.BUILDING_NAME}</Label>
              <Input
                type="text"
                value={feature.properties.building_name}
                onChange={(e) => handleChange('building_name', e.target.value)}
                className="h-9 text-xs"
                placeholder={FORM.BUILDING_NAME_PLACEHOLDER}
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">
                {FORM.TOTAL_ASSESSMENT_COUNT} <span className="text-red-600">*</span>
              </Label>
              <Input
                type="text"
                value={feature.properties.total_assessment_count || ''}
                onChange={(e) => {
                  handleChange('total_assessment_count', e.target.value);
                  if (assessmentCountError && e.target.value.trim()) setAssessmentCountError(null);
                }}
                className="h-9 text-xs"
              />
              {assessmentCountError && (
                <p className="text-red-600 text-xs font-medium -mt-1">{assessmentCountError}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">
                {FORM.TOTAL_FLOORS} <span className="text-red-600">*</span>
              </Label>
              <Input
                type="text"
                value={feature.properties.total_floors || ''}
                onChange={(e) => {
                  handleChange('total_floors', e.target.value);
                  if (totalFloorsError && e.target.value.trim()) setTotalFloorsError(null);
                }}
                className="h-9 text-xs"
                placeholder={FORM.TOTAL_FLOORS_PLACEHOLDER}
              />
              {totalFloorsError && (
                <p className="text-red-600 text-xs font-medium -mt-1">{totalFloorsError}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">{FORM.BUILDING_HEIGHT}</Label>
              <Input
                type="text"
                value={feature.properties.building_height || ''}
                onChange={(e) => handleChange('building_height', e.target.value)}
                className="h-9 text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">{FORM.BUILDING_AGE}</Label>
              <Select
                value={feature.properties.building_age}
                onValueChange={(value) => handleChange('building_age', value)}
              >
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue placeholder={COMMON.SELECT} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">{FORM.AGE_MORE_THAN_30}</SelectItem>
                  <SelectItem value="2">{FORM.AGE_15_TO_30}</SelectItem>
                  <SelectItem value="3">{FORM.AGE_5_TO_15}</SelectItem>
                  <SelectItem value="4">{FORM.AGE_LESS_THAN_5}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">{FORM.LATITUDE}</Label>
              <Input
                type="text"
                value={feature.properties.latitude || ''}
                onChange={(e) => handleChange('latitude', e.target.value)}
                className="h-9 text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">{FORM.LONGITUDE}</Label>
              <Input
                type="text"
                value={feature.properties.longitude || ''}
                onChange={(e) => handleChange('longitude', e.target.value)}
                className="h-9 text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">{FORM.TIME_STAMP}</Label>
              <Input
                type="date"
                value={feature.properties.time_st || ''}
                onChange={(e) => handleChange('time_st', e.target.value)}
                className="h-9 text-xs"
              />
            </div>
          </div>
        </div>

        <Separator />

        {/* Area Details */}
        <div>
          <h3 className="text-sm text-slate-700 mb-3">{FORM.AREA_DETAILS}</h3>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label className="text-xs">
                {FORM.TOTAL_PLINTH_AREA} <span className="text-red-600">*</span>
              </Label>
              <Input
                type="number"
                value={feature.properties.total_plinth_area || ''}
                onChange={(e) => {
                  handleChange('total_plinth_area', parseFloat(e.target.value) || 0);
                  if (totalPlinthAreaError && e.target.value.toString().trim()) setTotalPlinthAreaError(null);
                }}
                className="h-9 text-xs"
              />
              {totalPlinthAreaError && (
                <p className="text-red-600 text-xs font-medium -mt-1">{totalPlinthAreaError}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">{FORM.TOTAL_RESIDENTIAL_AREA}</Label>
              <Input
                type="number"
                value={feature.properties.total_residential_area || ''}
                onChange={(e) => handleChange('total_residential_area', parseFloat(e.target.value) || 0)}
                className="h-9 text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">{FORM.TOTAL_NON_RESIDENTIAL_AREA}</Label>
              <Input
                type="number"
                value={feature.properties.total_non_residential_area || ''}
                onChange={(e) => handleChange('total_non_residential_area', parseFloat(e.target.value) || 0)}
                className="h-9 text-xs"
              />
            </div>

            <div className="border rounded-lg p-3 bg-slate-50">
              <button
                type="button"
                onClick={() => setIsCollapsed(!isCollapsed)}
                className="flex items-center justify-between w-full text-left mb-2"
                disabled={readOnly}
              >
                <Label className="text-xs font-semibold cursor-pointer">{FORM.ADDITIONAL_FIELDS}</Label>
                {isCollapsed ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
              </button>
              
              {!isCollapsed && (
                <div className="space-y-3 mt-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs">{BUILDING_FORM_LABELS.TOTAL_PLINTH_AREA_GROUND_FLOOR}</Label>
                    <Input
                      type="number"
                      value={feature.properties.total_plinth_area_ground_floor || ''}
                      onChange={(e) => handleChange('total_plinth_area_ground_floor', parseFloat(e.target.value) || 0)}
                      className="h-9 text-xs"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs">{BUILDING_FORM_LABELS.TOTAL_PLINTH_AREA_GROUND_FLOOR}</Label>
                    <Input
                      type="number"
                      value={feature.properties.total_plinth_area_ground_floor || ''}
                      onChange={(e) => handleChange('total_plinth_area_ground_floor', parseFloat(e.target.value) || 0)}
                      className="h-9 text-xs"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs">{BUILDING_FORM_LABELS.TOTAL_SELF_RES_AREA}</Label>
                    <Input
                      type="number"
                      value={feature.properties.total_self_occupied_residential_area || ''}
                      onChange={(e) => handleChange('total_self_occupied_residential_area', parseFloat(e.target.value) || 0)}
                      className="h-9 text-xs"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs">{BUILDING_FORM_LABELS.TOTAL_SELF_NON_RES_AREA}</Label>
                    <Input
                      type="number"
                      value={feature.properties.total_self_occupied_non_residential_area || ''}
                      onChange={(e) => handleChange('total_self_occupied_non_residential_area', parseFloat(e.target.value) || 0)}
                      className="h-9 text-xs"
                    />
                  </div>

                  <div className="flex items-center justify-between p-2 bg-white rounded">
                    <Label className="text-xs">{BUILDING_FORM_LABELS.SEWERAGE_CONNECTION}</Label>
                    <Switch
                      checked={feature.properties.sewerage_connection}
                      onCheckedChange={(checked) => handleChange('sewerage_connection', checked)}
                    />
                  </div>

                  {feature.properties.sewerage_connection && (
                    <div className="space-y-1.5">
                      <Label className="text-xs">{BUILDING_FORM_LABELS.SEWERAGE_CONNECTION_NUMBER}</Label>
                      <Input
                        type="text"
                        value={feature.properties.sewerage_connection_number || ''}
                        onChange={(e) => handleChange('sewerage_connection_number', e.target.value)}
                        className="h-9 text-xs"
                      />
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        <Separator />

        {/* Amenities */}
        <div>
          <h3 className="text-sm text-slate-700 mb-3">{BUILDING_FORM_LABELS.AMENITIES_FEATURES}</h3>
          <div className="space-y-3">
            <div className="flex items-center justify-between p-2 bg-slate-50 rounded">
              <Label className="text-xs">{BUILDING_FORM_LABELS.LIFT_FACILITY}</Label>
              <Switch
                checked={feature.properties.lift_facility}
                onCheckedChange={(checked) => handleChange('lift_facility', checked)}
              />
            </div>

            <div className="flex items-center justify-between p-2 bg-slate-50 rounded">
              <Label className="text-xs">{BUILDING_FORM_LABELS.PARKING_FACILITY}</Label>
              <Switch
                checked={feature.properties.parking_facility}
                onCheckedChange={(checked) => handleChange('parking_facility', checked)}
              />
            </div>

            {feature.properties.parking_facility && (
              <div className="space-y-1.5 pl-4">
                <Label className="text-xs">{BUILDING_FORM_LABELS.PARKING_AREA}</Label>
                <Input
                  type="text"
                  value={feature.properties.parking_area || ''}
                  onChange={(e) => handleChange('parking_area', e.target.value)}
                  className="h-9 text-xs"
                />
              </div>
            )}

            <div className="flex items-center justify-between p-2 bg-slate-50 rounded">
              <Label className="text-xs">{BUILDING_FORM_LABELS.FIRE_FIGHTING_FACILITY}</Label>
              <Switch
                checked={feature.properties.fire_fighting_facility}
                onCheckedChange={(checked) => handleChange('fire_fighting_facility', checked)}
              />
            </div>

            <div className="flex items-center justify-between p-2 bg-slate-50 rounded">
              <Label className="text-xs">{BUILDING_FORM_LABELS.RAIN_WATER_HARVESTING}</Label>
              <Switch
                checked={feature.properties.rain_water_harvesting_system}
                onCheckedChange={(checked) => handleChange('rain_water_harvesting_system', checked)}
              />
            </div>

            <div className="flex items-center justify-between p-2 bg-slate-50 rounded">
              <Label className="text-xs">{BUILDING_FORM_LABELS.SOLAR_PANELS}</Label>
              <Switch
                checked={feature.properties.solar_panels}
                onCheckedChange={(checked) => handleChange('solar_panels', checked)}
              />
            </div>

            <div className="flex items-center justify-between p-2 bg-slate-50 rounded">
              <Label className="text-xs">{BUILDING_FORM_LABELS.POWER_BACKUP}</Label>
              <Switch
                checked={feature.properties.power_backup}
                onCheckedChange={(checked) => handleChange('power_backup', checked)}
              />
            </div>
          </div>
        </div>

        {/* Photos */}
        {buildingIdentifier && (
          <div>
            <h3 className="text-sm text-slate-700 mb-3">{COMMON.UPLOAD}</h3>
            <div className="space-y-2">
              <Label className="text-xs">
                {BUILDING_FORM_LABELS.BUILDING_PHOTO} <span className="text-red-600">*</span>
              </Label>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                ref={buildingPhotoInputRef}
                onChange={(e) => {
                  setBuildingPhotoFile(e.target.files?.[0] ?? null);
                  if (buildingPhotoError && (e.target.files?.[0] ?? null)) setBuildingPhotoError(null);
                }}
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
                  {buildingPhotoFile?.name || FORM.UPLOAD_PHOTO}
                </span>
              </Button>
              {buildingPhotoError && (
                <p className="text-red-600 text-xs font-medium" role="alert">
                  {buildingPhotoError}
                </p>
              )}
            </div>
          </div>
        )}

        <div className="space-y-3">
          {apiError && (
            <div className="rounded-md border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              {apiError}
            </div>
          )}

          

          {isSubmitting && (
            <div className="rounded-md border border-blue-200 bg-blue-50 p-3 text-xs text-blue-800">
              {BUILDING_FORM.SUBMITTING}
            </div>
          )}
        </div>
      </div>
    );
  });

BuildingForm.displayName = 'BuildingForm';

export default BuildingForm;
