'use client';

// =====================================================================
// BENZWELL POS - Fraud Detection, Anomaly Review & Audit Trail (/audit)
// Neutral reviewable anomaly alerts + immutable activity timeline.
// Cashiers cannot access or alter audit/anomaly records.
// =====================================================================

import React, { useEffect, useState } from 'react';
import AppLayout from '@/components/layout/AppLayout';
import {
  ShieldAlert,
  FileSearch,
  CheckCircle2,
  XCircle,
  MessageCircle,
  Clock,
} from 'lucide-react';
import { benzwellStore } from '@/lib/storage/benzwell-store';
import {
  AnomalyAlert,
  AuditLog,
  Profile,
  WhatsAppReceiptLog,
} from '@/types';
import { formatDateTime } from '@/lib/utils/format';

export default function AuditPage() {
  const [anomalies, setAnomalies] = useState<AnomalyAlert[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [waLogs, setWaLogs] = useState<WhatsAppReceiptLog[]>([]);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [activeTab, setActiveTab] = useState<'anomalies' | 'timeline' | 'receipts'>('anomalies');

  useEffect(() => {
    const sync = () => {
      setAnomalies(benzwellStore.getAnomalyAlerts());
      setAuditLogs(benzwellStore.getAuditLogs());
      setWaLogs(benzwellStore.getWhatsAppLogs());
      setProfile(benzwellStore.getProfile());
    };
    sync();
    return benzwellStore.subscribe(sync);
  }, []);

  if (profile?.role === 'cashier') {
    return (
      <AppLayout>
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3 max-w-lg mx-auto mt-10">
          <ShieldAlert size={40} className="mx-auto text-rose-500" />
          <h2 className="text-lg font-bold text-slate-900">Restricted Audit & Compliance Module</h2>
          <p className="text-xs text-slate-600">
            Audit trails and anomaly review logs are immutable and visible only to Store Owners and Managers.
          </p>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="space-y-5">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-extrabold text-slate-900 tracking-tight flex items-center space-x-2">
              <FileSearch size={20} className="text-blue-600" />
              <span>Audit Timeline & Anomaly Review Centre</span>
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Track high discounts, repeated invoice reprints, multiple refunds, manual stock adjustments, and digital receipt logs.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {[
              { id: 'anomalies', label: `Anomaly Alerts (${anomalies.filter((a) => a.status === 'open').length} Open)` },
              { id: 'timeline', label: `Immutable Audit Log (${auditLogs.length})` },
              { id: 'receipts', label: `WhatsApp Logs (${waLogs.length})` },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as typeof activeTab)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold ${
                  activeTab === tab.id
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* TAB 1: REVIEWABLE ANOMALY ALERTS */}
        {activeTab === 'anomalies' && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">Timestamp</th>
                    <th className="py-3 px-3">Category</th>
                    <th className="py-3 px-3">Event Summary</th>
                    <th className="py-3 px-3">Previous / New Value</th>
                    <th className="py-3 px-3">Actor</th>
                    <th className="py-3 px-3 text-center">Status</th>
                    <th className="py-3 px-4 text-center">Review Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {anomalies.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="text-center py-10 text-slate-400">
                        No unusual activity flagged yet. Automatic triggers monitor high discounts, large stock changes, repeated reprints, and refunds.
                      </td>
                    </tr>
                  ) : (
                    anomalies.map((a) => (
                      <tr key={a.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 text-slate-500 whitespace-nowrap">
                          {formatDateTime(a.created_at)}
                        </td>
                        <td className="py-3 px-3">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                              a.severity === 'high'
                                ? 'bg-rose-50 text-rose-700'
                                : 'bg-amber-50 text-amber-700'
                            }`}
                          >
                            {a.category.replace(/_/g, ' ')}
                          </span>
                        </td>
                        <td className="py-3 px-3 font-semibold text-slate-900">{a.summary}</td>
                        <td className="py-3 px-3 font-mono text-[11px] text-slate-600">
                          {a.previous_value ? `${a.previous_value} → ` : ''}
                          <strong>{a.new_value || '-'}</strong>
                        </td>
                        <td className="py-3 px-3 text-slate-700">
                          {a.actor_name} ({a.actor_role})
                        </td>
                        <td className="py-3 px-3 text-center">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                              a.status === 'open'
                                ? 'bg-amber-100 text-amber-800'
                                : a.status === 'reviewed'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {a.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-center">
                          {a.status === 'open' ? (
                            <div className="flex items-center justify-center space-x-1.5">
                              <button
                                onClick={() => benzwellStore.reviewAnomalyAlert(a.id, 'reviewed')}
                                className="px-2 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded text-[11px] font-bold inline-flex items-center space-x-1"
                              >
                                <CheckCircle2 size={12} />
                                <span>Mark Reviewed</span>
                              </button>
                              <button
                                onClick={() => benzwellStore.reviewAnomalyAlert(a.id, 'dismissed')}
                                className="px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded text-[11px] font-bold inline-flex items-center space-x-1"
                              >
                                <XCircle size={12} />
                                <span>Dismiss</span>
                              </button>
                            </div>
                          ) : (
                            <span className="text-[11px] text-slate-400">
                              By {a.reviewed_by || 'Manager'}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 2: IMMUTABLE AUDIT LOGS */}
        {activeTab === 'timeline' && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">Timestamp</th>
                    <th className="py-3 px-3">Action</th>
                    <th className="py-3 px-3">Resource</th>
                    <th className="py-3 px-3">Reference ID</th>
                    <th className="py-3 px-4">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {auditLogs.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="text-center py-8 text-slate-400">
                        No audit log entries recorded yet.
                      </td>
                    </tr>
                  ) : (
                    auditLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-4 text-slate-500 whitespace-nowrap flex items-center space-x-1.5">
                          <Clock size={12} className="text-slate-400" />
                          <span>{formatDateTime(log.created_at)}</span>
                        </td>
                        <td className="py-2.5 px-3 uppercase font-bold text-blue-700 text-[10px]">
                          {log.action}
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-slate-800">{log.resource}</td>
                        <td className="py-2.5 px-3 font-mono text-slate-500">{log.resource_id || '-'}</td>
                        <td className="py-2.5 px-4 font-mono text-[11px] text-slate-600 max-w-md truncate">
                          {log.metadata ? JSON.stringify(log.metadata) : '-'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 3: WHATSAPP RECEIPT DELIVERY LOGS */}
        {activeTab === 'receipts' && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">Timestamp</th>
                    <th className="py-3 px-3">Invoice</th>
                    <th className="py-3 px-3">Customer Mobile</th>
                    <th className="py-3 px-3">Consent</th>
                    <th className="py-3 px-3">Delivery Status</th>
                    <th className="py-3 px-4">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {waLogs.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="text-center py-8 text-slate-400">
                        <MessageCircle size={24} className="mx-auto mb-1 text-slate-300" />
                        No WhatsApp receipts dispatched yet.
                      </td>
                    </tr>
                  ) : (
                    waLogs.map((w) => (
                      <tr key={w.id}>
                        <td className="py-2.5 px-4 text-slate-500">{formatDateTime(w.created_at)}</td>
                        <td className="py-2.5 px-3 font-mono font-bold text-blue-600">{w.invoice_number}</td>
                        <td className="py-2.5 px-3 font-mono">{w.recipient_phone}</td>
                        <td className="py-2.5 px-3">{w.customer_consent ? 'Opted In' : 'Missing'}</td>
                        <td className="py-2.5 px-3 uppercase font-bold text-[10px]">
                          <span
                            className={`px-2 py-0.5 rounded ${
                              w.delivery_status === 'sent' || w.delivery_status === 'delivered'
                                ? 'bg-emerald-50 text-emerald-700'
                                : w.delivery_status === 'fallback_link'
                                ? 'bg-blue-50 text-blue-700'
                                : 'bg-rose-50 text-rose-700'
                            }`}
                          >
                            {w.delivery_status}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-slate-600">{w.error_message || 'Delivered / Link Ready'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
