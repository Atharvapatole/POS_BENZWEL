'use client';

import {
  Sparkles as SparklesIcon,
  TrendingUp as ProfitIcon,
  Tag as TagIcon,
  Award as AwardIcon,
  Store as BranchIcon,
  Cpu as CpuIcon,
  Camera as CameraIcon,
  FileSearch as FileSearchIcon,
  Bell as BellIcon,
  Menu as MenuIcon,
  X as CloseIcon,
} from 'lucide-react';

// =====================================================================
// BENZWELL POS - Main Application Navigation & Shell
// Brand: BENZWELL
// Role-based access enforcement: Owner, Manager, Cashier
// =====================================================================

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { 
  LayoutDashboard, 
  ShoppingCart, 
  History, 
  Package, 
  Layers, 
  QrCode, 
  Boxes, 
  Users, 
  Truck, 
  Receipt, 
  RotateCcw, 
  BarChart3, 
  ShieldCheck, 
  Settings as SettingsIcon,
  ChevronLeft,
  ChevronRight,
  Wifi,
  WifiOff,
  UserCheck,
  Keyboard,
  Store as StoreIcon,
  X
} from 'lucide-react';
import { benzwellStore, DEFAULT_PROFILE, DEFAULT_STORE } from '@/lib/storage/benzwell-store';
import { UserRole } from '@/types';

interface NavItem {
  name: string;
  href: string;
  icon: React.ElementType;
  roles: UserRole[]; // Which roles can access
  highlight?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard, roles: ['owner', 'manager'] },
  { name: 'New Billing', href: '/billing', icon: ShoppingCart, roles: ['owner', 'manager', 'cashier'], highlight: true },
  { name: 'AI Assistant', href: '/ai-assistant', icon: SparklesIcon, roles: ['owner', 'manager', 'cashier'] },
  { name: 'Smart Scanner', href: '/smart-scanner', icon: CameraIcon, roles: ['owner', 'manager'] },
  { name: 'Sales History', href: '/sales', icon: History, roles: ['owner', 'manager', 'cashier'] },
  { name: 'Products', href: '/products', icon: Package, roles: ['owner', 'manager'] },
  { name: 'Categories', href: '/categories', icon: Layers, roles: ['owner', 'manager'] },
  { name: 'Barcode Management', href: '/barcodes', icon: QrCode, roles: ['owner', 'manager'] },
  { name: 'Inventory', href: '/inventory', icon: Boxes, roles: ['owner', 'manager'] },
  { name: 'Profitability', href: '/profitability', icon: ProfitIcon, roles: ['owner', 'manager'] },
  { name: 'Promotions', href: '/promotions', icon: TagIcon, roles: ['owner', 'manager'] },
  { name: 'Customers', href: '/customers', icon: Users, roles: ['owner', 'manager', 'cashier'] },
  { name: 'Loyalty', href: '/loyalty', icon: AwardIcon, roles: ['owner', 'manager', 'cashier'] },
  { name: 'Suppliers', href: '/suppliers', icon: Truck, roles: ['owner', 'manager'] },
  { name: 'Purchases', href: '/purchases', icon: Receipt, roles: ['owner', 'manager'] },
  { name: 'Returns & Refunds', href: '/returns', icon: RotateCcw, roles: ['owner', 'manager'] },
  { name: 'Multi-Store', href: '/stores', icon: BranchIcon, roles: ['owner', 'manager'] },
  { name: 'Device Centre', href: '/devices', icon: CpuIcon, roles: ['owner', 'manager', 'cashier'] },
  { name: 'Reports', href: '/reports', icon: BarChart3, roles: ['owner', 'manager'] },
  { name: 'Audit & Security', href: '/audit', icon: FileSearchIcon, roles: ['owner', 'manager'] },
  { name: 'Notifications', href: '/notifications', icon: BellIcon, roles: ['owner', 'manager', 'cashier'] },
  { name: 'Users & Permissions', href: '/users', icon: ShieldCheck, roles: ['owner'] },
  { name: 'Settings', href: '/settings', icon: SettingsIcon, roles: ['owner'] },
];

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const [currentTime, setCurrentTime] = useState('');
  const [currentProfile, setCurrentProfile] = useState(DEFAULT_PROFILE);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [store, setStore] = useState(DEFAULT_STORE);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [unreadNotifications, setUnreadNotifications] = useState(0);

  useEffect(() => {
    // Clock in Asia/Kolkata
    const updateTime = () => {
      const now = new Date();
      setCurrentTime(
        new Intl.DateTimeFormat('en-IN', {
          timeZone: 'Asia/Kolkata',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: true,
        }).format(now)
      );
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);

    // Online / Offline tracking
    setIsOnline(navigator.onLine);
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Hydrate profile & store from localStorage on client mount & subscribe to changes
    const syncStoreMeta = () => {
      const prof = benzwellStore.getProfile();
      setCurrentProfile(prof);
      setStore(benzwellStore.getStore());
      const unread = benzwellStore
        .getNotifications()
        .filter((n) => !n.is_read && (!n.target_roles || n.target_roles.includes(prof.role)))
        .length;
      setUnreadNotifications(unread);
    };
    syncStoreMeta();
    const unsubscribe = benzwellStore.subscribe(syncStoreMeta);

    return () => {
      clearInterval(interval);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      unsubscribe();
    };
  }, []);

  const handleRoleSwitch = (newRole: UserRole) => {
    const updated = benzwellStore.setProfileRole(newRole);
    setCurrentProfile(updated);
  };

  const isRoleAuthorized = (roles: UserRole[]) => {
    return roles.includes(currentProfile.role);
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-slate-100 text-slate-900 font-sans">
      {/* MOBILE OVERLAY BACKDROP */}
      {mobileOpen && (
        <div
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 bg-black/50 z-30 md:hidden"
        />
      )}

      {/* SIDEBAR */}
      <aside 
        className={`no-print fixed inset-y-0 left-0 md:static flex flex-col bg-benzwell-900 text-white transition-all duration-300 z-40 shadow-xl ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        } ${collapsed ? 'w-20' : 'w-64'}`}
      >
        {/* Brand Header */}
        <div className="flex items-center justify-between px-4 py-4 border-b border-slate-800 bg-benzwell-950/60">
          {!collapsed ? (
            <div className="flex items-center space-x-3">
              <div className="h-9 w-9 rounded-lg bg-blue-600 flex items-center justify-center font-black tracking-wider text-white shadow-md shadow-blue-500/30">
                B
              </div>
              <div>
                <h1 className="font-extrabold tracking-tight text-lg text-white leading-none">
                  BENZWELL<span className="text-blue-400">POS</span>
                </h1>
                <p className="text-[10px] text-slate-400 tracking-wider uppercase mt-1">
                  Retail & Inventory
                </p>
              </div>
            </div>
          ) : (
            <div className="mx-auto h-9 w-9 rounded-lg bg-blue-600 flex items-center justify-center font-black tracking-wider text-white">
              B
            </div>
          )}
          <button 
            onClick={() => setCollapsed(!collapsed)}
            className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
          </button>
        </div>

        {/* Store pill */}
        {!collapsed && (
          <div className="px-4 py-2 bg-slate-900/40 border-b border-slate-800 flex items-center space-x-2 text-xs text-slate-300">
            <StoreIcon size={14} className="text-blue-400 shrink-0" />
            <span className="truncate font-medium">{store.name}</span>
          </div>
        )}

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-1">
          {NAV_ITEMS.map((item) => {
            const hasAccess = isRoleAuthorized(item.roles);
            const isActive = pathname === item.href;
            const Icon = item.icon;

            if (!hasAccess) {
              // Hide restricted navigation items based on role (Test 11 requirement)
              return null;
            }

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center space-x-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-blue-600 text-white shadow-sm shadow-blue-600/30 font-semibold'
                    : item.highlight
                    ? 'bg-blue-950/70 text-blue-300 hover:bg-blue-900 hover:text-white border border-blue-800/60'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
                title={collapsed ? item.name : undefined}
              >
                <Icon size={19} className={`shrink-0 ${isActive ? 'text-white' : item.highlight ? 'text-blue-400' : 'text-slate-400'}`} />
                {!collapsed && (
                  <span className="truncate flex-1">{item.name}</span>
                )}
                {!collapsed && item.highlight && (
                  <span className="text-[10px] font-bold uppercase tracking-wider bg-blue-500/20 text-blue-300 px-1.5 py-0.5 rounded">
                    F1
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* User Role Card & Switcher */}
        <div className="p-3 border-t border-slate-800 bg-benzwell-950/80">
          {!collapsed ? (
            <div>
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center space-x-2">
                  <div className="h-7 w-7 rounded-full bg-slate-700 flex items-center justify-center text-xs font-bold text-blue-300 uppercase">
                    {currentProfile.role[0]}
                  </div>
                  <div className="overflow-hidden">
                    <p className="text-xs font-semibold text-white truncate">{currentProfile.full_name}</p>
                    <p className="text-[10px] text-blue-400 uppercase tracking-wider font-mono">
                      Role: {currentProfile.role}
                    </p>
                  </div>
                </div>
              </div>

              {/* Quick Role Switcher for Testing (Owner / Manager / Cashier) */}
              <div className="grid grid-cols-3 gap-1 pt-1 border-t border-slate-800 text-[10px]">
                <button
                  onClick={() => handleRoleSwitch('owner')}
                  className={`py-1 rounded text-center transition-colors font-medium ${
                    currentProfile.role === 'owner' ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                  title="Switch to Owner (Super Admin)"
                >
                  Owner
                </button>
                <button
                  onClick={() => handleRoleSwitch('manager')}
                  className={`py-1 rounded text-center transition-colors font-medium ${
                    currentProfile.role === 'manager' ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                  title="Switch to Store Manager"
                >
                  Mgr
                </button>
                <button
                  onClick={() => handleRoleSwitch('cashier')}
                  className={`py-1 rounded text-center transition-colors font-medium ${
                    currentProfile.role === 'cashier' ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                  title="Switch to Billing Cashier"
                >
                  Cashier
                </button>
              </div>
            </div>
          ) : (
            <div className="flex justify-center" title={`Active Role: ${currentProfile.role}`}>
              <div className="h-8 w-8 rounded-full bg-blue-600 flex items-center justify-center text-xs font-bold uppercase text-white">
                {currentProfile.role[0]}
              </div>
            </div>
          )}
        </div>
      </aside>

      {/* MAIN VIEWPORT */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* TOP APP BAR */}
        <header className="no-print h-14 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between shrink-0 shadow-sm z-20">
          <div className="flex items-center space-x-3">
            <button
              type="button"
              onClick={() => setMobileOpen((o) => !o)}
              className="md:hidden p-1.5 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200"
              aria-label="Toggle navigation drawer"
            >
              {mobileOpen ? <CloseIcon size={18} /> : <MenuIcon size={18} />}
            </button>
            <span className="font-bold text-slate-800 text-base tracking-tight">
              BENZWELL
            </span>
            <span className="text-slate-300">/</span>
            <span className="text-xs uppercase tracking-wider font-semibold text-slate-500">
              {pathname === '/billing' ? 'High-Speed POS Checkout' : pathname.replace('/', '').replace('-', ' ') || 'Dashboard'}
            </span>
          </div>

          <div className="flex items-center space-x-2 sm:space-x-4">
            {/* Notification Bell */}
            <Link
              href="/notifications"
              className="relative p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 transition-colors"
              title="Notifications Centre"
            >
              <BellIcon size={15} />
              {unreadNotifications > 0 && (
                <span className="absolute -top-1.5 -right-1.5 min-w-[17px] h-[17px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-black flex items-center justify-center">
                  {unreadNotifications > 99 ? '99+' : unreadNotifications}
                </span>
              )}
            </Link>

            {/* Keyboard Shortcuts Trigger */}
            <button
              onClick={() => setShowShortcuts(true)}
              className="flex items-center space-x-1.5 px-2.5 py-1 text-xs text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors font-medium border border-slate-200"
              title="Keyboard Shortcuts Cheat Sheet"
            >
              <Keyboard size={14} className="text-slate-500" />
              <span className="hidden sm:inline">Shortcuts</span>
            </button>

            {/* Offline / Online indicator */}
            <div 
              className={`flex items-center space-x-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${
                isOnline 
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' 
                  : 'bg-amber-50 text-amber-700 border border-amber-200'
              }`}
              title={isOnline ? "Online & Synchronized" : "Working in Offline-Ready Mode"}
            >
              {isOnline ? <Wifi size={13} /> : <WifiOff size={13} />}
              <span className="hidden sm:inline">{isOnline ? 'Online' : 'Offline Ready'}</span>
            </div>

            {/* Live IST Clock */}
            <div className="font-mono text-xs text-slate-600 font-semibold bg-slate-100 px-2.5 py-1 rounded border border-slate-200">
              {currentTime || '--:--:--'}
            </div>

            {/* Role Badge */}
            <div className="flex items-center space-x-1 text-xs font-medium text-slate-700">
              <UserCheck size={14} className="text-blue-600" />
              <span className="capitalize">{currentProfile.role}</span>
            </div>
          </div>
        </header>

        {/* PAGE CONTENT */}
        <main className="flex-1 overflow-auto bg-slate-100 p-4 sm:p-6">
          {children}
        </main>
      </div>

      {/* KEYBOARD SHORTCUTS MODAL */}
      {showShortcuts && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full p-6 border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center space-x-2">
                <Keyboard className="text-blue-600" size={20} />
                <h3 className="font-bold text-slate-900 text-lg">Keyboard Shortcuts</h3>
              </div>
              <button 
                onClick={() => setShowShortcuts(false)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X size={18} />
              </button>
            </div>

            <div className="mt-4 space-y-2.5 text-sm">
              <div className="flex justify-between items-center py-1.5 border-b border-slate-100">
                <span className="text-slate-600">New Bill / Open POS</span>
                <kbd className="px-2 py-0.5 bg-slate-100 border border-slate-300 rounded font-mono font-bold text-xs text-slate-800">F1</kbd>
              </div>
              <div className="flex justify-between items-center py-1.5 border-b border-slate-100">
                <span className="text-slate-600">Focus Barcode Input</span>
                <kbd className="px-2 py-0.5 bg-slate-100 border border-slate-300 rounded font-mono font-bold text-xs text-slate-800">F2</kbd>
              </div>
              <div className="flex justify-between items-center py-1.5 border-b border-slate-100">
                <span className="text-slate-600">Search Products</span>
                <kbd className="px-2 py-0.5 bg-slate-100 border border-slate-300 rounded font-mono font-bold text-xs text-slate-800">F3</kbd>
              </div>
              <div className="flex justify-between items-center py-1.5 border-b border-slate-100">
                <span className="text-slate-600">Proceed to Checkout / UPI Pay</span>
                <kbd className="px-2 py-0.5 bg-slate-100 border border-slate-300 rounded font-mono font-bold text-xs text-slate-800">F4</kbd>
              </div>
              <div className="flex justify-between items-center py-1.5 border-b border-slate-100">
                <span className="text-slate-600">Pause / Resume Scanner</span>
                <kbd className="px-2 py-0.5 bg-slate-100 border border-slate-300 rounded font-mono font-bold text-xs text-slate-800">F5</kbd>
              </div>
              <div className="flex justify-between items-center py-1.5 border-b border-slate-100">
                <span className="text-slate-600">Search / Change Customer</span>
                <kbd className="px-2 py-0.5 bg-slate-100 border border-slate-300 rounded font-mono font-bold text-xs text-slate-800">F6</kbd>
              </div>
              <div className="flex justify-between items-center py-1.5">
                <span className="text-slate-600">Close Modal / Cancel</span>
                <kbd className="px-2 py-0.5 bg-slate-100 border border-slate-300 rounded font-mono font-bold text-xs text-slate-800">Esc</kbd>
              </div>
            </div>

            <div className="mt-6 flex justify-end">
              <button
                onClick={() => setShowShortcuts(false)}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-semibold hover:bg-blue-700 transition-colors"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
