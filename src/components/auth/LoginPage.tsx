import React, { useEffect, useState } from 'react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '../ui/card';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Button } from '../ui/button';
import { Alert, AlertDescription } from '../ui/alert';
import { toast } from 'sonner';
import { loginUser, type LoginApiResponse } from '../../api/config/loginapi';
import { getUiLabels } from '../../api/config/multilangapi';
import { saveOfflineLoginRecord, tryOfflineLogin } from '../../utils/offlineAuth';
import { Mail, Lock, FileText, Eye, EyeOff } from 'lucide-react';
import { AUTH, A11Y, PLACEHOLDERS, STORAGE_KEYS } from '../../constants/strings';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';

type LanguageCode = 'en' | 'hi' | 'te' | 'ta';

interface LoginPageProps {
  onLoginSuccess: (tokenOrUser: any, email: string) => void;
  authMessage?: string | null;
  uiLanguage?: LanguageCode;
  onUiLanguageChange?: (value: LanguageCode) => void;
}

export default function LoginPage({ onLoginSuccess, authMessage, uiLanguage: propUiLanguage, onUiLanguageChange }: LoginPageProps) {
  const [email, setEmail] = useState('admin@system.com');
  const [password, setPassword] = useState('admin123');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [uiLanguage, setUiLanguage] = useState<LanguageCode>(() => {
    if (propUiLanguage) return propUiLanguage;
    if (typeof window === 'undefined') return 'en';
    const saved = localStorage.getItem(STORAGE_KEYS.GIS_UI_LANGUAGE);
    return saved === 'en' || saved === 'hi' || saved === 'te' || saved === 'ta' ? saved : 'en';
  });
  const [uiLabels, setUiLabels] = useState<Record<string, string>>({});
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const mobileRegex = /^\d{10}$/;
  const t = (key: string, fallback: string) => uiLabels[key] || fallback;
  const getLanguageOptionLabel = (code: LanguageCode): string => {
    // Show each language in its own script always.
    if (code === 'en') return 'English';
    if (code === 'hi') return 'हिन्दी';
    if (code === 'te') return 'తెలుగు';
    return 'தமிழ்';
  };
  const languageOptions: { code: LanguageCode; label: string }[] = [
    { code: 'en', label: getLanguageOptionLabel('en') },
    { code: 'hi', label: getLanguageOptionLabel('hi') },
    { code: 'te', label: getLanguageOptionLabel('te') },
    { code: 'ta', label: getLanguageOptionLabel('ta') },
  ];

  useEffect(() => {
    if (!authMessage) return;
    toast.success(authMessage);
  }, [authMessage]);
  useEffect(() => {
    if (propUiLanguage) setUiLanguage(propUiLanguage);
  }, [propUiLanguage]);
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.GIS_UI_LANGUAGE, uiLanguage);
    if (typeof document !== 'undefined') {
      document.documentElement.lang = uiLanguage;
    }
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
        }
      });
    return () => {
      isCancelled = true;
    };
  }, [uiLanguage]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setEmailError(null);
    setPasswordError(null);
    setIsSubmitting(true);
    const trimmedEmail = email.trim();
    const trimmedPassword = password.trim();

    try {
      let hasValidationError = false;

      if (!trimmedEmail) {
        setEmailError(t('AUTH_EMAIL_REQUIRED', AUTH.EMAIL_REQUIRED));
        hasValidationError = true;
      } else {
        const isMobileInput = /^\d+$/.test(trimmedEmail);
        if (isMobileInput && !mobileRegex.test(trimmedEmail)) {
          setEmailError(t('AUTH_VALID_MOBILE', AUTH.VALID_MOBILE));
          hasValidationError = true;
        } else if (!isMobileInput && !emailRegex.test(trimmedEmail)) {
          setEmailError(t('AUTH_VALID_EMAIL', AUTH.VALID_EMAIL));
          hasValidationError = true;
        }
      }
      if (!trimmedPassword) {
        setPasswordError(t('AUTH_PASSWORD_REQUIRED', AUTH.PASSWORD_REQUIRED));
        hasValidationError = true;
      }

      if (hasValidationError) return;

      const result: LoginApiResponse = await loginUser({
        identifier: trimmedEmail,
        password: trimmedPassword,
        imeiNumber: null,
      });
      await saveOfflineLoginRecord(trimmedEmail, trimmedPassword, result);

      if (result.token) {
        localStorage.setItem(STORAGE_KEYS.AUTH_TOKEN, result.token);
      }
      if (result.username != null) {
        localStorage.setItem(STORAGE_KEYS.AUTH_USERNAME, result.username);
      }
      if (result.role != null) {
        localStorage.setItem(STORAGE_KEYS.AUTH_ROLE, result.role);
      }
      if (Array.isArray(result.privileges)) {
        localStorage.setItem(STORAGE_KEYS.AUTH_PRIVILEGES, JSON.stringify(result.privileges));
      }
      if (Array.isArray(result.assignedAreas)) {
        localStorage.setItem(STORAGE_KEYS.AUTH_ASSIGNED_AREAS, JSON.stringify(result.assignedAreas));
      }
      if (result.loginLogId != null) {
        localStorage.setItem(STORAGE_KEYS.AUTH_LOGIN_LOG_ID, String(result.loginLogId));
      }

      onLoginSuccess(result, result.username ?? email);
    } catch (err) {
      const normalizedError =
        err instanceof Error ? err.message.toLowerCase() : '';
      const isConnectivityIssue =
        !navigator.onLine ||
        normalizedError.includes('unable to connect') ||
        normalizedError.includes('failed to fetch') ||
        normalizedError.includes('network');

      if (isConnectivityIssue) {
        const offlineResult = await tryOfflineLogin(trimmedEmail, trimmedPassword);
        if (offlineResult?.token) {
          if (offlineResult.username != null) {
            localStorage.setItem(STORAGE_KEYS.AUTH_USERNAME, offlineResult.username);
          }
          if (offlineResult.role != null) {
            localStorage.setItem(STORAGE_KEYS.AUTH_ROLE, offlineResult.role);
          }
          if (Array.isArray(offlineResult.privileges)) {
            localStorage.setItem(STORAGE_KEYS.AUTH_PRIVILEGES, JSON.stringify(offlineResult.privileges));
          }
          if (Array.isArray(offlineResult.assignedAreas)) {
            localStorage.setItem(STORAGE_KEYS.AUTH_ASSIGNED_AREAS, JSON.stringify(offlineResult.assignedAreas));
          }
          if (offlineResult.loginLogId != null) {
            localStorage.setItem(STORAGE_KEYS.AUTH_LOGIN_LOG_ID, String(offlineResult.loginLogId));
          }
          localStorage.setItem(STORAGE_KEYS.AUTH_TOKEN, offlineResult.token);
          toast.success(t('AUTH_OFFLINE_LOGIN_SUCCESS', AUTH.OFFLINE_LOGIN_SUCCESS));
          onLoginSuccess(offlineResult, offlineResult.username ?? trimmedEmail);
          return;
        }
      }

      setError(
        err instanceof Error
          ? err.message
          : t('AUTH_LOGIN_FAILED', AUTH.LOGIN_FAILED)
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center  relative overflow-hidden">
      {/* Animated background elements */}
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-blue-400 rounded-full mix-blend-multiply filter blur-xl opacity-20 animate-blob"></div>
        <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-purple-400 rounded-full mix-blend-multiply filter blur-xl opacity-20 animate-blob animation-delay-2000"></div>
        <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-80 h-80 bg-indigo-400 rounded-full mix-blend-multiply filter blur-xl opacity-20 animate-blob animation-delay-4000"></div>
      </div>

      <Card className="w-full max-w-md overflow-hidden shadow-2xl border-0 bg-white/95 backdrop-blur-sm relative z-10">
        {/* Top gradient header */}
        <div className="bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 px-6 py-5 flex items-center gap-4 relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-r from-blue-500/20 via-indigo-500/20 to-purple-500/20"></div>
          <div className="w-14 h-14 rounded-2xl bg-white/20 backdrop-blur-sm flex items-center justify-center shadow-lg border border-white/30 relative z-10">
            <FileText className="w-7 h-7 text-white" />
          </div>
          <div className="relative z-10">
            <p className="text-xs text-blue-100 uppercase tracking-[0.14em] font-medium">{t('AUTH_SUBTITLE', AUTH.SUBTITLE)}</p>
            <p className="text-lg font-semibold text-white leading-tight">{t('AUTH_TITLE', AUTH.TITLE)}</p>
          </div>
        </div>

        <CardHeader className="pb-4 pt-6 bg-gradient-to-b from-white to-slate-50/50">
          <div className="flex items-center justify-end">
            <div className="flex items-center gap-2 w-[170px]">
              <Select value={uiLanguage} onValueChange={(value: LanguageCode) => {
                setUiLanguage(value);
                onUiLanguageChange?.(value);
              }}>
                <SelectTrigger size="sm" className="h-8 text-xs border-indigo-200">
                  <SelectValue placeholder={t('COMMON_SELECT', 'Select')} />
                </SelectTrigger>
                <SelectContent>
                  {languageOptions.map((language) => (
                    <SelectItem key={language.code} value={language.code}>
                      {language.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <CardTitle className="text-2xl font-semibold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent tracking-tight">
            {t('AUTH_WELCOME', AUTH.WELCOME)}
          </CardTitle>
          <CardDescription className="text-slate-600 text-sm mt-1">
            {t('AUTH_ENTER_CREDENTIALS', AUTH.ENTER_CREDENTIALS)}
          </CardDescription>
        </CardHeader>
        <form onSubmit={handleSubmit} noValidate>
          <CardContent className="space-y-2 pt-0">
            {error && (
              <Alert variant="destructive">
                <AlertDescription className="text-red-700 font-medium">
                  {error}
                </AlertDescription>
              </Alert>
            )}

            <div className="space-y-2">
              <Label htmlFor="email" className="text-indigo-700 text-xs font-semibold">
                {t('AUTH_EMAIL_OR_MOBILE', AUTH.EMAIL_OR_MOBILE)} <span className="text-red-600">*</span>
              </Label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-indigo-500">
                  <Mail className="w-4 h-4" />
                </span>
                <Input
                  id="email"
                  type="text"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => {
                    const next = e.target.value;
                    setEmail(next);
                    if (emailError && next.trim()) setEmailError(null);
                  }}
                  className="pl-9 bg-gradient-to-br from-blue-50 to-indigo-50 border-indigo-200 text-slate-900 placeholder:text-slate-400 focus-visible:ring-indigo-500 focus-visible:ring-2 focus-visible:border-indigo-400 focus-visible:bg-white transition-all rounded-xl h-11"
                  placeholder={t('AUTH_EMAIL_OR_MOBILE', PLACEHOLDERS.ENTER_EMAIL_MOBILE)}
                />
              </div>
              {emailError && (
                <p className="text-red-600 text-xs font-medium -mt-1">{emailError}</p>
              )}
            </div>

            <div className="space-y-1.5 mb-3">
              <Label htmlFor="password" className="text-indigo-700 text-xs font-semibold">
                {t('AUTH_PASSWORD', AUTH.PASSWORD)} <span className="text-red-600">*</span>
              </Label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-indigo-500">
                  <Lock className="w-4 h-4" />
                </span>
                <Input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    const next = e.target.value;
                    setPassword(next);
                    if (passwordError && next.trim()) setPasswordError(null);
                  }}
                  className="pl-9 pr-10 bg-gradient-to-br from-blue-50 to-indigo-50 border-indigo-200 text-slate-900 placeholder:text-slate-400 focus-visible:ring-indigo-500 focus-visible:ring-2 focus-visible:border-indigo-400 focus-visible:bg-white transition-all rounded-xl h-11"
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-indigo-500 hover:text-indigo-700 transition-colors  rounded p-1"
                  aria-label={showPassword ? t('AUTH_HIDE_PASSWORD', A11Y.HIDE_PASSWORD) : t('AUTH_SHOW_PASSWORD', A11Y.SHOW_PASSWORD)}
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
              {passwordError && (
                <p className="text-red-600 text-xs font-medium -mt-1">{passwordError}</p>
              )}
            </div>
          </CardContent>
          <CardFooter className="flex flex-col gap-3 mt-3 bg-gradient-to-b from-slate-50/50 to-white">
            <Button
              type="submit"
              className="w-full bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 hover:from-blue-500 hover:via-indigo-500 hover:to-purple-500 text-white text-sm font-semibold shadow-[0_10px_30px_rgba(99,102,241,0.4)] hover:shadow-[0_14px_40px_rgba(99,102,241,0.6)] transition-all duration-300 rounded-full h-11 transform hover:scale-[1.02] active:scale-[0.98]"
              disabled={isSubmitting}
            >
              {isSubmitting ? t('AUTH_SIGNING_IN', AUTH.SIGNING_IN) : t('AUTH_SIGN_IN', AUTH.SIGN_IN)}
            </Button>

          </CardFooter>
        </form>
      </Card>
    </div>
  );
}


