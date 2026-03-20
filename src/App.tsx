import React, { useState, useEffect } from 'react';
import MapView from './components/map/MapView';
import Qaqcforms from './components/panels/forms/Qaqcforms';
import Dashboard from './components/panels/forms/Dashboard';
import { getDashboard, type DashboardQuery, type DashboardResponse } from './api/config/Dashboardapi';
import { MapIcon, ClipboardCheck, Upload, LogOut, User, Users, LayoutDashboard } from 'lucide-react';
import { Feature } from './components/types';
import { mergePortionFeatures } from './utils/portionFeatures';
import LoginPage from './components/auth/LoginPage';
import UserView from './components/user/UserView';
import UploadView from './components/upload/UploadView';
import { hasPrivilege } from './constants/api';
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
import { Toaster } from './components/ui/sonner';

export default function App() {
  // When the app first loads, keep the user logged in if a valid auth token exists.
  // This shows the login page on first visit (no token), but on refresh during
  // an active session it restores the last tab (default map).
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return !!localStorage.getItem('auth_token');
  });
  const [userEmail, setUserEmail] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem('auth_email');
  });
  const VALID_TABS = ['dashboard', 'map', 'qaqc', 'user', 'upload'] as const;
  const [activeTab, setActiveTab] = useState(() => {
    if (typeof window === 'undefined') return 'map';
    const saved = localStorage.getItem('gis_active_tab');
    return saved && (VALID_TABS as readonly string[]).includes(saved) ? saved : 'map';
  });
  const [selectedFeatureIdForEdit, setSelectedFeatureIdForEdit] = useState<string | null>(null);

  // Persist active tab so refresh keeps user on same page
  useEffect(() => {
    localStorage.setItem('gis_active_tab', activeTab);
  }, [activeTab]);

  // If user had "data" saved previously, fall back to map.
  useEffect(() => {
    if (activeTab === 'data') {
      setActiveTab('map');
      localStorage.setItem('gis_active_tab', 'map');
    }
  }, [activeTab]);
  const [features, setFeatures] = useState<Feature[]>([]);
  const [logoutDialogOpen, setLogoutDialogOpen] = useState(false);
  const [dashboardData, setDashboardData] = useState<DashboardResponse | null>(null);
  const [dashboardError, setDashboardError] = useState<string | null>(null);
  const [dashboardQuery, setDashboardQuery] = useState<DashboardQuery>(() => {
    if (typeof window === 'undefined') return {};
    try {
      const stored = window.localStorage.getItem('dashboard_query');
      if (!stored) return {};
      const parsed = JSON.parse(stored) as DashboardQuery;
      return parsed ?? {};
    } catch {
      return {};
    }
  });

  const canViewUpload = hasPrivilege('GEOJSON_UPLOAD');
  const canViewUser = hasPrivilege('USER_READ');
  const canViewQAQC = hasPrivilege('QAQC_READ') || hasPrivilege('QAQC_UPDATE') || hasPrivilege('QAQC_APPROVE');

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

  // Dashboard API: fetch only on first show after login (when data is null), not on every tab switch.
  // Also refetch when 'dashboardRefresh' is dispatched (e.g. after parcel/building/portion create or update).
  const fetchDashboard = (query: DashboardQuery = dashboardQuery) => {
    setDashboardError(null);
    const effectiveQuery = query ?? {};
    getDashboard(effectiveQuery)
      .then((res) => {
        setDashboardData(res);
        setDashboardError(null);
        setDashboardQuery(effectiveQuery);
        if (typeof window !== 'undefined') {
          window.localStorage.setItem('dashboard_query', JSON.stringify(effectiveQuery));
        }
      })
      .catch((err) => {
        setDashboardError(err instanceof Error ? err.message : 'Failed to load dashboard');
      });
  };
  useEffect(() => {
    if (!isAuthenticated) return;
    if (activeTab === 'dashboard' && dashboardData === null) {
      fetchDashboard();
    }
  }, [isAuthenticated, activeTab, dashboardData]);
  useEffect(() => {
    const onRefresh = () => fetchDashboard();
    window.addEventListener('dashboardRefresh', onRefresh);
    return () => window.removeEventListener('dashboardRefresh', onRefresh);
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

  // Parcels are loaded in MapView component after ward data loads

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
          // Open map view after login (not dashboard)
          setActiveTab('map');
          localStorage.setItem('gis_active_tab', 'map');
          setIsAuthenticated(true);
        }}
      />
    );
  }

  return (
    <div className="h-screen w-full overflow-x-hidden flex flex-col bg-slate-50">
      <Toaster />
      {/* Portblair-style Header: dark blue, logo + title left, icon row right */}
      <header className="bg-[#1e3a5f] border-b border-[#16304a] px-4 py-2.5 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-white/10 rounded-full flex items-center justify-center">
            <MapIcon className="w-5 h-5 text-white" />
          </div>
          <h1 className="text-white font-semibold text-lg tracking-tight">
            Municipal Land Survey System
          </h1>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setActiveTab('map')}
            className={`p-2.5 rounded-lg transition-colors ${activeTab === 'map' ? 'bg-white/15 text-white' : 'text-white/80 hover:bg-white/10 hover:text-white'}`}
            title="Map View"
          >
            <MapIcon className="w-5 h-5" />
          </button>
          {canViewQAQC && (
            <button
              onClick={() => setActiveTab('qaqc')}
              className={`p-2.5 rounded-lg transition-colors relative ${activeTab === 'qaqc' ? 'bg-white/15 text-white' : 'text-white/80 hover:bg-white/10 hover:text-white'}`}
              title="QA/QC Review"
            >
              <ClipboardCheck className="w-5 h-5" />
              {pendingQAQCCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 bg-orange-500 text-white text-[10px] font-medium rounded-full w-4 h-4 flex items-center justify-center">
                  {pendingQAQCCount > 9 ? '9+' : pendingQAQCCount}
                </span>
              )}
            </button>
          )}
          {canViewUser && (
            <button
              onClick={() => setActiveTab('user')}
              className={`p-2.5 rounded-lg transition-colors ${activeTab === 'user' ? 'bg-white/15 text-white' : 'text-white/80 hover:bg-white/10 hover:text-white'}`}
              title="User"
            >
              <Users className="w-5 h-5" />
            </button>
          )}
          <>
            <span className="w-px h-6 bg-white/20 mx-1" aria-hidden />
            <button
              onClick={() => setActiveTab('dashboard')}
              className={`p-2.5 rounded-lg transition-colors ${activeTab === 'dashboard' ? 'bg-white/15 text-white' : 'text-white/80 hover:bg-white/10 hover:text-white'}`}
              title="Dashboard"
            >
              <LayoutDashboard className="w-5 h-5" />
            </button>
            {canViewUpload && (
              <button
                onClick={() => setActiveTab('upload')}
                className={`p-2.5 rounded-lg transition-colors ${activeTab === 'upload' ? 'bg-white/15 text-white' : 'text-white/80 hover:bg-white/10 hover:text-white'}`}
                title="Upload"
              >
                <Upload className="w-5 h-5" />
              </button>
            )}
          </>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="p-2.5 rounded-lg text-white/80 hover:bg-white/10 hover:text-white transition-colors" title="Profile">
                <User className="w-5 h-5" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="min-w-56 bg-slate-900 border-slate-700 text-slate-50" align="end">
              <DropdownMenuLabel className="flex flex-col gap-0.5">
                <span className="text-sm font-semibold">{userEmail ? userEmail.split('@')[0] : 'User'}</span>
                <span className="text-xs text-slate-400">{userEmail ?? '—'}</span>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className="cursor-pointer text-white bg-transparent hover:bg-transparent focus:bg-transparent active:bg-transparent"
                onSelect={(e) => { e.preventDefault(); setLogoutDialogOpen(true); }}
              >
                <LogOut className="w-4 h-4 text-white" />
                <span className="text-white">Logout</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      <AlertDialog open={logoutDialogOpen} onOpenChange={setLogoutDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Log out?</AlertDialogTitle>
            <AlertDialogDescription>
              You&apos;ll be signed out of the Municipal Land Survey System and will need to log in again to continue.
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
                localStorage.removeItem('auth_username');
                localStorage.removeItem('auth_role');
                localStorage.removeItem('auth_privileges');
                localStorage.removeItem('auth_assigned_areas');
                localStorage.removeItem('gis_active_tab');
                setUserEmail(null);
                setDashboardData(null);
                setDashboardError(null);
                setActiveTab('dashboard');
                setIsAuthenticated(false);
              }}
              className="bg-red-600 hover:bg-red-700"
            >
              Log out
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Main content: dashboard / map / qaqc */}
      <main className="flex-1 flex flex-col min-h-0 overflow-hidden">
        {activeTab === 'dashboard' && (
          <Dashboard
            data={dashboardData}
            error={dashboardError}
            loaded={dashboardData !== null || dashboardError !== null}
            onSearch={(query: DashboardQuery) => fetchDashboard(query)}
            searching={dashboardData === null && dashboardError === null}
          />
        )}
        {activeTab === 'map' && (
          <MapView
            features={features}
            onFeaturesChange={handleFeaturesChange}
            selectedFeatureId={selectedFeatureIdForEdit}
          />
        )}
        {activeTab === 'qaqc' && canViewQAQC && (
          <Qaqcforms
            features={features}
            onFeaturesChange={handleFeaturesChange}
            onEditFeature={handleEditFeature}
          />
        )}
        {/* UserView always mounted so getUsers runs on load; hidden when user tab not active */}
        <div className={activeTab === 'user' && canViewUser ? 'flex-1 flex flex-col min-h-0 overflow-hidden' : 'hidden'}>
          <UserView />
        </div>
        {activeTab === 'upload' && canViewUpload && <UploadView />}
      </main>
    </div>
  );
}
