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
import { logoutUser } from './api/config/logout';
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './components/ui/select';
import { AUTH, STORAGE_KEYS } from './constants/strings';
import { getUiLabels } from './api/config/multilangapi';

export default function App() {
  type LoginNotice = {
    title: string;
    message: string;
  };
  type LanguageCode = 'en' | 'hi' | 'te' | 'ta';
  type UserViewProps = {
    uiLabels?: Record<string, string>;
    uiLanguage?: LanguageCode;
  };
  const UserViewComponent = UserView as React.ComponentType<UserViewProps>;

  // When the app first loads, keep the user logged in if a valid auth token exists.
  // This shows the login page on first visit (no token), but on refresh during
  // an active session it restores the last tab (default map).
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return !!localStorage.getItem(STORAGE_KEYS.AUTH_TOKEN);
  });
  const [userEmail, setUserEmail] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem(STORAGE_KEYS.AUTH_EMAIL);
  });
  const VALID_TABS = ['dashboard', 'map', 'qaqc', 'user', 'upload'] as const;
  const [activeTab, setActiveTab] = useState(() => {
    if (typeof window === 'undefined') return 'map';
    const saved = localStorage.getItem(STORAGE_KEYS.GIS_ACTIVE_TAB);
    return saved && (VALID_TABS as readonly string[]).includes(saved) ? saved : 'map';
  });
  const [selectedFeatureIdForEdit, setSelectedFeatureIdForEdit] = useState<string | null>(null);
  const [uiLanguage, setUiLanguage] = useState<LanguageCode>(() => {
    if (typeof window === 'undefined') return 'en';
    const savedLanguage = localStorage.getItem(STORAGE_KEYS.GIS_UI_LANGUAGE);
    return savedLanguage === 'hi' || savedLanguage === 'te' || savedLanguage === 'ta' || savedLanguage === 'en' ? savedLanguage : 'en';
  });

  // Persist active tab so refresh keeps user on same page
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.GIS_ACTIVE_TAB, activeTab);
  }, [activeTab]);
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.GIS_UI_LANGUAGE, uiLanguage);
    if (typeof document !== 'undefined') {
      document.documentElement.lang = uiLanguage;
    }
  }, [uiLanguage]);
  useEffect(() => {
    let isCancelled = false;

    getUiLabels(uiLanguage)
      .then((labels) => {
        if (!isCancelled) {
          setUiLabels(labels);
          localStorage.setItem('gis_ui_labels', JSON.stringify(labels));
        }
      })
      .catch(() => {
        if (!isCancelled) {
          setUiLabels({});
          localStorage.removeItem('gis_ui_labels');
        }
      });

    return () => {
      isCancelled = true;
    };
  }, [uiLanguage]);

  // If user had "data" saved previously, fall back to map.
  useEffect(() => {
    if (activeTab === 'data') {
      setActiveTab('map');
      localStorage.setItem(STORAGE_KEYS.GIS_ACTIVE_TAB, 'map');
    }
  }, [activeTab]);
  const [features, setFeatures] = useState<Feature[]>([]);
  const [logoutDialogOpen, setLogoutDialogOpen] = useState(false);
  const [dashboardData, setDashboardData] = useState<DashboardResponse | null>(null);
  const [dashboardError, setDashboardError] = useState<string | null>(null);
  const [loginNotice, setLoginNotice] = useState<LoginNotice | null>(null);
  const [authMessage, setAuthMessage] = useState<string | null>(null);
  const [uiLabels, setUiLabels] = useState<Record<string, string>>({});
  const [dashboardQuery, setDashboardQuery] = useState<DashboardQuery>(() => {
    if (typeof window === 'undefined') return {};
    try {
      const stored = window.localStorage.getItem(STORAGE_KEYS.DASHBOARD_QUERY);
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
  const LABEL_KEY_ALIASES: Record<string, string> = {
    TOOLTIPS_MAP_VIEW: 'MAP_MAP_LAYERS',
    TOOLTIPS_QAQC_REVIEW: 'QAQC_TITLE',
    TOOLTIPS_USER: 'USER_TITLE',
    TOOLTIPS_DASHBOARD: 'DASHBOARD_WELCOME_TITLE',
    TOOLTIPS_UPLOAD: 'COMMON_UPLOAD',
    TOOLTIPS_PROFILE: 'USER_TITLE',
    A11Y_SELECT_LANGUAGE: 'COMMON_SELECT',
    PLACEHOLDERS_LANGUAGE: 'COMMON_SELECT',
    APP_USER_FALLBACK: 'USER_TITLE',
    APP_LOGOUT_MENU_ITEM: 'COMMON_LOGOUT',
    APP_LOGOUT_TITLE: 'CONFIRM_LOGOUT_USER',
    APP_LOGOUT_DESCRIPTION: 'CONFIRM_ACTION_CANNOT_BE_UNDONE',
    APP_LOGOUT_CONFIRM_BTN: 'COMMON_CONFIRM',
  };
  const t = (key: string, fallback?: string) => {
    const resolvedKey = LABEL_KEY_ALIASES[key] || key;
    return uiLabels[resolvedKey] || uiLabels[key] || fallback || key;
  };
  const getLanguageOptionLabel = (code: LanguageCode): string => {
    // Keep language names in their own native script so the selector
    // is always clear regardless of the currently selected UI language.
    if (code === 'en') return 'English';
    if (code === 'hi') return 'हिन्दी';
    if (code === 'te') return 'తెలుగు';
    return 'தமிழ்';
  };
  const getLogoutLabel = (): string => {
    // Prefer backend key when available.
    const apiLabel = uiLabels.COMMON_LOGOUT || uiLabels.APP_LOGOUT_MENU_ITEM;
    if (apiLabel) return apiLabel;
    // Local fallback per selected language.
    if (uiLanguage === 'hi') return 'लॉगआउट';
    if (uiLanguage === 'te') return 'లాగ్ అవుట్';
    if (uiLanguage === 'ta') return 'வெளியேறு';
    return 'Logout';
  };
  const LANGUAGE_OPTIONS: { code: LanguageCode; label: string }[] = [
    { code: 'en', label: getLanguageOptionLabel('en') },
    { code: 'hi', label: getLanguageOptionLabel('hi') },
    { code: 'te', label: getLanguageOptionLabel('te') },
    { code: 'ta', label: getLanguageOptionLabel('ta') },
  ];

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
          window.localStorage.setItem(STORAGE_KEYS.DASHBOARD_QUERY, JSON.stringify(effectiveQuery));
        }
      })
      .catch((err) => {
        setDashboardError(err instanceof Error ? err.message : t('ERRORS_FAILED_TO_LOAD_DASHBOARD'));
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
  useEffect(() => {
    if (!loginNotice) return;
    const timer = window.setTimeout(() => {
      setLoginNotice(null);
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [loginNotice]);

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
      <>
        <Toaster position="top-right" />
        <LoginPage
          authMessage={authMessage}
          uiLanguage={uiLanguage}
          onUiLanguageChange={setUiLanguage}
          onLoginSuccess={(result, email) => {
            setAuthMessage(null);
            // Allow backend to drive auth; we already stored token in LoginPage if present
            if (result?.token) {
              localStorage.setItem(STORAGE_KEYS.AUTH_TOKEN, result.token);
            }
            if (result?.loginLogId != null) {
              localStorage.setItem(STORAGE_KEYS.AUTH_LOGIN_LOG_ID, String(result.loginLogId));
            }
            if (email) {
              localStorage.setItem(STORAGE_KEYS.AUTH_EMAIL, email);
              setUserEmail(email);
            }
            const deviceStatus = result?.deviceStatus || 'WEB_LOGIN';
            setLoginNotice({
              title: t('UI_STATE_WELCOME_BACK'),
              message: `${t('UI_STATE_SIGNED_IN_SUCCESSFULLY')} ${deviceStatus}.`,
            });
            // Open map view after login (not dashboard)
            setActiveTab('map');
            localStorage.setItem(STORAGE_KEYS.GIS_ACTIVE_TAB, 'map');
            setIsAuthenticated(true);
          }}
        />
      </>
    );
  }

  return (
    <div className="h-screen w-full overflow-x-hidden flex flex-col bg-slate-50">
      <Toaster position="top-right" />
      {loginNotice && (
        <div className="fixed right-4 top-4 z-[100] w-full max-w-sm rounded-xl border border-emerald-200 bg-white p-4 shadow-xl">
          <div className="flex items-start gap-3">
            <div>
              <p className="text-sm font-semibold text-emerald-700">{loginNotice.title}</p>
              <p className="mt-1 text-sm text-slate-700">{loginNotice.message}</p>
            </div>
          </div>
        </div>
      )}
      {/* Portblair-style Header: dark blue, logo + title left, icon row right */}
      <header className="bg-[var(--brand-header)] border-b border-[var(--brand-header-border)] px-4 py-2.5 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-white/10 rounded-full flex items-center justify-center">
            <MapIcon className="w-5 h-5 text-white" />
          </div>
          <h1 className="text-white font-semibold text-lg tracking-tight">
            {t('AUTH_TITLE', AUTH.TITLE)}
          </h1>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setActiveTab('map')}
            className={`p-2.5 rounded-lg transition-colors ${activeTab === 'map' ? 'bg-white/15 text-white' : 'text-white/80 hover:bg-white/10 hover:text-white'}`}
            title={t('TOOLTIPS_MAP_VIEW')}
          >
            <MapIcon className="w-5 h-5" />
          </button>
          {canViewQAQC && (
            <button
              onClick={() => setActiveTab('qaqc')}
              className={`p-2.5 rounded-lg transition-colors relative ${activeTab === 'qaqc' ? 'bg-white/15 text-white' : 'text-white/80 hover:bg-white/10 hover:text-white'}`}
              title={t('TOOLTIPS_QAQC_REVIEW')}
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
              title={t('TOOLTIPS_USER')}
            >
              <Users className="w-5 h-5" />
            </button>
          )}
          <>
            <span className="w-px h-6 bg-white/20 mx-1" aria-hidden />
            <button
              onClick={() => setActiveTab('dashboard')}
              className={`p-2.5 rounded-lg transition-colors ${activeTab === 'dashboard' ? 'bg-white/15 text-white' : 'text-white/80 hover:bg-white/10 hover:text-white'}`}
              title={t('TOOLTIPS_DASHBOARD')}
            >
              <LayoutDashboard className="w-5 h-5" />
            </button>
            {canViewUpload && (
              <button
                onClick={() => setActiveTab('upload')}
                className={`p-2.5 rounded-lg transition-colors ${activeTab === 'upload' ? 'bg-white/15 text-white' : 'text-white/80 hover:bg-white/10 hover:text-white'}`}
                title={t('TOOLTIPS_UPLOAD')}
              >
                <Upload className="w-5 h-5" />
              </button>
            )}
          </>
          <div className="flex items-center gap-2 ml-2 mr-1">
            <Select value={uiLanguage} onValueChange={(value: LanguageCode) => setUiLanguage(value)}>
              <SelectTrigger
                size="sm"
                className="w-[130px] h-9 bg-white/10 border-white/20 text-white data-[placeholder]:text-white/70 hover:bg-white/15"
                aria-label={t('A11Y_SELECT_LANGUAGE')}
              >
                <SelectValue placeholder={t('PLACEHOLDERS_LANGUAGE')} />
              </SelectTrigger>
              <SelectContent>
                {LANGUAGE_OPTIONS.map((language) => (
                  <SelectItem key={language.code} value={language.code}>
                    {language.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="p-2.5 rounded-lg text-white/80 hover:bg-white/10 hover:text-white transition-colors" title={t('TOOLTIPS_PROFILE')}>
                <User className="w-5 h-5" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="min-w-56 bg-slate-900 border-slate-700 text-slate-50" align="end">
              <DropdownMenuLabel className="flex flex-col gap-0.5">
                <span className="text-sm font-semibold">{userEmail ? userEmail.split('@')[0] : t('APP_USER_FALLBACK')}</span>
                <span className="text-xs text-slate-400">{userEmail ?? '—'}</span>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className="cursor-pointer text-white bg-transparent hover:bg-transparent focus:bg-transparent active:bg-transparent"
                onSelect={(e) => { e.preventDefault(); setLogoutDialogOpen(true); }}
              >
                <LogOut className="w-4 h-4 text-white" />
                <span className="text-white">{getLogoutLabel()}</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      <AlertDialog open={logoutDialogOpen} onOpenChange={setLogoutDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('APP_LOGOUT_TITLE')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('APP_LOGOUT_DESCRIPTION')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('COMMON_CANCEL')}</AlertDialogCancel>
            <AlertDialogAction
              onClick={async () => {
                let logoutMessage: string = t('SUCCESS_LOGGED_OUT');
                try {
                  const loginLogId = localStorage.getItem('auth_login_log_id');
                  if (loginLogId) {
                    await logoutUser(loginLogId);
                    // Always use translated UI label for toast message.
                    logoutMessage = t('SUCCESS_LOGGED_OUT');
                  } else {
                    logoutMessage = t('SUCCESS_LOGGED_OUT');
                  }
                } catch {
                  logoutMessage = t('SUCCESS_LOGGED_OUT');
                }

                localStorage.removeItem(STORAGE_KEYS.AUTH_TOKEN);
                localStorage.removeItem(STORAGE_KEYS.AUTH_EMAIL);
                localStorage.removeItem(STORAGE_KEYS.AUTH_USERNAME);
                localStorage.removeItem(STORAGE_KEYS.AUTH_ROLE);
                localStorage.removeItem(STORAGE_KEYS.AUTH_PRIVILEGES);
                localStorage.removeItem(STORAGE_KEYS.AUTH_ASSIGNED_AREAS);
                localStorage.removeItem(STORAGE_KEYS.AUTH_LOGIN_LOG_ID);
                localStorage.removeItem(STORAGE_KEYS.GIS_ACTIVE_TAB);
                setUserEmail(null);
                setDashboardData(null);
                setDashboardError(null);
                setActiveTab('dashboard');
                setAuthMessage(logoutMessage);
                setLogoutDialogOpen(false);
                setIsAuthenticated(false);
              }}
              className="bg-red-600 hover:bg-red-700"
            >
              {t('APP_LOGOUT_CONFIRM_BTN')}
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
            uiLabels={uiLabels}
            uiLanguage={uiLanguage}
          />
        )}
        {activeTab === 'qaqc' && canViewQAQC && (
          <Qaqcforms
            features={features}
            onFeaturesChange={handleFeaturesChange}
            onEditFeature={handleEditFeature}
            uiLabels={uiLabels}
            uiLanguage={uiLanguage}
          />
        )}
        {/* UserView always mounted so getUsers runs on load; hidden when user tab not active */}
        <div className={activeTab === 'user' && canViewUser ? 'flex-1 flex flex-col min-h-0 overflow-hidden' : 'hidden'}>
          <UserViewComponent uiLabels={uiLabels} uiLanguage={uiLanguage} />
        </div>
        {activeTab === 'upload' && canViewUpload && <UploadView />}
      </main>
    </div>
  );
}

