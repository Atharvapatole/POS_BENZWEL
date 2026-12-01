'use client';

import React from 'react';
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  MonitorSmartphone,
  QrCode,
  RotateCcw,
  ShieldCheck,
  XCircle,
  Ban,
} from 'lucide-react';
import { PermanentDisplayState } from '@/types';
import { formatCurrency } from '@/lib/utils/format';

interface CustomerSessionPanelProps {
  display: PermanentDisplayState | null;
  hasCartItems: boolean;
  grandTotal: number;
  onProceedToCheckout: () => Promise<void>;
  onCancelPendingPayment: () => Promise<void>;
  onOpenPaymentDone: () => void;
  onCancelBill: () => Promise<void>;
  onNewBill: () => void;
}

export default function CustomerSessionPanel({
  display,
  hasCartItems,
  grandTotal,
  onProceedToCheckout,
  onCancelPendingPayment,
  onOpenPaymentDone,
  onCancelBill,
  onNewBill,
}: CustomerSessionPanelProps) {
  const mode = display?.mode || 'WAITING';
  const session = display?.session;
  const isPaymentPending = mode === 'PAYMENT_PENDING';
  const isPaid = mode === 'PAID_SUCCESS';
  const isCancelled = mode === 'CANCELLED';

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
      {/* Header */}
      <div className="px-3.5 py-2 bg-slate-900 text-white flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <MonitorSmartphone size={15} className="text-blue-400" />
          <span className="text-xs font-bold tracking-wide">Permanent Customer Display</span>
        </div>

        <a
          href="/customer-screen"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30 transition-colors"
          title="Open /customer-screen in new tab"
        >
          <span>/customer-screen</span>
          <ExternalLink size={10} />
        </a>
      </div>

      <div className="p-3 space-y-2.5 text-xs">
        {/* Status Row */}
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-slate-500 font-medium">Display State:</span>
          <span
            className={`px-2 py-0.5 rounded font-extrabold uppercase text-[10px] ${
              isPaymentPending
                ? 'bg-amber-100 text-amber-900 animate-pulse'
                : isPaid
                ? 'bg-emerald-100 text-emerald-800'
                : isCancelled
                ? 'bg-rose-100 text-rose-800'
                : mode === 'BILLING'
                ? 'bg-blue-100 text-blue-800'
                : 'bg-slate-100 text-slate-600'
            }`}
          >
            {mode === 'PAYMENT_PENDING'
              ? 'PAYMENT PENDING'
              : mode === 'PAID_SUCCESS'
              ? 'PAID • INVOICE QR'
              : mode === 'BILLING'
              ? 'LIVE BILLING'
              : mode === 'CANCELLED'
              ? 'CANCELLED'
              : 'WELCOME SCREEN'}
          </span>
        </div>

        {/* PAYMENT PENDING STATE */}
        {isPaymentPending && (
          <div className="p-3 bg-amber-50 border-2 border-amber-300 rounded-xl space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-1.5 text-amber-900 font-extrabold text-xs">
                <Clock size={14} className="animate-pulse text-amber-600" />
                <span>PAYMENT PENDING</span>
              </div>
              <span className="font-mono font-black text-sm text-slate-900">
                Amount: {formatCurrency(session?.grand_total ?? grandTotal)}
              </span>
            </div>

            <button
              onClick={onOpenPaymentDone}
              className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold rounded-xl text-xs shadow-md flex items-center justify-center space-x-1.5 transition-all"
            >
              <ShieldCheck size={15} />
              <span>PAYMENT DONE</span>
            </button>

            <button
              onClick={onCancelPendingPayment}
              className="w-full py-1.5 bg-white hover:bg-rose-50 text-rose-700 border border-rose-200 rounded-lg font-bold text-[11px] flex items-center justify-center space-x-1 transition-colors"
            >
              <XCircle size={12} />
              <span>Cancel Pending Payment &amp; Edit</span>
            </button>
          </div>
        )}

        {/* PAID / INVOICE READY STATE */}
        {isPaid && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl space-y-2">
            <div className="flex items-center space-x-1.5 text-emerald-800 font-extrabold text-xs">
              <CheckCircle2 size={15} />
              <span>Payment Confirmed! Invoice QR Displayed.</span>
            </div>
            <button
              onClick={onNewBill}
              className="w-full py-2 bg-blue-600 hover:bg-blue-700 text-white font-extrabold rounded-lg text-xs flex items-center justify-center space-x-1.5 shadow-sm"
            >
              <RotateCcw size={13} />
              <span>NEW BILL (Reset Display)</span>
            </button>
          </div>
        )}

        {/* LIVE BILLING STATE */}
        {!isPaymentPending && !isPaid && hasCartItems && (
          <div className="grid grid-cols-2 gap-1.5">
            <button
              onClick={onProceedToCheckout}
              className="col-span-2 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-extrabold text-xs shadow-sm flex items-center justify-center space-x-1.5 transition-all"
            >
              <QrCode size={14} />
              <span>PROCEED TO CHECKOUT</span>
            </button>

            <button
              onClick={onCancelBill}
              className="col-span-2 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg font-bold text-[11px] flex items-center justify-center space-x-1 transition-colors"
            >
              <Ban size={12} />
              <span>Cancel Bill</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
