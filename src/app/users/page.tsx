'use client';

// =====================================================================
// BENZWELL POS - User Management & Role Permissions
// Role-Based Authorization Matrix: Owner, Manager, Cashier
// =====================================================================

import React, { useState, useEffect } from 'react';
import AppLayout from '@/components/layout/AppLayout';
import { ShieldCheck, UserCheck, Check, X, ShieldAlert, KeyRound } from 'lucide-react';
import { benzwellStore } from '@/lib/storage/benzwell-store';
import { UserRole, Profile } from '@/types';

interface PermissionRow {
  module: string;
  action: string;
  owner: boolean;
  manager: boolean;
  cashier: boolean;
}

const PERMISSIONS_MATRIX: PermissionRow[] = [
  { module: 'POS Billing', action: 'Create bills, scan items, process checkout', owner: true, manager: true, cashier: true },
  { module: 'Camera Scanner', action: 'Operate live Camo / webcam scanner', owner: true, manager: true, cashier: true },
  { module: 'Sales History', action: 'View past invoices and reprint bills', owner: true, manager: true, cashier: true },
  { module: 'Customers', action: 'Register and search customer records', owner: true, manager: true, cashier: true },
  { module: 'Product Catalog', action: 'Add, edit, delete products & barcodes', owner: true, manager: true, cashier: false },
  { module: 'CSV Bulk Import', action: 'Bulk import & export product catalog', owner: true, manager: true, cashier: false },
  { module: 'Inventory Adjustments', action: 'Manual stock addition/deductions', owner: true, manager: true, cashier: false },
  { module: 'Stock Inward / POs', action: 'Record purchase inward deliveries', owner: true, manager: true, cashier: false },
  { module: 'Sales Returns', action: 'Authorize refunds and restock goods', owner: true, manager: true, cashier: false },
  { module: 'Business Reports', action: 'View executive sales metrics & profits', owner: true, manager: true, cashier: false },
  { module: 'UPI & Payment Config', action: 'Edit merchant VPA and UPI settings', owner: true, manager: false, cashier: false },
  { module: 'Business Tax Settings', action: 'Edit GSTIN, legal address, rates', owner: true, manager: false, cashier: false },
  { module: 'User Permissions', action: 'Manage staff accounts and roles', owner: true, manager: false, cashier: false },
];

export default function UsersPage() {
  const [profile, setProfile] = useState<Profile>(benzwellStore.getProfile());

  useEffect(() => {
    const unsub = benzwellStore.subscribe(() => {
      setProfile(benzwellStore.getProfile());
    });
    return () => unsub();
  }, []);

  const handleRoleSelect = (role: UserRole) => {
    const updated = benzwellStore.setProfileRole(role);
    setProfile(updated);
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div>
            <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">
              Users & Role Permissions
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Role-based access control (RBAC) enforced on both frontend and backend.
            </p>
          </div>

          <div className="flex items-center space-x-2">
            <span className="text-xs font-semibold text-slate-500">Active Test Role:</span>
            <div className="flex items-center space-x-1 bg-slate-100 p-1 rounded-xl">
              {(['owner', 'manager', 'cashier'] as UserRole[]).map((r) => (
                <button
                  key={r}
                  onClick={() => handleRoleSelect(r)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase transition-all ${
                    profile.role === r ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Current Active Staff Profile */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center space-x-4">
            <div className="h-12 w-12 rounded-2xl bg-blue-600 text-white flex items-center justify-center font-extrabold text-xl shadow-md shadow-blue-500/20">
              {profile.full_name[0]}
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h3 className="font-extrabold text-slate-900 text-base">{profile.full_name}</h3>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-blue-50 text-blue-700">
                  {profile.role}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5 font-mono">{profile.email}</p>
            </div>
          </div>

          <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs max-w-sm">
            <p className="font-semibold text-slate-800">Permission Scope</p>
            <p className="text-slate-500 mt-0.5">
              {profile.role === 'owner' && 'Full administrative authority across all POS billing, inventory, settings, and staff.'}
              {profile.role === 'manager' && 'Manage products, inward purchases, inventory movements, customer CRM, and reporting.'}
              {profile.role === 'cashier' && 'High-speed barcode billing, dynamic UPI QR checkout, and receipt printing.'}
            </p>
          </div>
        </div>

        {/* Permissions Matrix Table */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-200">
            <h3 className="font-bold text-slate-900 text-sm">Security & Access Control Matrix</h3>
            <p className="text-xs text-slate-500">Privileges automatically restrict Cashiers and Managers from sensitive actions.</p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] tracking-wider border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Module</th>
                  <th className="py-3 px-3">Operation / Capability</th>
                  <th className="py-3 px-4 text-center">Owner</th>
                  <th className="py-3 px-4 text-center">Manager</th>
                  <th className="py-3 px-4 text-center">Cashier</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {PERMISSIONS_MATRIX.map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-bold text-slate-900">{row.module}</td>
                    <td className="py-3 px-3 text-slate-600">{row.action}</td>
                    <td className="py-3 px-4 text-center">
                      {row.owner ? (
                        <Check size={16} className="text-emerald-600 mx-auto" />
                      ) : (
                        <X size={16} className="text-slate-300 mx-auto" />
                      )}
                    </td>
                    <td className="py-3 px-4 text-center">
                      {row.manager ? (
                        <Check size={16} className="text-emerald-600 mx-auto" />
                      ) : (
                        <X size={16} className="text-rose-400 mx-auto" />
                      )}
                    </td>
                    <td className="py-3 px-4 text-center">
                      {row.cashier ? (
                        <Check size={16} className="text-emerald-600 mx-auto" />
                      ) : (
                        <X size={16} className="text-rose-400 mx-auto" />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
