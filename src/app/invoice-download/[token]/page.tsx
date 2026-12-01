'use client';

// =====================================================================
// BENZWELL POS - Public Secure Invoice Download Page
// Route: /invoice-download/[token]
// Validates expiring unguessable token without requiring login.
// =====================================================================

import React, { useEffect, useState, use } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Download,
  Printer,
  RefreshCw,
  Share2,
  ShieldCheck,
  Store,
} from 'lucide-react';
import { PublicInvoiceDownloadView, StoreSettings } from '@/types';
import { formatCurrency, formatDateTime } from '@/lib/utils/format';
import { generateA4InvoicePDF } from '@/lib/utils/pdf';

export default function InvoiceDownloadPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = use(params);

  const [data, setData] = useState<PublicInvoiceDownloadView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<{ message: string; code?: string } | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    fetch(`/api/invoices/download/${encodeURIComponent(token)}`, {
      cache: 'no-store',
    })
      .then(async (res) => {
        const json = await res.json();
        if (!active) return;
        if (!res.ok) {
          setError({
            message: json.error || 'Unable to load invoice.',
            code: json.code,
          });
          setLoading(false);
          return;
        }
        setData(json);
        setLoading(false);
      })
      .catch(() => {
        if (active) {
          setError({ message: 'Network error loading invoice.', code: 'NETWORK_ERROR' });
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [token]);

  const handleDownloadPDF = () => {
    if (!data) return;
    const settingsAdapter: StoreSettings = {
      id: 'public',
      store_id: 'BENZWELL',
      business_name: data.shop.business_name || 'BENZWELL SUPERMARKET',
      trade_name: data.shop.trade_name || data.shop.business_name,
      gstin: data.shop.gstin || '',
      pan: '',
      address: data.shop.address || '',
      city: data.shop.city || '',
      state: data.shop.state || '',
      state_code: data.shop.state_code || '',
      phone: data.shop.phone || '',
      email: data.shop.email || '',
      website: '',
      currency: 'INR',
      currency_symbol: '₹',
      timezone: 'Asia/Kolkata',
      invoice_prefix: 'BENZ-',
      next_invoice_number: 1001,
      thermal_printer_size: 'A4',
      auto_print: false,
      upi_vpa: '',
      upi_merchant_name: data.shop.business_name,
      upi_instructions: '',
      enable_upi: true,
      enable_cash: true,
      enable_card: true,
      scan_cooldown_ms: 1500,
      sound_on_scan: true,
      auto_add_product: true,
      allow_negative_stock: false,
      low_stock_threshold: 10,
      terms_and_conditions:
        data.shop.terms_and_conditions || 'Thank you for shopping with BENZWELL!',
      footer_note: data.shop.footer_note || 'BENZWELL POS',
      updated_at: new Date().toISOString(),
    };

    const doc = generateA4InvoicePDF(data.invoice, settingsAdapter);
    doc.save(`BENZWELL_Invoice_${data.invoice.invoice_number}.pdf`);
  };

  const handleShare = () => {
    if (!data) return;
    const shareUrl = window.location.href;
    if (navigator.share) {
      navigator
        .share({
          title: `BENZWELL Invoice #${data.invoice.invoice_number}`,
          text: `Invoice #${data.invoice.invoice_number} from ${data.shop.business_name} (${formatCurrency(data.invoice.grand_total)})`,
          url: shareUrl,
        })
        .catch(() => {});
    } else {
      navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-6">
        <div className="bg-white rounded-2xl shadow-lg p-8 max-w-sm w-full text-center space-y-3 border border-slate-200">
          <RefreshCw size={32} className="mx-auto text-blue-600 animate-spin" />
          <p className="font-bold text-slate-900">Verifying Secure Invoice Link...</p>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-6">
        <div className="bg-white rounded-3xl shadow-xl p-8 max-w-md w-full text-center space-y-4 border border-slate-200">
          <div className="mx-auto h-16 w-16 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center">
            <AlertTriangle size={34} />
          </div>
          <h1 className="text-xl font-extrabold text-slate-900">
            {error?.code === 'TOKEN_EXPIRED'
              ? 'Invoice Link Expired'
              : error?.code === 'TOKEN_REVOKED'
              ? 'Invoice Link Revoked'
              : 'Invoice Unavailable'}
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            {error?.message || 'This invoice download link is invalid or has expired.'}
          </p>
        </div>
      </div>
    );
  }

  const { invoice, shop } = data;

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 py-6 px-4 sm:px-6">
      <div className="max-w-3xl mx-auto space-y-5">
        {/* Top Action Bar (hidden when printing) */}
        <div className="no-print bg-white rounded-2xl shadow-sm border border-slate-200 p-4 sm:p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-start space-x-3">
            <div className="h-10 w-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
              <CheckCircle2 size={22} />
            </div>
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-blue-600">
                BENZWELL POS
              </p>
              <h2 className="font-black text-slate-900 text-base leading-tight">
                YOUR INVOICE IS READY!
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                #{invoice.invoice_number} • {formatDateTime(invoice.invoice_date)} •{' '}
                <strong className="text-slate-900">{formatCurrency(invoice.grand_total)}</strong>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-center">
            <button
              onClick={handleDownloadPDF}
              className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs rounded-xl shadow-md shadow-blue-600/20 flex items-center space-x-2 transition-all"
            >
              <Download size={16} />
              <span>DOWNLOAD PDF</span>
            </button>

            <button
              onClick={() => window.print()}
              className="px-4 py-2.5 bg-slate-800 hover:bg-slate-900 text-white font-bold text-xs rounded-xl flex items-center space-x-1.5 transition-colors"
            >
              <Printer size={15} />
              <span>PRINT INVOICE</span>
            </button>

            <button
              onClick={handleShare}
              className="px-3.5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs rounded-xl border border-slate-200 flex items-center space-x-1.5 transition-colors"
            >
              {copied ? <Check size={15} className="text-emerald-600" /> : <Share2 size={15} />}
              <span>{copied ? 'Copied Link' : 'Share'}</span>
            </button>
          </div>
        </div>

        {/* Printable Invoice Card */}
        <div className="bg-white rounded-2xl shadow-md border border-slate-200 overflow-hidden invoice-a4">
          {/* Brand Header */}
          <div className="bg-benzwell-900 text-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center space-x-3">
              <div className="h-12 w-12 rounded-xl bg-blue-600 flex items-center justify-center font-black text-2xl text-white">
                B
              </div>
              <div>
                <h1 className="text-xl font-black tracking-tight">
                  BENZWELL <span className="text-blue-400">POS</span>
                </h1>
                <p className="text-xs text-slate-300 flex items-center space-x-1">
                  <Store size={12} />
                  <span>{shop.business_name}</span>
                </p>
              </div>
            </div>

            <div className="sm:text-right">
              <span className="text-xs uppercase tracking-widest text-blue-300 font-bold block">
                Tax Invoice
              </span>
              <span className="text-xl font-mono font-black">#{invoice.invoice_number}</span>
            </div>
          </div>

          {/* Store & Invoice Info */}
          <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-6 border-b border-slate-200 text-xs">
            <div className="space-y-1">
              <p className="font-bold text-slate-900 text-sm">{shop.business_name}</p>
              {shop.trade_name && <p className="text-slate-500">{shop.trade_name}</p>}
              <p className="text-slate-600">
                {shop.address}, {shop.city}, {shop.state} ({shop.state_code})
              </p>
              <p className="text-slate-600">
                Phone: {shop.phone} {shop.email ? `• ${shop.email}` : ''}
              </p>
              {shop.gstin && (
                <p className="font-mono font-semibold text-slate-800 pt-1">
                  GSTIN: {shop.gstin}
                </p>
              )}
            </div>

            <div className="sm:text-right space-y-1">
              <p className="text-slate-500">
                Date & Time:{' '}
                <strong className="text-slate-900">{formatDateTime(invoice.invoice_date)}</strong>
              </p>
              <p className="text-slate-500">
                Billed To: <strong className="text-slate-900">{invoice.customer_name}</strong>
              </p>
              <p className="text-slate-500">
                Payment Method:{' '}
                <strong className="uppercase text-slate-900">{invoice.payment_method}</strong>
              </p>
              <p className="text-slate-500">
                Payment Status:{' '}
                <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-100 text-emerald-700">
                  {invoice.payment_status}
                </span>
              </p>
            </div>
          </div>

          {/* Line Items Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] tracking-wider border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">#</th>
                  <th className="py-3 px-3">Product</th>
                  <th className="py-3 px-3 text-center">Qty</th>
                  <th className="py-3 px-3 text-right">Unit Price</th>
                  <th className="py-3 px-3 text-right">Discount</th>
                  <th className="py-3 px-3 text-right">GST</th>
                  <th className="py-3 px-4 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(invoice.items || []).map((item, idx) => (
                  <tr key={idx}>
                    <td className="py-3 px-4 text-slate-400">{idx + 1}</td>
                    <td className="py-3 px-3">
                      <p className="font-bold text-slate-900">{item.product_name}</p>
                      {item.hsn_code && (
                        <p className="text-[10px] text-slate-400 font-mono">
                          HSN: {item.hsn_code}
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-3 text-center font-semibold">{item.quantity}</td>
                    <td className="py-3 px-3 text-right font-mono">
                      {formatCurrency(item.unit_price)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-emerald-600">
                      {item.discount_amount > 0
                        ? `-${formatCurrency(item.discount_amount)}`
                        : '-'}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-slate-600">
                      {item.gst_rate}% (
                      {formatCurrency(
                        item.cgst_amount + item.sgst_amount + item.igst_amount
                      )}
                      )
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-slate-900">
                      {formatCurrency(item.total_amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Tax & Total Summary */}
          <div className="p-6 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row justify-between gap-6">
            <div className="text-[11px] text-slate-500 max-w-sm space-y-1">
              <p className="font-bold text-slate-700 uppercase text-[10px]">
                Terms & Conditions
              </p>
              <p className="whitespace-pre-line">
                {shop.terms_and_conditions || 'Thank you for shopping with BENZWELL!'}
              </p>
              <p className="flex items-center space-x-1 text-emerald-700 font-semibold pt-2">
                <ShieldCheck size={14} />
                <span>Verified Digital Receipt • Expires {formatDateTime(data.expires_at)}</span>
              </p>
            </div>

            <div className="w-full sm:w-72 space-y-1.5 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal:</span>
                <span className="font-mono">{formatCurrency(invoice.subtotal)}</span>
              </div>
              {invoice.discount_amount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Discount:</span>
                  <span className="font-mono">-{formatCurrency(invoice.discount_amount)}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-600">
                <span>Taxable Amount:</span>
                <span className="font-mono">{formatCurrency(invoice.taxable_amount)}</span>
              </div>
              {invoice.cgst_amount > 0 && (
                <div className="flex justify-between text-slate-500">
                  <span>CGST:</span>
                  <span className="font-mono">{formatCurrency(invoice.cgst_amount)}</span>
                </div>
              )}
              {invoice.sgst_amount > 0 && (
                <div className="flex justify-between text-slate-500">
                  <span>SGST:</span>
                  <span className="font-mono">{formatCurrency(invoice.sgst_amount)}</span>
                </div>
              )}
              {invoice.igst_amount > 0 && (
                <div className="flex justify-between text-slate-500">
                  <span>IGST:</span>
                  <span className="font-mono">{formatCurrency(invoice.igst_amount)}</span>
                </div>
              )}
              {invoice.round_off !== 0 && (
                <div className="flex justify-between text-slate-400">
                  <span>Round Off:</span>
                  <span className="font-mono">{formatCurrency(invoice.round_off)}</span>
                </div>
              )}

              <div className="pt-2 border-t border-slate-300 flex justify-between items-center text-base font-black text-benzwell-900">
                <span>Grand Total:</span>
                <span className="font-mono">{formatCurrency(invoice.grand_total)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
