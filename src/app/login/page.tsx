'use client';

// =====================================================================
// BENZWELL POS - Authentication & Staff Login Terminal
// =====================================================================

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Lock, Mail, ArrowRight, ShieldCheck, UserCheck, Store } from 'lucide-react';
import { benzwellStore } from '@/lib/storage/benzwell-store';
import { UserRole } from '@/types';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('owner@benzwell.com');
  const [password, setPassword] = useState('password123');
  const [selectedRole, setSelectedRole] = useState<UserRole>('owner');
  const [isLoading, setIsLoading] = useState(false);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    setTimeout(() => {
      benzwellStore.setProfileRole(selectedRole);
      router.push('/billing');
    }, 400);
  };

  const handleQuickRole = (role: UserRole) => {
    setSelectedRole(role);
    if (role === 'owner') setEmail('owner@benzwell.com');
    if (role === 'manager') setEmail('manager@benzwell.com');
    if (role === 'cashier') setEmail('cashier@benzwell.com');
  };

  return (
    <div className="min-h-screen w-screen bg-slate-900 flex flex-col justify-center items-center p-4">
      <div className="max-w-md w-full bg-white rounded-3xl shadow-2xl overflow-hidden border border-slate-800">
        {/* Brand Banner */}
        <div className="bg-benzwell-900 text-white p-8 text-center relative overflow-hidden">
          <div className="absolute top-0 right-0 -mr-8 -mt-8 w-32 h-32 rounded-full bg-blue-600/20 blur-2xl"></div>
          <div className="mx-auto h-14 w-14 rounded-2xl bg-blue-600 flex items-center justify-center font-black text-2xl tracking-wider text-white shadow-lg shadow-blue-600/40 mb-3">
            B
          </div>
          <h1 className="text-2xl font-black tracking-tight">
            BENZWELL<span className="text-blue-400">POS</span>
          </h1>
          <p className="text-xs text-slate-400 mt-1 uppercase tracking-widest font-semibold">
            Retail Billing & Inventory System
          </p>
        </div>

        {/* Login Form */}
        <div className="p-8">
          <form onSubmit={handleLogin} className="space-y-4">
            {/* Quick Role Switcher */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Sign in as:</label>
              <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-xl text-xs font-bold">
                <button
                  type="button"
                  onClick={() => handleQuickRole('owner')}
                  className={`py-2 rounded-lg transition-all ${
                    selectedRole === 'owner' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Owner
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickRole('manager')}
                  className={`py-2 rounded-lg transition-all ${
                    selectedRole === 'manager' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Manager
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickRole('cashier')}
                  className={`py-2 rounded-lg transition-all ${
                    selectedRole === 'cashier' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Cashier
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address</label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Password</label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-md shadow-blue-600/30 transition-all flex items-center justify-center space-x-2"
            >
              <span>{isLoading ? 'Authenticating...' : 'Sign In to Terminal'}</span>
              <ArrowRight size={16} />
            </button>
          </form>

          <p className="text-[11px] text-center text-slate-400 mt-6">
            BENZWELL POS v2.0 • Offline-Ready Architecture
          </p>
        </div>
      </div>
    </div>
  );
}
