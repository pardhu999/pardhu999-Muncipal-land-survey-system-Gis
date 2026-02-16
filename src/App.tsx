import React, { useState, useEffect } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './components/ui/tabs';
import MapView from './components/map/MapView';
import DataTableView from './components/datatable/DataTableView';
import QAQCView from './components/qaqc/QAQCView';
import { MapIcon, TableIcon, ClipboardCheckIcon, LogOut } from 'lucide-react';
import { Feature } from './components/types';
import { mergePortionFeatures } from './utils/portionFeatures';
import LoginPage from './components/auth/LoginPage';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from './components/ui/alert-dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from './components/ui/dropdown-menu';

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return !!localStorage.getItem('auth_token');
  });
  const [userEmail, setUserEmail] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem('auth_email');
  });
  const [activeTab, setActiveTab] = useState('map');
  const [selectedFeatureIdForEdit, setSelectedFeatureIdForEdit] = useState<string | null>(null);
  const [features, setFeatures] = useState<Feature[]>([]);
  const [logoutDialogOpen, setLogoutDialogOpen] = useState(false);

  // Features are loaded from backend API only - no localStorage or mock data
  // MapView component handles loading data from API on mount

  // Listen for QA/QC tab switch request from MapView
  useEffect(() => {
    const handleSwitchToQAQC = () => {
      setActiveTab('qaqc');
    };

    window.addEventListener('switchToQAQC', handleSwitchToQAQC);
    return () => window.removeEventListener('switchToQAQC', handleSwitchToQAQC);
  }, []);

  const handleFeaturesChange = (newFeatures: Feature[]) => {
    setFeatures(newFeatures);
  };

  const pendingQAQCCount = features.filter(
    feature =>
      feature.status === 'pending_qaqc' &&
      feature.type !== 'portion' &&
      feature.properties?.is_zone_boundary !== true
  ).length;

  // Ensure portion data is present even after QA/QC view overwrites features.
  useEffect(() => {
    if (features.length === 0) {
      return;
    }
    if (features.some(feature => feature.type === 'portion')) {
      return;
    }

    let isCancelled = false;
    mergePortionFeatures(features)
      .then(enriched => {
        if (isCancelled) return;
        if (enriched.length !== features.length) {
          setFeatures(enriched);
        }
      })
      .catch(error => {
        // Failed to augment features with portions
      });

    return () => {
      isCancelled = true;
    };
  }, [features]);

  const handleEditFeature = (featureId: string) => {
    setSelectedFeatureIdForEdit(featureId);
    setActiveTab('map');
  };

  // Clear the selected feature ID when switching tabs or after it's been used
  useEffect(() => {
    if (activeTab === 'map' && selectedFeatureIdForEdit) {
      // Clear after a short delay to allow MapView to process it
      const timer = setTimeout(() => {
        setSelectedFeatureIdForEdit(null);
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [activeTab, selectedFeatureIdForEdit]);

  if (!isAuthenticated) {
    return (
      <LoginPage
        onLoginSuccess={(result, email) => {
          // Allow backend to drive auth; we already stored token in LoginPage if present
          if (result?.token) {
            localStorage.setItem('auth_token', result.token);
          }
          if (email) {
            localStorage.setItem('auth_email', email);
            setUserEmail(email);
          }
          setIsAuthenticated(true);
        }}
      />
    );
  }

  return (
    <div className="h-screen w-full overflow-x-hidden flex flex-col bg-slate-50">
      {/* Header */}
      <header className="bg-linear-to-r from-slate-900 via-slate-800 to-slate-900 border-b border-slate-700 px-6 py-3.5 flex items-center justify-between shadow-lg">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-linear-to-br from-blue-500 to-blue-600 rounded-lg flex items-center justify-center shadow-md">
            <MapIcon className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-white">Municipal Land Survey System</h1>
            <p className="text-xs text-slate-400">Field Data Collection Platform</p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="flex items-center gap-3 rounded-full px-1 py-1 hover:bg-slate-800/60 transition-colors">
                <div className="w-9 h-9 bg-blue-600 rounded-full flex items-center justify-center ring-2 ring-blue-400/30">
                  <span className="text-white text-sm">
                    {userEmail
                      ? userEmail
                        .split('@')[0]
                        .slice(0, 1)
                        .toUpperCase()
                      : 'U'}
                  </span>
                </div>
                <div className="flex flex-col leading-tight text-left">
                  <span className="text-sm font-semibold text-slate-100">
                    {userEmail ? userEmail.split('@')[0] : 'User'}
                  </span>
                  <span className="text-xs text-slate-400">
                    {userEmail ?? '—'}
                  </span>
                </div>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="min-w-56 bg-slate-900 border-slate-700 text-slate-50">
              <DropdownMenuLabel className="flex flex-col gap-0.5">
                <span className="text-sm font-semibold">
                  {userEmail ? userEmail.split('@')[0] : 'User'}
                </span>
                <span className="text-xs text-slate-400">
                  {userEmail ?? '—'}
                </span>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                variant="destructive"
                className="text-red-500 cursor-pointer"
                onSelect={(event) => {
                  event.preventDefault();
                  setLogoutDialogOpen(true);
                }}
              >
                <LogOut className="w-4 h-4" />
                Logout
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <AlertDialog open={logoutDialogOpen} onOpenChange={setLogoutDialogOpen}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Log out?</AlertDialogTitle>
                <AlertDialogDescription>
                  You&apos;ll be signed out of the Municipal Land Survey System and will need to
                  log in again to continue.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={async () => {
                    const { apiService } = await import('./api/ApiService');
                    await apiService.logout();
                    localStorage.removeItem('auth_token');
                    localStorage.removeItem('auth_email');
                    setUserEmail(null);
                    setIsAuthenticated(false);
                  }}
                  className="bg-red-600 hover:bg-red-700"
                >
                  Log out
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </header>

      {/* Main Navigation Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col min-h-0 overflow-hidden">
        <div className="bg-white border-b border-slate-200 px-6 shadow-sm">
          <TabsList className="bg-transparent h-14">
            <TabsTrigger value="map" className="gap-2 data-[state=active]:bg-blue-50 data-[state=active]:text-blue-700 data-[state=active]:border-b-2 data-[state=active]:border-blue-600 rounded-none px-6">
              <MapIcon className="w-4 h-4" />
              Map View
            </TabsTrigger>
            <TabsTrigger value="data" className="gap-2 data-[state=active]:bg-blue-50 data-[state=active]:text-blue-700 data-[state=active]:border-b-2 data-[state=active]:border-blue-600 rounded-none px-6">
              <TableIcon className="w-4 h-4" />
              Data Tables
            </TabsTrigger>
            <TabsTrigger value="qaqc" className="gap-2 data-[state=active]:bg-blue-50 data-[state=active]:text-blue-700 data-[state=active]:border-b-2 data-[state=active]:border-blue-600 rounded-none px-6 relative">
              <ClipboardCheckIcon className="w-4 h-4" />
              QA/QC Review
              {pendingQAQCCount > 0 && (
                <span className="absolute -top-1 -right-1 bg-orange-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center">
                  {pendingQAQCCount}
                </span>
              )}
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="map" className="flex-1 flex flex-col min-h-0 m-0 overflow-hidden">
          <MapView
            features={features}
            onFeaturesChange={handleFeaturesChange}
            selectedFeatureId={selectedFeatureIdForEdit}
          />
        </TabsContent>

        <TabsContent value="data" className="flex-1 m-0">
          <DataTableView features={features} />
        </TabsContent>

        <TabsContent value="qaqc" className="flex-1 m-0">
          <QAQCView
            features={features}
            onFeaturesChange={handleFeaturesChange}
            onEditFeature={handleEditFeature}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
