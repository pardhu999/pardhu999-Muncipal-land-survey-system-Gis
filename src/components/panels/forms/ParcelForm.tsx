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
import { Camera } from 'lucide-react';
import { Button } from '../../ui/button';
import {
  extractParcelId,
  ParcelFormRequest,
  submitParcelWithAttachments,
  uploadParcelAttachments,
  ParcelAttachmentPayload
} from '../../../api/parcelFormApi.js';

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

    const buildParcelPayload = useCallback((): ParcelFormRequest => {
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
          if (typeof options?.sendToQaqc !== 'undefined') {
            payload.sendToQaqc = options.sendToQaqc;
          }

          const needsParcelCreate =
            !feature.properties.parcel_id || feature.properties.is_new_local;
          let parcelIdFromResponse: string | null = needsParcelCreate
            ? null
            : feature.properties.parcel_id || null;
          let submissionResult: Awaited<ReturnType<typeof submitParcelWithAttachments>> | null = null;

          if (needsParcelCreate) {
            submissionResult = await submitParcelWithAttachments(payload);
            parcelIdFromResponse =
              submissionResult.parcelId ??
              extractParcelId(submissionResult.parcelResponse) ??
              extractParcelId(submissionResult.attachmentResponse);

            if (!parcelIdFromResponse) {
              // Parcel ID not found in response
            }
          }

          const shouldOverrideQaqc = typeof options?.sendToQaqc !== 'undefined';

          const finalParcelId =
            parcelIdFromResponse ?? createdParcelId ?? feature.properties.parcel_row_id ?? null;

          if (parcelIdFromResponse || shouldOverrideQaqc) {
            if (parcelIdFromResponse) {
              setCreatedParcelId(parcelIdFromResponse);
            }

            const updatedFeature: Feature = {
              ...feature,
              properties: {
                ...feature.properties,
                parcel_id: parcelIdFromResponse ?? feature.properties.parcel_id,
                parcel_row_id: parcelIdFromResponse ?? feature.properties.parcel_row_id,
                send_to_qaqc: shouldOverrideQaqc
                  ? options?.sendToQaqc ?? false
                  : feature.properties.send_to_qaqc,
                updated_at: new Date().toISOString(),
                is_new_local: parcelIdFromResponse ? false : feature.properties.is_new_local
              }
            };
            onUpdate(updatedFeature);
          }

          if (options?.sendToQaqc && plotPictureFile && finalParcelId) {
            await uploadParcelAttachments(finalParcelId, {
              plotPicture: plotPictureFile,
            });
          }

          if (plotPictureFile && options?.sendToQaqc) {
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

            <div className="space-y-1.5">
              <Label className="text-xs">Updated At</Label>
              <Input
                type="text"
                value={new Date(feature.properties.updated_at).toLocaleDateString()}
                disabled
                className="h-9 text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Updated By</Label>
              <Input
                type="text"
                value={feature.properties.updated_by}
                disabled
                className="h-9 text-xs"
              />
            </div>
          </div>
        </div>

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
              <Label className="text-xs">Parcel Type</Label>
              <Select
                value={feature.properties.parcel_type}
                onValueChange={(value) => handleChange('parcel_type', value)}
                disabled={readOnly}
              >
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue placeholder="Select type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="residential">Residential</SelectItem>
                  <SelectItem value="commercial">Commercial</SelectItem>
                  <SelectItem value="industrial">Industrial</SelectItem>
                  <SelectItem value="agricultural">Agricultural</SelectItem>
                  <SelectItem value="mixed">Mixed Use</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Plot Area (m²)</Label>
              <Input
                type="number"
                value={feature.properties.plot_area || feature.area?.toFixed(2) || '0'}
                disabled
                className="h-9 text-xs bg-slate-50"
              />
            </div>
          </div>
        </div>

        {/* Location Details */}
        <div>
          <h3 className="text-sm text-slate-700 mb-3">Location Details</h3>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Circle</Label>
              <Input
                type="text"
                value={feature.properties.circle}
                onChange={(e) => handleChange('circle', e.target.value)}
                disabled={readOnly}
                className="h-9 text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Colony</Label>
              <Input
                type="text"
                value={feature.properties.colony}
                onChange={(e) => handleChange('colony', e.target.value)}
                disabled={readOnly}
                className="h-9 text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Zone</Label>
              <Input
                type="text"
                value={feature.properties.zone}
                onChange={(e) => handleChange('zone', e.target.value)}
                disabled={readOnly}
                className="h-9 text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Ward</Label>
              <Input
                type="text"
                value={feature.properties.ward}
                onChange={(e) => handleChange('ward', e.target.value)}
                disabled={readOnly}
                className="h-9 text-xs"
              />
            </div>

            <div className="space-y-1.5 col-span-2">
              <Label className="text-xs">Docket No.</Label>
              <Input
                type="text"
                value={feature.properties.docket_no}
                onChange={(e) => handleChange('docket_no', e.target.value)}
                disabled={readOnly}
                className="h-9 text-xs"
              />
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
              <p>Parcel submitted successfully.</p>
              {parcelIdentifier && (
                <p className="mt-1 font-semibold text-green-900">
                  ID: {parcelIdentifier}
                </p>
              )}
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
