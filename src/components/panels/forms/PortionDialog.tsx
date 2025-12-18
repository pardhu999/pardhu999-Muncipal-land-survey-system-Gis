import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Feature } from '../../types';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '../../ui/dialog';
import { Input } from '../../ui/input';
import { Label } from '../../ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../ui/select';
import { Switch } from '../../ui/switch';
import { Textarea } from '../../ui/textarea';
import { Button } from '../../ui/button';
import { ScrollArea } from '../../ui/scroll-area';
import { Separator } from '../../ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../ui/tabs';
import { Camera, FileText } from 'lucide-react';
import { createPortion, CreatePortionRequest, updatePortion } from '../../../api/portionApi';

export interface PortionDialogProps {
  isOpen: boolean;
  onClose: () => void;
  buildingId: string;
  buildingIdDisplay: string;
  onPortionCreated: (portion: Feature) => void;
  existingPortions: Feature[];
  parentFeatureId?: string;
  portionToEdit?: Feature | null;
}

const createEmptyFormState = () => ({
  floor_number: '',
  ptin: '',
  owner_name: '',
  door_no: '',
  locality_name: '',
  water_connection: false,
  no_of_water_connections: 0,
  can_number: '',
  electricity_connection: false,
  electricity_connection_category: '',
  no_of_electricity_connections: 0,
  usn: '',
  sc_number: '',
  category: '',
  residential_floor_number: '',
  residential_type: '',
  residential_area_sq_ft: 0,
  non_residential_area_sq_ft: 0,
  total_buildup_area_sq_ft: 0,
  total_residential_plinth_area_sq_ft: 0,
  total_non_residential_plinth_area_sq_ft: 0,
  residential_owner_mobile_number: '',
  residential_owner_email_id: '',
  non_residential_owner_mobile_number: '',
  non_residential_owner_email_id: '',
  non_residential_floor_number: '',
  non_residential_usage_of_building: '',
  non_residential_firm_shop_industry_name: '',
  non_residential_trade_owner_address: '',
  non_residential_trade_license_number: '',
  non_residential_rcc_rbc_area_sq_ft: 0,
  non_residential_asbestos_area_sq_ft: 0,
  non_residential_stone_slab_area_sq_ft: 0,
  surveyor_name: 'John Surveyor',
  responded_name: '',
  responded_status: '',
  responded_remark: '',
  survey_start_date: new Date().toISOString().split('T')[0],
  survey_end_date: '',
  survey_status: 'pending',
  send_to_qaqc: false
});

const mapPortionToFormState = (portion: Feature) => {
  const base = createEmptyFormState();
  const props = portion.properties || {};
  return {
    ...base,
    floor_number: props.floor_number ?? '',
    ptin: props.ptin ?? '',
    owner_name: props.owner_name ?? '',
    door_no: props.door_no ?? '',
    locality_name: props.locality_name ?? '',
    water_connection: Boolean(props.water_connection),
    no_of_water_connections: props.no_of_water_connections ?? 0,
    can_number: props.can_number ?? '',
    electricity_connection: Boolean(props.electricity_connection),
    electricity_connection_category: props.electricity_connection_category ?? '',
    no_of_electricity_connections: props.no_of_electricity_connections ?? 0,
    usn: props.usn ?? '',
    sc_number: props.sc_number ?? '',
    category: props.category ?? '',
    residential_floor_number: props.residential_floor_number ?? '',
    residential_type: props.residential_type ?? '',
    residential_area_sq_ft: props.residential_area_sq_ft ?? 0,
    non_residential_area_sq_ft: props.non_residential_area_sq_ft ?? 0,
    total_buildup_area_sq_ft: props.total_buildup_area_sq_ft ?? 0,
    total_residential_plinth_area_sq_ft: props.total_residential_plinth_area_sq_ft ?? 0,
    total_non_residential_plinth_area_sq_ft: props.total_non_residential_plinth_area_sq_ft ?? 0,
    residential_owner_mobile_number: props.residential_owner_mobile_number ?? '',
    residential_owner_email_id: props.residential_owner_email_id ?? '',
    non_residential_owner_mobile_number: props.non_residential_owner_mobile_number ?? '',
    non_residential_owner_email_id: props.non_residential_owner_email_id ?? '',
    non_residential_floor_number: props.non_residential_floor_number ?? '',
    non_residential_usage_of_building: props.non_residential_usage_of_building ?? '',
    non_residential_firm_shop_industry_name: props.non_residential_firm_shop_industry_name ?? '',
    non_residential_trade_owner_address: props.non_residential_trade_owner_address ?? '',
    non_residential_trade_license_number: props.non_residential_trade_license_number ?? '',
    non_residential_rcc_rbc_area_sq_ft: props.non_residential_rcc_rbc_area_sq_ft ?? 0,
    non_residential_asbestos_area_sq_ft: props.non_residential_asbestos_area_sq_ft ?? 0,
    non_residential_stone_slab_area_sq_ft: props.non_residential_stone_slab_area_sq_ft ?? 0,
    surveyor_name: props.surveyor_name ?? 'John Surveyor',
    responded_name: props.responded_name ?? '',
    responded_status: props.responded_status ?? '',
    responded_remark: props.responded_remark ?? '',
    survey_start_date: props.survey_start_date ?? base.survey_start_date,
    survey_end_date: props.survey_end_date ?? '',
    survey_status: props.survey_status ?? 'pending',
    send_to_qaqc: Boolean(props.send_to_qaqc)
  };
};

const resolvePortionIdentifier = (portion?: Feature | null): string | null => {
  if (!portion) {
    return null;
  }

  const props = portion.properties || {};
  return (
    props.portion_id ||
    props.assessment_form_row_id ||
    props.portionId ||
    (typeof portion.id === 'string' ? portion.id : null)
  );
};

export default function PortionDialog({
  isOpen,
  onClose,
  buildingId,
  buildingIdDisplay,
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
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [displayPortionId, setDisplayPortionId] = useState(portionIdPreview);
  const [lastSavedPortionId, setLastSavedPortionId] = useState<string | null>(null);
  const [billUploads, setBillUploads] = useState({
    waterConnectionBill: { fileName: '', data: '' },
    electricBill: { fileName: '', data: '' }
  });
  const [surveyImages, setSurveyImages] = useState({
    propertyImage1: { fileName: '', data: '' },
    propertyImage2: { fileName: '', data: '' },
    surveyImage: { fileName: '', data: '' },
    solarPanelPhoto: { fileName: '', data: '' },
    fireSafetyPhoto: { fileName: '', data: '' },
    rainWaterHarvestingPhoto: { fileName: '', data: '' },
    parkingPhoto: { fileName: '', data: '' }
  });
  const isEditing = Boolean(portionToEdit);

  const waterBillInputRef = useRef<HTMLInputElement>(null);
  const electricBillInputRef = useRef<HTMLInputElement>(null);
  const propertyImage1InputRef = useRef<HTMLInputElement>(null);
  const propertyImage2InputRef = useRef<HTMLInputElement>(null);
  const surveyImageInputRef = useRef<HTMLInputElement>(null);
  const solarPanelPhotoInputRef = useRef<HTMLInputElement>(null);
  const fireSafetyPhotoInputRef = useRef<HTMLInputElement>(null);
  const rainWaterHarvestingPhotoInputRef = useRef<HTMLInputElement>(null);
  const parkingPhotoInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    if (portionToEdit) {
      setFormData(mapPortionToFormState(portionToEdit));
      const backendId = resolvePortionIdentifier(portionToEdit) || portionIdPreview;
      setDisplayPortionId(backendId);
      setLastSavedPortionId(backendId);
    } else {
      setFormData(createEmptyFormState());
      setDisplayPortionId(portionIdPreview);
      setLastSavedPortionId(null);
    }

    setBillUploads({
      waterConnectionBill: { fileName: '', data: '' },
      electricBill: { fileName: '', data: '' }
    });
    setSurveyImages({
      propertyImage1: { fileName: '', data: '' },
      propertyImage2: { fileName: '', data: '' },
      surveyImage: { fileName: '', data: '' },
      solarPanelPhoto: { fileName: '', data: '' },
      fireSafetyPhoto: { fileName: '', data: '' },
      rainWaterHarvestingPhoto: { fileName: '', data: '' },
      parkingPhoto: { fileName: '', data: '' }
    });
    setSuccessMessage(null);
    setError(null);
  }, [portionToEdit, isOpen, portionIdPreview]);

  const handleChange = (field: string, value: any) => {
    setFormData({ ...formData, [field]: value });
  };

  const toNumber = (value: string | number): number => {
    if (typeof value === 'number') {
      return Number.isFinite(value) ? value : 0;
    }
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  };

  const fileToBase64 = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
      reader.onerror = (event) => reject(event);
      reader.readAsDataURL(file);
    });

  const handleBillUpload = async (
    event: React.ChangeEvent<HTMLInputElement>,
    type: 'waterConnectionBill' | 'electricBill'
  ) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    try {
      const base64 = await fileToBase64(file);
      setBillUploads((prev) => ({
        ...prev,
        [type]: {
          fileName: file.name,
          data: base64
        }
      }));
    } catch {
      setError('Unable to read the selected file. Please try again.');
    } finally {
      event.target.value = '';
    }
  };

  const clearBillUpload = (type: 'waterConnectionBill' | 'electricBill') => {
    setBillUploads((prev) => ({
      ...prev,
      [type]: { fileName: '', data: '' }
    }));
  };

  const handleSurveyImageUpload = async (
    event: React.ChangeEvent<HTMLInputElement>,
    type: 'propertyImage1' | 'propertyImage2' | 'surveyImage' | 'solarPanelPhoto' | 'fireSafetyPhoto' | 'rainWaterHarvestingPhoto' | 'parkingPhoto'
  ) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    try {
      const base64 = await fileToBase64(file);
      setSurveyImages((prev) => ({
        ...prev,
        [type]: {
          fileName: file.name,
          data: base64
        }
      }));
    } catch {
      setError('Unable to read the selected file. Please try again.');
    } finally {
      event.target.value = '';
    }
  };

  const clearSurveyImage = (type: 'propertyImage1' | 'propertyImage2' | 'surveyImage' | 'solarPanelPhoto' | 'fireSafetyPhoto' | 'rainWaterHarvestingPhoto' | 'parkingPhoto') => {
    setSurveyImages((prev) => ({
      ...prev,
      [type]: { fileName: '', data: '' }
    }));
  };

  const handleSave = async () => {
    setIsSaving(true);
    setError(null);
    setSuccessMessage(null);

    try {
      const timestamp = new Date().toISOString();
      const existingPortionId = resolvePortionIdentifier(portionToEdit);
      const fallbackPortionId = existingPortionId ?? portionIdPreview;

      const payload: CreatePortionRequest = {
        ...(isEditing && existingPortionId ? { portionId: existingPortionId } : {}),
        buildingId,
        floorNumber: formData.floor_number,
        ptin: formData.ptin,
        ownerName: formData.owner_name,
        doorNo: formData.door_no,
        localityName: formData.locality_name,
        waterConnection: formData.water_connection,
        noOfWaterConnections: formData.no_of_water_connections,
        canNumber: formData.can_number,
        electricityConnection: formData.electricity_connection,
        electricityConnectionCategory: formData.electricity_connection_category,
        noOfElectricityConnections: formData.no_of_electricity_connections,
        usn: formData.usn,
        scNumber: formData.sc_number,
        category: formData.category,
        residentialFloorNumber: toNumber(formData.residential_floor_number),
        residentialType: formData.residential_type,
        residentialAreaSqft: formData.residential_area_sq_ft,
        nonResidentialAreaSqft: formData.non_residential_area_sq_ft,
        totalBuildupAreaSqft: formData.total_buildup_area_sq_ft,
        totalResidentialPlinthAreaSqft: formData.total_residential_plinth_area_sq_ft,
        totalNonResidentialPlinthAreaSqft: formData.total_non_residential_plinth_area_sq_ft,
        residentialOwnerMobileNumber: formData.residential_owner_mobile_number,
        residentialOwnerEmailId: formData.residential_owner_email_id,
        nonResidentialOwnerMobileNumber: formData.non_residential_owner_mobile_number,
        nonResidentialOwnerEmailId: formData.non_residential_owner_email_id,
        nonResidentialFloorNumber: toNumber(formData.non_residential_floor_number),
        nonResidentialUsageOfBuilding: formData.non_residential_usage_of_building,
        nonResidentialFirmShopIndustryName: formData.non_residential_firm_shop_industry_name,
        nonResidentialTradeOwnerAddress: formData.non_residential_trade_owner_address,
        nonResidentialTradeLicenseNumber: formData.non_residential_trade_license_number,
        nonResidentialRccRbAreaSqft: formData.non_residential_rcc_rbc_area_sq_ft,
        nonResidentialAsbestosAreaSqft: formData.non_residential_asbestos_area_sq_ft,
        nonResidentialStoneSlabAreaSqft: formData.non_residential_stone_slab_area_sq_ft,
        surveyorName: formData.surveyor_name,
        respondedName: formData.responded_name,
        respondedStatus: formData.responded_status,
        respondedRemark: formData.responded_remark,
        surveyStartDate: formData.survey_start_date,
        surveyEndDate: formData.survey_end_date,
        surveyStatus: formData.survey_status,
        sendToQaqc: formData.send_to_qaqc,
        waterConnectionBill: billUploads.waterConnectionBill.data || undefined,
        electricBill: billUploads.electricBill.data || undefined,
        propertyImage1: surveyImages.propertyImage1.data || undefined,
        propertyImage2: surveyImages.propertyImage2.data || undefined,
        surveyImage: surveyImages.surveyImage.data || undefined,
        solarPanelPhoto: surveyImages.solarPanelPhoto.data || undefined,
        fireSafetyPhoto: surveyImages.fireSafetyPhoto.data || undefined,
        rainWaterHarvestingPhoto: surveyImages.rainWaterHarvestingPhoto.data || undefined,
        parkingPhoto: surveyImages.parkingPhoto.data || undefined
      };

      let resolvedPortionId = fallbackPortionId;

      if (isEditing) {
        if (!existingPortionId) {
          throw new Error('Portion ID is missing for update.');
        }
        await updatePortion(existingPortionId, payload);
        resolvedPortionId = existingPortionId;
        setSuccessMessage(`Portion updated successfully (ID: ${existingPortionId}).`);
      } else {
        const response = await createPortion(payload);
        resolvedPortionId = response?.portionId || fallbackPortionId;
        setSuccessMessage(`Portion saved successfully (ID: ${resolvedPortionId}).`);
      }

      if (resolvedPortionId) {
        setLastSavedPortionId(resolvedPortionId);
        setDisplayPortionId(resolvedPortionId);
      }

      const portionIdentifier = resolvedPortionId || `portion-${Date.now()}`;

      const newPortion: Feature = {
        id: portionToEdit?.id || portionIdentifier,
        type: 'portion',
        parentId: parentFeatureId || buildingId,
        status: formData.send_to_qaqc ? 'pending_qaqc' : portionToEdit?.status ?? 'draft',
        properties: {
          ...(portionToEdit?.properties ?? {}),
          ...formData,
          portion_id: portionIdentifier,
          portionId: portionIdentifier,
          created_at: portionToEdit?.properties?.created_at || timestamp,
          created_by: portionToEdit?.properties?.created_by || 'John Surveyor',
          updated_at: timestamp,
          updated_by: 'John Surveyor',
          assessment_form_row_id: portionIdentifier
        }
      };

      onPortionCreated(newPortion);
    } catch (apiError) {
      const message =
        apiError instanceof Error ? apiError.message : 'Failed to save portion.';
      setError(message);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEditing ? 'Edit Portion' : 'Add Portion'}</DialogTitle>
          <p className="text-sm text-slate-500">Building: {buildingIdDisplay}</p>
          <div className="mt-2 space-y-1">
            <Label className="text-xs text-slate-500">Portion ID</Label>
            <Input value={displayPortionId} readOnly className="bg-slate-50 cursor-not-allowed" />
            <p className="text-xs text-slate-400">
              {isEditing || lastSavedPortionId
                ? 'This ID was issued by the backend.'
                : 'Auto-generated when you save the portion.'}
            </p>
          </div>
          {successMessage && (
            <div className="rounded-md border border-green-200 bg-green-50 p-2 text-xs text-green-800">
              {successMessage}
            </div>
          )}
        </DialogHeader>

        <Tabs defaultValue="basic" className="flex-1">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="basic">Basic Info</TabsTrigger>
            <TabsTrigger value="utilities">Utilities</TabsTrigger>
            <TabsTrigger value="areas">Areas</TabsTrigger>
            <TabsTrigger value="survey">Survey</TabsTrigger>
          </TabsList>

          <ScrollArea className="mt-4 pr-4">
            {/* Basic Information */}
            <TabsContent value="basic" className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Floor Number</Label>
                  <Input
                    value={formData.floor_number}
                    onChange={(e) => handleChange('floor_number', e.target.value)}
                    placeholder="e.g., G, 1, 2"
                  />
                </div>

                <div className="space-y-2">
                  <Label>PTIN</Label>
                  <Input
                    value={formData.ptin}
                    onChange={(e) => handleChange('ptin', e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label>Owner Name</Label>
                  <Input
                    value={formData.owner_name}
                    onChange={(e) => handleChange('owner_name', e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label>Door No.</Label>
                  <Input
                    value={formData.door_no}
                    onChange={(e) => handleChange('door_no', e.target.value)}
                  />
                </div>

                <div className="space-y-2 col-span-2">
                  <Label>Locality Name</Label>
                  <Input
                    value={formData.locality_name}
                    onChange={(e) => handleChange('locality_name', e.target.value)}
                  />
                </div>

                <div className="space-y-2 col-span-2">
                  <Label>Category</Label>
                  <Select
                    value={formData.category}
                    onValueChange={(value) => handleChange('category', value)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select category" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="residential">Residential</SelectItem>
                      <SelectItem value="commercial">Commercial</SelectItem>
                      <SelectItem value="mixed">Mixed Use</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>Residential Type</Label>
                  <Select
                    value={formData.residential_type}
                    onValueChange={(value) => handleChange('residential_type', value)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select type" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="apartment">Apartment</SelectItem>
                      <SelectItem value="villa">Villa</SelectItem>
                      <SelectItem value="studio">Studio</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>Residential Floor Number</Label>
                  <Input
                    value={formData.residential_floor_number}
                    onChange={(e) => handleChange('residential_floor_number', e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label>Mobile Number</Label>
                  <Input
                    type="tel"
                    value={formData.residential_owner_mobile_number}
                    onChange={(e) => handleChange('residential_owner_mobile_number', e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label>Email ID</Label>
                  <Input
                    type="email"
                    value={formData.residential_owner_email_id}
                    onChange={(e) => handleChange('residential_owner_email_id', e.target.value)}
                  />
                </div>
              </div>
            </TabsContent>

            {/* Utilities */}
            <TabsContent value="utilities" className="space-y-4">
              <div className="space-y-4">
                {/* Water Connection */}
                <div className="border rounded-lg p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <Label>Water Connection</Label>
                    <Switch
                      checked={formData.water_connection}
                      onCheckedChange={(checked) => handleChange('water_connection', checked)}
                    />
                  </div>

                  {formData.water_connection && (
                    <>
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-2">
                          <Label className="text-xs">Number of Connections</Label>
                          <Input
                            type="number"
                            value={formData.no_of_water_connections}
                            onChange={(e) => handleChange('no_of_water_connections', parseInt(e.target.value) || 0)}
                          />
                        </div>
                        <div className="space-y-2">
                          <Label className="text-xs">CAN Number</Label>
                          <Input
                            value={formData.can_number}
                            onChange={(e) => handleChange('can_number', e.target.value)}
                          />
                        </div>
                      </div>
                      <div className="space-y-2">
                        <Label className="text-xs">Water Connection Bill</Label>
                        <input
                          ref={waterBillInputRef}
                          type="file"
                          accept="image/*,application/pdf"
                          className="hidden"
                          onChange={(event) => handleBillUpload(event, 'waterConnectionBill')}
                        />
                        <Button
                          type="button"
                          variant="outline"
                          className="w-full h-16 flex flex-col gap-1"
                          onClick={() => waterBillInputRef.current?.click()}
                        >
                          <FileText className="w-4 h-4 text-slate-400" />
                          <span className="text-xs text-slate-500">
                            {billUploads.waterConnectionBill.fileName || 'Upload Bill'}
                          </span>
                        </Button>
                        {billUploads.waterConnectionBill.fileName && (
                          <div className="flex items-center justify-between text-xs text-slate-500">
                            <span className="truncate pr-2">{billUploads.waterConnectionBill.fileName}</span>
                            <button
                              type="button"
                              className="text-red-500 hover:underline"
                              onClick={() => clearBillUpload('waterConnectionBill')}
                            >
                              Remove
                            </button>
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </div>

                {/* Electricity Connection */}
                <div className="border rounded-lg p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <Label>Electricity Connection</Label>
                    <Switch
                      checked={formData.electricity_connection}
                      onCheckedChange={(checked) => handleChange('electricity_connection', checked)}
                    />
                  </div>

                  {formData.electricity_connection && (
                    <>
                      <div className="space-y-2">
                        <Label className="text-xs">Category</Label>
                        <Select
                          value={formData.electricity_connection_category}
                          onValueChange={(value) => handleChange('electricity_connection_category', value)}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Select category" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="domestic">Domestic</SelectItem>
                            <SelectItem value="commercial">Commercial</SelectItem>
                            <SelectItem value="industrial">Industrial</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-2">
                          <Label className="text-xs">Number of Connections</Label>
                          <Input
                            type="number"
                            value={formData.no_of_electricity_connections}
                            onChange={(e) => handleChange('no_of_electricity_connections', parseInt(e.target.value) || 0)}
                          />
                        </div>
                        <div className="space-y-2">
                          <Label className="text-xs">USN</Label>
                          <Input
                            value={formData.usn}
                            onChange={(e) => handleChange('usn', e.target.value)}
                          />
                        </div>
                      </div>
                      <div className="space-y-2">
                        <Label className="text-xs">SC Number</Label>
                        <Input
                          value={formData.sc_number}
                          onChange={(e) => handleChange('sc_number', e.target.value)}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label className="text-xs">Electric Bill</Label>
                        <input
                          ref={electricBillInputRef}
                          type="file"
                          accept="image/*,application/pdf"
                          className="hidden"
                          onChange={(event) => handleBillUpload(event, 'electricBill')}
                        />
                        <Button
                          type="button"
                          variant="outline"
                          className="w-full h-16 flex flex-col gap-1"
                          onClick={() => electricBillInputRef.current?.click()}
                        >
                          <FileText className="w-4 h-4 text-slate-400" />
                          <span className="text-xs text-slate-500">
                            {billUploads.electricBill.fileName || 'Upload Bill'}
                          </span>
                        </Button>
                        {billUploads.electricBill.fileName && (
                          <div className="flex items-center justify-between text-xs text-slate-500">
                            <span className="truncate pr-2">{billUploads.electricBill.fileName}</span>
                            <button
                              type="button"
                              className="text-red-500 hover:underline"
                              onClick={() => clearBillUpload('electricBill')}
                            >
                              Remove
                            </button>
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </div>
              </div>
            </TabsContent>

            {/* Areas */}
            <TabsContent value="areas" className="space-y-4">
              <div>
                <h4 className="text-sm mb-3">Residential Areas</h4>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label className="text-xs">Residential Area (sq.ft)</Label>
                    <Input
                      type="number"
                      value={formData.residential_area_sq_ft}
                      onChange={(e) => handleChange('residential_area_sq_ft', parseFloat(e.target.value) || 0)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs">Total Residential Plinth Area (sq.ft)</Label>
                    <Input
                      type="number"
                      value={formData.total_residential_plinth_area_sq_ft}
                      onChange={(e) => handleChange('total_residential_plinth_area_sq_ft', parseFloat(e.target.value) || 0)}
                    />
                  </div>
                </div>
              </div>

              <Separator />

              <div>
                <h4 className="text-sm mb-3">Non-Residential Areas</h4>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label className="text-xs">Non-Residential Area (sq.ft)</Label>
                    <Input
                      type="number"
                      value={formData.non_residential_area_sq_ft}
                      onChange={(e) => handleChange('non_residential_area_sq_ft', parseFloat(e.target.value) || 0)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs">Total Non-Residential Plinth Area (sq.ft)</Label>
                    <Input
                      type="number"
                      value={formData.total_non_residential_plinth_area_sq_ft}
                      onChange={(e) => handleChange('total_non_residential_plinth_area_sq_ft', parseFloat(e.target.value) || 0)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs">RCC/RBC Area (sq.ft)</Label>
                    <Input
                      type="number"
                      value={formData.non_residential_rcc_rbc_area_sq_ft}
                      onChange={(e) => handleChange('non_residential_rcc_rbc_area_sq_ft', parseFloat(e.target.value) || 0)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs">Asbestos Area (sq.ft)</Label>
                    <Input
                      type="number"
                      value={formData.non_residential_asbestos_area_sq_ft}
                      onChange={(e) => handleChange('non_residential_asbestos_area_sq_ft', parseFloat(e.target.value) || 0)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs">Stone Slab Area (sq.ft)</Label>
                    <Input
                      type="number"
                      value={formData.non_residential_stone_slab_area_sq_ft}
                      onChange={(e) => handleChange('non_residential_stone_slab_area_sq_ft', parseFloat(e.target.value) || 0)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs">Total Buildup Area (sq.ft)</Label>
                    <Input
                      type="number"
                      value={formData.total_buildup_area_sq_ft}
                      onChange={(e) => handleChange('total_buildup_area_sq_ft', parseFloat(e.target.value) || 0)}
                    />
                  </div>
                </div>
              </div>

              <Separator />

              <div>
                <h4 className="text-sm mb-3">Non-Residential Details</h4>
                <div className="space-y-3">
                  <div className="space-y-2">
                    <Label className="text-xs">Floor Number</Label>
                    <Input
                      value={formData.non_residential_floor_number}
                      onChange={(e) => handleChange('non_residential_floor_number', e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs">Usage of Building</Label>
                    <Input
                      value={formData.non_residential_usage_of_building}
                      onChange={(e) => handleChange('non_residential_usage_of_building', e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs">Firm/Shop/Industry Name</Label>
                    <Input
                      value={formData.non_residential_firm_shop_industry_name}
                      onChange={(e) => handleChange('non_residential_firm_shop_industry_name', e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs">Trade Owner Address</Label>
                    <Textarea
                      value={formData.non_residential_trade_owner_address}
                      onChange={(e) => handleChange('non_residential_trade_owner_address', e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs">Trade License Number</Label>
                    <Input
                      value={formData.non_residential_trade_license_number}
                      onChange={(e) => handleChange('non_residential_trade_license_number', e.target.value)}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-2">
                      <Label className="text-xs">Mobile Number</Label>
                      <Input
                        type="tel"
                        value={formData.non_residential_owner_mobile_number}
                        onChange={(e) => handleChange('non_residential_owner_mobile_number', e.target.value)}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-xs">Email ID</Label>
                      <Input
                        type="email"
                        value={formData.non_residential_owner_email_id}
                        onChange={(e) => handleChange('non_residential_owner_email_id', e.target.value)}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </TabsContent>

            {/* Survey */}
            <TabsContent value="survey" className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Surveyor Name</Label>
                  <Input
                    value={formData.surveyor_name}
                    onChange={(e) => handleChange('surveyor_name', e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label>Survey Status</Label>
                  <Select
                    value={formData.survey_status}
                    onValueChange={(value) => handleChange('survey_status', value)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="pending">Pending</SelectItem>
                      <SelectItem value="in_progress">In Progress</SelectItem>
                      <SelectItem value="completed">Completed</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>Survey Start Date</Label>
                  <Input
                    type="date"
                    value={formData.survey_start_date}
                    onChange={(e) => handleChange('survey_start_date', e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label>Survey End Date</Label>
                  <Input
                    type="date"
                    value={formData.survey_end_date}
                    onChange={(e) => handleChange('survey_end_date', e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label>Responded Name</Label>
                  <Input
                    value={formData.responded_name}
                    onChange={(e) => handleChange('responded_name', e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label>Responded Status</Label>
                  <Input
                    value={formData.responded_status}
                    onChange={(e) => handleChange('responded_status', e.target.value)}
                  />
                </div>

                <div className="space-y-2 col-span-2">
                  <Label>Responded Remark</Label>
                  <Textarea
                    value={formData.responded_remark}
                    onChange={(e) => handleChange('responded_remark', e.target.value)}
                  />
                </div>
              </div>

              <Separator />

              <div>
                <h4 className="text-sm mb-3">Survey Images</h4>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label className="text-xs">Property Image 1</Label>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      ref={propertyImage1InputRef}
                      onChange={(e) => handleSurveyImageUpload(e, 'propertyImage1')}
                    />
                    <Button 
                      type="button"
                      variant="outline" 
                      className="w-full h-20 flex flex-col gap-1"
                      onClick={() => propertyImage1InputRef.current?.click()}
                    >
                      <Camera className="w-4 h-4 text-slate-400" />
                      <span className="text-xs text-slate-500">
                        {surveyImages.propertyImage1.fileName || 'Upload'}
                      </span>
                    </Button>
                    {surveyImages.propertyImage1.fileName && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="w-full text-xs"
                        onClick={() => clearSurveyImage('propertyImage1')}
                      >
                        Clear
                      </Button>
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs">Property Image 2</Label>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      ref={propertyImage2InputRef}
                      onChange={(e) => handleSurveyImageUpload(e, 'propertyImage2')}
                    />
                    <Button 
                      type="button"
                      variant="outline" 
                      className="w-full h-20 flex flex-col gap-1"
                      onClick={() => propertyImage2InputRef.current?.click()}
                    >
                      <Camera className="w-4 h-4 text-slate-400" />
                      <span className="text-xs text-slate-500">
                        {surveyImages.propertyImage2.fileName || 'Upload'}
                      </span>
                    </Button>
                    {surveyImages.propertyImage2.fileName && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="w-full text-xs"
                        onClick={() => clearSurveyImage('propertyImage2')}
                      >
                        Clear
                      </Button>
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs">Survey Image</Label>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      ref={surveyImageInputRef}
                      onChange={(e) => handleSurveyImageUpload(e, 'surveyImage')}
                    />
                    <Button 
                      type="button"
                      variant="outline" 
                      className="w-full h-20 flex flex-col gap-1"
                      onClick={() => surveyImageInputRef.current?.click()}
                    >
                      <Camera className="w-4 h-4 text-slate-400" />
                      <span className="text-xs text-slate-500">
                        {surveyImages.surveyImage.fileName || 'Upload'}
                      </span>
                    </Button>
                    {surveyImages.surveyImage.fileName && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="w-full text-xs"
                        onClick={() => clearSurveyImage('surveyImage')}
                      >
                        Clear
                      </Button>
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs">Solar Panel Photo</Label>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      ref={solarPanelPhotoInputRef}
                      onChange={(e) => handleSurveyImageUpload(e, 'solarPanelPhoto')}
                    />
                    <Button 
                      type="button"
                      variant="outline" 
                      className="w-full h-20 flex flex-col gap-1"
                      onClick={() => solarPanelPhotoInputRef.current?.click()}
                    >
                      <Camera className="w-4 h-4 text-slate-400" />
                      <span className="text-xs text-slate-500">
                        {surveyImages.solarPanelPhoto.fileName || 'Upload'}
                      </span>
                    </Button>
                    {surveyImages.solarPanelPhoto.fileName && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="w-full text-xs"
                        onClick={() => clearSurveyImage('solarPanelPhoto')}
                      >
                        Clear
                      </Button>
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs">Fire Safety Photo</Label>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      ref={fireSafetyPhotoInputRef}
                      onChange={(e) => handleSurveyImageUpload(e, 'fireSafetyPhoto')}
                    />
                    <Button 
                      type="button"
                      variant="outline" 
                      className="w-full h-20 flex flex-col gap-1"
                      onClick={() => fireSafetyPhotoInputRef.current?.click()}
                    >
                      <Camera className="w-4 h-4 text-slate-400" />
                      <span className="text-xs text-slate-500">
                        {surveyImages.fireSafetyPhoto.fileName || 'Upload'}
                      </span>
                    </Button>
                    {surveyImages.fireSafetyPhoto.fileName && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="w-full text-xs"
                        onClick={() => clearSurveyImage('fireSafetyPhoto')}
                      >
                        Clear
                      </Button>
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs">Rain Water Harvesting Photo</Label>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      ref={rainWaterHarvestingPhotoInputRef}
                      onChange={(e) => handleSurveyImageUpload(e, 'rainWaterHarvestingPhoto')}
                    />
                    <Button 
                      type="button"
                      variant="outline" 
                      className="w-full h-20 flex flex-col gap-1"
                      onClick={() => rainWaterHarvestingPhotoInputRef.current?.click()}
                    >
                      <Camera className="w-4 h-4 text-slate-400" />
                      <span className="text-xs text-slate-500">
                        {surveyImages.rainWaterHarvestingPhoto.fileName || 'Upload'}
                      </span>
                    </Button>
                    {surveyImages.rainWaterHarvestingPhoto.fileName && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="w-full text-xs"
                        onClick={() => clearSurveyImage('rainWaterHarvestingPhoto')}
                      >
                        Clear
                      </Button>
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs">Parking Photo</Label>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      ref={parkingPhotoInputRef}
                      onChange={(e) => handleSurveyImageUpload(e, 'parkingPhoto')}
                    />
                    <Button 
                      type="button"
                      variant="outline" 
                      className="w-full h-20 flex flex-col gap-1"
                      onClick={() => parkingPhotoInputRef.current?.click()}
                    >
                      <Camera className="w-4 h-4 text-slate-400" />
                      <span className="text-xs text-slate-500">
                        {surveyImages.parkingPhoto.fileName || 'Upload'}
                      </span>
                    </Button>
                    {surveyImages.parkingPhoto.fileName && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="w-full text-xs"
                        onClick={() => clearSurveyImage('parkingPhoto')}
                      >
                        Clear
                      </Button>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                <Label className="text-xs">Send to QA/QC</Label>
                <Switch
                  checked={formData.send_to_qaqc}
                  onCheckedChange={(checked) => handleChange('send_to_qaqc', checked)}
                />
              </div>
            </TabsContent>
          </ScrollArea>
        </Tabs>

        {error && <p className="text-sm text-red-500">{error}</p>}

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={isSaving}>
            {isSaving ? 'Saving...' : isEditing ? 'Update Portion' : 'Save Portion'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
