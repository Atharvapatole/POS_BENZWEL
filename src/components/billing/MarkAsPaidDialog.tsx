'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  QrCode,
  ShieldCheck,
  X,
  Banknote,
  CreditCard,
} from 'lucide-react';
import { formatCurrency } from '@/lib/utils/format';
import { PaymentMethod } from '@/types';

interface MarkAsPaidDialogProps {
  invoiceNumber: string;
  totalAmount: number;
  defaultMethod?: PaymentMethod;
  onCancel: () => void;
  onConfirm: (params: {
    payment_method: PaymentMethod;
    utr_reference?: string;
  }) => Promise<void>;
}

export default function MarkAsPaidDialog({
  invoiceNumber,
  totalAmount,
  defaultMethod = 'upi',
  onCancel,
  onConfirm,
}: MarkAsPaidDialogProps) {
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(defaultMethod);
  const [utrReference, setUtrReference] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleConfirm = async () => {
    setSubmitting(true);
    setError(null);
    try {
      await onConfirm({
        payment_method: paymentMethod,
        utr_reference: utrReference.trim() || undefined,
      });
    } catch (err) {
      setError((err as Error).message || 'Failed to confirm payment.');
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-[60] flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-200 animate-in fade-in zoom-in-95 duration-150">
        <div className="bg-benzwell-900 text-white px-6 py-4 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <ShieldCheck size={20} className="text-emerald-400" />
            <h3 className="font-bold text-base">Verify Payment Confirmation</h3>
          </div>
          <button
            onClick={onCancel}
            disabled={submitting}
            className="text-slate-400 hover:text-white p-1"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl flex items-start space-x-3">
            <AlertTriangle size={20} className="text-amber-600 shrink-0 mt-0.5" />
            <div className="text-xs text-amber-900 space-y-1">
              <p className="font-extrabold text-sm">
                Have you received and verified the payment?
              </p>
              <p>
                Bill <strong className="font-mono">{invoiceNumber}</strong> • Amount:{' '}
                <strong className="font-mono text-slate-900">{formatCurrency(totalAmount)}</strong>.
                Confirming will finalize the invoice, deduct inventory, and show the Invoice Download QR on the customer display.
              </p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Verified Payment Method
            </label>
            <div className="grid grid-cols-3 gap-2 text-xs font-bold">
              <button
                type="button"
                onClick={() => setPaymentMethod('upi')}
                className={`py-2 rounded-lg border flex items-center justify-center space-x-1.5 ${
                  paymentMethod === 'upi'
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-slate-50 text-slate-700 border-slate-200'
                }`}
              >
                <QrCode size={14} />
                <span>UPI</span>
              </button>
              <button
                type="button"
                onClick={() => setPaymentMethod('cash')}
                className={`py-2 rounded-lg border flex items-center justify-center space-x-1.5 ${
                  paymentMethod === 'cash'
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-slate-50 text-slate-700 border-slate-200'
                }`}
              >
                <Banknote size={14} />
                <span>Cash</span>
              </button>
              <button
                type="button"
                onClick={() => setPaymentMethod('card')}
                className={`py-2 rounded-lg border flex items-center justify-center space-x-1.5 ${
                  paymentMethod === 'card'
                    ? 'bg-purple-600 text-white border-purple-600'
                    : 'bg-slate-50 text-slate-700 border-slate-200'
                }`}
              >
                <CreditCard size={14} />
                <span>Card</span>
              </button>
            </div>
          </div>

          {paymentMethod === 'upi' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                UTR / Bank Reference Number (Optional)
              </label>
              <input
                type="text"
                value={utrReference}
                onChange={(e) => setUtrReference(e.target.value)}
                placeholder="e.g. 433512349876"
                className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg font-mono focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>
          )}

          {error && (
            <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-700 font-semibold">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end space-x-2 pt-2">
            <button
              type="button"
              onClick={onCancel}
              disabled={submitting}
              className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-extrabold transition-colors"
            >
              CANCEL
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              disabled={submitting}
              className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-extrabold shadow-md flex items-center space-x-1.5 transition-all disabled:opacity-60"
            >
              <CheckCircle2 size={15} />
              <span>{submitting ? 'Confirming...' : 'YES, PAYMENT RECEIVED'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
