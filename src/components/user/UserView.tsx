"use client";

import React, { useState } from 'react';
import { Search, Plus, Pencil, Key, RotateCw } from 'lucide-react';
import { Input } from '../ui/input';
import { Button } from '../ui/button';
import { Checkbox } from '../ui/checkbox';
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

export default function UserView() {
  const [activeStatus, setActiveStatus] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [users, setUsers] = useState<UserRow[]>(MOCK_USERS);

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
          <Button size="icon" className="rounded-full w-12 h-12 bg-blue-600 hover:bg-blue-700 text-white shrink-0" title="Add User">
            <Plus className="w-6 h-6" />
          </Button>
        </div>
      </div>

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
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-blue-600 hover:bg-blue-50" title="Edit">
                        <Pencil className="w-4 h-4" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-red-600 hover:bg-red-50" title="Key / Reset">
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
