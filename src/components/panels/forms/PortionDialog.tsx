import React, { useRef, useState } from 'react';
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
import { createPortion, CreatePortionRequest } from '../../../api/portionApi';

interface PortionDialogProps {
  isOpen: boolean;
  onClose: () => void;
  buildingId: string;
  buildingIdDisplay: string;
  onPortionCreated: (portion: Feature) => void;
  existingPortions: Feature[];
}

export default function PortionDialog({
  isOpen,
  onClose,
  buildingId,
  buildingIdDisplay,
  onPortionCreated,
  existingPortions
}: PortionDialogProps) {
  const [formData, setFormData] = useState({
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
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [billUploads, setBillUploads] = useState({
    waterConnectionBill: { fileName: '', data: '' },
    electricBill: { fileName: '', data: '' }
  });

  const waterBillInputRef = useRef<HTMLInputElement>(null);
  const electricBillInputRef = useRef<HTMLInputElement>(null);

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

  const handleSave = async () => {
    setIsSaving(true);
    setError(null);

    try {
      const timestamp = new Date().toISOString();
      const portionNumber = existingPortions.length + 1;
      const portionId = `${buildingIdDisplay}-PT${String(portionNumber).padStart(2, '0')}`;

      const payload: CreatePortionRequest = {
        portionId,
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
        electricBill: billUploads.electricBill.data || undefined
      };

      await createPortion(payload);

      const newPortion: Feature = {
        id: `portion-${Date.now()}`,
        type: 'portion',
        parentId: buildingId,
        status: formData.send_to_qaqc ? 'pending_qaqc' : 'draft',
        properties: {
          ...formData,
          created_at: timestamp,
          created_by: 'John Surveyor',
          updated_at: timestamp,
          updated_by: 'John Surveyor',
          assessment_form_row_id: portionId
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
          <DialogTitle>Add Portion</DialogTitle>
          <p className="text-sm text-slate-500">Building: {buildingIdDisplay}</p>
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
                    <Button variant="outline" className="w-full h-20 flex flex-col gap-1">
                      <Camera className="w-4 h-4 text-slate-400" />
                      <span className="text-xs text-slate-500">Upload</span>
                    </Button>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs">Property Image 2</Label>
                    <Button variant="outline" className="w-full h-20 flex flex-col gap-1">
                      <Camera className="w-4 h-4 text-slate-400" />
                      <span className="text-xs text-slate-500">Upload</span>
                    </Button>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs">Survey Image</Label>
                    <Button variant="outline" className="w-full h-20 flex flex-col gap-1">
                      <Camera className="w-4 h-4 text-slate-400" />
                      <span className="text-xs text-slate-500">Upload</span>
                    </Button>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs">Solar Panel Photo</Label>
                    <Button variant="outline" className="w-full h-20 flex flex-col gap-1">
                      <Camera className="w-4 h-4 text-slate-400" />
                      <span className="text-xs text-slate-500">Upload</span>
                    </Button>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs">Fire Safety Photo</Label>
                    <Button variant="outline" className="w-full h-20 flex flex-col gap-1">
                      <Camera className="w-4 h-4 text-slate-400" />
                      <span className="text-xs text-slate-500">Upload</span>
                    </Button>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs">Rain Water Harvesting Photo</Label>
                    <Button variant="outline" className="w-full h-20 flex flex-col gap-1">
                      <Camera className="w-4 h-4 text-slate-400" />
                      <span className="text-xs text-slate-500">Upload</span>
                    </Button>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs">Parking Photo</Label>
                    <Button variant="outline" className="w-full h-20 flex flex-col gap-1">
                      <Camera className="w-4 h-4 text-slate-400" />
                      <span className="text-xs text-slate-500">Upload</span>
                    </Button>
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
            {isSaving ? 'Saving...' : 'Save Portion'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
