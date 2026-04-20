import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Feature } from '../../types';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '../../ui/dialog';
import { Input } from '../../ui/input';
import { Label } from '../../ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../ui/select';
import { Button } from '../../ui/button';
import { ScrollArea } from '../../ui/scroll-area';
import { Camera } from 'lucide-react';
import { createPortion, uploadPortionAttachments, type PortionPayload, type PortionResponse } from '../../../api/config/Portionapi';
import { PORTION_DIALOG, FORM, COMMON, PORTION_FORM, PORTION_DIALOG_LABELS } from '../../../constants/strings';

export interface PortionDialogProps {
  isOpen: boolean;
  onClose: () => void;
  buildingId: string;
  buildingIdDisplay: string;
  parcelId?: string;
  onPortionCreated: (portion: Feature) => void;
  existingPortions: Feature[];
  parentFeatureId?: string;
  portionToEdit?: Feature | null;
}

const createEmptyFormState = () => ({
  parcel_id: '',
  building_id: '',
  portion_id: '',
  assessment_no: '',
  owner_name: '',
  water_usage: '',
  water_connection_type: '',
  water_connection_number: '',
  electric_connection_number: '',
  floor_no: '',
  occupancy_status: '',
  construction_type: '',
  floor_usage: '',
  floor_details: '',
  floor_area: 0,
  mobile_number: '',
  mail_id: '',
  guardian: '',
  gender: '',
  aadhar_no: '',
  tenant_name: '',
  building_permission: '',
  registration_document_number: '',
  registration_plinth_area: '',
  occupancy_certificate_number: ''
});

export default function PortionDialog({
  isOpen,
  onClose,
  buildingId,
  buildingIdDisplay,
  parcelId,
  onPortionCreated,
  existingPortions,
  parentFeatureId,
  portionToEdit
}: PortionDialogProps) {
  const portionIdPreview = useMemo(() => {
    const nextPortionNumber = existingPortions.length + 1;
    return `${buildingIdDisplay}-PT${String(nextPortionNumber).padStart(2, '0')}`;
  }, [buildingIdDisplay, existingPortions.length]);

  const [formData, setFormData] = useState(createEmptyFormState);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [assessmentError, setAssessmentError] = useState<string | null>(null);
  const [ownerNameError, setOwnerNameError] = useState<string | null>(null);
  const [waterUsageError, setWaterUsageError] = useState<string | null>(null);
  const [electricConnectionError, setElectricConnectionError] = useState<string | null>(null);
  const [occupancyStatusError, setOccupancyStatusError] = useState<string | null>(null);
  const [constructionTypeError, setConstructionTypeError] = useState<string | null>(null);
  const [floorUsageError, setFloorUsageError] = useState<string | null>(null);
  const [floorDetailsError, setFloorDetailsError] = useState<string | null>(null);
  const [mobileNumberError, setMobileNumberError] = useState<string | null>(null);
  const [portionImage1Error, setPortionImage1Error] = useState<string | null>(null);
  const [portionImage2Error, setPortionImage2Error] = useState<string | null>(null);
  const [portionImage1, setPortionImage1] = useState<File | null>(null);
  const [portionImage2, setPortionImage2] = useState<File | null>(null);
  /** Set after first Save Portion (API response); then Portion Image 1/2 are shown and second save uploads images. */
  const [receivedPortionId, setReceivedPortionId] = useState<string | null>(null);

  const portionImage1Ref = useRef<HTMLInputElement>(null);
  const portionImage2Ref = useRef<HTMLInputElement>(null);
  /** After first save we get portionId from API; don't reset form when parent re-renders (e.g. portionIdPreview changes). */
  const hasReceivedPortionIdRef = useRef(false);

  useEffect(() => {
    if (!isOpen) {
      hasReceivedPortionIdRef.current = false;
      return;
    }

    if (portionToEdit) {
      hasReceivedPortionIdRef.current = true;
      const props = portionToEdit.properties || {};
      setFormData({
        parcel_id: props.parcel_id || '',
        building_id: props.building_id || buildingId,
        portion_id: (props.portion_id ?? (props as Record<string, unknown>).portionId) as string || portionIdPreview,
        assessment_no: props.assessment_no || '',
        owner_name: props.owner_name || '',
        water_usage: props.water_usage || '',
        water_connection_type: props.water_connection_type || '',
        water_connection_number: props.water_connection_number || '',
        electric_connection_number: props.electric_connection_number || '',
        floor_no: props.floor_no || '',
        occupancy_status: props.occupancy_status || '',
        construction_type: props.construction_type || '',
        floor_usage: props.floor_usage || '',
        floor_details: props.floor_details || '',
        floor_area: props.floor_area || 0,
        mobile_number: props.mobile_number || '',
        mail_id: props.mail_id || '',
        guardian: props.guardian || '',
        gender: props.gender || '',
        aadhar_no: props.aadhar_no || '',
        tenant_name: props.tenant_name || '',
        building_permission: props.building_permission || '',
        registration_document_number: props.registration_document_number || '',
        registration_plinth_area: props.registration_plinth_area || '',
        occupancy_certificate_number: props.occupancy_certificate_number || ''
      });
      setReceivedPortionId(((props.portion_id ?? (props as Record<string, unknown>).portionId) as string) || null);
      setPortionImage1(null);
      setPortionImage2(null);
    } else if (!hasReceivedPortionIdRef.current) {
      setFormData({
        ...createEmptyFormState(),
        parcel_id: parcelId || '',
        building_id: buildingId,
        portion_id: portionIdPreview
      });
      setReceivedPortionId(null);
      setPortionImage1(null);
      setPortionImage2(null);
    }
    setError(null);
    setAssessmentError(null);
    setOwnerNameError(null);
    setWaterUsageError(null);
    setElectricConnectionError(null);
    setOccupancyStatusError(null);
    setConstructionTypeError(null);
    setFloorUsageError(null);
    setFloorDetailsError(null);
    setMobileNumberError(null);
    setPortionImage1Error(null);
    setPortionImage2Error(null);
  }, [portionToEdit, isOpen, portionIdPreview, buildingId, parcelId]);

  const handleChange = (field: string, value: any) => {
    setFormData({ ...formData, [field]: value });
    // Clear field errors once user starts filling valid values.
    switch (field) {
      case 'assessment_no':
        if (String(value).trim()) setAssessmentError(null);
        break;
      case 'owner_name':
        if (String(value).trim()) setOwnerNameError(null);
        break;
      case 'water_usage':
        if (String(value).trim()) setWaterUsageError(null);
        break;
      case 'electric_connection_number':
        if (String(value).trim()) setElectricConnectionError(null);
        break;
      case 'occupancy_status':
        if (String(value).trim()) setOccupancyStatusError(null);
        break;
      case 'construction_type':
        if (String(value).trim()) setConstructionTypeError(null);
        break;
      case 'floor_usage':
        if (String(value).trim()) setFloorUsageError(null);
        break;
      case 'floor_details':
        if (String(value).trim()) setFloorDetailsError(null);
        break;
      case 'mobile_number':
        if (String(value).trim()) setMobileNumberError(null);
        break;
      default:
        break;
    }
  };

  const handleSave = async () => {
    setIsSaving(true);
    setError(null);
    setAssessmentError(null);
    setOwnerNameError(null);
    setWaterUsageError(null);
    setElectricConnectionError(null);
    setOccupancyStatusError(null);
    setConstructionTypeError(null);
    setFloorUsageError(null);
    setFloorDetailsError(null);
    setMobileNumberError(null);
    setPortionImage1Error(null);
    setPortionImage2Error(null);

    try {
      const timestamp = new Date().toISOString();

      if (!receivedPortionId) {
        const assessmentNo = String(formData.assessment_no ?? '').trim();
        const ownerName = String(formData.owner_name ?? '').trim();
        const waterUsage = String(formData.water_usage ?? '').trim();
        const electricConnNo = String(formData.electric_connection_number ?? '').trim();
        const occupancyStatus = String(formData.occupancy_status ?? '').trim();
        const constructionType = String(formData.construction_type ?? '').trim();
        const floorUsage = String(formData.floor_usage ?? '').trim();
        const floorDetails = String(formData.floor_details ?? '').trim();
        const mobileNumber = String(formData.mobile_number ?? '').trim().replace(/\D/g, '').slice(0, 10);

        const isValidMobile = /^\d{10}$/.test(mobileNumber);

        if (!assessmentNo) {
          setAssessmentError(PORTION_FORM.ASSESSMENT_NO_REQUIRED);
          return;
        }
        if (!ownerName) {
          setOwnerNameError(PORTION_FORM.OWNER_NAME_REQUIRED);
          return;
        }
        if (!waterUsage) {
          setWaterUsageError(PORTION_FORM.WATER_USAGE_REQUIRED);
          return;
        }
        if (!electricConnNo) {
          setElectricConnectionError(PORTION_FORM.ELECTRIC_CONNECTION_REQUIRED);
          return;
        }
        if (!occupancyStatus) {
          setOccupancyStatusError(PORTION_FORM.OCCUPANCY_STATUS_REQUIRED);
          return;
        }
        if (!constructionType) {
          setConstructionTypeError(PORTION_FORM.CONSTRUCTION_TYPE_REQUIRED);
          return;
        }
        if (!floorUsage) {
          setFloorUsageError(PORTION_FORM.FLOOR_USAGE_REQUIRED);
          return;
        }
        if (!floorDetails) {
          setFloorDetailsError(PORTION_FORM.FLOOR_DETAILS_REQUIRED);
          return;
        }
        if (!mobileNumber) {
          setMobileNumberError(PORTION_FORM.MOBILE_NUMBER_REQUIRED);
          return;
        }
        if (!isValidMobile) {
          setMobileNumberError(PORTION_FORM.VALID_MOBILE);
          return;
        }

        // Keep sanitized mobile number in state for payload.
        if (mobileNumber !== formData.mobile_number) {
          setFormData(prev => ({ ...prev, mobile_number: mobileNumber }));
        }

        // First save: POST portion data, get portion_id from response, show in card and reveal image fields
        const payload: PortionPayload = {
          pclId: formData.parcel_id || '',
          bldId: buildingId,
          assmNo: assessmentNo || undefined,
          ownName: ownerName || undefined,
          waterUsg: waterUsage || undefined,
          wcnType: formData.water_connection_type || undefined,
          wcnTapNo: formData.water_connection_number || undefined,
          elcNo: electricConnNo || undefined,
          floorNo: formData.floor_no || undefined,
          occSt: occupancyStatus || undefined,
          consType: constructionType || undefined,
          flUse: floorUsage || undefined,
          flDet: floorDetails || undefined,
          floorAr: formData.floor_area || undefined,
          mobNo: mobileNumber || undefined,
          gisId: undefined,
          guardian: formData.guardian || undefined,
          gender: formData.gender || undefined,
          oaadharNo: formData.aadhar_no || undefined,
          tenName: formData.tenant_name || undefined,
          buildPNo: formData.building_permission || undefined,
          regDocNo: formData.registration_document_number || undefined,
          regPlAr: formData.registration_plinth_area || undefined,
          occDocNo: formData.occupancy_certificate_number || undefined,
          emailId: formData.mail_id || undefined,
        };

        const response: PortionResponse = await createPortion(payload);
        hasReceivedPortionIdRef.current = true;
        setReceivedPortionId(response.portionId);
        setFormData(prev => ({ ...prev, portion_id: response.portionId }));

        const newPortion: Feature = {
          id: portionToEdit?.id || response.portionId,
          type: 'portion',
          parentId: parentFeatureId || buildingId,
          status: 'draft',
          properties: {
            ...formData,
            portion_id: response.portionId,
            parcel_id: response.pclId,
            building_id: response.bldId,
            created_at: portionToEdit?.properties?.created_at || timestamp,
            updated_at: timestamp
          }
        };
        onPortionCreated(newPortion);
        window.dispatchEvent(new CustomEvent('dashboardRefresh'));
      } else {
        // Second save: upload portion images with portion_id, then close
        if (!portionImage1) {
          setPortionImage1Error(PORTION_FORM.PORTION_IMAGE_1_REQUIRED);
          return;
        }
        if (!portionImage2) {
          setPortionImage2Error(PORTION_FORM.PORTION_IMAGE_2_REQUIRED);
          return;
        }

        await uploadPortionAttachments(receivedPortionId, { propertyImage1: portionImage1, propertyImage2: portionImage2 });
        onClose();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : PORTION_FORM.FAILED_TO_SAVE);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:!max-w-5xl max-h-[90vh]">
        <DialogHeader>
          <DialogTitle>{portionToEdit ? PORTION_DIALOG.EDIT_PORTION : PORTION_DIALOG.ADD_PORTION}</DialogTitle>
          <p className="text-sm text-slate-500">{PORTION_DIALOG.BUILDING} {buildingIdDisplay}</p>
        </DialogHeader>

        <ScrollArea className="max-h-[60vh] pr-4">
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>{PORTION_FORM.PARCEL_ID_LABEL}</Label>
                <Input value={formData.parcel_id} disabled className="bg-slate-50" />
              </div>

              <div className="space-y-2">
                <Label>{PORTION_FORM.BUILDING_ID_LABEL}</Label>
                <Input value={formData.building_id} disabled className="bg-slate-50" />
              </div>

              <div className="space-y-2">
                <Label>{PORTION_FORM.PORTION_ID_LABEL}</Label>
                <Input value={formData.portion_id} disabled className="bg-slate-50" />
              </div>

              <div className="space-y-2">
                <Label>
                  {FORM.ASSESSMENT_NO} <span className="text-red-600">*</span>
                </Label>
                <Input value={formData.assessment_no} onChange={(e) => handleChange('assessment_no', e.target.value)} placeholder={FORM.ASSESSMENT_NO_PLACEHOLDER} />
                {assessmentError && (
                  <p className="text-red-600 text-xs font-medium -mt-1">{assessmentError}</p>
                )}
              </div>

              <div className="space-y-2 col-span-2">
                <Label>
                  {FORM.OWNER_NAME} <span className="text-red-600">*</span>
                </Label>
                <Input value={formData.owner_name} onChange={(e) => handleChange('owner_name', e.target.value)} />
                {ownerNameError && (
                  <p className="text-red-600 text-xs font-medium -mt-1">{ownerNameError}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label>
                  {FORM.WATER_USAGE} <span className="text-red-600">*</span>
                </Label>
                <Select value={formData.water_usage} onValueChange={(value) => handleChange('water_usage', value)}>
                  <SelectTrigger>
                    <SelectValue placeholder={COMMON.SELECT} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Residential">{FORM.WATER_RESIDENTIAL}</SelectItem>
                    <SelectItem value="Commercial">{FORM.WATER_COMMERCIAL}</SelectItem>
                    <SelectItem value="Industries">{FORM.WATER_INDUSTRIES}</SelectItem>
                  </SelectContent>
                </Select>
                {waterUsageError && (
                  <p className="text-red-600 text-xs font-medium -mt-1">{waterUsageError}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label>{FORM.WATER_CONNECTION_TYPE}</Label>
                <Select value={formData.water_connection_type} onValueChange={(value) => handleChange('water_connection_type', value)}>
                  <SelectTrigger>
                    <SelectValue placeholder={COMMON.SELECT} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Metered">{FORM.METERED}</SelectItem>
                    <SelectItem value="Non-Metered">{FORM.NON_METERED}</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>{PORTION_DIALOG_LABELS.WATER_CONNECTION_NUMBER}</Label>
                <Input value={formData.water_connection_number} onChange={(e) => handleChange('water_connection_number', e.target.value)} />
              </div>

              <div className="space-y-2">
                <Label>
                  {PORTION_DIALOG_LABELS.ELECTRIC_CONNECTION_NUMBER} <span className="text-red-600">*</span>
                </Label>
                <Input value={formData.electric_connection_number} onChange={(e) => handleChange('electric_connection_number', e.target.value)} />
                {electricConnectionError && (
                  <p className="text-red-600 text-xs font-medium -mt-1">{electricConnectionError}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label>{PORTION_DIALOG_LABELS.FLOOR_NO}</Label>
                <Input value={formData.floor_no} onChange={(e) => handleChange('floor_no', e.target.value)} />
              </div>

              <div className="space-y-2">
                <Label>
                  {FORM.OCCUPANCY_STATUS} <span className="text-red-600">*</span>
                </Label>
                <Select value={formData.occupancy_status} onValueChange={(value) => handleChange('occupancy_status', value)}>
                  <SelectTrigger>
                    <SelectValue placeholder={COMMON.SELECT} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Self">{FORM.SELF}</SelectItem>
                    <SelectItem value="Rented">{FORM.RENTED}</SelectItem>
                  </SelectContent>
                </Select>
                {occupancyStatusError && (
                  <p className="text-red-600 text-xs font-medium -mt-1">{occupancyStatusError}</p>
                )}
              </div>

              <div className="space-y-2 col-span-2">
                <Label>
                  {FORM.CONSTRUCTION_TYPE} <span className="text-red-600">*</span>
                </Label>
                <Select value={formData.construction_type} onValueChange={(value) => handleChange('construction_type', value)}>
                  <SelectTrigger>
                    <SelectValue placeholder={COMMON.SELECT} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="RCC Posh Building">{FORM.RCC_POSH}</SelectItem>
                    <SelectItem value="RCC Ordinary Building">{FORM.RCC_ORDINARY}</SelectItem>
                    <SelectItem value="Madras Terraced">{FORM.MADRAS_TERRACED}</SelectItem>
                    <SelectItem value="Jack Arch Roofed">{FORM.JACK_ARCH}</SelectItem>
                    <SelectItem value="Stone Slabs">{FORM.STONE_SLABS}</SelectItem>
                    <SelectItem value="Slates Roofed Buildings">{FORM.SLATES_ROOFED}</SelectItem>
                    <SelectItem value="Mangalore Tiled Roofed">{FORM.MANGALORE_TILED}</SelectItem>
                    <SelectItem value="Asbestos Roofed">{FORM.ASBESTOS_ROOFED}</SelectItem>
                    <SelectItem value="Zinc/ G.I Sheets">{FORM.ZINC_GI_SHEETS}</SelectItem>
                    <SelectItem value="Country Tiled Building">{FORM.COUNTRY_TILED}</SelectItem>
                    <SelectItem value="Huts">{FORM.HUTS}</SelectItem>
                    <SelectItem value="Others">{FORM.OTHERS}</SelectItem>
                  </SelectContent>
                </Select>
                {constructionTypeError && (
                  <p className="text-red-600 text-xs font-medium -mt-1">{constructionTypeError}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label>
                  {FORM.FLOOR_USAGE} <span className="text-red-600">*</span>
                </Label>
                <Select value={formData.floor_usage} onValueChange={(value) => handleChange('floor_usage', value)}>
                  <SelectTrigger>
                    <SelectValue placeholder={COMMON.SELECT} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="RESD">{FORM.RESD}</SelectItem>
                    <SelectItem value="NRESD">{FORM.NRESD}</SelectItem>
                    <SelectItem value="MIX">{FORM.MIX}</SelectItem>
                    <SelectItem value="OTHERS">{FORM.OTHERS}</SelectItem>
                  </SelectContent>
                </Select>
                {floorUsageError && (
                  <p className="text-red-600 text-xs font-medium -mt-1">{floorUsageError}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label>
                  {FORM.FLOOR_DETAILS} <span className="text-red-600">*</span>
                </Label>
                <Input value={formData.floor_details} onChange={(e) => handleChange('floor_details', e.target.value)} placeholder={FORM.FLOOR_DETAILS_PLACEHOLDER} />
                {floorDetailsError && (
                  <p className="text-red-600 text-xs font-medium -mt-1">{floorDetailsError}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label>{FORM.FLOOR_AREA}</Label>
                <Input type="number" value={formData.floor_area} onChange={(e) => handleChange('floor_area', parseFloat(e.target.value) || 0)} />
              </div>

              <div className="space-y-2">
                <Label>
                  {PORTION_DIALOG_LABELS.MOBILE_NUMBER} <span className="text-red-600">*</span>
                </Label>
                <Input
                  type="tel"
                  value={formData.mobile_number}
                  onChange={(e) => {
                    const next = e.target.value.replace(/\D/g, '').slice(0, 10);
                    handleChange('mobile_number', next);
                  }}
                  maxLength={10}
                />
                {mobileNumberError && (
                  <p className="text-red-600 text-xs font-medium -mt-1">{mobileNumberError}</p>
                )}
              </div>

              <div className="space-y-2 col-span-2">
                <Label>{PORTION_DIALOG_LABELS.EMAIL_ID}</Label>
                <Input type="email" value={formData.mail_id} onChange={(e) => handleChange('mail_id', e.target.value)} />
              </div>

              <div className="space-y-2">
                <Label>{PORTION_DIALOG_LABELS.GUARDIAN}</Label>
                <Input value={formData.guardian} onChange={(e) => handleChange('guardian', e.target.value)} />
              </div>

              <div className="space-y-2">
                <Label>{FORM.GENDER}</Label>
                <Select value={formData.gender} onValueChange={(value) => handleChange('gender', value)}>
                  <SelectTrigger>
                    <SelectValue placeholder={COMMON.SELECT} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Male">{FORM.MALE}</SelectItem>
                    <SelectItem value="Female">{FORM.FEMALE}</SelectItem>
                    <SelectItem value="Other">{FORM.OTHER}</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>{PORTION_DIALOG_LABELS.AADHAAR_NO}</Label>
                <Input value={formData.aadhar_no} onChange={(e) => handleChange('aadhar_no', e.target.value)} maxLength={12} />
              </div>

              <div className="space-y-2">
                <Label>{PORTION_DIALOG_LABELS.TENANT_NAME}</Label>
                <Input value={formData.tenant_name} onChange={(e) => handleChange('tenant_name', e.target.value)} placeholder={FORM.TENANT_NAME_PLACEHOLDER} />
              </div>

              <div className="space-y-2">
                <Label>{PORTION_DIALOG_LABELS.BUILDING_PERMISSION}</Label>
                <Input value={formData.building_permission} onChange={(e) => handleChange('building_permission', e.target.value)} />
              </div>

              <div className="space-y-2">
                <Label>{PORTION_DIALOG_LABELS.REGISTRATION_DOCUMENT_NUMBER}</Label>
                <Input value={formData.registration_document_number} onChange={(e) => handleChange('registration_document_number', e.target.value)} />
              </div>

              <div className="space-y-2">
                <Label>{PORTION_DIALOG_LABELS.REGISTRATION_PLINTH_AREA}</Label>
                <Input value={formData.registration_plinth_area} onChange={(e) => handleChange('registration_plinth_area', e.target.value)} />
              </div>

              <div className="space-y-2">
                <Label>{PORTION_DIALOG_LABELS.OCCUPANCY_CERTIFICATE_NUMBER}</Label>
                <Input value={formData.occupancy_certificate_number} onChange={(e) => handleChange('occupancy_certificate_number', e.target.value)} />
              </div>
            </div>

            {receivedPortionId && (
              <div className="grid grid-cols-2 gap-4 mt-4">
                <div className="space-y-2">
                  <Label>
                    {PORTION_DIALOG_LABELS.PORTION_IMAGE_1} <span className="text-red-600">*</span>
                  </Label>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    ref={portionImage1Ref}
                    onChange={(e) => {
                      const file = e.target.files?.[0] || null;
                      setPortionImage1(file);
                      if (portionImage1Error && file) setPortionImage1Error(null);
                    }}
                  />
                  <Button type="button" variant="outline" className="w-full h-20 flex flex-col gap-2" onClick={() => portionImage1Ref.current?.click()}>
                    <Camera className="w-5 h-5 text-slate-400" />
                    <span className="text-xs text-slate-500">{portionImage1?.name || PORTION_DIALOG_LABELS.UPLOAD_PLACEHOLDER}</span>
                  </Button>
                  {portionImage1Error && (
                    <p className="text-red-600 text-xs font-medium -mt-1">{portionImage1Error}</p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label>
                    {PORTION_DIALOG_LABELS.PORTION_IMAGE_2} <span className="text-red-600">*</span>
                  </Label>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    ref={portionImage2Ref}
                    onChange={(e) => {
                      const file = e.target.files?.[0] || null;
                      setPortionImage2(file);
                      if (portionImage2Error && file) setPortionImage2Error(null);
                    }}
                  />
                  <Button type="button" variant="outline" className="w-full h-20 flex flex-col gap-2" onClick={() => portionImage2Ref.current?.click()}>
                    <Camera className="w-5 h-5 text-slate-400" />
                    <span className="text-xs text-slate-500">{portionImage2?.name || PORTION_DIALOG_LABELS.UPLOAD_PLACEHOLDER}</span>
                  </Button>
                  {portionImage2Error && (
                    <p className="text-red-600 text-xs font-medium -mt-1">{portionImage2Error}</p>
                  )}
                </div>
              </div>
            )}
          </div>
        </ScrollArea>

        {error && <p className="text-sm text-red-500">{error}</p>}

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>{COMMON.CANCEL}</Button>
          <Button onClick={handleSave} disabled={isSaving}>
            {isSaving ? COMMON.SAVING : receivedPortionId ? PORTION_DIALOG.UPLOAD_IMAGES_AND_CLOSE : portionToEdit ? PORTION_DIALOG.UPDATE_PORTION : PORTION_DIALOG.SAVE_PORTION}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
