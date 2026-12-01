'use client';

import DigitalReceiptActions from '@/components/billing/DigitalReceiptActions';
import { benzwellStore } from '@/lib/storage/benzwell-store';

// =====================================================================
// BENZWELL POS - Receipt & Invoice Printing Modal
// Supports 80mm Thermal, 58mm Thermal, and A4 PDF Layouts
// =====================================================================

import React, { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import { 
  Printer, 
  Download, 
  X, 
  Check, 
  Plus,
  Share2,
  QrCode
} from 'lucide-react';
import { Invoice, StoreSettings } from '@/types';
import { formatCurrency, formatDateTime } from '@/lib/utils/format';
import { generateA4InvoicePDF } from '@/lib/utils/pdf';

interface ThermalReceiptModalProps {
  invoice: Invoice;
  settings: StoreSettings;
  invoiceDownloadToken?: string | null;
  onClose: () => void;
  onNewBill: () => void;
}

export default function ThermalReceiptModal({
  invoice,
  settings,
  invoiceDownloadToken,
  onClose,
  onNewBill,
}: ThermalReceiptModalProps) {
  const [printFormat, setPrintFormat] = useState<'80mm' | '58mm' | 'A4'>(
    settings.thermal_printer_size || '80mm'
  );
  const [copied, setCopied] = useState<boolean>(false);
  const [invoiceQrUrl, setInvoiceQrUrl] = useState<string>('');

  useEffect(() => {
    if (!invoiceDownloadToken || typeof window === 'undefined') {
      setInvoiceQrUrl('');
      return;
    }
    const url = `${window.location.origin}/invoice-download/${invoiceDownloadToken}`;
    QRCode.toDataURL(url, {
      width: 140,
      margin: 1,
      color: { dark: '#0B132B', light: '#FFFFFF' },
    })
      .then(setInvoiceQrUrl)
      .catch(() => setInvoiceQrUrl(''));
  }, [invoiceDownloadToken]);

  const handleBrowserPrint = () => {
    window.print();
  };

  const handleDownloadPDF = () => {
    const doc = generateA4InvoicePDF(invoice, settings);
    doc.save(`Invoice_${invoice.invoice_number}.pdf`);
  };

  const handleShare = () => {
    if (navigator.share) {
      navigator.share({
        title: `BENZWELL Invoice ${invoice.invoice_number}`,
        text: `Your bill from ${settings.business_name}: ${formatCurrency(invoice.grand_total)}. Thank you!`,
      }).catch(() => {});
    } else {
      navigator.clipboard.writeText(`BENZWELL Invoice ${invoice.invoice_number} for ${formatCurrency(invoice.grand_total)}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[92vh] flex flex-col overflow-hidden border border-slate-200">
        {/* Header - No Print */}
        <div className="no-print bg-benzwell-900 text-white px-6 py-3.5 flex items-center justify-between shrink-0">
          <div className="flex items-center space-x-2">
            <Printer size={18} className="text-blue-400" />
            <h3 className="font-bold text-base">Invoice & Receipt Preview</h3>
            <span className="text-xs font-mono bg-blue-500/20 text-blue-300 px-2 py-0.5 rounded font-semibold">
              #{invoice.invoice_number}
            </span>
          </div>

          <div className="flex items-center space-x-3">
            {/* Format Selector */}
            <div className="flex items-center space-x-1 bg-slate-800 p-1 rounded-lg text-xs font-semibold">
              <button
                onClick={() => setPrintFormat('80mm')}
                className={`px-2.5 py-1 rounded transition-colors ${
                  printFormat === '80mm' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                80mm
              </button>
              <button
                onClick={() => setPrintFormat('58mm')}
                className={`px-2.5 py-1 rounded transition-colors ${
                  printFormat === '58mm' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                58mm
              </button>
              <button
                onClick={() => setPrintFormat('A4')}
                className={`px-2.5 py-1 rounded transition-colors ${
                  printFormat === 'A4' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                A4
              </button>
            </div>

            <button
              onClick={onClose}
              className="text-slate-400 hover:text-white p-1 rounded hover:bg-slate-800"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Scrollable Receipt Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-slate-100 flex justify-center">
          {/* Printable Receipt Paper Card */}
          <div 
            id="printable-receipt"
            className={`bg-white shadow-md border border-slate-300 font-mono text-slate-900 transition-all ${
              printFormat === '58mm' 
                ? 'w-[280px] p-3 text-[11px] leading-tight thermal-58mm' 
                : printFormat === '80mm' 
                ? 'w-[360px] p-4 text-xs leading-normal thermal-80mm' 
                : 'w-[520px] p-6 text-xs invoice-a4'
            }`}
          >
            {/* Shop Header */}
            <div className="text-center pb-2 border-b border-dashed border-slate-400">
              <h2 className="font-extrabold text-sm sm:text-base tracking-wider uppercase text-black font-sans">
                {settings.business_name || 'BENZWELL SUPERMARKET'}
              </h2>
              <p className="text-[10px] text-slate-600 mt-0.5">{settings.trade_name}</p>
              <p className="text-[10px] text-slate-600">{settings.address}, {settings.city}</p>
              <p className="text-[10px] text-slate-600">Tel: {settings.phone}</p>
              {settings.gstin && (
                <p className="text-[10px] font-semibold text-slate-800 mt-0.5">GSTIN: {settings.gstin}</p>
              )}
            </div>

            {/* Bill Meta */}
            <div className="py-2 border-b border-dashed border-slate-400 text-[10px] space-y-0.5">
              <div className="flex justify-between">
                <span>Invoice: <strong className="text-black font-bold">{invoice.invoice_number}</strong></span>
                <span>{formatDateTime(invoice.invoice_date)}</span>
              </div>
              <div className="flex justify-between">
                <span>Customer: <strong>{invoice.customer_name}</strong></span>
                <span>{invoice.customer_phone || ''}</span>
              </div>
              <div className="flex justify-between">
                <span>Cashier: {invoice.cashier_name}</span>
                <span className="uppercase font-semibold">Mode: {invoice.payment_method}</span>
              </div>
            </div>

            {/* Items Table */}
            <div className="py-2 border-b border-dashed border-slate-400">
              <div className="flex justify-between font-bold border-b border-slate-300 pb-1 mb-1 text-[10px] uppercase">
                <span className="flex-1">Item</span>
                <span className="w-10 text-center">Qty</span>
                <span className="w-14 text-right">Rate</span>
                <span className="w-16 text-right">Amt</span>
              </div>

              <div className="space-y-1.5">
                {(invoice.items || []).map((item, idx) => (
                  <div key={idx} className="flex justify-between items-start text-[10px]">
                    <div className="flex-1 pr-1">
                      <p className="font-medium truncate">{item.product_name}</p>
                      {item.gst_rate > 0 && (
                        <p className="text-[9px] text-slate-500">GST {item.gst_rate}% (HSN {item.hsn_code || '-'})</p>
                      )}
                    </div>
                    <span className="w-10 text-center">{item.quantity}</span>
                    <span className="w-14 text-right">₹{item.unit_price.toFixed(2)}</span>
                    <span className="w-16 text-right font-semibold">₹{item.total_amount.toFixed(2)}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Financial Summary */}
            <div className="py-2 border-b border-dashed border-slate-400 text-[10px] space-y-1">
              <div className="flex justify-between">
                <span>Subtotal ({invoice.items?.length || 0} items):</span>
                <span>{formatCurrency(invoice.subtotal)}</span>
              </div>

              {invoice.discount_amount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Discount:</span>
                  <span>-{formatCurrency(invoice.discount_amount)}</span>
                </div>
              )}

              <div className="flex justify-between">
                <span>Taxable Value:</span>
                <span>{formatCurrency(invoice.taxable_amount)}</span>
              </div>

              {invoice.cgst_amount > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>CGST:</span>
                  <span>{formatCurrency(invoice.cgst_amount)}</span>
                </div>
              )}

              {invoice.sgst_amount > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>SGST:</span>
                  <span>{formatCurrency(invoice.sgst_amount)}</span>
                </div>
              )}

              {invoice.round_off !== 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>Round Off:</span>
                  <span>{formatCurrency(invoice.round_off)}</span>
                </div>
              )}

              <div className="flex justify-between font-extrabold text-xs sm:text-sm pt-1.5 border-t border-slate-300 text-black">
                <span>GRAND TOTAL:</span>
                <span>{formatCurrency(invoice.grand_total)}</span>
              </div>
            </div>

            {/* Payment Details */}
            <div className="py-2 border-b border-dashed border-slate-400 text-[10px] space-y-0.5">
              <div className="flex justify-between">
                <span>Paid Amount:</span>
                <span className="font-bold">{formatCurrency(invoice.paid_amount || invoice.grand_total)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Payment Status:</span>
                <span className="uppercase font-bold text-emerald-700">{invoice.payment_status}</span>
              </div>
              {invoice.payments && invoice.payments[0]?.utr_number && (
                <div className="flex justify-between text-[9px] text-slate-500 font-mono">
                  <span>UTR Ref:</span>
                  <span>{invoice.payments[0].utr_number}</span>
                </div>
              )}
            </div>

            {/* Footer & Digital Invoice QR */}
            <div className="pt-3 text-center text-[9px] text-slate-500 space-y-1.5">
              {invoiceQrUrl && (
                <div className="flex flex-col items-center py-1.5">
                  <img
                    src={invoiceQrUrl}
                    alt="Scan to Download Digital Invoice"
                    className="w-24 h-24 object-contain border border-slate-300 rounded p-1 bg-white"
                  />
                  <span className="text-[8px] font-semibold text-slate-700 mt-1 flex items-center space-x-1">
                    <QrCode size={10} />
                    <span>Scan to Download PDF Invoice</span>
                  </span>
                </div>
              )}
              <p className="whitespace-pre-line">{settings.terms_and_conditions || 'Goods once sold cannot be returned.'}</p>
              <p className="font-bold text-slate-700 pt-1 font-sans">*** THANK YOU FOR SHOPPING WITH BENZWELL ***</p>
              <p className="text-[8px] text-slate-400">{settings.footer_note}</p>
            </div>
          </div>
        </div>

        {/* WhatsApp & Email Digital Receipt Delivery */}
        <DigitalReceiptActions
          invoice={invoice}
          settings={settings}
          invoiceDownloadToken={invoiceDownloadToken ?? undefined}
        />

        {/* Action Toolbar - No Print */}
        <div className="no-print bg-white border-t border-slate-200 px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center space-x-2">
            <button
              onClick={() => {
                benzwellStore.recordInvoiceReprint(invoice.invoice_number);
                handleBrowserPrint();
              }}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-sm transition-all flex items-center space-x-1.5"
            >
              <Printer size={15} />
              <span>Print Bill (Ctrl+P)</span>
            </button>

            <button
              onClick={handleDownloadPDF}
              className="px-3.5 py-2 bg-slate-800 hover:bg-slate-900 text-white font-semibold text-xs rounded-xl transition-all flex items-center space-x-1.5"
            >
              <Download size={14} />
              <span>A4 PDF</span>
            </button>

            <button
              onClick={handleShare}
              className="p-2 border border-slate-300 hover:bg-slate-100 rounded-xl text-slate-700 text-xs transition-colors"
              title="Share Bill"
            >
              {copied ? <Check size={16} className="text-emerald-600" /> : <Share2 size={16} />}
            </button>
          </div>

          <button
            onClick={onNewBill}
            className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-md transition-all flex items-center space-x-1.5"
          >
            <Plus size={15} />
            <span>New Bill (F1)</span>
          </button>
        </div>
      </div>
    </div>
  );
}
