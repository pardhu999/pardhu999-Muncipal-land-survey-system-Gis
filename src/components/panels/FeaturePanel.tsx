import React, { useRef, useState, useEffect } from 'react';
import { Feature } from '../types';
import { X, Save, Trash2, Send, Plus, Lock, CheckCircle, XCircle, Clock } from 'lucide-react';
import { Button } from '../ui/button';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '../ui/alert-dialog';
import { ScrollArea } from '../ui/scroll-area';
import { Separator } from '../ui/separator';
import { Label } from '../ui/label';
import { Badge } from '../ui/badge';
import ParcelForm, { ParcelFormHandle } from './forms/ParcelForm';
import BuildingForm, { BuildingFormHandle } from './forms/BuildingForm';
import PortionDialog from './forms/PortionDialog';
import { deleteParcel } from '../../api/config/parcelapi';
import { deleteBuilding } from '../../api/config/Buildingapi';
import { FEATURE_PANEL, COMMON, TOOLTIPS, PORTION_DIALOG, CONFIRM, ERRORS, PORTION_DETAILS } from '../../constants/strings';
import { toast } from 'sonner';

// Portion Details View Component
function PortionDetailsView({ feature }: { feature: Feature }) {
  const props = feature.properties;
  
  return (
    <div className="space-y-4">
      {/* Basic Info */}
      <div>
        <h3 className="text-sm text-slate-700 mb-3">{PORTION_DETAILS.BASIC_INFORMATION}</h3>
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div>
            <Label className="text-xs text-slate-500">{PORTION_DETAILS.OWNER_NAME}</Label>
            <div className="text-slate-800 mt-1">{props.owner_name || PORTION_DETAILS.UNKNOWN}</div>
          </div>
          <div>
            <Label className="text-xs text-slate-500">{PORTION_DETAILS.DOOR_NO}</Label>
            <div className="text-slate-800 mt-1">{props.door_no || PORTION_DETAILS.UNKNOWN}</div>
          </div>
          <div>
            <Label className="text-xs text-slate-500">{PORTION_DETAILS.FLOOR_NUMBER}</Label>
            <div className="text-slate-800 mt-1">{props.floor_number || PORTION_DETAILS.UNKNOWN}</div>
          </div>
          <div>
            <Label className="text-xs text-slate-500">{PORTION_DETAILS.CATEGORY}</Label>
            <div className="text-slate-800 mt-1">{props.category || PORTION_DETAILS.UNKNOWN}</div>
          </div>
          <div>
            <Label className="text-xs text-slate-500">{PORTION_DETAILS.PTIN}</Label>
            <div className="text-slate-800 mt-1">{props.ptin || PORTION_DETAILS.UNKNOWN}</div>
          </div>
          <div>
            <Label className="text-xs text-slate-500">{PORTION_DETAILS.LOCALITY}</Label>
            <div className="text-slate-800 mt-1">{props.locality_name || PORTION_DETAILS.UNKNOWN}</div>
          </div>
        </div>
      </div>

      <Separator />

      {/* Utilities */}
      <div>
        <h3 className="text-sm text-slate-700 mb-3">{PORTION_DETAILS.UTILITIES}</h3>
        <div className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-slate-600">{PORTION_DETAILS.WATER_CONNECTION}</span>
            <span className="text-slate-800">{props.water_connection ? `Yes (${props.no_of_water_connections})` : COMMON.NO}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-600">{PORTION_DETAILS.ELECTRICITY}</span>
            <span className="text-slate-800">{props.electricity_connection ? `Yes (${props.electricity_connection_category})` : COMMON.NO}</span>
          </div>
          {props.water_connection && (
            <div className="flex justify-between">
              <span className="text-slate-600">{PORTION_DETAILS.CAN_NUMBER}</span>
              <span className="text-slate-800">{props.can_number || PORTION_DETAILS.UNKNOWN}</span>
            </div>
          )}
        </div>
      </div>

      <Separator />

      {/* Areas */}
      <div>
        <h3 className="text-sm text-slate-700 mb-3">{PORTION_DETAILS.AREA_DETAILS}</h3>
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div>
            <Label className="text-xs text-slate-500">{PORTION_DETAILS.RESIDENTIAL_AREA}</Label>
            <div className="text-slate-800 mt-1">{props.residential_area_sq_ft || 0}</div>
          </div>
          <div>
            <Label className="text-xs text-slate-500">{PORTION_DETAILS.NON_RESIDENTIAL_AREA}</Label>
            <div className="text-slate-800 mt-1">{props.non_residential_area_sq_ft || 0}</div>
          </div>
          <div>
            <Label className="text-xs text-slate-500">{PORTION_DETAILS.TOTAL_BUILDUP_AREA}</Label>
            <div className="text-slate-800 mt-1">{props.total_buildup_area_sq_ft || 0}</div>
          </div>
        </div>
      </div>

      <Separator />

      {/* Survey Info */}
      <div>
        <h3 className="text-sm text-slate-700 mb-3">{PORTION_DETAILS.SURVEY_INFORMATION}</h3>
        <div className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-slate-600">{PORTION_DETAILS.SURVEYOR}</span>
            <span className="text-slate-800">{props.surveyor_name || PORTION_DETAILS.UNKNOWN}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-600">{PORTION_DETAILS.STATUS}</span>
            <span className="text-slate-800 capitalize">{props.survey_status || COMMON.PENDING}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-600">{PORTION_DETAILS.START_DATE}</span>
            <span className="text-slate-800">{props.survey_start_date || PORTION_DETAILS.UNKNOWN}</span>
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
        <h3 className="text-sm text-slate-700 mb-3">{PORTION_DETAILS.FEATURE_INFORMATION}</h3>
        <div className="space-y-3 text-sm">
          {props.PCL_ID && (
            <div className="flex justify-between">
              <span className="text-slate-600">{PORTION_DETAILS.PCL_ID}</span>
              <span className="text-slate-800 font-medium">{props.PCL_ID}</span>
            </div>
          )}
          {props.name && (
            <div className="flex justify-between">
              <span className="text-slate-600">{PORTION_DETAILS.NAME}</span>
              <span className="text-slate-800">{props.name}</span>
            </div>
          )}
          {props.wardNumber && (
            <div className="flex justify-between">
              <span className="text-slate-600">{PORTION_DETAILS.WARD_NUMBER}</span>
              <span className="text-slate-800">{props.wardNumber}</span>
            </div>
          )}
          {props.fileType && (
            <div className="flex justify-between">
              <span className="text-slate-600">{PORTION_DETAILS.TYPE}</span>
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
  const [isPortionDialogOpen, setIsPortionDialogOpen] = useState(false);
  const [portionToEdit, setPortionToEdit] = useState<Feature | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [hasSaved, setHasSaved] = useState(false);
  const parcelFormRef = useRef<ParcelFormHandle | null>(null);
  const buildingFormRef = useRef<BuildingFormHandle | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleteSaving, setDeleteSaving] = useState(false);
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

  const performDelete = async () => {
    setDeleteSaving(true);
    try {
      if (feature.type === 'parcel') {
        const parcelId =
          feature.properties.parcel_id ||
          feature.properties.parcel_row_id ||
          feature.properties.PCL_ID;

        if (parcelId) {
          await deleteParcel(parcelId);
        }
      } else if (feature.type === 'building') {
        const buildingId =
          feature.properties.building_id ||
          feature.properties.building_row_id ||
          feature.properties.BLD_ID;

        if (buildingId) {
          await deleteBuilding(buildingId);
        }
      }

      onDelete(feature.id);
      setDeleteDialogOpen(false);
    } catch (error) {
      const baseMessage =
        feature.type === 'building'
          ? ERRORS.FAILED_TO_DELETE_BUILDING
          : ERRORS.FAILED_TO_DELETE_PARCEL;
      toast.error(error instanceof Error ? error.message || baseMessage : baseMessage);
    } finally {
      setDeleteSaving(false);
    }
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
            {PORTION_DETAILS.STATUS_DRAFT}
          </Badge>
        );
      case 'pending_qaqc':
        return (
          <Badge variant="outline" className="gap-1 bg-yellow-50 text-yellow-700 border-yellow-300">
            <Clock className="w-3 h-3" />
            {PORTION_DETAILS.STATUS_PENDING_QAQC}
          </Badge>
        );
      case 'approved':
        return (
          <Badge variant="outline" className="gap-1 bg-green-50 text-green-700 border-green-300">
            <CheckCircle className="w-3 h-3" />
            {PORTION_DETAILS.STATUS_APPROVED}
          </Badge>
        );
      case 'rejected':
        return (
          <Badge variant="outline" className="gap-1 bg-red-50 text-red-700 border-red-300">
            <XCircle className="w-3 h-3" />
            {PORTION_DETAILS.STATUS_REJECTED}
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
                <h2 className="text-slate-800 capitalize">
                  {feature.type === 'parcel' ? t(['FEATURE_PANEL_PARCEL_DETAILS'], FEATURE_PANEL.PARCEL_DETAILS) :
                    feature.type === 'building' ? t(['FEATURE_PANEL_BUILDING_DETAILS'], FEATURE_PANEL.BUILDING_DETAILS) :
                      feature.type === 'portion' ? t(['FEATURE_PANEL_PORTION_DETAILS'], FEATURE_PANEL.PORTION_DETAILS) :
                        `${feature.type} ${t(['PORTION_DETAILS_DETAILS_SUFFIX'], PORTION_DETAILS.DETAILS_SUFFIX)}`}
                </h2>
                {getStatusBadge()}
              </div>
              <p className="text-xs text-slate-500">
                {feature.type === 'parcel' && (feature.properties.parcel_id || feature.properties.PCL_ID ? (feature.properties.parcel_id || feature.properties.PCL_ID) : t(['PORTION_DETAILS_NEW_PARCEL', 'FEATURE_PANEL_NEW_PARCEL'], PORTION_DETAILS.NEW_PARCEL))}
                {feature.type === 'building' && (feature.properties.BLD_ID || feature.properties.building_id || feature.properties.building_row_id || feature.id || PORTION_DETAILS.UNNAMED_BUILDING)}
                {feature.type === 'portion' && (feature.properties.ptin || feature.properties.assessment_form_row_id || `${PORTION_DETAILS.PORTION_FOR} ${feature.parentId || PORTION_DETAILS.UNKNOWN}`)}
                {feature.type === 'ward_boundary' && (feature.properties.name || feature.properties.WRD_NAME || feature.id || PORTION_DETAILS.WARD_BOUNDARY)}
                {!['parcel', 'building', 'portion', 'ward_boundary'].includes(feature.type) && (feature.properties.PCL_ID || feature.properties.name || feature.id || PORTION_DETAILS.FEATURE)}
              </p>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 hover:bg-slate-100 rounded-lg transition-colors"
              title={TOOLTIPS.CLOSE_PANEL}
            >
              <X className="w-5 h-5 text-slate-600" />
            </button>
          </div>
          
          {/* Status messages */}
          {feature.status === 'pending_qaqc' && (
            <div className="mt-3 p-2 bg-yellow-50 border border-yellow-200 rounded-lg">
              <p className="text-xs text-yellow-800 flex items-center gap-1">
                <Lock className="w-3 h-3" />
                {FEATURE_PANEL.LOCKED_FOR_QAQC}
              </p>
            </div>
          )}
          
          {feature.status === 'rejected' && feature.qaqc_remarks && (
            <div className="mt-3 p-2 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-xs text-red-800 font-medium">{FEATURE_PANEL.REJECTED_BY_QAQC}</p>
              <p className="text-xs text-red-700 mt-1">{feature.qaqc_remarks}</p>
            </div>
          )}

          {feature.status === 'approved' && (
            <div className="mt-3 p-2 bg-green-50 border border-green-200 rounded-lg">
              <p className="text-xs text-green-800 flex items-center gap-1">
                <CheckCircle className="w-3 h-3" />
                {FEATURE_PANEL.APPROVED_BY} {feature.qaqc_approved_by && `by ${feature.qaqc_approved_by}`}
                {feature.qaqc_approved_at && ` on ${new Date(feature.qaqc_approved_at).toLocaleString()}`}
              </p>
            </div>
          )}
        </div>

        {/* Feature Info Bar */}
        {feature.area && (
          <div className="px-4 py-3 bg-linear-to-r from-blue-50 to-indigo-50 border-b border-blue-100">
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-600">{t(['FEATURE_PANEL_CALCULATED_AREA'], FEATURE_PANEL.CALCULATED_AREA)}</span>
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
                {PORTION_DIALOG.ADD_PORTION}
              </Button>
              <p className="text-xs text-slate-500 text-center">
                {FEATURE_PANEL.PORTIONS_ARE_UNITS}
              </p>
            </>
          )}
          
          {feature.status === 'draft' || feature.status === 'rejected' ? (
            <>
              <Button
                onClick={handlePrimaryAction}
                className="w-full gap-2"
                disabled={!canEdit || isSaving}
              >
                <Save className="w-4 h-4" />
                {isSaving
                  ? hasSaved
                    ? t(['COMMON_SUBMITTING'], COMMON.SUBMITTING)
                    : t(['COMMON_SAVING'], COMMON.SAVING)
                  : hasSaved
                    ? t(['COMMON_SUBMIT'], COMMON.SUBMIT)
                    : t(['COMMON_SAVE'], COMMON.SAVE)}
              </Button>

              <Button
                onClick={() => setDeleteDialogOpen(true)}
                variant="destructive"
                className="w-full gap-2"
              >
                <Trash2 className="w-4 h-4" />
                {t(['COMMON_DELETE'], COMMON.DELETE)} {feature.type}
              </Button>
            </>
          ) : feature.status === 'pending_qaqc' ? (
            <div className="p-3 bg-yellow-50 border border-yellow-200 rounded-lg text-center">
              <Lock className="w-5 h-5 text-yellow-600 mx-auto mb-2" />
              <p className="text-sm text-yellow-800 font-medium">{FEATURE_PANEL.AWAITING_QAQC}</p>
              <p className="text-xs text-yellow-700 mt-1">
                {FEATURE_PANEL.LOCKED_UNTIL_REVIEW}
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
                {isSaving ? COMMON.SAVING : (hasSaved ? FEATURE_PANEL.SUBMIT_CHANGES : FEATURE_PANEL.SAVE_CHANGES)}
              </Button>
              <p className="text-xs text-slate-500 text-center">
                {FEATURE_PANEL.APPROVED_CAN_EDIT}
              </p>
            </>
          ) : null}
            </div>
          </div>
        </ScrollArea>
      </div>

      {/* Portion Dialog - when building selected, or when portion selected (open Add/Edit Portion form directly) */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent className="sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle>
              {COMMON.DELETE} {feature.type}
            </AlertDialogTitle>
            <AlertDialogDescription className="mt-1">
              {CONFIRM.DELETE_FEATURE} {feature.type}? {CONFIRM.ACTION_CANNOT_BE_UNDONE}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-col sm:flex-row gap-2">
            <Button type="button" variant="outline" disabled={deleteSaving} onClick={() => setDeleteDialogOpen(false)}>
              {COMMON.CANCEL}
            </Button>
            <Button
              type="button"
              className="bg-red-600 hover:bg-red-700 text-white"
              disabled={deleteSaving}
              onClick={() => void performDelete()}
            >
              {deleteSaving ? COMMON.DELETING : COMMON.DELETE}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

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
