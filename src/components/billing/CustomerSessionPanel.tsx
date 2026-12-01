'use client';

import React from 'react';
import {
  CheckCircle2,
  Clock,
  MonitorSmartphone,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Unplug,
  Wifi,
  WifiOff,
  XCircle,
  Ban,
} from 'lucide-react';
import { PublicBillingSessionView } from '@/types';

interface CustomerSessionPanelProps {
  session: PublicBillingSessionView | null;
  hasCartItems: boolean;
  onOpenConnectModal: () => void;
  onDisconnect: () => Promise<void>;
  onApproveCheckout: () => Promise<void>;
  onRejectCheckout: () => Promise<void>;
  onOpenMarkPaid: () => void;
  onCancelBill: () => Promise<void>;
  onRegenerateInvoiceQr: () => Promise<void>;
}

export default function CustomerSessionPanel({
  session,
  hasCartItems,
  onOpenConnectModal,
  onDisconnect,
  onApproveCheckout,
  onRejectCheckout,
  onOpenMarkPaid,
  onCancelBill,
  onRegenerateInvoiceQr,
}: CustomerSessionPanelProps) {
  const status = session?.status || 'CREATED';
  const isConnected = Boolean(session?.customer_device_connected);
  const isCheckoutRequested = status === 'CHECKOUT_REQUESTED';
  const isPaymentPending = status === 'PAYMENT_PENDING' || status === 'CHECKOUT_APPROVED';
  const isPaid = status === 'PAID' || status === 'INVOICE_READY' || status === 'COMPLETED';
  const isCancelled = status === 'CANCELLED';

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
      {/* Header */}
      <div className="px-3.5 py-2.5 bg-slate-900 text-white flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <MonitorSmartphone size={15} className="text-blue-400" />
          <span className="text-xs font-bold tracking-wide">Customer Screen</span>
        </div>

        <span
          className={`inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
            isConnected
              ? 'bg-emerald-500/20 text-emerald-300'
              : 'bg-slate-700 text-slate-300'
          }`}
        >
          {isConnected ? <Wifi size={10} /> : <WifiOff size={10} />}
          <span>{isConnected ? 'Connected' : 'Disconnected'}</span>
        </span>
      </div>

      <div className="p-3 space-y-2.5 text-xs">
        {/* Session Status Indicators */}
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-slate-500 font-medium">
            Session: <strong className="font-mono text-slate-800">{session?.session_code || 'Init...'}</strong>
          </span>
          <span
            className={`px-2 py-0.5 rounded font-bold uppercase text-[10px] ${
              isCheckoutRequested
                ? 'bg-amber-100 text-amber-800 animate-pulse'
                : isPaymentPending
                ? 'bg-blue-100 text-blue-800'
                : isPaid
                ? 'bg-emerald-100 text-emerald-800'
                : isCancelled
                ? 'bg-rose-100 text-rose-800'
                : 'bg-slate-100 text-slate-700'
            }`}
          >
            {status.replace(/_/g, ' ')}
          </span>
        </div>

        {/* Status Checklist */}
        <div className="grid grid-cols-2 gap-1.5 text-[10px]">
          <div
            className={`px-2 py-1 rounded border flex items-center space-x-1 ${
              isCheckoutRequested
                ? 'bg-amber-50 border-amber-300 text-amber-900 font-bold'
                : 'bg-slate-50 border-slate-200 text-slate-500'
            }`}
          >
            <Clock size={11} />
            <span>Checkout Req</span>
          </div>
          <div
            className={`px-2 py-1 rounded border flex items-center space-x-1 ${
              isPaymentPending
                ? 'bg-blue-50 border-blue-300 text-blue-900 font-bold'
                : 'bg-slate-50 border-slate-200 text-slate-500'
            }`}
          >
            <QrCode size={11} />
            <span>UPI QR Active</span>
          </div>
          <div
            className={`px-2 py-1 rounded border flex items-center space-x-1 ${
              isPaid
                ? 'bg-emerald-50 border-emerald-300 text-emerald-900 font-bold'
                : 'bg-slate-50 border-slate-200 text-slate-500'
            }`}
          >
            <CheckCircle2 size={11} />
            <span>Paid Verified</span>
          </div>
          <div
            className={`px-2 py-1 rounded border flex items-center space-x-1 ${
              session?.invoice_download_token
                ? 'bg-emerald-50 border-emerald-300 text-emerald-900 font-bold'
                : 'bg-slate-50 border-slate-200 text-slate-500'
            }`}
          >
            <ShieldCheck size={11} />
            <span>Invoice QR</span>
          </div>
        </div>

        {/* Alert when Customer Requests Checkout */}
        {isCheckoutRequested && (
          <div className="p-2.5 bg-amber-50 border border-amber-300 rounded-xl space-y-2">
            <p className="text-[11px] font-extrabold text-amber-950">
              Customer clicked PROCEED TO CHECKOUT!
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                onClick={onApproveCheckout}
                className="py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg text-[11px] flex items-center justify-center space-x-1"
              >
                <CheckCircle2 size={12} />
                <span>Approve</span>
              </button>
              <button
                onClick={onRejectCheckout}
                className="py-1.5 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-lg text-[11px] flex items-center justify-center space-x-1"
              >
                <XCircle size={12} />
                <span>Reject</span>
              </button>
            </div>
          </div>
        )}

        {/* Payment Pending -> MARK AS PAID */}
        {isPaymentPending && (
          <div className="p-2.5 bg-blue-50 border border-blue-200 rounded-xl space-y-2">
            <p className="text-[11px] font-bold text-blue-900">
              Dynamic UPI QR displayed on Customer Screen.
            </p>
            <button
              onClick={onOpenMarkPaid}
              className="w-full py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold rounded-lg text-xs shadow-sm flex items-center justify-center space-x-1.5"
            >
              <ShieldCheck size={14} />
              <span>MARK AS PAID</span>
            </button>
          </div>
        )}

        {/* Action Controls */}
        <div className="grid grid-cols-2 gap-1.5 pt-1">
          <button
            onClick={onOpenConnectModal}
            className="py-1.5 px-2 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-lg font-bold text-[11px] flex items-center justify-center space-x-1 transition-colors"
          >
            <QrCode size={12} />
            <span>{isConnected ? 'Show QR' : 'Connect Screen'}</span>
          </button>

          {isConnected ? (
            <button
              onClick={onDisconnect}
              className="py-1.5 px-2 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 rounded-lg font-semibold text-[11px] flex items-center justify-center space-x-1 transition-colors"
            >
              <Unplug size={12} />
              <span>Disconnect</span>
            </button>
          ) : !isPaid && !isCancelled ? (
            <button
              onClick={onCancelBill}
              disabled={!hasCartItems}
              className="py-1.5 px-2 bg-rose-50 hover:bg-rose-100 disabled:opacity-40 text-rose-700 border border-rose-200 rounded-lg font-semibold text-[11px] flex items-center justify-center space-x-1 transition-colors"
            >
              <Ban size={12} />
              <span>Cancel Bill</span>
            </button>
          ) : null}
        </div>

        {/* Direct MARK AS PAID or Regenerate Invoice QR */}
        {!isPaid && !isPaymentPending && !isCheckoutRequested && !isCancelled && hasCartItems && (
          <div className="grid grid-cols-2 gap-1.5">
            <button
              onClick={onApproveCheckout}
              className="py-1.5 px-2 bg-slate-800 hover:bg-slate-900 text-white rounded-lg font-bold text-[11px] flex items-center justify-center space-x-1"
              title="Push UPI Payment QR to Customer Screen"
            >
              <QrCode size={12} />
              <span>Send Pay QR</span>
            </button>
            <button
              onClick={onOpenMarkPaid}
              className="py-1.5 px-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold text-[11px] flex items-center justify-center space-x-1"
            >
              <CheckCircle2 size={12} />
              <span>MARK AS PAID</span>
            </button>
          </div>
        )}

        {isPaid && (
          <button
            onClick={onRegenerateInvoiceQr}
            className="w-full py-1.5 px-2 bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 rounded-lg font-bold text-[11px] flex items-center justify-center space-x-1"
          >
            <RefreshCw size={12} />
            <span>Regenerate Invoice QR</span>
          </button>
        )}
      </div>
    </div>
  );
}
