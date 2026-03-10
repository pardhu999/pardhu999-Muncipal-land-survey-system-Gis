import React, { useRef, useState, useEffect } from 'react';
import { Feature } from '../types';
import { X, Save, Trash2, Send, Plus, Lock, CheckCircle, XCircle, Clock } from 'lucide-react';
import { Button } from '../ui/button';
import { ScrollArea } from '../ui/scroll-area';
import { Separator } from '../ui/separator';
import { Label } from '../ui/label';
import { Badge } from '../ui/badge';
import ParcelForm, { ParcelFormHandle } from './forms/ParcelForm';
import BuildingForm, { BuildingFormHandle } from './forms/BuildingForm';
import PortionDialog from './forms/PortionDialog';

// Portion Details View Component
function PortionDetailsView({ feature }: { feature: Feature }) {
  const props = feature.properties;
  
  return (
    <div className="space-y-4">
      {/* Basic Info */}
      <div>
        <h3 className="text-sm text-slate-700 mb-3">Basic Information</h3>
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div>
            <Label className="text-xs text-slate-500">Owner Name</Label>
            <div className="text-slate-800 mt-1">{props.owner_name || 'N/A'}</div>
          </div>
          <div>
            <Label className="text-xs text-slate-500">Door No.</Label>
            <div className="text-slate-800 mt-1">{props.door_no || 'N/A'}</div>
          </div>
          <div>
            <Label className="text-xs text-slate-500">Floor Number</Label>
            <div className="text-slate-800 mt-1">{props.floor_number || 'N/A'}</div>
          </div>
          <div>
            <Label className="text-xs text-slate-500">Category</Label>
            <div className="text-slate-800 mt-1">{props.category || 'N/A'}</div>
          </div>
          <div>
            <Label className="text-xs text-slate-500">PTIN</Label>
            <div className="text-slate-800 mt-1">{props.ptin || 'N/A'}</div>
          </div>
          <div>
            <Label className="text-xs text-slate-500">Locality</Label>
            <div className="text-slate-800 mt-1">{props.locality_name || 'N/A'}</div>
          </div>
        </div>
      </div>

      <Separator />

      {/* Utilities */}
      <div>
        <h3 className="text-sm text-slate-700 mb-3">Utilities</h3>
        <div className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-slate-600">Water Connection:</span>
            <span className="text-slate-800">{props.water_connection ? `Yes (${props.no_of_water_connections})` : 'No'}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-600">Electricity:</span>
            <span className="text-slate-800">{props.electricity_connection ? `Yes (${props.electricity_connection_category})` : 'No'}</span>
          </div>
          {props.water_connection && (
            <div className="flex justify-between">
              <span className="text-slate-600">CAN Number:</span>
              <span className="text-slate-800">{props.can_number || 'N/A'}</span>
            </div>
          )}
        </div>
      </div>

      <Separator />

      {/* Areas */}
      <div>
        <h3 className="text-sm text-slate-700 mb-3">Area Details</h3>
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div>
            <Label className="text-xs text-slate-500">Residential Area (sq.ft)</Label>
            <div className="text-slate-800 mt-1">{props.residential_area_sq_ft || 0}</div>
          </div>
          <div>
            <Label className="text-xs text-slate-500">Non-Residential Area (sq.ft)</Label>
            <div className="text-slate-800 mt-1">{props.non_residential_area_sq_ft || 0}</div>
          </div>
          <div>
            <Label className="text-xs text-slate-500">Total Buildup Area (sq.ft)</Label>
            <div className="text-slate-800 mt-1">{props.total_buildup_area_sq_ft || 0}</div>
          </div>
        </div>
      </div>

      <Separator />

      {/* Survey Info */}
      <div>
        <h3 className="text-sm text-slate-700 mb-3">Survey Information</h3>
        <div className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-slate-600">Surveyor:</span>
            <span className="text-slate-800">{props.surveyor_name || 'N/A'}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-600">Status:</span>
            <span className="text-slate-800 capitalize">{props.survey_status || 'Pending'}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-600">Start Date:</span>
            <span className="text-slate-800">{props.survey_start_date || 'N/A'}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// Generic Feature Details View for ward_boundary and other types
function GenericFeatureView({ feature }: { feature: Feature }) {
  const props = feature.properties;
  
  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-sm text-slate-700 mb-3">Feature Information</h3>
        <div className="space-y-3 text-sm">
          {props.PCL_ID && (
            <div className="flex justify-between">
              <span className="text-slate-600">PCL ID:</span>
              <span className="text-slate-800 font-medium">{props.PCL_ID}</span>
            </div>
          )}
          {props.name && (
            <div className="flex justify-between">
              <span className="text-slate-600">Name:</span>
              <span className="text-slate-800">{props.name}</span>
            </div>
          )}
          {props.wardNumber && (
            <div className="flex justify-between">
              <span className="text-slate-600">Ward Number:</span>
              <span className="text-slate-800">{props.wardNumber}</span>
            </div>
          )}
          {props.fileType && (
            <div className="flex justify-between">
              <span className="text-slate-600">Type:</span>
              <span className="text-slate-800">{props.fileType}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

interface FeaturePanelProps {
  feature: Feature | null;
  isOpen: boolean;
  onClose: () => void;
  onUpdate: (feature: Feature) => void;
  onDelete: (featureId: string) => void;
  onAddPortion: (portion: Feature) => void;
  features: Feature[];
  isEditModeActive: boolean;
}

export default function FeaturePanel({
  feature,
  isOpen,
  onClose,
  onUpdate,
  onDelete,
  onAddPortion,
  features,
  isEditModeActive
}: FeaturePanelProps) {
  const [isPortionDialogOpen, setIsPortionDialogOpen] = useState(false);
  const [portionToEdit, setPortionToEdit] = useState<Feature | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isSubmittingToQaqc, setIsSubmittingToQaqc] = useState(false);
  const [hasSaved, setHasSaved] = useState(false);
  const parcelFormRef = useRef<ParcelFormHandle | null>(null);
  const buildingFormRef = useRef<BuildingFormHandle | null>(null);
  const isParcel = feature?.type === 'parcel';
  const isParcelAlreadyCreated = isParcel && !!(feature.properties?.parcel_id || feature.properties?.PCL_ID);

  // Reset hasSaved when feature changes so each parcel/building gets Save → Submit flow
  useEffect(() => {
    setHasSaved(false);
  }, [feature?.id]);

  // When user selects a portion, open Add Portion form (dialog) directly instead of showing PortionDetailsView
  useEffect(() => {
    if (feature?.type === 'portion') {
      setPortionToEdit(feature);
      setIsPortionDialogOpen(true);
    } else if (feature?.type !== 'building') {
      setIsPortionDialogOpen(false);
      setPortionToEdit(null);
    }
  }, [feature?.type, feature?.id]);

  if (!isOpen || !feature) return null;

  const parentBuildingForPortion = feature.type === 'portion'
    ? features.find((f): f is Feature => f.type === 'building' && f.id === feature.parentId)
    : null;
  const displayFeature = feature.type === 'portion' && parentBuildingForPortion ? parentBuildingForPortion : feature;

  const handleSave = async () => {
    setIsSaving(true);
    try {
      // Just save locally, don't call API
      const updatedFeature = {
        ...feature,
        properties: {
          ...feature.properties,
          updated_at: new Date().toISOString()
        }
      };
      onUpdate(updatedFeature);
      setHasSaved(true);
    } finally {
      setIsSaving(false);
    }
  };

  const handleSubmit = async () => {
    setIsSaving(true);
    try {
      // Now call the API to submit
      if (feature.type === 'parcel') {
        if (parcelFormRef.current) {
          await parcelFormRef.current.submit();
        }
      } else if (feature.type === 'building') {
        if (buildingFormRef.current) {
          await buildingFormRef.current.submit();
        }
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handlePrimaryAction = async () => {
    if (!canEdit || isSaving) return;
    if (hasSaved) {
      await handleSubmit();
    } else {
      await handleSave();
    }
  };

  const handleDelete = () => {
    if (confirm(`Are you sure you want to delete this ${feature.type}?`)) {
      onDelete(feature.id);
    }
  };

  const handleSubmitToQAQC = async () => {
    if (feature.type === 'parcel') {
      if (!parcelFormRef.current) return;
      setIsSubmittingToQaqc(true);
      const success = await parcelFormRef.current.submit({ sendToQaqc: true });
      if (!success) {
        setIsSubmittingToQaqc(false);
        return;
      }
    } else if (feature.type === 'building') {
      if (!buildingFormRef.current) return;
      // Set send_to_qaqc to true before submitting
      const featureWithQaqc = {
        ...feature,
        properties: {
          ...feature.properties,
          send_to_qaqc: true
        }
      };
      onUpdate(featureWithQaqc);
      setIsSubmittingToQaqc(true);
      const success = await buildingFormRef.current.submit({ sendToQaqc: true });
      if (!success) {
        setIsSubmittingToQaqc(false);
        return;
      }
    }

    const updatedFeature = {
      ...feature,
      status: 'pending_qaqc' as const,
      properties: {
        ...feature.properties,
        send_to_qaqc: true,
        updated_at: new Date().toISOString(),
        updated_by: feature.properties.created_by || 'John Surveyor'
      }
    };
    onUpdate(updatedFeature);
    setIsSubmittingToQaqc(false);
    onClose();
  };

  const getPortionsForBuilding = (buildingId: string) => {
    return features.filter(f => f.type === 'portion' && f.parentId === buildingId);
  };

  const getStatusBadge = () => {
    switch (feature.status) {
      case 'draft':
        return (
          <Badge variant="outline" className="gap-1 bg-slate-50 text-slate-700 border-slate-300">
            <Clock className="w-3 h-3" />
            Draft
          </Badge>
        );
      case 'pending_qaqc':
        return (
          <Badge variant="outline" className="gap-1 bg-yellow-50 text-yellow-700 border-yellow-300">
            <Clock className="w-3 h-3" />
            Pending QA/QC
          </Badge>
        );
      case 'approved':
        return (
          <Badge variant="outline" className="gap-1 bg-green-50 text-green-700 border-green-300">
            <CheckCircle className="w-3 h-3" />
            Approved
          </Badge>
        );
      case 'rejected':
        return (
          <Badge variant="outline" className="gap-1 bg-red-50 text-red-700 border-red-300">
            <XCircle className="w-3 h-3" />
            Rejected
          </Badge>
        );
      default:
        return null;
    }
  };

  const canEdit = feature.status === 'draft' || feature.status === 'rejected' || feature.status === 'approved';

  const openPortionDialog = (portion?: Feature) => {
    setPortionToEdit(portion ?? null);
    setIsPortionDialogOpen(true);
  };

  const closePortionDialog = () => {
    setIsPortionDialogOpen(false);
    setPortionToEdit(null);
  };

  return (
    <>
      <div className="w-96 min-h-0 bg-white border-l border-slate-200 flex flex-col shadow-2xl">
        {/* Panel Header */}
        <div className="px-4 py-4 border-b border-slate-200 bg-linear-to-r from-slate-50 to-white">
          <div className="flex items-center justify-between">
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-1">
                <h2 className="text-slate-800 capitalize">{feature.type} Details</h2>
                {getStatusBadge()}
              </div>
              <p className="text-xs text-slate-500">
                {feature.type === 'parcel' && (feature.properties.parcel_id || feature.properties.PCL_ID ? (feature.properties.parcel_id || feature.properties.PCL_ID) : 'New Parcel')}
                {feature.type === 'building' && (feature.properties.BLD_ID || feature.properties.building_id || feature.properties.building_row_id || feature.id || 'Unnamed Building')}
                {feature.type === 'portion' && (feature.properties.ptin || feature.properties.assessment_form_row_id || `Portion for ${feature.parentId || 'Unknown'}`)}
                {feature.type === 'ward_boundary' && (feature.properties.name || feature.properties.WRD_NAME || feature.id || 'Ward Boundary')}
                {!['parcel', 'building', 'portion', 'ward_boundary'].includes(feature.type) && (feature.properties.PCL_ID || feature.properties.name || feature.id || 'Feature')}
              </p>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 hover:bg-slate-100 rounded-lg transition-colors"
              title="Close Panel"
            >
              <X className="w-5 h-5 text-slate-600" />
            </button>
          </div>
          
          {/* Status messages */}
          {feature.status === 'pending_qaqc' && (
            <div className="mt-3 p-2 bg-yellow-50 border border-yellow-200 rounded-lg">
              <p className="text-xs text-yellow-800 flex items-center gap-1">
                <Lock className="w-3 h-3" />
                This feature is locked for QA/QC review. Editing is disabled.
              </p>
            </div>
          )}
          
          {feature.status === 'rejected' && feature.qaqc_remarks && (
            <div className="mt-3 p-2 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-xs text-red-800 font-medium">Rejected by QA/QC:</p>
              <p className="text-xs text-red-700 mt-1">{feature.qaqc_remarks}</p>
            </div>
          )}

          {feature.status === 'approved' && (
            <div className="mt-3 p-2 bg-green-50 border border-green-200 rounded-lg">
              <p className="text-xs text-green-800 flex items-center gap-1">
                <CheckCircle className="w-3 h-3" />
                Approved {feature.qaqc_approved_by && `by ${feature.qaqc_approved_by}`}
                {feature.qaqc_approved_at && ` on ${new Date(feature.qaqc_approved_at).toLocaleString()}`}
              </p>
            </div>
          )}
        </div>

        {/* Feature Info Bar */}
        {feature.area && (
          <div className="px-4 py-3 bg-linear-to-r from-blue-50 to-indigo-50 border-b border-blue-100">
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-600">Calculated Area:</span>
              <span className="text-blue-900 font-medium">{feature.area.toFixed(2)} m²</span>
            </div>
          </div>
        )}

        {/* Form Content - entire form scrolls including buttons; map stays fixed */}
        <ScrollArea className="flex-1 min-h-0 overflow-hidden">
          <div className="p-4 pb-4 flex flex-col gap-4">
            {feature.type === 'parcel' && (
              <ParcelForm
                feature={feature}
                onUpdate={onUpdate}
                readOnly={!canEdit}
                ref={parcelFormRef}
                isEditModeActive={isEditModeActive}
              />
            )}
            
            {(feature.type === 'building' || (feature.type === 'portion' && parentBuildingForPortion)) && (
              <BuildingForm
                ref={buildingFormRef}
                feature={displayFeature}
                onUpdate={onUpdate}
                portions={getPortionsForBuilding(displayFeature.id)}
                onManagePortions={() => openPortionDialog()}
                onEditPortion={openPortionDialog}
                parentParcel={
                  features.find(
                    f => {
                      if (f.type !== 'parcel') return false;
                      // Exclude zone/boundary features
                      const idOrName = f.id || f.properties?.name || f.properties?.parcel_id || '';
                      const str = String(idOrName).toUpperCase();
                      const isZoneBoundary =
                        str.includes('ZONE-BOUNDARY') ||
                        str.includes('ZONE_BOUNDARY') ||
                        str.includes('BOUNDARY') ||
                        str.startsWith('ZONE-') ||
                        str.startsWith('ZONE_') ||
                        str.includes('SECTOR-BOUNDARY') ||
                        str.includes('SECTOR_BOUNDARY');
                      if (isZoneBoundary) return false;
                      return (
                        f.id === displayFeature.parentId ||
                        f.properties?.parcel_id === displayFeature.properties?.parent_parcel_id ||
                        f.properties?.parcel_row_id === displayFeature.properties?.parent_parcel_id
                      );
                    }
                  ) || null
                }
                readOnly={!canEdit}
                isEditModeActive={isEditModeActive}
              />
            )}

            {feature.type === 'portion' && !parentBuildingForPortion && (
              <PortionDetailsView feature={feature} />
            )}

            {!['parcel', 'building', 'portion'].includes(feature.type) && (
              <GenericFeatureView feature={feature} />
            )}

            {/* Action Buttons - inside scroll so whole form scrolls together */}
            <div className="border-t border-slate-200 pt-4 mt-2 space-y-2">
          {(feature.type === 'building' || (feature.type === 'portion' && parentBuildingForPortion)) && canEdit && (
            <>
              <Button
                onClick={() => openPortionDialog()}
                className="w-full gap-2 bg-linear-to-r from-purple-600 to-purple-700 hover:from-purple-700 hover:to-purple-800"
              >
                <Plus className="w-4 h-4" />
                Add Portion (Property Unit)
              </Button>
              <p className="text-xs text-slate-500 text-center">
                Portions are property units within this building
              </p>
            </>
          )}
          
          {feature.status === 'draft' || feature.status === 'rejected' ? (
            <>
              <div className="flex gap-2">
                <Button
                  onClick={handlePrimaryAction}
                  className="flex-1 gap-2"
                  disabled={!canEdit || isSaving}
                >
                  <Save className="w-4 h-4" />
                {isSaving
                  ? hasSaved
                    ? 'Submitting...'
                    : 'Saving...'
                  : hasSaved
                    ? 'Submit'
                    : 'Save'}
                </Button>
                
                <Button
                  onClick={handleSubmitToQAQC}
                  variant="outline"
                  className="flex-1 gap-2 border-blue-300 text-blue-700 hover:bg-blue-50"
                  disabled={isSubmittingToQaqc}
                >
                  <Send className="w-4 h-4" />
                  {isSubmittingToQaqc ? 'Submitting...' : 'Submit to QA/QC'}
                </Button>
              </div>

              <Button
                onClick={handleDelete}
                variant="destructive"
                className="w-full gap-2"
              >
                <Trash2 className="w-4 h-4" />
                Delete {feature.type}
              </Button>
            </>
          ) : feature.status === 'pending_qaqc' ? (
            <div className="p-3 bg-yellow-50 border border-yellow-200 rounded-lg text-center">
              <Lock className="w-5 h-5 text-yellow-600 mx-auto mb-2" />
              <p className="text-sm text-yellow-800 font-medium">Awaiting QA/QC Review</p>
              <p className="text-xs text-yellow-700 mt-1">
                This feature is locked and cannot be edited until review is complete.
              </p>
            </div>
          ) : feature.status === 'approved' ? (
            <>
              <Button
                onClick={handleSave}
                className="w-full gap-2"
                disabled={isSaving}
              >
                <Save className="w-4 h-4" />
                {isSaving ? 'Saving...' : (hasSaved ? 'Submit Changes' : 'Save Changes')}
              </Button>
              <p className="text-xs text-slate-500 text-center">
                This approved feature can still be edited if needed
              </p>
            </>
          ) : null}
            </div>
          </div>
        </ScrollArea>
      </div>

      {/* Portion Dialog - when building selected, or when portion selected (open Add/Edit Portion form directly) */}
      {(feature.type === 'building' || (feature.type === 'portion' && parentBuildingForPortion)) && (
        <PortionDialog
          isOpen={isPortionDialogOpen}
          onClose={closePortionDialog}
          buildingId={displayFeature.properties?.building_id || displayFeature.properties?.BLD_ID || displayFeature.id}
          parentFeatureId={displayFeature.id}
          buildingIdDisplay={displayFeature.properties?.building_id || displayFeature.properties?.BLD_ID || displayFeature.id}
          parcelId={displayFeature.properties?.parcel_id || displayFeature.properties?.pclId}
          onPortionCreated={(portion) => {
            onAddPortion(portion);
          }}
          existingPortions={getPortionsForBuilding(displayFeature.id)}
          portionToEdit={feature.type === 'portion' ? feature : portionToEdit}
        />
      )}
    </>
  );
}
