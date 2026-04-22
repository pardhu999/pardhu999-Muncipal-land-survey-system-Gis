import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState
} from 'react';
import { Feature } from '../../types';
import { Input } from '../../ui/input';
import { Label } from '../../ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../ui/select';
import { Switch } from '../../ui/switch';
import { Camera, ChevronDown, ChevronUp } from 'lucide-react';
import { Button } from '../../ui/button';
import {
  createParcel,
  ParcelPayload,
  ParcelGeometry,
  uploadParcelAttachments
} from '../../../api/config/parcelapi';
import { formatPolygonGeometry, type PositionInput } from '../../../utils/geometry';
import { FORM, COMMON, FEATURE_PANEL, ERRORS, PARCEL_FORM } from '../../../constants/strings';
interface ParcelFormProps {
  feature: Feature;
  onUpdate: (feature: Feature) => void;
  readOnly?: boolean;
  isEditModeActive?: boolean;
}

interface ParcelSubmitOptions {
  sendToQaqc?: boolean;
}

export type ParcelFormHandle = {
  submit: (options?: ParcelSubmitOptions) => Promise<boolean>;
};

function getCentroidFromLatLng(latLngs: [number, number][] | undefined): { lat: string; lng: string } | null {
  if (!latLngs?.length) return null;
  const sumLat = latLngs.reduce((s, [lat]) => s + lat, 0);
  const sumLng = latLngs.reduce((s, [, lng]) => s + lng, 0);
  return {
    lat: Number((sumLat / latLngs.length).toFixed(8)).toString(),
    lng: Number((sumLng / latLngs.length).toFixed(8)).toString()
  };
}

const ParcelForm = forwardRef<ParcelFormHandle, ParcelFormProps>(
  ({ feature, onUpdate, readOnly = false }, ref) => {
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
    const t = (keys: string[], fallback: string) => {
      for (const key of keys) {
        const value = storedUiLabels[key];
        if (value && value.trim()) return value;
      }
      return fallback;
    };
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [apiError, setApiError] = useState<string | null>(null);
    const [apiSuccess, setApiSuccess] = useState(false);
    const [createdParcelId, setCreatedParcelId] = useState<string | null>(feature.properties.parcel_id || null);
    const [plotPictureFile, setPlotPictureFile] = useState<File | null>(null);
    const [landTypeError, setLandTypeError] = useState<string | null>(null);
    const [wardIdError, setWardIdError] = useState<string | null>(null);
    const [governmentTypeError, setGovernmentTypeError] = useState<string | null>(null);
    const [photoError, setPhotoError] = useState<string | null>(null);
    const [isCollapsed, setIsCollapsed] = useState(true);

    const plotPictureInputRef = useRef<HTMLInputElement | null>(null);

    useEffect(() => {
      setCreatedParcelId(feature.properties.parcel_id || null);
    }, [feature.id, feature.properties.parcel_id]);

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

    const centroidFromGeometry = getCentroidFromLatLng(feature.latLngGeometry);

    const buildParcelPayload = useCallback((): ParcelPayload => {
      const lat = feature.properties.latitude || centroidFromGeometry?.lat;
      const lng = feature.properties.longitude || centroidFromGeometry?.lng;
      const latLngs = feature.latLngGeometry;
      let geometry: ParcelGeometry | undefined;
      if (latLngs && latLngs.length >= 3) {
        const lngLatPositions: PositionInput[] = latLngs.map(([latVal, lngVal]) => [lngVal, latVal]);
        geometry = formatPolygonGeometry(lngLatPositions);
      }
      return {
        locality: feature.properties.locality || undefined,
        revWard: feature.properties.ward_id || undefined,
        zoneNo: feature.properties.zone_no ? Number(feature.properties.zone_no) : undefined,
        landType: feature.properties.land_type || undefined,
        photoId: feature.properties.photo_id || undefined,
        tpltAr: feature.properties.total_plot_area ? Number(feature.properties.total_plot_area) : (feature.area ? Number(feature.area.toFixed(2)) : undefined),
        rdName: feature.properties.road_name || undefined,
        pinCode: feature.properties.pin_code || undefined,
        govtType: feature.properties.government_type || undefined,
        deptName: feature.properties.department_name || undefined,
        landmark: feature.properties.landmark || undefined,
        latitude: lat || undefined,
        longitude: lng || undefined,
        geometry,
        ulbCode: feature.properties.ulb_code || undefined,
        timeSt: feature.properties.time_st || new Date().toISOString(),
        landStype: feature.properties.land_stype || undefined,
        gisId: feature.properties.gis_id || undefined,
        prpUsg: feature.properties.property_usage || undefined,
        surveyNo: feature.properties.survey_number || undefined,
        eleWard: feature.properties.election_ward_no ? Number(feature.properties.election_ward_no) : undefined,
        oldHNo: feature.properties.existing_house_number || undefined,
        newHNo: feature.properties.new_house_number || undefined,
        plotNo: feature.properties.plot_no || undefined,
        unauth: feature.properties.unauthorised || undefined,
        othDep: feature.properties.other_department_name || undefined
      };
    }, [feature, centroidFromGeometry?.lat, centroidFromGeometry?.lng]);

    const resetAttachmentInputs = useCallback(() => {
      if (plotPictureInputRef.current) {
        plotPictureInputRef.current.value = '';
      }
    }, []);

    const handleSubmitToApi = useCallback(
      async (options?: ParcelSubmitOptions): Promise<boolean> => {
        const existingParcelId = feature.properties.parcel_id || createdParcelId;

        // Clear field-level errors on every submit attempt.
        setLandTypeError(null);
        setWardIdError(null);
        setGovernmentTypeError(null);
        setPhotoError(null);

        const wardId = String(feature.properties.ward_id ?? '').trim();
        const landType = String(feature.properties.land_type ?? '').trim();
        const governmentType = String(feature.properties.government_type ?? '').trim();

        // Phase 1: create parcel in backend (no ID yet)
        if (!existingParcelId) {
          if (!wardId) {
            setWardIdError(`${FORM.WARD_ID} ${FORM.REQUIRED_FIELD}`);
            return false;
          }
          if (!landType) {
            setLandTypeError(`${FORM.LAND_TYPE} ${FORM.REQUIRED_FIELD}`);
            return false;
          }
          if (!governmentType) {
            setGovernmentTypeError(`${FORM.GOVERNMENT_TYPE} ${FORM.REQUIRED_FIELD}`);
            return false;
          }

          if (!feature.geometry || feature.geometry.length === 0) {
            setApiError(PARCEL_FORM.GEOMETRY_MISSING);
            return false;
          }

          setIsSubmitting(true);
          setApiError(null);
          setApiSuccess(false);

          try {
            const payload = buildParcelPayload();
            const response = await createParcel(payload);

            const shouldOverrideQaqc = typeof options?.sendToQaqc !== 'undefined';

            const updatedFeature: Feature = {
              ...feature,
              properties: {
                ...feature.properties,
                parcel_id: response.pclId,
                parcel_row_id: response.pclId,
                send_to_qaqc: shouldOverrideQaqc
                  ? options?.sendToQaqc ?? false
                  : feature.properties.send_to_qaqc,
                updated_at: new Date().toISOString(),
                is_new_local: false
              }
            };
            onUpdate(updatedFeature);
            setCreatedParcelId(response.pclId);
            window.dispatchEvent(new CustomEvent('dashboardRefresh'));

            // Do not upload attachments in the first phase.
            setApiSuccess(true);
            return true;
          } catch (error) {
            setApiError(error instanceof Error ? error.message : ERRORS.FAILED_TO_SUBMIT);
            return false;
          } finally {
            setIsSubmitting(false);
          }
        }

        // Phase 2: parcel already exists, handle attachment upload if any
        if (!plotPictureFile) {
          setPhotoError(FORM.PHOTO_REQUIRED);
          return false;
        }
        if (plotPictureFile) {
          setIsSubmitting(true);
          setApiError(null);
          setApiSuccess(false);

          try {
            await uploadParcelAttachments(existingParcelId, plotPictureFile);

            setPlotPictureFile(null);
            resetAttachmentInputs();
            setApiSuccess(true);
            return true;
          } catch (error) {
            setApiError(error instanceof Error ? error.message : PARCEL_FORM.FAILED_TO_UPLOAD_ATTACHMENTS);
            return false;
          } finally {
            setIsSubmitting(false);
          }
        }

        // Nothing to do.
        return false;
      },
      [feature, onUpdate, createdParcelId, plotPictureFile, buildParcelPayload, resetAttachmentInputs]
    );

    useImperativeHandle(
      ref,
      () => ({
        submit: handleSubmitToApi
      }),
      [handleSubmitToApi]
    );

    const parcelIdentifier =
      feature.properties.parcel_id ||
      createdParcelId ||
      feature.properties.parcel_row_id ||
      '';

    const handlePlotPictureSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0] ?? null;
      setPlotPictureFile(file);
      setPhotoError(null);
    };

    return (
      <div className="space-y-4" style={{ pointerEvents: readOnly ? 'none' : 'auto', opacity: readOnly ? 0.6 : 1 }}>
        {readOnly && (
          <div className="mb-4 p-2 bg-amber-50 border border-amber-200 rounded-lg text-center">
            <p className="text-xs text-amber-800">{FEATURE_PANEL.READ_ONLY_MODE}</p>
          </div>
        )}
        

        {/* Parcel Information */}
        <div>
          <h3 className="text-sm text-slate-700 mb-3">{t(['FORM_PARCEL_ID'], FORM.PARCEL_ID)}</h3>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label className="text-xs">{t(['FORM_PARCEL_ID'], FORM.PARCEL_ID)}</Label>
              <Input
                type="text"
                value={feature.properties.parcel_id || createdParcelId || ''}
                placeholder={createdParcelId ? '' : t(['FORM_PARCEL_ID_PLACEHOLDER'], FORM.PARCEL_ID_PLACEHOLDER)}
                disabled
                className="h-9 text-xs bg-slate-50"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">{t(['FORM_LOCALITY'], FORM.LOCALITY)}</Label>
              <Input
                type="text"
                value={feature.properties.locality || ''}
                onChange={(e) => handleChange('locality', e.target.value)}
                disabled={readOnly}
                className="h-9 text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">
                {t(['PARCEL_FORM_WARD_ID_LABEL', 'FORM_WARD_ID'], PARCEL_FORM.WARD_ID_LABEL)} <span className="text-red-600">*</span>
              </Label>
              <Input
                type="text"
                value={feature.properties.ward_id || ''}
                onChange={(e) => {
                  handleChange('ward_id', e.target.value);
                  if (wardIdError && e.target.value.trim()) setWardIdError(null);
                }}
                disabled={readOnly}
                className="h-9 text-xs"
              />
              {wardIdError && (
                <p className="text-red-600 text-xs font-medium -mt-1">{wardIdError}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">{t(['PARCEL_FORM_ZONE_NO_LABEL', 'FORM_ZONE_NO'], PARCEL_FORM.ZONE_NO_LABEL)}</Label>
              <Input
                type="text"
                value={feature.properties.zone_no || ''}
                onChange={(e) => handleChange('zone_no', e.target.value)}
                disabled={readOnly}
                className="h-9 text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">
                {t(['PARCEL_FORM_LAND_TYPE_LABEL', 'FORM_LAND_TYPE'], PARCEL_FORM.LAND_TYPE_LABEL)} <span className="text-red-600">*</span>
              </Label>
              <Input
                type="text"
                value={feature.properties.land_type || ''}
                onChange={(e) => {
                  handleChange('land_type', e.target.value);
                  if (landTypeError && e.target.value.trim()) setLandTypeError(null);
                }}
                disabled={readOnly}
                className="h-9 text-xs"
              />
              {landTypeError && (
                <p className="text-red-600 text-xs font-medium -mt-1">{landTypeError}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">{t(['PARCEL_FORM_TOTAL_PLOT_AREA_LABEL', 'FORM_TOTAL_PLOT_AREA'], PARCEL_FORM.TOTAL_PLOT_AREA_LABEL)}</Label>
              <Input
                type="number"
                value={feature.properties.total_plot_area || feature.area?.toFixed(2) || '0'}
                onChange={(e) => handleChange('total_plot_area', e.target.value)}
                disabled={readOnly}
                className="h-9 text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">{t(['PARCEL_FORM_ROAD_NAME_LABEL', 'FORM_ROAD_NAME'], PARCEL_FORM.ROAD_NAME_LABEL)}</Label>
              <Input
                type="text"
                value={feature.properties.road_name || ''}
                onChange={(e) => handleChange('road_name', e.target.value)}
                disabled={readOnly}
                className="h-9 text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">{t(['PARCEL_FORM_PIN_CODE_LABEL', 'FORM_PIN_CODE'], PARCEL_FORM.PIN_CODE_LABEL)}</Label>
              <Input
                type="text"
                value={feature.properties.pin_code || ''}
                onChange={(e) => handleChange('pin_code', e.target.value)}
                disabled={readOnly}
                className="h-9 text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">
                {t(['PARCEL_FORM_GOVERNMENT_TYPE_LABEL', 'FORM_GOVERNMENT_TYPE'], PARCEL_FORM.GOVERNMENT_TYPE_LABEL)} <span className="text-red-600">*</span>
              </Label>
              <Input
                type="text"
                value={feature.properties.government_type || ''}
                onChange={(e) => {
                  handleChange('government_type', e.target.value);
                  if (governmentTypeError && e.target.value.trim()) setGovernmentTypeError(null);
                }}
                disabled={readOnly}
                className="h-9 text-xs"
              />
              {governmentTypeError && (
                <p className="text-red-600 text-xs font-medium -mt-1">{governmentTypeError}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">{t(['PARCEL_FORM_DEPARTMENT_NAME_LABEL', 'FORM_DEPARTMENT_NAME'], PARCEL_FORM.DEPARTMENT_NAME_LABEL)}</Label>
              <Input
                type="text"
                value={feature.properties.department_name || ''}
                onChange={(e) => handleChange('department_name', e.target.value)}
                disabled={readOnly}
                className="h-9 text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">{t(['PARCEL_FORM_LANDMARK_LABEL', 'FORM_LANDMARK'], PARCEL_FORM.LANDMARK_LABEL)}</Label>
              <Input
                type="text"
                value={feature.properties.landmark || ''}
                onChange={(e) => handleChange('landmark', e.target.value)}
                disabled={readOnly}
                className="h-9 text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">{t(['PARCEL_FORM_LATITUDE_LABEL', 'FORM_LATITUDE'], PARCEL_FORM.LATITUDE_LABEL)}</Label>
              <Input
                type="text"
                value={feature.properties.latitude || centroidFromGeometry?.lat || ''}
                onChange={(e) => handleChange('latitude', e.target.value)}
                disabled={readOnly}
                className="h-9 text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">{t(['PARCEL_FORM_LONGITUDE_LABEL', 'FORM_LONGITUDE'], PARCEL_FORM.LONGITUDE_LABEL)}</Label>
              <Input
                type="text"
                value={feature.properties.longitude || centroidFromGeometry?.lng || ''}
                onChange={(e) => handleChange('longitude', e.target.value)}
                disabled={readOnly}
                className="h-9 text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">{t(['PARCEL_FORM_TIME_STAMP_LABEL', 'FORM_TIME_STAMP'], PARCEL_FORM.TIME_STAMP_LABEL)}</Label>
              <Input
                type="text"
                value={feature.properties.time_st || ''}
                onChange={(e) => handleChange('time_st', e.target.value)}
                disabled={readOnly}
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
                <Label className="text-xs font-semibold cursor-pointer">{t(['FORM_ADDITIONAL_FIELDS'], FORM.ADDITIONAL_FIELDS)}</Label>
                {isCollapsed ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
              </button>
              
              {!isCollapsed && (
                <div className="space-y-3 mt-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs">{t(['PARCEL_FORM_PROPERTY_USAGE_LABEL', 'FORM_PROPERTY_USAGE'], PARCEL_FORM.PROPERTY_USAGE_LABEL)}</Label>
                    <Input
                      type="text"
                      value={feature.properties.property_usage || ''}
                      onChange={(e) => handleChange('property_usage', e.target.value)}
                      disabled={readOnly}
                      className="h-9 text-xs"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs">{t(['PARCEL_FORM_SURVEY_NUMBER_LABEL', 'FORM_SURVEY_NUMBER'], PARCEL_FORM.SURVEY_NUMBER_LABEL)}</Label>
                    <Input
                      type="text"
                      value={feature.properties.survey_number || ''}
                      onChange={(e) => handleChange('survey_number', e.target.value)}
                      disabled={readOnly}
                      className="h-9 text-xs"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs">{t(['PARCEL_FORM_ELECTION_WARD_NO_LABEL', 'FORM_ELECTION_WARD_NO'], PARCEL_FORM.ELECTION_WARD_NO_LABEL)}</Label>
                    <Input
                      type="text"
                      value={feature.properties.election_ward_no || ''}
                      onChange={(e) => handleChange('election_ward_no', e.target.value)}
                      disabled={readOnly}
                      className="h-9 text-xs"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs">{t(['PARCEL_FORM_EXISTING_HOUSE_NUMBER_LABEL', 'FORM_EXISTING_HOUSE_NUMBER'], PARCEL_FORM.EXISTING_HOUSE_NUMBER_LABEL)}</Label>
                    <Input
                      type="text"
                      value={feature.properties.existing_house_number || ''}
                      onChange={(e) => handleChange('existing_house_number', e.target.value)}
                      disabled={readOnly}
                      className="h-9 text-xs"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs">{t(['PARCEL_FORM_NEW_HOUSE_NUMBER_LABEL', 'FORM_NEW_HOUSE_NUMBER'], PARCEL_FORM.NEW_HOUSE_NUMBER_LABEL)}</Label>
                    <Input
                      type="text"
                      value={feature.properties.new_house_number || ''}
                      onChange={(e) => handleChange('new_house_number', e.target.value)}
                      disabled={readOnly}
                      className="h-9 text-xs"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs">{t(['PARCEL_FORM_UNAUTHORISED_LABEL', 'FORM_UNAUTHORISED'], PARCEL_FORM.UNAUTHORISED_LABEL)}</Label>
                    <Input
                      type="text"
                      value={feature.properties.unauthorised || ''}
                      onChange={(e) => handleChange('unauthorised', e.target.value)}
                      disabled={readOnly}
                      className="h-9 text-xs"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs">{t(['PARCEL_FORM_OTHER_DEPARTMENT_NAME_LABEL', 'FORM_OTHER_DEPARTMENT_NAME'], PARCEL_FORM.OTHER_DEPARTMENT_NAME_LABEL)}</Label>
                    <Input
                      type="text"
                      value={feature.properties.other_department_name || ''}
                      onChange={(e) => handleChange('other_department_name', e.target.value)}
                      disabled={readOnly}
                      className="h-9 text-xs"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Plot Picture */}
        {(feature.properties.parcel_id || createdParcelId) && (
          <div>
            <h3 className="text-sm text-slate-700 mb-3">{PARCEL_FORM.ATTACHMENTS_SECTION}</h3>
            <div className="space-y-2">
              <Label className="text-xs">
                {PARCEL_FORM.PLOT_PICTURE_LABEL} <span className="text-red-600">*</span>
              </Label>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                ref={plotPictureInputRef}
                onChange={handlePlotPictureSelect}
                disabled={readOnly}
              />
              <Button
                type="button"
                variant="outline"
                className="w-full h-24 flex flex-col gap-2"
                onClick={() => plotPictureInputRef.current?.click()}
                disabled={readOnly}
              >
                <Camera className="w-6 h-6 text-slate-400" />
                <span className="text-xs text-slate-500">
                  {plotPictureFile ? plotPictureFile.name : PARCEL_FORM.UPLOAD_PHOTO_LABEL}
                </span>
              </Button>
              {photoError && (
                <p className="text-red-600 text-xs font-medium" role="alert">
                  {photoError}
                </p>
              )}
            </div>
          </div>
        )
        }

        {/* QA/QC */}
        

        <div className="space-y-3">
          {apiError && (
            <div className="rounded-md border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              {apiError}
            </div>
          )}

          {isSubmitting && (
            <div className="rounded-md border border-blue-200 bg-blue-50 p-3 text-xs text-blue-800">
              {PARCEL_FORM.SUBMITTING}
            </div>
          )}
        </div>
      </div>
    );
  });

ParcelForm.displayName = 'ParcelForm';

export default ParcelForm;
