"use client";

import React, { useState } from 'react';
import { Search, Plus, Pencil, Key, RotateCw, Info, Eye, EyeOff } from 'lucide-react';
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

const MOCK_USERS: UserRow[] = [
  { id: '1', name: 'Vinod', userName: 'Vinodd', role: 'Surveyor', emailId: '', contactNo: '9933278871', createdAt: '16-Feb-202...', createdBy: 'Admin', status: true, onlineStatus: '' },
  { id: '2', name: 'Anish John', userName: 'Anish0', role: 'Surveyor', emailId: '', contactNo: '9933281125', createdAt: '19-Feb-202...', createdBy: 'Admin', status: true, onlineStatus: '' },
  { id: '3', name: 'karthik raja', userName: 'rajkarthik', role: 'Surveyor', emailId: '', contactNo: '7593908544', createdAt: '01-Dec-202...', createdBy: 'Admin', status: true, onlineStatus: 'Offline 5/12/202' },
  { id: '4', name: 'kalishwaran', userName: 'kalishwaran', role: 'Surveyor', emailId: '', contactNo: '7063905725', createdAt: '12-Nov-202...', createdBy: 'Admin', status: true, onlineStatus: 'Offline 23/2/202' },
  { id: '5', name: 'ashok', userName: 'ygs00001', role: 'Manager', emailId: '', contactNo: '9632587414', createdAt: '24-Nov-202...', createdBy: 'Admin', status: true, onlineStatus: 'Offline 1/12/202' },
  { id: '6', name: 'kaliswaran', userName: 'kalishwaran00', role: 'Surveyor', emailId: '', contactNo: '7063905725', createdAt: '24-Nov-202...', createdBy: 'Admin', status: true, onlineStatus: 'Offline 25/11/20' },
  { id: '7', name: 'Ajay Padala', userName: 'Ajayyy', role: 'Manager', emailId: '', contactNo: '8497940446', createdAt: '16-Feb-202...', createdBy: 'Admin', status: true, onlineStatus: 'Offline 16/2/202' },
  { id: '8', name: 'Kanahendiran', userName: 'Kanahendiran', role: 'Surveyor', emailId: '', contactNo: '9679568314', createdAt: '19-Feb-202...', createdBy: 'Admin', status: true, onlineStatus: 'Offline 24/2/202' },
  { id: '9', name: 'Heeshanrao', userName: 'Heeshan', role: 'Surveyor', emailId: '', contactNo: '7593908544', createdAt: '18-Dec-202...', createdBy: 'Admin', status: true, onlineStatus: 'Offline 18/2/202' },
];

const ROLES = ['None', 'Surveyor', 'Manager', 'Admin'];

export default function UserView() {
  const [activeStatus, setActiveStatus] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [users, setUsers] = useState<UserRow[]>(MOCK_USERS);
  const [userEntryOpen, setUserEntryOpen] = useState(false);
  const [fullName, setFullName] = useState('');
  const [contactNo, setContactNo] = useState('');
  const [role, setRole] = useState<string>('None');
  const [userName, setUserName] = useState('');
  const [password, setPassword] = useState('');
  const [emailId, setEmailId] = useState('');

  const resetUserEntryForm = () => {
    setFullName('');
    setContactNo('');
    setRole('None');
    setUserName('');
    setPassword('');
    setEmailId('');
  };

  const handleSaveAndClose = () => {
    if (fullName.trim() && userName.trim() && contactNo.trim() && role && role !== 'None' && password.trim()) {
      setUsers((prev) => [
        ...prev,
        {
          id: String(prev.length + 1),
          name: fullName.trim(),
          userName: userName.trim(),
          role,
          emailId: emailId.trim(),
          contactNo: contactNo.trim(),
          createdAt: new Date().toLocaleDateString('en-In', { day: '2-digit', month: 'short', year: 'numeric' }).replace(/\//g, '-') + '...',
          createdBy: 'Admin',
          status: true,
          onlineStatus: '',
        },
      ]);
    }
    resetUserEntryForm();
    setUserEntryOpen(false);
  };

  const filteredUsers = users.filter(
    (u) =>
      (activeStatus === 'all' || (activeStatus === 'active' && u.status) || (activeStatus === 'inactive' && !u.status)) &&
      (search === '' ||
        u.name.toLowerCase().includes(search.toLowerCase()) ||
        u.userName.toLowerCase().includes(search.toLowerCase()) ||
        u.role.toLowerCase().includes(search.toLowerCase()) ||
        u.contactNo.includes(search))
  );

  const onlineCount = users.filter((u) => u.onlineStatus && !u.onlineStatus.startsWith('Offline')).length;

  const handleStatusChange = (id: string, checked: boolean) => {
    setUsers((prev) => prev.map((u) => (u.id === id ? { ...u, status: checked } : u)));
  };

  // Edit popup: user being edited (null = closed)
  const [editingUser, setEditingUser] = useState<UserRow | null>(null);
  const [editFullName, setEditFullName] = useState('');
  const [editContactNo, setEditContactNo] = useState('');
  const [editEmailId, setEditEmailId] = useState('');

  const openEditPopup = (row: UserRow) => {
    setEditingUser(row);
    setEditFullName(row.name);
    setEditContactNo(row.contactNo);
    setEditEmailId(row.emailId || '');
  };

  const resetEditForm = () => {
    if (editingUser) {
      setEditFullName(editingUser.name);
      setEditContactNo(editingUser.contactNo);
      setEditEmailId(editingUser.emailId || '');
    }
  };

  const handleUpdateAndClose = () => {
    if (editingUser && editFullName.trim() && editContactNo.trim()) {
      setUsers((prev) =>
        prev.map((u) =>
          u.id === editingUser.id
            ? { ...u, name: editFullName.trim(), contactNo: editContactNo.trim(), emailId: editEmailId.trim() }
            : u
        )
      );
    }
    setEditingUser(null);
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

  const handlePasswordSubmit = () => {
    if (newPassword.trim() && newPassword === confirmPassword) {
      // TODO: call API to change password for passwordUser
      setPasswordUser(null);
      resetPasswordForm();
    }
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-slate-50">
      {/* Controls row: Active Status, Smart Search, User info + Add button */}
      <div className="flex flex-wrap items-center justify-between gap-4 p-4 border-b border-slate-200 bg-white">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-slate-600">Active Status</label>
            <Select value={activeStatus} onValueChange={setActiveStatus}>
              <SelectTrigger className="w-[140px] h-9">
                <SelectValue placeholder="All" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="inactive">Inactive</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-slate-600">Smart Search</label>
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <Input
                placeholder="Smart Search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9 w-[200px] h-9"
              />
            </div>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <div className="text-sm text-slate-700">
            <span className="font-medium">User</span>
            <span className="ml-2 text-slate-600">Online Count : {onlineCount}</span>
          </div>
          <Button
            size="icon"
            className="rounded-full w-12 h-12 bg-blue-600 hover:bg-blue-700 text-white shrink-0"
            title="Add User"
            onClick={() => setUserEntryOpen(true)}
          >
            <Plus className="w-6 h-6" />
          </Button>
        </div>
      </div>

      {/* User Entry popup card – two-column layout, Reset (red) + Save & Close */}
      <Dialog open={userEntryOpen} onOpenChange={(open) => { setUserEntryOpen(open); if (!open) resetUserEntryForm(); }}>
        <DialogContent className="sm:max-w-lg rounded-lg border border-slate-200 bg-white shadow-xl p-0 gap-0 overflow-hidden">
          <DialogHeader className="px-6 pt-5 pb-4 border-b border-slate-100">
            <DialogTitle className="text-lg font-semibold text-slate-800">User Entry</DialogTitle>
          </DialogHeader>
          <div className="px-6 py-5">
            {/* Row 1: Full Name | Contact No. | Roles */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
              <div className="grid gap-2">
                <Label htmlFor="fullName" className="text-sm font-medium text-slate-700">Full Name*</Label>
                <Input
                  id="fullName"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Full Name"
                  className="h-9 border-slate-200"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="contactNo" className="text-sm font-medium text-slate-700">Contact No.*</Label>
                <Input
                  id="contactNo"
                  value={contactNo}
                  onChange={(e) => setContactNo(e.target.value)}
                  placeholder="Contact No."
                  className="h-9 border-slate-200"
                />
              </div>
              <div className="grid gap-2">
                <Label className="text-sm font-medium text-slate-700">Roles*</Label>
                <Select value={role} onValueChange={setRole}>
                  <SelectTrigger className="h-9 border-slate-200">
                    <SelectValue placeholder="None" />
                  </SelectTrigger>
                  <SelectContent>
                    {ROLES.map((r) => (
                      <SelectItem key={r} value={r}>{r}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            {/* Row 2: User Name | Password */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
              <div className="grid gap-2">
                <Label htmlFor="userName" className="text-sm font-medium text-slate-700 flex items-center gap-1.5">
                  User Name*
                  <Info className="w-3.5 h-3.5 text-blue-500 shrink-0" aria-hidden />
                </Label>
                <Input
                  id="userName"
                  value={userName}
                  onChange={(e) => setUserName(e.target.value)}
                  placeholder="User Name"
                  className="h-9 border-slate-200"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="password" className="text-sm font-medium text-slate-700">Password*</Label>
                <Input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password"
                  className="h-9 border-slate-200"
                />
              </div>
            </div>
            {/* Row 3: Email Id (full width) */}
            <div className="grid gap-2">
              <Label htmlFor="emailId" className="text-sm font-medium text-slate-700">Email Id</Label>
              <Input
                id="emailId"
                type="email"
                value={emailId}
                onChange={(e) => setEmailId(e.target.value)}
                placeholder="Email Id"
                className="h-9 border-slate-200"
              />
            </div>
          </div>
          <DialogFooter className="px-6 py-4 border-t border-slate-100 bg-slate-50/50 flex-row gap-2 justify-end">
            <Button type="button" variant="destructive" onClick={resetUserEntryForm} className="bg-red-600 hover:bg-red-700 text-white">
              Reset
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={handleSaveAndClose}
              className="bg-white border-slate-300 text-slate-700 hover:bg-slate-50"
            >
              Save & Close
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
            <DialogTitle className="text-lg font-semibold text-slate-800">User Edit</DialogTitle>
          </DialogHeader>
          <div className="px-6 py-5">
            <div className="grid gap-4">
              <div className="grid gap-2">
                <Label htmlFor="editFullName" className="text-sm font-medium text-slate-700">Full Name*</Label>
                <Input
                  id="editFullName"
                  value={editFullName}
                  onChange={(e) => setEditFullName(e.target.value)}
                  placeholder="Full Name"
                  className="h-9 border-slate-200"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="editContactNo" className="text-sm font-medium text-slate-700">Contact No.*</Label>
                <Input
                  id="editContactNo"
                  value={editContactNo}
                  onChange={(e) => setEditContactNo(e.target.value)}
                  placeholder="Contact No."
                  className="h-9 border-slate-200"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="editEmailId" className="text-sm font-medium text-slate-700">Email Id</Label>
                <Input
                  id="editEmailId"
                  type="email"
                  value={editEmailId}
                  onChange={(e) => setEditEmailId(e.target.value)}
                  placeholder="Email Id"
                  className="h-9 border-slate-200"
                />
              </div>
            </div>
          </div>
          <DialogFooter className="px-6 py-4 border-t border-slate-100 bg-slate-50/50 flex-row gap-2 justify-end">
            <Button type="button" variant="destructive" onClick={resetEditForm} className="bg-red-600 hover:bg-red-700 text-white">
              Reset
            </Button>
            <Button type="button" onClick={handleUpdateAndClose} className="bg-blue-600 hover:bg-blue-700 text-white">
              Update & Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Change Password popup – opened from key icon */}
      <Dialog
        open={!!passwordUser}
        onOpenChange={(open) => { if (!open) { setPasswordUser(null); resetPasswordForm(); } }}
      >
        <DialogContent className="sm:max-w-md rounded-lg border border-slate-200 bg-white shadow-xl p-0 gap-0 overflow-hidden">
          <DialogHeader className="px-6 pt-5 pb-4 border-b border-slate-100">
            <DialogTitle className="text-lg font-semibold text-slate-800">Change Password</DialogTitle>
          </DialogHeader>
          <div className="px-6 py-5">
            <div className="grid gap-4">
              <div className="grid gap-2">
                <Label htmlFor="newPassword" className="text-sm font-medium text-slate-700">New Password*</Label>
                <Input
                  id="newPassword"
                  type={showPassword ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="New Password"
                  className="h-9 border-slate-200"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="confirmPassword" className="text-sm font-medium text-slate-700">Confirm Password*</Label>
                <Input
                  id="confirmPassword"
                  type={showPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Confirm Password"
                  className="h-9 border-slate-200"
                />
              </div>
            </div>
          </div>
          <DialogFooter className="px-6 py-4 border-t border-slate-100 bg-slate-50/50 flex-row gap-2 justify-end flex-wrap">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowPassword((p) => !p)}
              className="border-slate-300 text-slate-700"
            >
              {showPassword ? <EyeOff className="w-4 h-4 mr-1.5" /> : <Eye className="w-4 h-4 mr-1.5" />}
              {showPassword ? 'Hide Password' : 'Show Password'}
            </Button>
            <Button type="button" variant="destructive" onClick={resetPasswordForm} className="bg-red-600 hover:bg-red-700 text-white">
              Reset
            </Button>
            <Button
              type="button"
              onClick={handlePasswordSubmit}
              disabled={!newPassword.trim() || newPassword !== confirmPassword}
              className="bg-slate-600 hover:bg-slate-700 text-white"
            >
              Submit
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
                <TableHead className="font-medium text-slate-700">Name</TableHead>
                <TableHead className="font-medium text-slate-700">User Name</TableHead>
                <TableHead className="font-medium text-slate-700">Role</TableHead>
                <TableHead className="font-medium text-slate-700">Email Id</TableHead>
                <TableHead className="font-medium text-slate-700">Contact No</TableHead>
                <TableHead className="font-medium text-slate-700">Created At</TableHead>
                <TableHead className="font-medium text-slate-700">Created By</TableHead>
                <TableHead className="font-medium text-slate-700">Status</TableHead>
                <TableHead className="font-medium text-slate-700">Online St...</TableHead>
                <TableHead className="font-medium text-slate-700 text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredUsers.map((row) => (
                <TableRow key={row.id} className="hover:bg-slate-50/80">
                  <TableCell className="text-slate-800">{row.name}</TableCell>
                  <TableCell className="text-slate-800">{row.userName}</TableCell>
                  <TableCell className="text-slate-800">{row.role}</TableCell>
                  <TableCell className="text-slate-600">{row.emailId || '—'}</TableCell>
                  <TableCell className="text-slate-800">{row.contactNo}</TableCell>
                  <TableCell className="text-slate-600">{row.createdAt}</TableCell>
                  <TableCell className="text-slate-600">{row.createdBy}</TableCell>
                  <TableCell>
                    <Checkbox
                      checked={row.status}
                      onCheckedChange={(c) => handleStatusChange(row.id, c === true)}
                      className="data-[state=checked]:bg-blue-600 data-[state=checked]:border-blue-600"
                    />
                  </TableCell>
                  <TableCell className="text-slate-600 text-sm">{row.onlineStatus || '—'}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-blue-600 hover:bg-blue-50"
                        title="Edit"
                        onClick={() => openEditPopup(row)}
                      >
                        <Pencil className="w-4 h-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-red-600 hover:bg-red-50"
                        title="Change Password"
                        onClick={() => openChangePasswordPopup(row)}
                      >
                        <Key className="w-4 h-4" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-green-600 hover:bg-green-50" title="Refresh">
                        <RotateCw className="w-4 h-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
  );
}
