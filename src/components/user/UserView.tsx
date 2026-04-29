import React, { useState, useEffect } from 'react';
import { toast } from 'sonner';
import { Search, Plus, Pencil, Key, RotateCw, Eye, EyeOff, Trash2, ClipboardList, LogIn, LogOut, Clock3, Download } from 'lucide-react';
import * as XLSX from 'xlsx';
import { Input } from '../ui/input';
import { Button } from '../ui/button';
import { Checkbox } from '../ui/checkbox';
import { Label } from '../ui/label';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '../ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '../ui/alert-dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../ui/table';
import { Card, CardContent } from '../ui/card';
import { createUser, getUsers, updateUserStatus, resetUserPassword, deleteUser, updateUser, getUserLoginLogs, type UserLoginLogItem } from '../../api/config/Userapi';
import { hasPrivilege, getFriendlyApiError } from '../../constants/api';
import { USER, USER_EXTENDED, COMMON, NOTIFICATIONS, TOOLTIPS, PLACEHOLDERS, USER_VIEW, ROLES_LIST, ERRORS, USER_TABLE } from '../../constants/strings';

export interface UserRow {
  id: string;
  name: string;
  userName: string;
  role: string;
  emailId: string;
  contactNo: string;
  createdAt: string;
  createdBy: string;
  status: boolean;
  onlineStatus: string;
}

const ROLES = [...ROLES_LIST];

type UserViewProps = {
  uiLabels?: Record<string, string>;
  uiLanguage?: 'en' | 'hi' | 'te' | 'ta';
};

export default function UserView({ uiLabels: propUiLabels, uiLanguage: propUiLanguage }: UserViewProps) {
  const getStoredUiLabels = () => {
    if (typeof window === 'undefined') return {};
    const raw = localStorage.getItem('gis_ui_labels');
    if (!raw) return {};
    try {
      const parsed = JSON.parse(raw) as Record<string, string>;
      return parsed ?? {};
    } catch {
      return {};
    }
  };
  const [resolvedUiLabels, setResolvedUiLabels] = useState<Record<string, string>>(() => propUiLabels ?? getStoredUiLabels());
  const [currentUiLanguage, setCurrentUiLanguage] = useState<'en' | 'hi' | 'te' | 'ta'>(() => {
    if (propUiLanguage) return propUiLanguage;
    if (typeof window === 'undefined') return 'en';
    const saved = localStorage.getItem('gis_ui_language');
    return saved === 'hi' || saved === 'te' || saved === 'ta' || saved === 'en' ? saved : 'en';
  });
  useEffect(() => {
    if (propUiLabels) {
      setResolvedUiLabels(propUiLabels);
      return;
    }
    setResolvedUiLabels(getStoredUiLabels());
  }, [propUiLabels]);
  useEffect(() => {
    if (propUiLanguage) {
      setCurrentUiLanguage(propUiLanguage);
      return;
    }
    if (typeof window === 'undefined') return;
    const saved = localStorage.getItem('gis_ui_language');
    if (saved === 'hi' || saved === 'te' || saved === 'ta' || saved === 'en') {
      setCurrentUiLanguage(saved);
    }
  }, [propUiLanguage]);
  const t = (key: string, fallback: string) => resolvedUiLabels[key] || fallback;
  const roleFallbackByLanguage: Record<string, Record<string, string>> = {
    en: {
      NONE: 'None',
      ADMIN: 'ADMIN',
      USER: 'USER',
      MANAGER: 'MANAGER',
      SUPERVISOR: 'SUPERVISOR',
      FIELD_OFFICER: 'FIELD_OFFICER',
    },
    hi: {
      NONE: 'कोई नहीं',
      ADMIN: 'प्रशासक',
      USER: 'उपयोगकर्ता',
      MANAGER: 'प्रबंधक',
      SUPERVISOR: 'पर्यवेक्षक',
      FIELD_OFFICER: 'फील्ड अधिकारी',
    },
    te: {
      NONE: 'ఏదీ లేదు',
      ADMIN: 'నిర్వాహకుడు',
      USER: 'వినియోగదారు',
      MANAGER: 'మేనేజర్',
      SUPERVISOR: 'సూపర్వైజర్',
      FIELD_OFFICER: 'ఫీల్డ్ ఆఫీసర్',
    },
    ta: {
      NONE: 'எதுவுமில்லை',
      ADMIN: 'நிர்வாகி',
      USER: 'பயனர்',
      MANAGER: 'மேலாளர்',
      SUPERVISOR: 'மேற்பார்வையாளர்',
      FIELD_OFFICER: 'கள அதிகாரி',
    },
  };
  const getRoleFallback = (normalizedRole: string): string => {
    const byLanguage = roleFallbackByLanguage[currentUiLanguage] || roleFallbackByLanguage.en;
    return byLanguage[normalizedRole] || normalizedRole;
  };
  const resolveLocalizedRoleLabel = (labelKey: string, normalizedRole: string): string => {
    const fallback = getRoleFallback(normalizedRole);
    const translated = t(labelKey, fallback);
    const normalizedTranslated = (translated || '').trim().toUpperCase();
    const roleTokens = new Set(['NONE', 'ADMIN', 'USER', 'MANAGER', 'SUPERVISOR', 'FIELD_OFFICER']);
    // Guard against bad API mappings (e.g. MANAGER translated as "ADMIN").
    if (
      !translated ||
      normalizedTranslated === labelKey ||
      normalizedTranslated === normalizedRole ||
      (roleTokens.has(normalizedTranslated) && normalizedTranslated !== normalizedRole)
    ) {
      return fallback;
    }
    return translated;
  };
  const getRoleLabel = (roleValue: string) => {
    const normalized = (roleValue || '').trim().toUpperCase();
    if (normalized === 'NONE') return resolveLocalizedRoleLabel('USER_ROLE_NONE', 'NONE');
    if (normalized === 'ADMIN') return resolveLocalizedRoleLabel('USER_ADMIN', 'ADMIN');
    if (normalized === 'USER') return resolveLocalizedRoleLabel('USER_USER', 'USER');
    if (normalized === 'MANAGER') return resolveLocalizedRoleLabel('USER_MANAGER', 'MANAGER');
    if (normalized === 'SUPERVISOR') return resolveLocalizedRoleLabel('USER_SUPERVISOR', 'SUPERVISOR');
    if (normalized === 'FIELD_OFFICER') return resolveLocalizedRoleLabel('USER_FIELD_OFFICER', 'FIELD_OFFICER');
    return roleValue;
  };
  const getCreatedByLabel = (createdByValue: string) => {
    const normalized = (createdByValue || '').trim().toUpperCase();
    if (!normalized || normalized === 'SYSTEM ADMINISTRATOR' || normalized === 'SYSTEM_ADMINISTRATOR') {
      return resolveLocalizedRoleLabel('USER_ADMIN', 'ADMIN');
    }
    if (normalized === 'ADMIN') return resolveLocalizedRoleLabel('USER_ADMIN', 'ADMIN');
    if (normalized === 'USER') return resolveLocalizedRoleLabel('USER_USER', 'USER');
    if (normalized === 'MANAGER') return resolveLocalizedRoleLabel('USER_MANAGER', 'MANAGER');
    if (normalized === 'SUPERVISOR') return resolveLocalizedRoleLabel('USER_SUPERVISOR', 'SUPERVISOR');
    if (normalized === 'FIELD_OFFICER') return resolveLocalizedRoleLabel('USER_FIELD_OFFICER', 'FIELD_OFFICER');
    return createdByValue;
  };
  const getDisplayNameLabel = (nameValue: string) => {
    const normalized = (nameValue || '').trim().toUpperCase();
    if (normalized === 'SYSTEM ADMINISTRATOR' || normalized === 'SYSTEM_ADMINISTRATOR') {
      return t('USER_ADMIN', getRoleFallback('ADMIN'));
    }
    if (normalized === 'SYSTEM USER' || normalized === 'SYSTEM_USER') {
      return t('USER_USER', getRoleFallback('USER'));
    }
    return nameValue;
  };
  const [activeStatus, setActiveStatus] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [users, setUsers] = useState<UserRow[]>([]);
  const [userEntryOpen, setUserEntryOpen] = useState(false);
  const [fullName, setFullName] = useState('');
  const [contactNo, setContactNo] = useState('');
  const [role, setRole] = useState<string>('None');
  const [userName, setUserName] = useState('');
  const [password, setPassword] = useState('');
  const [emailId, setEmailId] = useState('');
  const [userCreateLoading, setUserCreateLoading] = useState(false);
  const [userCreateError, setUserCreateError] = useState<string | null>(null);
  const [userContactError, setUserContactError] = useState<string | null>(null);
  const [usersLoading, setUsersLoading] = useState(true);
  const [usersError, setUsersError] = useState<string | null>(null);
  const [exportingLogs, setExportingLogs] = useState(false);
  const [selectedLogsUser, setSelectedLogsUser] = useState<UserRow | null>(null);
  const [userLogs, setUserLogs] = useState<UserLoginLogItem[]>([]);
  const [userLogsLoading, setUserLogsLoading] = useState(false);
  const [userLogsError, setUserLogsError] = useState<string | null>(null);

  const canReadUser = hasPrivilege('USER_READ');
  const canCreateUser = hasPrivilege('USER_CREATE');
  const canUpdateUser = hasPrivilege('USER_UPDATE');
  const canDeleteUser = hasPrivilege('USER_DELETE');

  const sanitizeContactNo = (value: string) => value.replace(/\D/g, '').slice(0, 10);
  const isValidContactNo = (value: string) => /^\d{10}$/.test(value.trim());
  const localeByLanguage: Record<'en' | 'hi' | 'te' | 'ta', string> = {
    en: 'en-IN',
    hi: 'hi-IN',
    te: 'te-IN',
    ta: 'ta-IN',
  };
  const formatLogDateTime = (value: string | null): string => {
    if (!value) return '—';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    const shouldUseLongMonth = currentUiLanguage === 'te' || currentUiLanguage === 'ta';
    return date.toLocaleString(localeByLanguage[currentUiLanguage], {
      day: '2-digit',
      month: shouldUseLongMonth ? 'long' : 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  };

  useEffect(() => {
    if (!canReadUser) return;

    const loadUsers = async () => {
      setUsersLoading(true);
      setUsersError(null);
      try {
        const data = await getUsers();
        const rows: UserRow[] = data.map((item) => ({
          id: String(item.id),
          name: item.fullName ?? '',
          userName: item.email ?? '',
          role: item.role ?? '',
          emailId: item.email ?? '',
          contactNo: item.contactNo ?? '',
          createdAt: item.createdAt
            ? new Date(item.createdAt).toLocaleDateString('en-In', { day: '2-digit', month: 'short', year: 'numeric' })
            : '',
          createdBy: USER_VIEW.CREATED_BY_ADMIN,
          status: item.enabled ?? false,
          onlineStatus: '',
        }));
        setUsers(rows);
      } catch (err) {
        setUsers([]);
        setUsersError(getFriendlyApiError(err, ERRORS.FAILED_TO_LOAD_USERS));
      } finally {
        setUsersLoading(false);
      }
    };
    loadUsers();
  }, [canReadUser]);

  useEffect(() => {
    if (!selectedLogsUser) {
      setUserLogs([]);
      setUserLogsError(null);
      return;
    }

    let isCancelled = false;
    setUserLogsLoading(true);
    setUserLogsError(null);

    getUserLoginLogs(selectedLogsUser.id)
      .then((logs) => {
        if (isCancelled) return;
        setUserLogs(Array.isArray(logs) ? logs : []);
      })
      .catch((err) => {
        if (isCancelled) return;
        setUserLogs([]);
        setUserLogsError(getFriendlyApiError(err, ERRORS.UNABLE_TO_LOAD_USER_LOGS));
      })
      .finally(() => {
        if (!isCancelled) {
          setUserLogsLoading(false);
        }
      });

    return () => {
      isCancelled = true;
    };
  }, [selectedLogsUser]);

  const resetUserEntryForm = () => {
    setFullName('');
    setContactNo('');
    setRole('None');
    setUserName('');
    setPassword('');
    setEmailId('');
    setUserContactError(null);
  };

  const handleSaveAndClose = async () => {
    const trimmedFullName = fullName.trim();
    const trimmedEmailId = emailId.trim();
    const trimmedContactNo = contactNo.trim();
    const trimmedPassword = password.trim();

    setUserCreateError(null);

    // Field-specific validation for Contact No (runs even if other fields are valid)
    if (!trimmedContactNo) {
      setUserContactError(USER.CONTACT_REQUIRED);
      return;
    }
    if (!isValidContactNo(trimmedContactNo)) {
      setUserContactError(USER.VALID_NUMBER_REQUIRED);
      return;
    }

    // Other required fields (keep existing behavior: no extra field-specific messages)
    if (!trimmedFullName || !trimmedEmailId || !role || role === 'None' || !trimmedPassword) {
      setUserContactError(null);
      return;
    }

    setUserContactError(null);
    setUserCreateLoading(true);
    try {
      const res = await createUser({
        email: trimmedEmailId,
        password: trimmedPassword,
        fullName: trimmedFullName,
        contactNo: trimmedContactNo,
        role,
      });
      const created = res as { id?: number; email?: string; fullName?: string; contactNo?: string; role?: string; enabled?: boolean; createdAt?: string };
      setUsers((prev) => [
        ...prev,
        {
          id: String(created.id ?? prev.length + 1),
          name: created.fullName ?? fullName.trim(),
          userName: created.email ?? trimmedEmailId,
          role: created.role ?? role,
          emailId: trimmedEmailId,
          contactNo: created.contactNo ?? contactNo.trim(),
          createdAt: created.createdAt ?? new Date().toISOString(),
          createdBy: 'ADMIN',
          status: created.enabled ?? true,
          onlineStatus: '',
        },
      ]);
      toast.success(USER.USER_CREATED);
      resetUserEntryForm();
      setUserEntryOpen(false);
    } catch (err) {
      setUserCreateError(getFriendlyApiError(err, USER.FAILED_TO_CREATE));
    } finally {
      setUserCreateLoading(false);
    }
  };

  const filteredUsers = users.filter(
    (u) =>
      (activeStatus === 'all' || (activeStatus === 'active' && u.status) || (activeStatus === 'inactive' && !u.status)) &&
      (search === '' ||
        u.name.toLowerCase().includes(search.toLowerCase()) ||
        u.userName.toLowerCase().includes(search.toLowerCase()) ||
        u.emailId.toLowerCase().includes(search.toLowerCase()))
  );

  const handleExportUsers = async () => {
    if (users.length === 0) {
      toast.error(NOTIFICATIONS.NO_USERS_TO_EXPORT);
      return;
    }

    setExportingLogs(true);
    try {
      const headers = [
        USER_EXTENDED.NAME,
        USER_EXTENDED.USER_NAME,
        USER_EXTENDED.DEVICE_STATUS,
        'IP Address',
        USER_EXTENDED.IMEI,
        USER_EXTENDED.LOGIN_TIME,
        USER_EXTENDED.LOGOUT_TIME,
      ];
      const workbook = XLSX.utils.book_new();
      const usedSheetNames = new Set<string>();
      const toSheetName = (value: string): string => {
        const cleaned = value.replace(/[:\\/?*\[\]]/g, '').trim() || 'User';
        const base = cleaned.slice(0, 31);
        let candidate = base;
        let suffix = 1;
        while (usedSheetNames.has(candidate)) {
          const suffixText = `_${suffix}`;
          candidate = `${base.slice(0, Math.max(0, 31 - suffixText.length))}${suffixText}`;
          suffix += 1;
        }
        usedSheetNames.add(candidate);
        return candidate;
      };

      let totalLogs = 0;
      const results = await Promise.allSettled(
        users.map(async (user) => {
          const logs = await getUserLoginLogs(user.id);
          return { user, logs };
        })
      );

      results.forEach((result) => {
        if (result.status !== 'fulfilled') return;
        const { user, logs } = result.value;
        const sheetRows = logs.map((log) => [
            (log.username ? log.username.split('@')[0] : '') || user.name || '—',
            log.username || user.userName || '—',
            log.deviceStatus || '—',
            log.ipAddress || USER_EXTENDED.N_A,
            log.imeiNumber || USER_EXTENDED.N_A,
            formatLogDateTime(log.loginTime),
            log.logoutTime ? formatLogDateTime(log.logoutTime) : USER_VIEW.NOT_LOGGED_OUT_YET,
          ]);

        if (sheetRows.length === 0) {
          return;
        }

        totalLogs += sheetRows.length;
        const worksheetData = [headers, ...sheetRows];
        const worksheet = XLSX.utils.aoa_to_sheet(worksheetData);
        XLSX.utils.book_append_sheet(workbook, worksheet, toSheetName(user.name || user.userName || `User_${user.id}`));
      });

      if (totalLogs === 0) {
        toast.error(NOTIFICATIONS.NO_LOGS_TO_EXPORT);
        return;
      }

      const timestamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
      XLSX.writeFile(workbook, `user-login-logs-${timestamp}.xlsx`);
      toast.success(NOTIFICATIONS.LOGS_EXPORTED);
    } catch {
      toast.error(NOTIFICATIONS.FAILED_TO_EXPORT);
    } finally {
      setExportingLogs(false);
    }
  };


  // Status change: popup with No (false) and Yes (true), then PUT /api/users/{id}/status?isActive=
  const [statusConfirmUser, setStatusConfirmUser] = useState<UserRow | null>(null);

  const handleStatusConfirm = async (isActive: boolean) => {
    if (!statusConfirmUser) return;
    const id = statusConfirmUser.id;
    try {
      await updateUserStatus(id, isActive);
      setUsers((prev) => prev.map((u) => (u.id === id ? { ...u, status: isActive } : u)));
    } finally {
      setStatusConfirmUser(null);
    }
  };

  // Edit popup: user being edited (null = closed)
  const [editingUser, setEditingUser] = useState<UserRow | null>(null);
  const [editFullName, setEditFullName] = useState('');
  const [editContactNo, setEditContactNo] = useState('');
  const [editRole, setEditRole] = useState('');
  const [editEmailId, setEditEmailId] = useState('');
  const [editSubmitting, setEditSubmitting] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [editContactError, setEditContactError] = useState<string | null>(null);

  const openEditPopup = (row: UserRow) => {
    setEditingUser(row);
    setEditError(null);
    setEditContactError(null);
    setEditFullName(row.name);
    setEditContactNo(row.contactNo);
    setEditRole(row.role || '');
    setEditEmailId(row.emailId || '');
  };

  const resetEditForm = () => {
    if (editingUser) {
      setEditFullName(editingUser.name);
      setEditContactNo(editingUser.contactNo);
      setEditRole(editingUser.role || '');
      setEditEmailId(editingUser.emailId || '');
    }
    setEditContactError(null);
  };

  const handleUpdateAndClose = () => {
    const trimmedEditFullName = editFullName.trim();
    const trimmedEditContactNo = editContactNo.trim();

    setEditError(null);

    // Field-specific validation for Contact No (runs even if Full Name is valid)
    if (!trimmedEditContactNo) {
      setEditContactError(USER.CONTACT_REQUIRED);
      return;
    }
    if (!isValidContactNo(trimmedEditContactNo)) {
      setEditContactError(USER.VALID_NUMBER_REQUIRED);
      return;
    }

    // Other required fields (keep existing behavior)
    if (!editingUser || !trimmedEditFullName) {
      setEditContactError(null);
      return;
    }

    setEditContactError(null);
    setEditSubmitting(true);

    void (async () => {
      try {
        await updateUser(editingUser.id, {
          fullName: editFullName.trim(),
          contactNo: editContactNo.trim(),
          role: (editRole || editingUser.role || '').trim(),
          email: editEmailId.trim() || editingUser.emailId,
        });

        setUsers((prev) =>
          prev.map((u) =>
            u.id === editingUser.id
              ? {
                  ...u,
                  name: editFullName.trim(),
                  contactNo: editContactNo.trim(),
                  role: editRole || u.role,
                  emailId: editEmailId.trim(),
                }
              : u
          )
        );
        setEditingUser(null);
      } catch (err) {
        setEditError(getFriendlyApiError(err, USER.FAILED_TO_UPDATE));
      } finally {
        setEditSubmitting(false);
      }
    })();
  };

  // Change Password popup (key icon)
  const [passwordUser, setPasswordUser] = useState<UserRow | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const openChangePasswordPopup = (row: UserRow) => {
    setPasswordUser(row);
    setNewPassword('');
    setConfirmPassword('');
    setShowPassword(false);
  };

  const resetPasswordForm = () => {
    setNewPassword('');
    setConfirmPassword('');
  };

  const [passwordSubmitLoading, setPasswordSubmitLoading] = useState(false);
  const [passwordSubmitError, setPasswordSubmitError] = useState<string | null>(null);

  const handlePasswordSubmit = async () => {
    if (!passwordUser || !newPassword.trim() || newPassword !== confirmPassword) return;
    setPasswordSubmitError(null);
    setPasswordSubmitLoading(true);
    try {
      await resetUserPassword(passwordUser.id, newPassword.trim());
      setPasswordUser(null);
      resetPasswordForm();
    } catch (err) {
      setPasswordSubmitError(getFriendlyApiError(err, USER.FAILED_TO_CHANGE_PASSWORD));
    } finally {
      setPasswordSubmitLoading(false);
    }
  };

  // Confirmation popup for refresh (log user out from device)
  const [logoutConfirmUser, setLogoutConfirmUser] = useState<UserRow | null>(null);

  const handleLogoutConfirmYes = () => {
    // TODO: call API to log this user out from current device
    setLogoutConfirmUser(null);
  };

  // Delete user (trash icon)
  const [deleteConfirmUser, setDeleteConfirmUser] = useState<UserRow | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const handleDeleteConfirmYes = async () => {
    if (!deleteConfirmUser) return;
    setDeleteError(null);
    setDeleteLoading(true);
    try {
      await deleteUser(deleteConfirmUser.id);
      setUsers((prev) => prev.filter((u) => u.id !== deleteConfirmUser.id));
      setDeleteConfirmUser(null);
    } catch (err) {
      setDeleteError(getFriendlyApiError(err, USER.FAILED_TO_DELETE));
    } finally {
      setDeleteLoading(false);
    }
  };

  if (!canReadUser) {
    return (
      <div className="flex-1 flex items-center justify-center bg-slate-50">
        <p className="text-sm text-slate-600">{USER.NO_PERMISSION}</p>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-slate-50">
      {/* Controls row: Active Status, Smart Search, User info + Add button */}
      <div className="flex flex-wrap items-center justify-between gap-4 p-4 border-b border-slate-200 bg-white">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-slate-600">{t('USER_ACTIVE_STATUS', USER_VIEW.ACTIVE_STATUS_LABEL)}</label>
            <Select value={activeStatus} onValueChange={setActiveStatus}>
              <SelectTrigger className="w-[140px] h-9">
                <SelectValue placeholder={t('COMMON_ALL', PLACEHOLDERS.ALL)} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t('COMMON_ALL', USER_VIEW.ALL)}</SelectItem>
                <SelectItem value="active">{t('COMMON_ACTIVE', USER_VIEW.ACTIVE)}</SelectItem>
                <SelectItem value="inactive">{t('COMMON_INACTIVE', USER_VIEW.INACTIVE)}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-slate-600">{t('USER_SMART_SEARCH', USER_VIEW.SMART_SEARCH_LABEL)}</label>
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <Input
                placeholder={t('USER_SEARCH_PLACEHOLDER', PLACEHOLDERS.SEARCH_USERNAME_EMAIL_NAME)}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9 w-[200px] h-9"
              />
            </div>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Button
            type="button"
            variant="outline"
            className="h-8 px-3 text-sm border-slate-300 text-slate-700 hover:bg-slate-50"
            onClick={() => void handleExportUsers()}
            disabled={exportingLogs}
          >
            <Download className="w-3.5 h-3.5 mr-1.5" />
            {exportingLogs ? t('COMMON_EXPORTING', COMMON.EXPORTING) : t('COMMON_EXPORT', COMMON.EXPORT)}
          </Button>
          <div className="text-sm text-slate-700">
            <span className="font-medium">{t('USER_TITLE', USER.TITLE)}</span>
          </div>
          {canCreateUser && (
            <Button
              size="icon"
              className="rounded-full w-12 h-12 bg-blue-600 hover:bg-blue-700 text-white shrink-0"
              title={TOOLTIPS.ADD_USER}
              onClick={() => {
                resetUserEntryForm();
                setUserCreateError(null);
                setUserEntryOpen(true);
              }}
            >
              <Plus className="w-6 h-6" />
            </Button>
          )}
        </div>
      </div>

      {/* User Entry popup card – two-column layout, Reset (red) + Save & Close */}
      <Dialog
        open={userEntryOpen && canCreateUser}
        onOpenChange={(open) => {
          setUserEntryOpen(open);
          setUserCreateError(null);
          if (open) {
            resetUserEntryForm();
          }
        }}
      >
        <DialogContent className="sm:max-w-lg rounded-lg border border-slate-200 bg-white shadow-xl p-0 gap-0 overflow-hidden">
          <DialogHeader className="px-6 pt-5 pb-4 border-b border-slate-100">
          <DialogTitle className="text-lg font-semibold text-slate-800">{t('USER_USER_ENTRY', USER_VIEW.USER_ENTRY_TITLE)}</DialogTitle>
          </DialogHeader>
          <div className="px-6 py-5">
            {/* Row 1: Full Name | Contact No. | Roles */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
              <div className="grid gap-2">
                <Label htmlFor="fullName" className="text-sm font-medium text-slate-700">{t('USER_FULL_NAME', USER_VIEW.FULL_NAME_LABEL)}</Label>
                <Input
                  id="fullName"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder={t('PLACEHOLDERS_FULL_NAME', PLACEHOLDERS.FULL_NAME)}
                  className="h-9 border-slate-200"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="contactNo" className="text-sm font-medium text-slate-700">{t('USER_CONTACT_NO', USER_VIEW.CONTACT_NO_LABEL)}</Label>
                <Input
                  id="contactNo"
                  value={contactNo}
                  onChange={(e) => {
                    const next = sanitizeContactNo(e.target.value);
                    setContactNo(next);
                    if (userContactError && next.trim()) setUserContactError(null);
                  }}
                  placeholder={t('PLACEHOLDERS_CONTACT_NO', PLACEHOLDERS.CONTACT_NO)}
                  className="h-9 border-slate-200"
                />
                {userContactError && (
                  <p className="text-sm text-red-600" role="alert">
                    {userContactError}
                  </p>
                )}
              </div>
              <div className="grid gap-2">
                <Label className="text-sm font-medium text-slate-700">{t('USER_ROLES', USER_VIEW.ROLES_LABEL)}</Label>
                <Select value={role} onValueChange={setRole}>
                  <SelectTrigger className="h-9 border-slate-200">
                    <SelectValue placeholder={t('PLACEHOLDERS_NONE', PLACEHOLDERS.NONE)} />
                  </SelectTrigger>
                  <SelectContent>
                    {ROLES.map((r) => (
                      <SelectItem key={r} value={r}>{getRoleLabel(r)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            {/* Row 2: Email Id (full width) */}
            <div className="grid gap-2 mb-4">
              <Label htmlFor="emailId" className="text-sm font-medium text-slate-700">{t('USER_EMAIL_ID', USER_VIEW.EMAIL_ID_LABEL)}</Label>
              <Input
                id="emailId"
                type="email"
                value={emailId}
                onChange={(e) => setEmailId(e.target.value)}
                placeholder={t('PLACEHOLDERS_EMAIL_ID', PLACEHOLDERS.EMAIL_ID)}
                className="h-9 border-slate-200"
              />
            </div>
            {/* Row 3: Password */}
            <div className="grid gap-2">
              <Label htmlFor="password" className="text-sm font-medium text-slate-700">{t('USER_PASSWORD', USER_VIEW.PASSWORD_LABEL)}</Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t('PLACEHOLDERS_PASSWORD', PLACEHOLDERS.PASSWORD)}
                className="h-9 border-slate-200"
                autoComplete="new-password"
              />
            </div>
            {userCreateError && (
              <p className="mt-3 text-sm text-red-600" role="alert">{userCreateError}</p>
            )}
          </div>
          <DialogFooter className="px-6 py-4 border-t border-slate-100 bg-slate-50/50 flex-row gap-2 justify-end">
            <Button type="button" variant="destructive" onClick={resetUserEntryForm} className="bg-red-600 hover:bg-red-700 text-white" disabled={userCreateLoading}>
              {t('COMMON_RESET', USER_VIEW.RESET)}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => void handleSaveAndClose()}
              disabled={userCreateLoading}
              className="bg-white border-slate-300 text-slate-700 hover:bg-slate-50"
            >
              {userCreateLoading ? t('COMMON_SAVING', COMMON.SAVING) : t('COMMON_SAVE_AND_CLOSE', COMMON.SAVE_AND_CLOSE)}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* User Edit popup – opened from pencil icon */}
      <Dialog
        open={!!editingUser}
        onOpenChange={(open) => { if (!open) setEditingUser(null); }}
      >
        <DialogContent className="sm:max-w-md rounded-lg border border-slate-200 bg-white shadow-xl p-0 gap-0 overflow-hidden">
          <DialogHeader className="px-6 pt-5 pb-4 border-b border-slate-100">
            <DialogTitle className="text-lg font-semibold text-slate-800">{USER_VIEW.USER_EDIT_TITLE}</DialogTitle>
          </DialogHeader>
          <div className="px-6 py-5">
            <div className="grid gap-4">
              <div className="grid gap-2">
                <Label htmlFor="editFullName" className="text-sm font-medium text-slate-700">{USER_VIEW.FULL_NAME_LABEL}</Label>
                <Input
                  id="editFullName"
                  value={editFullName}
                  onChange={(e) => setEditFullName(e.target.value)}
                  placeholder={PLACEHOLDERS.FULL_NAME}
                  className="h-9 border-slate-200"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="editContactNo" className="text-sm font-medium text-slate-700">{USER_VIEW.CONTACT_NO_LABEL}</Label>
                <Input
                  id="editContactNo"
                  value={editContactNo}
                  onChange={(e) => {
                    const next = sanitizeContactNo(e.target.value);
                    setEditContactNo(next);
                    if (editContactError && next.trim()) setEditContactError(null);
                  }}
                  placeholder={PLACEHOLDERS.CONTACT_NO}
                  className="h-9 border-slate-200"
                />
                {editContactError && (
                  <p className="text-sm text-red-600" role="alert">
                    {editContactError}
                  </p>
                )}
              </div>
              <div className="grid gap-2">
                <Label className="text-sm font-medium text-slate-700">{USER_VIEW.ROLE_LABEL}</Label>
                <Select value={editRole || undefined} onValueChange={(v) => setEditRole(v || '')}>
                  <SelectTrigger className="h-9 border-slate-200">
                    <SelectValue placeholder={PLACEHOLDERS.SELECT_ROLE} />
                  </SelectTrigger>
                  <SelectContent>
                    {[USER_VIEW.ROLE_ADMIN, USER_VIEW.ROLE_MANAGER, USER_VIEW.ROLE_SUPERVISOR, USER_VIEW.ROLE_FIELD_OFFICER].map((r) => (
                      <SelectItem key={r} value={r}>{getRoleLabel(r)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="editEmailId" className="text-sm font-medium text-slate-700">{USER_VIEW.EMAIL_ID_LABEL}</Label>
                <Input
                  id="editEmailId"
                  type="email"
                  value={editEmailId}
                  onChange={(e) => setEditEmailId(e.target.value)}
                  placeholder={PLACEHOLDERS.EMAIL_ID}
                  className="h-9 border-slate-200"
                />
              </div>
            </div>
            {editError && (
              <p className="mt-3 text-sm text-red-600" role="alert">{editError}</p>
            )}
          </div>
          <DialogFooter className="px-6 py-4 border-t border-slate-100 bg-slate-50/50 flex-row gap-2 justify-end">
            <Button type="button" variant="destructive" onClick={resetEditForm} className="bg-red-600 hover:bg-red-700 text-white" disabled={editSubmitting}>
              {USER_VIEW.RESET}
            </Button>
            <Button type="button" onClick={handleUpdateAndClose} className="bg-blue-600 hover:bg-blue-700 text-white" disabled={editSubmitting}>
              {editSubmitting ? COMMON.UPDATING : COMMON.UPDATE_AND_CLOSE}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Change Password popup – opened from key icon */}
      <Dialog
        open={!!passwordUser}
        onOpenChange={(open) => { if (!open) { setPasswordUser(null); resetPasswordForm(); setPasswordSubmitError(null); } }}
      >
        <DialogContent className="sm:max-w-md rounded-lg border border-slate-200 bg-white shadow-xl p-0 gap-0 overflow-hidden">
          <DialogHeader className="px-6 pt-5 pb-4 border-b border-slate-100">
          <DialogTitle className="text-lg font-semibold text-slate-800">{USER_VIEW.CHANGE_PASSWORD_TITLE}</DialogTitle>
          </DialogHeader>
          <div className="px-6 py-5">
            <div className="grid gap-4">
              <div className="grid gap-2">
                <Label htmlFor="newPassword" className="text-sm font-medium text-slate-700">{USER_VIEW.NEW_PASSWORD_LABEL}</Label>
                <Input
                  id="newPassword"
                  type={showPassword ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder={PLACEHOLDERS.NEW_PASSWORD}
                  className="h-9 border-slate-200"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="confirmPassword" className="text-sm font-medium text-slate-700">{USER_VIEW.CONFIRM_PASSWORD_LABEL}</Label>
                <Input
                  id="confirmPassword"
                  type={showPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder={PLACEHOLDERS.CONFIRM_PASSWORD}
                  className="h-9 border-slate-200"
                />
              </div>
            </div>
            {passwordSubmitError && (
              <p className="mt-3 text-sm text-red-600" role="alert">{passwordSubmitError}</p>
            )}
          </div>
          <DialogFooter className="px-6 py-4 border-t border-slate-100 bg-slate-50/50 flex-row gap-2 justify-end flex-wrap">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowPassword((p) => !p)}
              className="border-slate-300 text-slate-700"
              disabled={passwordSubmitLoading}
            >
              {showPassword ? <EyeOff className="w-4 h-4 mr-1.5" /> : <Eye className="w-4 h-4 mr-1.5" />}
              {showPassword ? COMMON.HIDE_PASSWORD : COMMON.SHOW_PASSWORD_BTN}
            </Button>
            <Button type="button" variant="destructive" onClick={resetPasswordForm} className="bg-red-600 hover:bg-red-700 text-white" disabled={passwordSubmitLoading}>
              {USER_VIEW.RESET}
            </Button>
            <Button
              type="button"
              onClick={() => void handlePasswordSubmit()}
              disabled={!newPassword.trim() || newPassword !== confirmPassword || passwordSubmitLoading}
              className="bg-slate-600 hover:bg-slate-700 text-white"
            >
              {passwordSubmitLoading ? COMMON.SUBMITTING : COMMON.SUBMIT}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={!!selectedLogsUser}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedLogsUser(null);
          }
        }}
      >
        <DialogContent className="sm:max-w-2xl rounded-lg border border-slate-200 bg-white shadow-xl p-0 gap-0 overflow-hidden">
          <DialogHeader className="px-6 pt-5 pb-4 border-b border-slate-100">
            <DialogTitle className="text-lg font-semibold text-slate-800">{t('USER_USER_LOGIN_LOGS', USER_EXTENDED.USER_LOGIN_LOGS)}</DialogTitle>
            {selectedLogsUser && (
              <p className="text-sm text-slate-500">
                {selectedLogsUser.name} ({selectedLogsUser.emailId || selectedLogsUser.userName})
              </p>
            )}
          </DialogHeader>
          <div className="px-6 py-5 max-h-[70vh] overflow-y-auto">
            {userLogsLoading ? (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-8 text-center text-sm text-slate-600">
                {t('USER_LOADING_LOGIN_LOGS', USER_EXTENDED.LOADING_LOGIN_LOGS)}
              </div>
            ) : userLogsError ? (
              <div className="rounded-lg border border-red-200 bg-red-50 p-8 text-center text-sm text-red-600">
                {userLogsError}
              </div>
            ) : userLogs.length > 0 ? (
              <div className="grid gap-4">
                {userLogs.map((log) => {
                  const isLoggedOut = !!log.logoutTime;
                  return (
                    <Card key={log.id} className="border-slate-200 shadow-sm">
                      <CardContent className="p-4">
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                          <div className="flex items-start gap-3">
                            <div
                              className={`mt-0.5 flex h-11 w-11 items-center justify-center rounded-full ${
                                isLoggedOut ? 'bg-orange-50 text-orange-600' : 'bg-emerald-50 text-emerald-600'
                              }`}
                            >
                              {isLoggedOut ? <LogOut className="h-5 w-5" /> : <LogIn className="h-5 w-5" />}
                            </div>
                            <div className="space-y-1">
                              <p className="text-base font-semibold text-slate-800">{t('USER_LOGIN_ACTIVITY', USER_EXTENDED.LOGIN_ACTIVITY)}</p>
                              <div className="grid gap-1 text-sm text-slate-700">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-xs font-medium text-slate-500">{t('USER_NAME', USER_TABLE.NAME)}</span>
                                  <span>{(log.username ? log.username.split('@')[0] : '') || selectedLogsUser?.name || '—'}</span>
                                </div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-xs font-medium text-slate-500">{t('USER_USER_NAME', USER_TABLE.USER_NAME)}</span>
                                  <span>{log.username || '—'}</span>
                                </div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-xs font-medium text-slate-500">{t('USER_DEVICE_STATUS', USER_EXTENDED.DEVICE_STATUS)}</span>
                                  <span>{log.deviceStatus || '—'}</span>
                                </div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-xs font-medium text-slate-500">IP Address</span>
                                  <span>{log.ipAddress || t('COMMON_N_A', USER_EXTENDED.N_A)}</span>
                                </div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-xs font-medium text-slate-500">{t('USER_IMEI', USER_EXTENDED.IMEI)}</span>
                                  <span>{log.imeiNumber || t('COMMON_N_A', USER_EXTENDED.N_A)}</span>
                                </div>
                              </div>
                            </div>
                          </div>

                          <div className="grid gap-2 text-sm text-slate-700 sm:min-w-[260px]">
                            <div className="flex items-center gap-2">
                              <Clock3 className="h-4 w-4 text-slate-400" />
                              <span className="text-xs font-medium text-slate-500">{t('USER_LOGIN_TIME', USER_EXTENDED.LOGIN_TIME)}</span>
                              <span>{formatLogDateTime(log.loginTime)}</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <Clock3 className="h-4 w-4 text-slate-400" />
                              <span className="text-xs font-medium text-slate-500">{t('USER_LOGOUT_TIME', USER_EXTENDED.LOGOUT_TIME)}</span>
                              <span>{formatLogDateTime(log.logoutTime)}</span>
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-8 text-center">
                <ClipboardList className="mx-auto mb-3 h-10 w-10 text-slate-400" />
                <p className="text-sm font-medium text-slate-700">{t('USER_NO_LOGIN_LOGS', USER_EXTENDED.NO_LOGIN_LOGS)}</p>
                <p className="mt-1 text-sm text-slate-500">
                  {t('USER_LOGIN_LOGS_DESC', USER_EXTENDED.LOGIN_LOGS_DESC)}
                </p>
              </div>
            )}
          </div>
          <DialogFooter className="px-6 py-4 border-t border-slate-100 bg-slate-50/50">
            <Button
              type="button"
              variant="outline"
              className="bg-white border-slate-300 text-slate-700 hover:bg-slate-50"
              onClick={() => setSelectedLogsUser(null)}
            >
              {t('COMMON_CLOSE', COMMON.CLOSE)}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Table */}
      <div className="flex-1 overflow-auto p-4">
        <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50 hover:bg-slate-50">
                <TableHead className="font-medium text-slate-700">{t('USER_FULL_NAME', USER_TABLE.NAME)}</TableHead>
                <TableHead className="font-medium text-slate-700">{t('USER_USER_NAME', USER_TABLE.USER_NAME)}</TableHead>
                <TableHead className="font-medium text-slate-700">{t('USER_ROLES', USER_TABLE.ROLE)}</TableHead>
                <TableHead className="font-medium text-slate-700">{t('FORM_EMAIL_ID', USER_TABLE.EMAIL_ID)}</TableHead>
                <TableHead className="font-medium text-slate-700">{t('USER_CONTACT_NO', USER_TABLE.CONTACT_NO)}</TableHead>
                <TableHead className="font-medium text-slate-700">{t('USER_CREATED_AT', USER_TABLE.CREATED_AT)}</TableHead>
                <TableHead className="font-medium text-slate-700">{t('USER_CREATED_BY', USER_TABLE.CREATED_BY)}</TableHead>
                <TableHead className="font-medium text-slate-700">{t('COMMON_STATUS', COMMON.STATUS)}</TableHead>
                <TableHead className="font-medium text-slate-700">{t('USER_ONLINE_STATUS', USER_TABLE.ONLINE_STATUS)}</TableHead>
                <TableHead className="font-medium text-slate-700 text-right">{t('COMMON_ACTIONS', USER_TABLE.ACTION)}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {usersLoading ? (
                <TableRow>
                  <TableCell colSpan={10} className="text-center text-slate-500 py-8">
                    {t('COMMON_LOADING', 'Loading users...')}
                  </TableCell>
                </TableRow>
              ) : usersError ? (
                <TableRow>
                  <TableCell colSpan={10} className="text-center text-red-600 py-8">
                    {usersError}
                  </TableCell>
                </TableRow>
              ) : filteredUsers.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={10} className="text-center text-slate-500 py-8">
                    {t('ERRORS_NO_DATA', 'No users to display. Add a user with the + button.')}
                  </TableCell>
                </TableRow>
              ) : (
              filteredUsers.map((row) => (
                <TableRow key={row.id} className="hover:bg-slate-50/80">
                  <TableCell className="text-slate-800">{getDisplayNameLabel(row.name)}</TableCell>
                  <TableCell className="text-slate-800">{row.userName}</TableCell>
                  <TableCell className="text-slate-800">{getRoleLabel(row.role)}</TableCell>
                  <TableCell className="text-slate-600">{row.emailId || '—'}</TableCell>
                  <TableCell className="text-slate-800">{row.contactNo}</TableCell>
                  <TableCell className="text-slate-600">{formatLogDateTime(row.createdAt)}</TableCell>
                  <TableCell className="text-slate-600">{getCreatedByLabel(row.createdBy)}</TableCell>
                  <TableCell>
                    <Checkbox
                      checked={row.status}
                      onCheckedChange={canUpdateUser ? () => setStatusConfirmUser(row) : undefined}
                      disabled={!canUpdateUser}
                      className="data-[state=checked]:bg-blue-600 data-[state=checked]:border-blue-600"
                    />
                  </TableCell>
                  <TableCell className="text-slate-600 text-sm">{row.onlineStatus || '—'}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1">
                      {canUpdateUser && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-blue-600 hover:bg-blue-50"
                          title={TOOLTIPS.EDIT}
                          onClick={() => openEditPopup(row)}
                        >
                          <Pencil className="w-4 h-4" />
                        </Button>
                      )}
                      {canReadUser && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-violet-600 hover:bg-violet-50"
                          title={TOOLTIPS.USER_LOGIN_LOGS}
                          onClick={() => setSelectedLogsUser(row)}
                        >
                          <ClipboardList className="w-4 h-4" />
                        </Button>
                      )}
                      {canUpdateUser && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-red-600 hover:bg-red-50"
                          title={TOOLTIPS.CHANGE_PASSWORD}
                          onClick={() => openChangePasswordPopup(row)}
                        >
                          <Key className="w-4 h-4" />
                        </Button>
                      )}
                      {canUpdateUser && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-green-600 hover:bg-green-50"
                          title={TOOLTIPS.REFRESH_LOGOUT}
                          onClick={() => setLogoutConfirmUser(row)}
                        >
                          <RotateCw className="w-4 h-4" />
                        </Button>
                      )}
                      {canDeleteUser && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-slate-600 hover:bg-slate-100"
                          title={TOOLTIPS.DELETE}
                          onClick={() => { setDeleteError(null); setDeleteConfirmUser(row); }}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      {/* Confirmation popup – refresh icon: log user out from device */}
      <AlertDialog open={!!logoutConfirmUser} onOpenChange={(open) => { if (!open) setLogoutConfirmUser(null); }}>
        <AlertDialogContent className="sm:max-w-md rounded-lg border border-slate-200 bg-white shadow-xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-lg font-semibold text-slate-800">{USER_EXTENDED.CONFIRMATION}</AlertDialogTitle>
            <AlertDialogDescription className="text-sm text-slate-600">
              {USER_EXTENDED.LOGOUT_CONFIRM}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-row gap-2 justify-end sm:justify-end">
            <AlertDialogCancel className="bg-white border-slate-300 text-slate-700 hover:bg-slate-50">
              {COMMON.NO}
            </AlertDialogCancel>
            <AlertDialogAction onClick={handleLogoutConfirmYes} className="bg-blue-600 hover:bg-blue-700 text-white">
              {COMMON.YES}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Confirmation popup – status checkbox: Yes = active (tick), No = inactive (blank) */}
      <AlertDialog open={!!statusConfirmUser} onOpenChange={(open) => { if (!open) setStatusConfirmUser(null); }}>
        <AlertDialogContent className="sm:max-w-md rounded-lg border border-slate-200 bg-white shadow-xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-lg font-semibold text-slate-800">{USER_EXTENDED.CONFIRMATION}</AlertDialogTitle>
            <AlertDialogDescription className="text-sm text-slate-600">
              {USER_EXTENDED.STATUS_CHANGE_CONFIRM}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-row gap-2 justify-end sm:justify-end">
            <AlertDialogCancel
              className="bg-white border-slate-300 text-slate-700 hover:bg-slate-50"
              onClick={() => void handleStatusConfirm(false)}
            >
              {COMMON.NO}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() => void handleStatusConfirm(true)}
              className="bg-blue-600 hover:bg-blue-700 text-white"
            >
              {COMMON.YES}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete confirmation popup */}
      <AlertDialog open={!!deleteConfirmUser} onOpenChange={(open) => { if (!open) { setDeleteConfirmUser(null); setDeleteError(null); } }}>
        <AlertDialogContent className="sm:max-w-md rounded-lg border border-slate-200 bg-white shadow-xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-lg font-semibold text-slate-800">{USER_EXTENDED.DELETE_USER_TITLE}</AlertDialogTitle>
            <AlertDialogDescription className="text-sm text-slate-600">
              {USER_EXTENDED.DELETE_USER_CONFIRM}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {deleteError && (
            <p className="text-sm text-red-600" role="alert">{deleteError}</p>
          )}
          <AlertDialogFooter className="flex-row gap-2 justify-end sm:justify-end">
            <AlertDialogCancel className="bg-white border-slate-300 text-slate-700 hover:bg-slate-50" disabled={deleteLoading}>
              {COMMON.NO}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() => void handleDeleteConfirmYes()}
              className="bg-red-600 hover:bg-red-700 text-white"
              disabled={deleteLoading}
            >
              {deleteLoading ? COMMON.DELETING_CONFIRM : COMMON.YES}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
