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

const ParcelForm = forwardRef<ParcelFormHandle, ParcelFormProps>(
  ({ feature, onUpdate, readOnly = false }, ref) => {
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [apiError, setApiError] = useState<string | null>(null);
    const [apiSuccess, setApiSuccess] = useState(false);
    const [createdParcelId, setCreatedParcelId] = useState<string | null>(feature.properties.parcel_id || null);
    const [plotPictureFile, setPlotPictureFile] = useState<File | null>(null);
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

    type ParcelPayload = {
      parcelType: string;
      plotArea: number;
      circle: string;
      colony: string;
      zone: string;
      ward: string;
      docketNo: string;
      sendToQaqc: boolean;
      coordinates: { longitude: number; latitude: number }[];
    };
    const buildParcelPayload = useCallback((): ParcelPayload => {
      // Use latLngGeometry (WGS84 coordinates) if available, otherwise fall back to geometry
      let geometryCoordinates: { longitude: number; latitude: number }[] = [];

      if (feature.latLngGeometry && feature.latLngGeometry.length > 0) {
        // Use WGS84 coordinates (lat/lng format)
        geometryCoordinates = feature.latLngGeometry.map(([lat, lng]) => ({
          longitude: Number(lng) || 0,
          latitude: Number(lat) || 0
        }));
      } else if (feature.geometry && feature.geometry.length > 0) {
        // Fallback to pixel coordinates if latLngGeometry is not available
        // This should not happen if drawing was done correctly
        geometryCoordinates = feature.geometry.map(point => ({
          longitude: Number(point.x) || 0,
          latitude: Number(point.y) || 0
        }));
      }

      return {
        parcelType: feature.properties.parcel_type || '',
        plotArea: Number(feature.properties.plot_area) || 0,
        circle: feature.properties.circle || '',
        colony: feature.properties.colony || '',
        zone: feature.properties.zone || '',
        ward: feature.properties.ward || '',
        docketNo: feature.properties.docket_no || '',
        sendToQaqc: Boolean(feature.properties.send_to_qaqc),
        coordinates: geometryCoordinates
      };
    }, [feature]);

    const resetAttachmentInputs = useCallback(() => {
      if (plotPictureInputRef.current) {
        plotPictureInputRef.current.value = '';
      }
    }, []);

    const handleSubmitToApi = useCallback(
      async (options?: ParcelSubmitOptions): Promise<boolean> => {
        if (!feature.geometry || feature.geometry.length === 0) {
          setApiError('Parcel geometry is missing. Draw the parcel before submitting.');
          return false;
        }

        // Warn if latLngGeometry is missing (coordinates might not be in correct format)
        if (!feature.latLngGeometry || feature.latLngGeometry.length === 0) {
          setApiError('Parcel coordinates are not in the correct format. Please redraw the parcel on the map.');
          return false;
        }

        setIsSubmitting(true);
        setApiError(null);
        setApiSuccess(false);

        try {
          const payload = buildParcelPayload();
          const shouldOverrideQaqc = typeof options?.sendToQaqc !== 'undefined';

          const updatedFeature: Feature = {
            ...feature,
            properties: {
              ...feature.properties,
              parcel_id: feature.properties.parcel_id ?? createdParcelId ?? undefined,
              parcel_row_id: feature.properties.parcel_row_id ?? createdParcelId ?? undefined,
              send_to_qaqc: shouldOverrideQaqc
                ? options?.sendToQaqc ?? false
                : payload.sendToQaqc,
              updated_at: new Date().toISOString(),
              is_new_local: false
            }
          };
          onUpdate(updatedFeature);

          if (plotPictureFile) {
            setPlotPictureFile(null);
            resetAttachmentInputs();
          }

          setApiSuccess(true);
          return true;
        } catch (error) {
          setApiError(error instanceof Error ? error.message : 'Failed to submit parcel.');
          return false;
        } finally {
          setIsSubmitting(false);
        }
      },
      [feature, onUpdate, plotPictureFile, buildParcelPayload, resetAttachmentInputs]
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
    };

    return (
      <div className="space-y-4" style={{ pointerEvents: readOnly ? 'none' : 'auto', opacity: readOnly ? 0.6 : 1 }}>
        {readOnly && (
          <div className="mb-4 p-2 bg-amber-50 border border-amber-200 rounded-lg text-center">
            <p className="text-xs text-amber-800">🔒 Read-only mode - Form is locked</p>
          </div>
        )}
        

        {/* Parcel Information */}
        <div>
          <h3 className="text-sm text-slate-700 mb-3">Parcel Information</h3>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Parcel ID</Label>
              <Input
                type="text"
                value={feature.properties.parcel_id || createdParcelId || ''}
                placeholder={createdParcelId ? '' : 'Parcel ID appears after submission'}
                disabled
                className="h-9 text-xs bg-slate-50"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Locality</Label>
              <Input
                type="text"
                value={feature.properties.locality || ''}
                onChange={(e) => handleChange('locality', e.target.value)}
                disabled={readOnly}
                className="h-9 text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Ward ID</Label>
              <Input
                type="text"
                value={feature.properties.ward_id || ''}
                onChange={(e) => handleChange('ward_id', e.target.value)}
                disabled={readOnly}
                className="h-9 text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Zone No</Label>
              <Input
                type="text"
                value={feature.properties.zone_no || ''}
                onChange={(e) => handleChange('zone_no', e.target.value)}
                disabled={readOnly}
                className="h-9 text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Land Type</Label>
              <Input
                type="text"
                value={feature.properties.land_type || ''}
                onChange={(e) => handleChange('land_type', e.target.value)}
                disabled={readOnly}
                className="h-9 text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Total Plot Area</Label>
              <Input
                type="number"
                value={feature.properties.total_plot_area || feature.area?.toFixed(2) || '0'}
                onChange={(e) => handleChange('total_plot_area', e.target.value)}
                disabled={readOnly}
                className="h-9 text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Road Name</Label>
              <Input
                type="text"
                value={feature.properties.road_name || ''}
                onChange={(e) => handleChange('road_name', e.target.value)}
                disabled={readOnly}
                className="h-9 text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">PIN Code</Label>
              <Input
                type="text"
                value={feature.properties.pin_code || ''}
                onChange={(e) => handleChange('pin_code', e.target.value)}
                disabled={readOnly}
                className="h-9 text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Government Type</Label>
              <Input
                type="text"
                value={feature.properties.government_type || ''}
                onChange={(e) => handleChange('government_type', e.target.value)}
                disabled={readOnly}
                className="h-9 text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Department Name</Label>
              <Input
                type="text"
                value={feature.properties.department_name || ''}
                onChange={(e) => handleChange('department_name', e.target.value)}
                disabled={readOnly}
                className="h-9 text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Landmark</Label>
              <Input
                type="text"
                value={feature.properties.landmark || ''}
                onChange={(e) => handleChange('landmark', e.target.value)}
                disabled={readOnly}
                className="h-9 text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Latitude</Label>
              <Input
                type="text"
                value={feature.properties.latitude || ''}
                onChange={(e) => handleChange('latitude', e.target.value)}
                disabled={readOnly}
                className="h-9 text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Longitude</Label>
              <Input
                type="text"
                value={feature.properties.longitude || ''}
                onChange={(e) => handleChange('longitude', e.target.value)}
                disabled={readOnly}
                className="h-9 text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Time Stamp</Label>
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
                <Label className="text-xs font-semibold cursor-pointer">Additional Fields</Label>
                {isCollapsed ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
              </button>
              
              {!isCollapsed && (
                <div className="space-y-3 mt-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs">Property Usage</Label>
                    <Input
                      type="text"
                      value={feature.properties.property_usage || ''}
                      onChange={(e) => handleChange('property_usage', e.target.value)}
                      disabled={readOnly}
                      className="h-9 text-xs"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs">Survey Number</Label>
                    <Input
                      type="text"
                      value={feature.properties.survey_number || ''}
                      onChange={(e) => handleChange('survey_number', e.target.value)}
                      disabled={readOnly}
                      className="h-9 text-xs"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs">Election Ward No</Label>
                    <Input
                      type="text"
                      value={feature.properties.election_ward_no || ''}
                      onChange={(e) => handleChange('election_ward_no', e.target.value)}
                      disabled={readOnly}
                      className="h-9 text-xs"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs">Existing House Number</Label>
                    <Input
                      type="text"
                      value={feature.properties.existing_house_number || ''}
                      onChange={(e) => handleChange('existing_house_number', e.target.value)}
                      disabled={readOnly}
                      className="h-9 text-xs"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs">New House Number</Label>
                    <Input
                      type="text"
                      value={feature.properties.new_house_number || ''}
                      onChange={(e) => handleChange('new_house_number', e.target.value)}
                      disabled={readOnly}
                      className="h-9 text-xs"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs">Unauthorised</Label>
                    <Input
                      type="text"
                      value={feature.properties.unauthorised || ''}
                      onChange={(e) => handleChange('unauthorised', e.target.value)}
                      disabled={readOnly}
                      className="h-9 text-xs"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs">Other Department Name</Label>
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
        <div>
          <h3 className="text-sm text-slate-700 mb-3">Attachments</h3>
          <div className="space-y-2">
            <Label className="text-xs">Plot Picture</Label>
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
                {plotPictureFile ? plotPictureFile.name : 'Upload Photo'}
              </span>
            </Button>
          </div>

        </div>

        {/* QA/QC */}
        

        <div className="space-y-3">
          {apiError && (
            <div className="rounded-md border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              {apiError}
            </div>
          )}

          {isSubmitting && (
            <div className="rounded-md border border-blue-200 bg-blue-50 p-3 text-xs text-blue-800">
              Submitting parcel...
            </div>
          )}
        </div>
      </div>
    );
  });

ParcelForm.displayName = 'ParcelForm';

export default ParcelForm;
