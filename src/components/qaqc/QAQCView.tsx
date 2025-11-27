import React, { useState, useEffect, useRef } from 'react';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '../ui/card';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { Textarea } from '../ui/textarea';
import { Label } from '../ui/label';
import { ScrollArea } from '../ui/scroll-area';
import { CheckCircle2, XCircle, Clock, MapPin, Building2, Home, Edit, RotateCcw, Shield, Loader2, AlertCircle, RefreshCw } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs';

import { Feature } from '../types';
<<<<<<< HEAD
import { fetchQAQCItems } from '../../api/qaqcapi';
=======
import { fetchQAQCItems, updateParcelQAQCStatus, updatePortionQAQCStatus, updateBuildingQAQCStatus } from '../../api/qaqcapi';
>>>>>>> fab4c1b557ca2ba827f217ba72fb36e77abef129

interface QAQCViewProps {
  features: Feature[];
  onFeaturesChange: (features: Feature[]) => void;
  onEditFeature?: (featureId: string) => void;
}

export default function QAQCView({ features, onFeaturesChange, onEditFeature }: QAQCViewProps) {
  const [selectedFeature, setSelectedFeature] = useState<Feature | null>(null);
  const [reviewComment, setReviewComment] = useState('');
  const [qaqcItems, setQaqcItems] = useState<Feature[]>(features);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
<<<<<<< HEAD
=======
  const [isActionInProgress, setIsActionInProgress] = useState(false);
>>>>>>> fab4c1b557ca2ba827f217ba72fb36e77abef129
  const hasLoadedRef = useRef(false);
  const SHOW_BOUNDARY_TAB = false;

  // Load QA/QC items from API only once when component mounts
  useEffect(() => {
    if (hasLoadedRef.current) return;
    
    const loadQAQCQueue = async () => {
      setIsLoading(true);
      setLoadError(null);

      try {
        const items = await fetchQAQCItems();
        setQaqcItems(items);
        onFeaturesChange(items);
        hasLoadedRef.current = true;
        
        // Auto-select first pending item if available
        const pending = items.filter(f => !f.properties?.is_zone_boundary && f.status === 'pending_qaqc');
        if (pending.length > 0) {
          setSelectedFeature(pending[0]);
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Unable to load QA/QC queue';
        setLoadError(message);
        console.error('QA/QC load error:', error);
      } finally {
        setIsLoading(false);
      }
    };

    loadQAQCQueue();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Only run once on mount

  // Update local items when features prop changes (from parent)
  useEffect(() => {
    if (features.length > 0) {
      setQaqcItems(features);
    }
  }, [features]);

  const handleRefresh = async () => {
    setIsLoading(true);
    setLoadError(null);

    try {
      const items = await fetchQAQCItems();
      setQaqcItems(items);
      onFeaturesChange(items);
      
      // Update selected feature if it still exists
      if (selectedFeature) {
        const updated = items.find(item => item.id === selectedFeature.id);
        setSelectedFeature(updated || null);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to refresh QA/QC queue';
      setLoadError(message);
      console.error('QA/QC refresh error:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const isBoundaryFeature = (feature: Feature | null): boolean => {
    if (!feature) return false;
    return feature.properties?.is_zone_boundary === true;
  };

<<<<<<< HEAD
  const handleApprove = () => {
    if (selectedFeature) {
=======
  const handleApprove = async () => {
    if (!selectedFeature) return;

    try {
      setIsActionInProgress(true);

      // Parcels, buildings and portions currently have QA/QC status endpoints
      if (selectedFeature.type === 'parcel') {
        const parcelId = selectedFeature.properties.parcel_id;
        await updateParcelQAQCStatus(parcelId, 'ACTIVE');
      } else if (selectedFeature.type === 'building') {
        const buildingId = selectedFeature.properties.building_id;
        await updateBuildingQAQCStatus(buildingId, 'ACTIVE');
      } else if (selectedFeature.type === 'portion') {
        const portionId =
          selectedFeature.properties.assessment_form_row_id || selectedFeature.id;
        await updatePortionQAQCStatus(portionId, 'ACTIVE');
      }

>>>>>>> fab4c1b557ca2ba827f217ba72fb36e77abef129
      const updatedItems = qaqcItems.map(f =>
        f.id === selectedFeature.id
          ? {
              ...f,
              status: 'approved' as const,
              qaqc_approved_by: 'QA Manager',
              qaqc_approved_at: new Date().toISOString(),
              qaqc_remarks: reviewComment || undefined
            }
          : f
      );
      setQaqcItems(updatedItems);
      onFeaturesChange(updatedItems);
<<<<<<< HEAD
      alert(`✓ Approved: ${selectedFeature.type === 'parcel' ? selectedFeature.properties.parcel_id : selectedFeature.properties.building_id}`);
      setSelectedFeature(null);
      setReviewComment('');
    }
  };

  const handleReject = () => {
    if (selectedFeature && reviewComment.trim()) {
=======
      alert(
        `✓ Approved: ${
          selectedFeature.type === 'parcel'
            ? selectedFeature.properties.parcel_id
            : selectedFeature.type === 'building'
              ? selectedFeature.properties.building_id
              : selectedFeature.properties.assessment_form_row_id
        }`
      );
      setSelectedFeature(null);
      setReviewComment('');
    } catch (error) {
      console.error('Approve QA/QC item failed:', error);
      alert(
        error instanceof Error
          ? error.message
          : 'Failed to approve item. Please try again.'
      );
    } finally {
      setIsActionInProgress(false);
    }
  };

  const handleReject = async () => {
    if (!selectedFeature) return;

    if (!reviewComment.trim()) {
      alert('Please provide rejection comments');
      return;
    }

    try {
      setIsActionInProgress(true);

      // Parcels, buildings and portions currently have QA/QC status endpoints
      if (selectedFeature.type === 'parcel') {
        const parcelId = selectedFeature.properties.parcel_id;
        await updateParcelQAQCStatus(parcelId, 'REJECTED');
      } else if (selectedFeature.type === 'building') {
        const buildingId = selectedFeature.properties.building_id;
        await updateBuildingQAQCStatus(buildingId, 'REJECTED');
      } else if (selectedFeature.type === 'portion') {
        const portionId =
          selectedFeature.properties.assessment_form_row_id || selectedFeature.id;
        await updatePortionQAQCStatus(portionId, 'REJECTED');
      }

>>>>>>> fab4c1b557ca2ba827f217ba72fb36e77abef129
      const updatedItems = qaqcItems.map(f =>
        f.id === selectedFeature.id
          ? {
              ...f,
              status: 'rejected' as const,
              qaqc_remarks: reviewComment,
              qaqc_approved_by: 'QA Manager',
              qaqc_approved_at: new Date().toISOString()
            }
          : f
      );
      setQaqcItems(updatedItems);
      onFeaturesChange(updatedItems);
<<<<<<< HEAD
      alert(`✗ Rejected: ${selectedFeature.type === 'parcel' ? selectedFeature.properties.parcel_id : selectedFeature.properties.building_id}`);
      setSelectedFeature(null);
      setReviewComment('');
    } else {
      alert('Please provide rejection comments');
=======
      alert(
        `✗ Rejected: ${
          selectedFeature.type === 'parcel'
            ? selectedFeature.properties.parcel_id
            : selectedFeature.type === 'building'
              ? selectedFeature.properties.building_id
              : selectedFeature.properties.assessment_form_row_id
        }`
      );
      setSelectedFeature(null);
      setReviewComment('');
    } catch (error) {
      console.error('Reject QA/QC item failed:', error);
      alert(
        error instanceof Error
          ? error.message
          : 'Failed to reject item. Please try again.'
      );
    } finally {
      setIsActionInProgress(false);
>>>>>>> fab4c1b557ca2ba827f217ba72fb36e77abef129
    }
  };

  const handleReturnToDraft = () => {
    if (selectedFeature) {
      const updatedItems = qaqcItems.map(f =>
        f.id === selectedFeature.id
          ? {
              ...f,
              status: 'draft' as const,
              properties: {
                ...f.properties,
                updated_at: new Date().toISOString(),
                updated_by: f.properties.created_by || 'John Surveyor'
              }
            }
          : f
      );
      setQaqcItems(updatedItems);
      onFeaturesChange(updatedItems);
      alert(`✓ Returned to draft: ${selectedFeature.type === 'parcel' ? selectedFeature.properties.parcel_id : selectedFeature.properties.building_id}`);
      setSelectedFeature(null);
    }
  };

  const handleEditFeature = () => {
    if (selectedFeature && onEditFeature) {
      // Return to draft status first
      const updatedItems = qaqcItems.map(f =>
        f.id === selectedFeature.id
          ? {
              ...f,
              status: 'draft' as const,
              properties: {
                ...f.properties,
                updated_at: new Date().toISOString(),
                updated_by: f.properties.created_by || 'John Surveyor'
              }
            }
          : f
      );
      setQaqcItems(updatedItems);
      onFeaturesChange(updatedItems);
      // Navigate to map view and select this feature
      onEditFeature(selectedFeature.id);
    }
  };

  const pendingItems = qaqcItems.filter(f => !isBoundaryFeature(f) && f.status === 'pending_qaqc');
  const approvedItems = qaqcItems.filter(f => !isBoundaryFeature(f) && f.status === 'approved');
  const rejectedItems = qaqcItems.filter(f => !isBoundaryFeature(f) && f.status === 'rejected');
  const boundaryItems = qaqcItems.filter(isBoundaryFeature);

  const getIcon = (item: Feature) => {
    if (isBoundaryFeature(item)) {
      return <Shield className="w-5 h-5" />;
    }
    const type = item.type;
    switch (type) {
      case 'parcel': return <MapPin className="w-5 h-5" />;
      case 'building': return <Building2 className="w-5 h-5" />;
      case 'portion': return <Home className="w-5 h-5" />;
      default: return null;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending_qaqc':
        return <Badge variant="secondary" className="text-xs">Pending</Badge>;
      case 'approved':
        return <Badge className="text-xs bg-green-600">Approved</Badge>;
      case 'rejected':
        return <Badge variant="destructive" className="text-xs">Rejected</Badge>;
      default:
        return <Badge variant="outline" className="text-xs">Draft</Badge>;
    }
  };

  const ItemCard = ({ item }: { item: Feature }) => {
    const boundary = isBoundaryFeature(item);
    const itemId = boundary
      ? (item.properties.name || item.properties.parcel_id || item.id)
      : item.type === 'parcel'
        ? item.properties.parcel_id
        : item.type === 'building'
          ? item.properties.building_id
          : item.properties.assessment_form_row_id;
    const typeLabel = boundary ? 'Boundary' : item.type;
    
    return (
      <Card
        className={`cursor-pointer transition-all hover:shadow-md ${
          selectedFeature?.id === item.id ? 'ring-2 ring-blue-500' : ''
        }`}
        onClick={() => setSelectedFeature(item)}
      >
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-50 rounded-lg text-blue-600">
                {getIcon(item)}
              </div>
              <div>
                <CardTitle className="text-base">{itemId}</CardTitle>
                <CardDescription className="text-xs capitalize">{typeLabel}</CardDescription>
              </div>
            </div>
            {getStatusBadge(item.status)}
          </div>
        </CardHeader>
        <CardContent className="pb-3">
            <div className="space-y-1 text-sm text-slate-600">
            {item.type === 'parcel' && !boundary && (
              <>
                <div className="flex justify-between">
                  <span className="text-xs">Colony:</span>
                  <span className="text-xs">{item.properties.colony || 'N/A'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-xs">Area:</span>
                  <span className="text-xs">{item.area?.toFixed(2)} m²</span>
                </div>
              </>
            )}
            {item.type === 'building' && (
              <>
                <div className="flex justify-between">
                  <span className="text-xs">Name:</span>
                  <span className="text-xs">{item.properties.building_name || 'Unnamed'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-xs">Area:</span>
                  <span className="text-xs">{item.area?.toFixed(2) || '0.00'} m²</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-xs">Floors:</span>
                  <span className="text-xs">{item.properties.no_of_floors_excluding_ground_cellar || 0}</span>
                </div>
              </>
            )}
            {boundary && (
              <>
                <div className="flex justify-between">
                  <span className="text-xs">Layer:</span>
                  <span className="text-xs">Zone / Sector Boundary</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-xs">Vertices:</span>
                  <span className="text-xs">
                    {item.geometry?.length || item.latLngGeometry?.length || 0}
                  </span>
                </div>
              </>
            )}
          </div>
        </CardContent>
        <CardFooter className="pt-3 border-t border-slate-100">
          <div className="flex items-center justify-between w-full text-xs text-slate-500">
            <span>{item.properties.created_by}</span>
            <span>{new Date(item.properties.created_at).toLocaleDateString()}</span>
          </div>
        </CardFooter>
      </Card>
    );
  };

  return (
    <div className="h-full flex bg-slate-50">
      {/* Left Panel - Items List */}
      <div className="w-96 bg-white border-r border-slate-200 flex flex-col shadow-lg">
        <div className="p-6 border-b border-slate-200 bg-linear-to-r from-slate-50 to-white">
          <div className="flex items-start justify-between mb-1">
            <div>
              <h2 className="text-slate-800 mb-1">QA/QC Review Queue</h2>
              <p className="text-sm text-slate-500">Review and approve submitted items</p>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleRefresh}
              disabled={isLoading}
              className="h-8 w-8 p-0"
              title="Refresh queue"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            </Button>
          </div>
        </div>

        <Tabs defaultValue="pending" className="flex-1 flex flex-col">
          <div className="px-4 pt-2">
            <TabsList className={`w-full grid ${SHOW_BOUNDARY_TAB ? 'grid-cols-4' : 'grid-cols-3'}`}>
              <TabsTrigger value="pending" className="gap-2 text-xs">
                <Clock className="w-3 h-3" />
                Pending ({pendingItems.length})
              </TabsTrigger>
              <TabsTrigger value="approved" className="gap-2 text-xs">
                <CheckCircle2 className="w-3 h-3" />
                Approved ({approvedItems.length})
              </TabsTrigger>
              <TabsTrigger value="rejected" className="gap-2 text-xs">
                <XCircle className="w-3 h-3" />
                Rejected ({rejectedItems.length})
              </TabsTrigger>
              {SHOW_BOUNDARY_TAB && (
                <TabsTrigger value="boundaries" className="gap-2 text-xs">
                  <Shield className="w-3 h-3" />
                  Boundaries ({boundaryItems.length})
                </TabsTrigger>
              )}
            </TabsList>
          </div>

          {isLoading && (
            <div className="px-4 pb-2 text-xs text-slate-500 flex items-center gap-2">
              <Loader2 className="w-3 h-3 animate-spin" />
              <span>Loading QA/QC queue...</span>
            </div>
          )}
          {loadError && (
            <div className="px-4 pb-2">
              <div className="flex items-start gap-2 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-2">
                <AlertCircle className="w-3 h-3 mt-0.5" />
                <span>{loadError}</span>
              </div>
            </div>
          )}

          <ScrollArea className="flex-1">
            <div className="p-4 space-y-3">
              <TabsContent value="pending" className="m-0 space-y-3">
                {!isLoading && !loadError && pendingItems.length === 0 && (
                  <div className="text-center text-xs text-slate-500 py-6">
                    No pending items.
                  </div>
                )}
                {pendingItems.map(item => (
                  <ItemCard key={item.id} item={item} />
                ))}
              </TabsContent>

              <TabsContent value="approved" className="m-0 space-y-3">
                {!isLoading && !loadError && approvedItems.length === 0 && (
                  <div className="text-center text-xs text-slate-500 py-6">
                    No approved items yet.
                  </div>
                )}
                {approvedItems.map(item => (
                  <ItemCard key={item.id} item={item} />
                ))}
              </TabsContent>

              <TabsContent value="rejected" className="m-0 space-y-3">
                {!isLoading && !loadError && rejectedItems.length === 0 && (
                  <div className="text-center text-xs text-slate-500 py-6">
                    No rejected items.
                  </div>
                )}
                {rejectedItems.map(item => (
                  <ItemCard key={item.id} item={item} />
                ))}
              </TabsContent>

              {SHOW_BOUNDARY_TAB && (
                <TabsContent value="boundaries" className="m-0 space-y-3">
                  {boundaryItems.map(item => (
                    <ItemCard key={item.id} item={item} />
                  ))}
                </TabsContent>
              )}
            </div>
          </ScrollArea>
        </Tabs>
      </div>

      {/* Right Panel - Review Details */}
      <div className="flex-1 flex flex-col">
        {selectedFeature ? (
          <>
            <div className="bg-white border-b border-slate-200 p-6">
              <div className="flex items-start gap-4">
                <div className="p-3 bg-blue-50 rounded-lg text-blue-600">
                  {getIcon(selectedFeature)}
                </div>
                <div className="flex-1">
                  <div className="flex items-start justify-between">
                    <div>
                      <h2 className="text-xl text-slate-800">
                        {isBoundaryFeature(selectedFeature)
                          ? (selectedFeature.properties.name ||
                             selectedFeature.properties.parcel_id ||
                             selectedFeature.id)
                          : selectedFeature.type === 'parcel'
                            ? selectedFeature.properties.parcel_id
                            : selectedFeature.type === 'building'
                              ? selectedFeature.properties.building_id
                              : selectedFeature.properties.assessment_form_row_id}
                      </h2>
                      <p className="text-sm text-slate-500 capitalize mt-1">
                        {isBoundaryFeature(selectedFeature) ? 'Boundary' : selectedFeature.type}
                      </p>
                    </div>
                    {getStatusBadge(selectedFeature.status)}
                  </div>
                  <div className="flex gap-6 mt-4 text-sm">
                    <div>
                      <span className="text-slate-500">Submitted by:</span>
                      <span className="ml-2 text-slate-700">
                        {selectedFeature.properties.created_by || 'System'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500">Submitted at:</span>
                      <span className="ml-2 text-slate-700">
                        {selectedFeature.properties.updated_at
                          ? new Date(selectedFeature.properties.updated_at).toLocaleString()
                          : 'N/A'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <ScrollArea className="flex-1 p-6">
              <div className="max-w-3xl space-y-6">
                {/* Item Details */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Feature Details</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 gap-4">
                      {selectedFeature.area && (
                        <div>
                          <Label className="text-xs text-slate-500">Area</Label>
                          <div className="mt-1 text-sm text-slate-700">{selectedFeature.area.toFixed(2)} m²</div>
                        </div>
                      )}
                      {selectedFeature.type === 'parcel' && (
                        <>
                          <div>
                            <Label className="text-xs text-slate-500">Parcel Type</Label>
                            <div className="mt-1 text-sm text-slate-700">{selectedFeature.properties.parcel_type || 'N/A'}</div>
                          </div>
                          <div>
                            <Label className="text-xs text-slate-500">Colony</Label>
                            <div className="mt-1 text-sm text-slate-700">{selectedFeature.properties.colony || 'N/A'}</div>
                          </div>
                          <div>
                            <Label className="text-xs text-slate-500">Zone</Label>
                            <div className="mt-1 text-sm text-slate-700">{selectedFeature.properties.zone || 'N/A'}</div>
                          </div>
                          <div>
                            <Label className="text-xs text-slate-500">Ward</Label>
                            <div className="mt-1 text-sm text-slate-700">{selectedFeature.properties.ward || 'N/A'}</div>
                          </div>
                        </>
                      )}
                      {selectedFeature.type === 'building' && !isBoundaryFeature(selectedFeature) && (
                        <>
                          <div>
                            <Label className="text-xs text-slate-500">Building Name</Label>
                            <div className="mt-1 text-sm text-slate-700">{selectedFeature.properties.building_name || 'Unnamed'}</div>
                          </div>
                          <div>
                            <Label className="text-xs text-slate-500">Building Type</Label>
                            <div className="mt-1 text-sm text-slate-700">{selectedFeature.properties.building_type || 'N/A'}</div>
                          </div>
                          <div>
                            <Label className="text-xs text-slate-500">Floors</Label>
                            <div className="mt-1 text-sm text-slate-700">{selectedFeature.properties.no_of_floors_excluding_ground_cellar || 0}</div>
                          </div>
                          <div>
                            <Label className="text-xs text-slate-500">Properties</Label>
                            <div className="mt-1 text-sm text-slate-700">{selectedFeature.properties.number_of_properties || 0}</div>
                          </div>
                        </>
                      )}
                      {isBoundaryFeature(selectedFeature) && (
                        <>
                          <div>
                            <Label className="text-xs text-slate-500">Boundary Name</Label>
                            <div className="mt-1 text-sm text-slate-700">
                              {selectedFeature.properties.name || selectedFeature.properties.parcel_id || 'Unnamed boundary'}
                            </div>
                          </div>
                          <div>
                            <Label className="text-xs text-slate-500">Identifier</Label>
                            <div className="mt-1 text-sm text-slate-700">
                              {selectedFeature.id}
                            </div>
                          </div>
                          <div>
                            <Label className="text-xs text-slate-500">Vertices</Label>
                            <div className="mt-1 text-sm text-slate-700">
                              {selectedFeature.geometry?.length || selectedFeature.latLngGeometry?.length || 0}
                            </div>
                          </div>
                          <div>
                            <Label className="text-xs text-slate-500">Layer Type</Label>
                            <div className="mt-1 text-sm text-slate-700">Zone / Municipal Boundary</div>
                          </div>
                        </>
                      )}
                    </div>
                  </CardContent>
                </Card>

                {/* Review Comments */}
                {selectedFeature.status === 'pending_qaqc' && (
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">Review Comments</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-2">
                        <Label>Comments {selectedFeature.status === 'pending_qaqc' ? '(Required for rejection)' : ''}</Label>
                        <Textarea
                          value={reviewComment}
                          onChange={(e) => setReviewComment(e.target.value)}
                          placeholder="Add your review comments here..."
                          className="min-h-[120px]"
                        />
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* Existing Remarks */}
                {selectedFeature.qaqc_remarks && (
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">QA/QC Remarks</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <p className="text-sm text-slate-700">{selectedFeature.qaqc_remarks}</p>
                      {selectedFeature.qaqc_approved_by && (
                        <p className="text-xs text-slate-500 mt-2">
                          By {selectedFeature.qaqc_approved_by} on {new Date(selectedFeature.qaqc_approved_at!).toLocaleString()}
                        </p>
                      )}
                    </CardContent>
                  </Card>
                )}
              </div>
            </ScrollArea>

            {/* Action Buttons for Pending Review */}
            {selectedFeature.status === 'pending_qaqc' && (
              <div className="bg-white border-t border-slate-200 p-6">
                <div className="max-w-3xl flex gap-3">
                  <Button
                    variant="outline"
                    className="flex-1 gap-2 border-red-200 text-red-600 hover:bg-red-50"
                    onClick={handleReject}
<<<<<<< HEAD
=======
                    disabled={isActionInProgress}
>>>>>>> fab4c1b557ca2ba827f217ba72fb36e77abef129
                  >
                    <XCircle className="w-4 h-4" />
                    Reject
                  </Button>
                  <Button
                    className="flex-1 gap-2 bg-green-600 hover:bg-green-700"
                    onClick={handleApprove}
<<<<<<< HEAD
=======
                    disabled={isActionInProgress}
>>>>>>> fab4c1b557ca2ba827f217ba72fb36e77abef129
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Approve
                  </Button>
                </div>
              </div>
            )}

            {/* Action Buttons for Rejected Items */}
            {selectedFeature.status === 'rejected' && (
              <div className="bg-white border-t border-slate-200 p-6">
                <div className="max-w-3xl">
                  <div className="mb-3 p-3 bg-red-50 border border-red-200 rounded-lg">
                    <p className="text-sm text-red-800">
                      This feature was rejected and needs corrections. Edit it in Map View or return it to draft status.
                    </p>
                  </div>
                  <div className="flex gap-3">
                    <Button
                      variant="outline"
                      className="flex-1 gap-2"
                      onClick={handleReturnToDraft}
                    >
                      <RotateCcw className="w-4 h-4" />
                      Return to Draft
                    </Button>
                    <Button
                      className="flex-1 gap-2 bg-blue-600 hover:bg-blue-700"
                      onClick={handleEditFeature}
                    >
                      <Edit className="w-4 h-4" />
                      Edit in Map View
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {/* Action Buttons for Approved Items */}
            {selectedFeature.status === 'approved' && (
              <div className="bg-white border-t border-slate-200 p-6">
                <div className="max-w-3xl">
                  <div className="mb-3 p-3 bg-green-50 border border-green-200 rounded-lg">
                    <p className="text-sm text-green-800">
                      ✓ This feature has been approved. If corrections are needed, you can edit it in Map View.
                    </p>
                  </div>
                  <div className="flex gap-3">
                    <Button
                      variant="outline"
                      className="flex-1 gap-2 border-blue-200 text-blue-600 hover:bg-blue-50"
                      onClick={handleEditFeature}
                    >
                      <Edit className="w-4 h-4" />
                      Edit in Map View
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center">
            {isLoading && (
              <div className="text-center text-slate-400">
                <Loader2 className="w-12 h-12 mx-auto mb-3 animate-spin" />
                <p className="text-sm">Loading QA/QC queue...</p>
              </div>
            )}
            {!isLoading && loadError && (
              <div className="text-center text-red-500 max-w-md px-4">
                <AlertCircle className="w-12 h-12 mx-auto mb-3" />
                <p className="text-sm font-medium">Unable to load QA/QC items</p>
                <p className="text-xs mt-1 text-red-400">{loadError}</p>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleRefresh}
                  className="mt-4"
                >
                  <RefreshCw className="w-4 h-4 mr-2" />
                  Try Again
                </Button>
              </div>
            )}
            {!isLoading && !loadError && qaqcItems.length === 0 && (
              <div className="text-center text-slate-400">
                <Clock className="w-12 h-12 mx-auto mb-3 opacity-50" />
                <p className="text-sm">No QA/QC submissions found.</p>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleRefresh}
                  className="mt-4"
                >
                  <RefreshCw className="w-4 h-4 mr-2" />
                  Refresh
                </Button>
              </div>
            )}
            {!isLoading && !loadError && qaqcItems.length > 0 && (
              <div className="text-center text-slate-400">
                <Clock className="w-12 h-12 mx-auto mb-3 opacity-50" />
                <p className="text-sm">Select an item to review</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
