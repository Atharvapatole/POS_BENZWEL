'use client';

// =====================================================================
// BENZWELL POS - Professional Notification Centre (/notifications)
// Low stock, unusual discounts, disconnected hardware, returns & summaries
// =====================================================================

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import AppLayout from '@/components/layout/AppLayout';
import {
  Bell,
  CheckCheck,
  AlertTriangle,
  Info,
  AlertCircle,
  ExternalLink,
} from 'lucide-react';
import { benzwellStore } from '@/lib/storage/benzwell-store';
import { AppNotification, Profile } from '@/types';
import { formatDateTime } from '@/lib/utils/format';

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  useEffect(() => {
    const sync = () => {
      setNotifications(benzwellStore.getNotifications());
      setProfile(benzwellStore.getProfile());
    };
    sync();
    return benzwellStore.subscribe(sync);
  }, []);

  const roleFiltered = notifications.filter(
    (n) => !n.target_roles || !profile || n.target_roles.includes(profile.role)
  );
  const visible =
    filter === 'unread' ? roleFiltered.filter((n) => !n.is_read) : roleFiltered;
  const unreadCount = roleFiltered.filter((n) => !n.is_read).length;

  return (
    <AppLayout>
      <div className="space-y-5">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-extrabold text-slate-900 tracking-tight flex items-center space-x-2">
              <Bell size={20} className="text-blue-600" />
              <span>Notification & Operations Centre</span>
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Real-time alerts for low stock, unusual discounts, disconnected hardware, and daily store summaries.
            </p>
          </div>
          <div className="flex items-center space-x-2">
            <button
              onClick={() => setFilter('all')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold ${
                filter === 'all' ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600'
              }`}
            >
              All ({roleFiltered.length})
            </button>
            <button
              onClick={() => setFilter('unread')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold ${
                filter === 'unread' ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600'
              }`}
            >
              Unread ({unreadCount})
            </button>
            <button
              onClick={() => benzwellStore.markAllNotificationsRead()}
              disabled={unreadCount === 0}
              className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white rounded-xl text-xs font-bold flex items-center space-x-1.5"
            >
              <CheckCheck size={14} />
              <span>Mark All Read</span>
            </button>
          </div>
        </div>

        <div className="space-y-2.5">
          {visible.length === 0 ? (
            <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center text-xs text-slate-500">
              <Bell size={32} className="mx-auto mb-2 text-slate-300" />
              No notifications in this view. Stock alerts, high discounts, and device warnings appear here automatically.
            </div>
          ) : (
            visible.map((n) => (
              <div
                key={n.id}
                onClick={() => !n.is_read && benzwellStore.markNotificationRead(n.id)}
                className={`p-4 rounded-xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer ${
                  n.is_read
                    ? 'bg-white border-slate-200 opacity-80'
                    : 'bg-blue-50/50 border-blue-200 shadow-sm'
                }`}
              >
                <div className="flex items-start space-x-3">
                  <div
                    className={`p-2 rounded-lg shrink-0 ${
                      n.severity === 'critical'
                        ? 'bg-rose-100 text-rose-600'
                        : n.severity === 'warning'
                        ? 'bg-amber-100 text-amber-700'
                        : 'bg-blue-100 text-blue-600'
                    }`}
                  >
                    {n.severity === 'critical' ? (
                      <AlertCircle size={16} />
                    ) : n.severity === 'warning' ? (
                      <AlertTriangle size={16} />
                    ) : (
                      <Info size={16} />
                    )}
                  </div>
                  <div className="space-y-0.5">
                    <div className="flex items-center space-x-2">
                      <h3 className="text-sm font-bold text-slate-900">{n.title}</h3>
                      {!n.is_read && (
                        <span className="h-2 w-2 rounded-full bg-blue-600" title="Unread" />
                      )}
                    </div>
                    <p className="text-xs text-slate-600">{n.message}</p>
                    <p className="text-[10px] text-slate-400">{formatDateTime(n.created_at)}</p>
                  </div>
                </div>

                {n.action_href && (
                  <Link
                    href={n.action_href}
                    className="px-3 py-1.5 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg text-xs font-bold text-slate-700 inline-flex items-center space-x-1 shrink-0"
                  >
                    <span>Inspect</span>
                    <ExternalLink size={12} />
                  </Link>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </AppLayout>
  );
}
