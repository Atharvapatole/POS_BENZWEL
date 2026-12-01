'use client';

// =====================================================================
// BENZWELL POS - Permanent Counter Customer Display (/customer-screen)
// Always stays open on the counter tablet/phone/monitor.
// Automatically receives live cart, SCAN & PAY UPI QR, PAYMENT SUCCESSFUL,
// complete final invoice, and SCAN TO DOWNLOAD YOUR BILL QR without reload.
// =====================================================================

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import QRCode from 'qrcode';
import confetti from 'canvas-confetti';
import {
  CheckCircle2,
  Clock,
  QrCode,
  RefreshCw,
  ShoppingBag,
  Store,
  Wifi,
  WifiOff,
  XCircle,
  Sparkles,
} from 'lucide-react';
import { BillingSessionEventType, PermanentDisplayState } from '@/types';
import { useDisplayRealtime } from '@/lib/realtime/useDisplayRealtime';
import { formatCurrency, formatDateTime } from '@/lib/utils/format';

function PermanentCustomerDisplayContent() {
  const searchParams = useSearchParams();
  const storeSlug = searchParams.get('store')?.trim() || 'benzwell-main';

  const [display, setDisplay] = useState<PermanentDisplayState | null>(null);
  const [paymentQrDataUrl, setPaymentQrDataUrl] = useState<string>('');
  const [invoiceQrDataUrl, setInvoiceQrDataUrl] = useState<string>('');
  const [celebratedInvoice, setCelebratedInvoice] = useState<string | null>(null);
  const [autoResetCountdown, setAutoResetCountdown] = useState<number | null>(null);

  const handleDisplayUpdate = useCallback(
    (
      nextDisplay: PermanentDisplayState,
      eventType?: BillingSessionEventType | 'INITIAL_STATE'
    ) => {
      setDisplay(nextDisplay);
      if (eventType === 'DISPLAY_RESET' || nextDisplay.mode === 'WAITING') {
        setPaymentQrDataUrl('');
        setInvoiceQrDataUrl('');
        setAutoResetCountdown(null);
      }
    },
    []
  );

  const { isConnected, isOnline } = useDisplayRealtime({
    storeSlug,
    enabled: true,
    onUpdate: handleDisplayUpdate,
  });

  const session = display?.session || null;
  const mode = display?.mode || 'WAITING';
  const shop = display?.shop;

  // Generate Dynamic UPI Payment QR whenever payment_upi_uri / version changes
  useEffect(() => {
    let active = true;
    if (mode !== 'PAYMENT_PENDING' || !session?.payment_upi_uri) {
      setPaymentQrDataUrl('');
      return;
    }

    QRCode.toDataURL(session.payment_upi_uri, {
      width: 360,
      margin: 2,
      color: { dark: '#0B132B', light: '#FFFFFF' },
      errorCorrectionLevel: 'M',
    })
      .then((url) => {
        if (active) setPaymentQrDataUrl(url);
      })
      .catch(() => {
        if (active) setPaymentQrDataUrl('');
      });

    return () => {
      active = false;
    };
  }, [mode, session?.payment_upi_uri, session?.payment_qr_version, session?.grand_total]);

  // Generate SECOND QR Code (SCAN TO DOWNLOAD YOUR BILL) when payment is confirmed
  useEffect(() => {
    let active = true;
    if (
      mode !== 'PAID_SUCCESS' ||
      !session?.invoice_download_token ||
      typeof window === 'undefined'
    ) {
      setInvoiceQrDataUrl('');
      return;
    }

    const downloadUrl = `${window.location.origin}/invoice-download/${session.invoice_download_token}`;
    QRCode.toDataURL(downloadUrl, {
      width: 320,
      margin: 2,
      color: { dark: '#0B132B', light: '#FFFFFF' },
      errorCorrectionLevel: 'M',
    })
      .then((url) => {
        if (active) setInvoiceQrDataUrl(url);
      })
      .catch(() => {
        if (active) setInvoiceQrDataUrl('');
      });

    if (celebratedInvoice !== session.invoice_number) {
      setCelebratedInvoice(session.invoice_number);
      try {
        confetti({
          particleCount: 95,
          spread: 70,
          origin: { y: 0.5 },
          colors: ['#10B981', '#2563EB', '#34D399'],
        });
      } catch {
        // Ignore confetti failures
      }
    }

    return () => {
      active = false;
    };
  }, [mode, session?.invoice_download_token, session?.invoice_number, celebratedInvoice]);

  // Configurable safe auto-reset countdown on PAID_SUCCESS or CANCELLED
  useEffect(() => {
    if (mode !== 'PAID_SUCCESS' && mode !== 'CANCELLED') {
      setAutoResetCountdown(null);
      return;
    }

    const initialSeconds =
      mode === 'CANCELLED' ? 8 : display?.auto_reset_seconds || 120;
    setAutoResetCountdown(initialSeconds);

    const interval = setInterval(() => {
      setAutoResetCountdown((prev) => {
        if (prev === null) return null;
        if (prev <= 1) {
          clearInterval(interval);
          fetch('/api/display/new-bill', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              store_slug: storeSlug,
              reason: 'auto_timeout',
            }),
          }).catch(() => {});
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [mode, session?.invoice_number, display?.auto_reset_seconds, storeSlug]);

  // Connection badge component
  const ConnectionBadge = () => (
    <div
      className={`inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-bold border transition-colors ${
        !isOnline
          ? 'bg-rose-500/20 text-rose-200 border-rose-400/40'
          : isConnected
          ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40'
          : 'bg-amber-500/20 text-amber-200 border-amber-400/40'
      }`}
    >
      {isOnline && isConnected ? <Wifi size={13} /> : <WifiOff size={13} />}
      <span>
        {!isOnline ? 'Offline — Reconnecting' : isConnected ? 'Live Display' : 'Connecting...'}
      </span>
    </div>
  );

  // ------------------------------------------------------------------
  // DISCONNECTED / OFFLINE SAFETY BANNER
  // Never display misleading payment-success or checkout states offline
  // ------------------------------------------------------------------
  const OfflineWarningOverlay = !isOnline ? (
    <div className="bg-rose-600 text-white px-4 py-2.5 text-center text-xs sm:text-sm font-bold flex items-center justify-center space-x-2">
      <WifiOff size={16} />
      <span>
        Internet connection lost. Waiting to reconnect to billing counter...
      </span>
    </div>
  ) : null;

  // ------------------------------------------------------------------
  // 1. WAITING / WELCOME SCREEN
  // ------------------------------------------------------------------
  if (!display || mode === 'WAITING') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-benzwell-950 via-benzwell-900 to-slate-900 text-white flex flex-col">
        {OfflineWarningOverlay}

        {/* Minimal Top Bar */}
        <header className="px-6 py-4 flex items-center justify-between border-b border-white/10">
          <div className="flex items-center space-x-3">
            <div className="h-10 w-10 rounded-xl bg-blue-600 flex items-center justify-center font-black text-xl text-white shadow-lg shadow-blue-600/30">
              B
            </div>
            <div>
              <span className="font-black text-lg tracking-tight">
                BENZWELL <span className="text-blue-400">POS</span>
              </span>
              {shop?.business_name && (
                <p className="text-xs text-slate-300">{shop.business_name}</p>
              )}
            </div>
          </div>

          <ConnectionBadge />
        </header>

        {/* Welcome Centerpiece */}
        <main className="flex-1 flex flex-col items-center justify-center p-6 text-center">
          <div className="max-w-xl w-full bg-white/5 backdrop-blur-md border border-white/10 rounded-3xl p-8 sm:p-12 shadow-2xl space-y-6">
            <div className="relative mx-auto h-24 w-24 flex items-center justify-center">
              <div className="absolute inset-0 rounded-full bg-blue-500/20 animate-ping" />
              <div className="relative h-20 w-20 rounded-2xl bg-blue-600 flex items-center justify-center shadow-xl shadow-blue-600/40">
                <ShoppingBag size={38} className="text-white" />
              </div>
            </div>

            <div className="space-y-3">
              <p className="text-xs sm:text-sm font-bold uppercase tracking-[0.25em] text-blue-300">
                {shop?.business_name || 'BENZWELL SUPERMARKET'}
              </p>
              <h1 className="text-4xl sm:text-5xl font-black tracking-tight text-white">
                WELCOME!
              </h1>
              <p className="text-base sm:text-lg text-slate-300 font-medium leading-relaxed max-w-md mx-auto">
                Your bill will appear here when our cashier scans your products.
              </p>
            </div>

            {/* Promotional & Loyalty Highlights on Idle Counter Screen */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left pt-2">
              <div className="p-3.5 rounded-2xl bg-white/10 border border-white/15">
                <span className="text-[10px] uppercase tracking-wider font-bold text-amber-300 block">
                  Member Rewards
                </span>
                <p className="text-xs text-white font-semibold mt-0.5">
                  Share your mobile number to earn BENZWELL Loyalty Points on every purchase.
                </p>
              </div>
              <div className="p-3.5 rounded-2xl bg-white/10 border border-white/15">
                <span className="text-[10px] uppercase tracking-wider font-bold text-emerald-300 block">
                  Instant Digital Bill
                </span>
                <p className="text-xs text-white font-semibold mt-0.5">
                  Scan &amp; pay with any UPI app, then download your GST PDF invoice directly via QR.
                </p>
              </div>
            </div>

            <div className="pt-1 flex items-center justify-center space-x-2 text-xs text-slate-400">
              <Sparkles size={14} className="text-blue-400" />
              <span>BENZWELL POS • High-Speed Smart Retail</span>
            </div>
          </div>
        </main>
      </div>
    );
  }

  // ------------------------------------------------------------------
  // 2. CANCELLED SCREEN
  // ------------------------------------------------------------------
  if (mode === 'CANCELLED') {
    return (
      <div className="min-h-screen bg-slate-100 flex flex-col">
        {OfflineWarningOverlay}
        <header className="bg-benzwell-900 text-white px-6 py-4 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="h-10 w-10 rounded-xl bg-blue-600 flex items-center justify-center font-black text-xl">
              B
            </div>
            <span className="font-black text-lg">
              BENZWELL <span className="text-blue-400">POS</span>
            </span>
          </div>
          <ConnectionBadge />
        </header>

        <main className="flex-1 flex items-center justify-center p-6">
          <div className="bg-white rounded-3xl shadow-xl border-2 border-rose-200 p-8 sm:p-10 max-w-md w-full text-center space-y-4">
            <div className="mx-auto h-20 w-20 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center">
              <XCircle size={44} />
            </div>
            <h1 className="text-2xl font-black text-rose-700">Bill Cancelled</h1>
            <p className="text-sm text-slate-600">
              This bill was cancelled at the billing counter.
            </p>
            {autoResetCountdown !== null && (
              <p className="text-xs text-slate-400">
                Returning to welcome screen in {autoResetCountdown}s...
              </p>
            )}
          </div>
        </main>
      </div>
    );
  }

  if (!session) return null;

  const finalizedInvoice = session.finalized_invoice;

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 flex flex-col">
      {OfflineWarningOverlay}

      {/* HEADER */}
      <header className="bg-benzwell-900 text-white px-4 sm:px-8 py-4 shadow-md sticky top-0 z-30">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center space-x-3">
            <div className="h-11 w-11 rounded-xl bg-blue-600 flex items-center justify-center font-black text-xl text-white shadow-md shadow-blue-600/30 shrink-0">
              B
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="font-black text-base sm:text-xl tracking-tight">
                  BENZWELL<span className="text-blue-400">POS</span>
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-300 flex items-center space-x-1.5">
                <Store size={13} className="text-blue-400" />
                <span>{shop?.business_name || 'BENZWELL SUPERMARKET'}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-3">
            {session.invoice_number && (
              <span className="hidden sm:inline-block font-mono text-xs bg-white/10 text-blue-200 px-3 py-1 rounded-lg font-bold">
                Bill #{session.invoice_number}
              </span>
            )}
            <ConnectionBadge />
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto p-4 sm:p-6 space-y-6">
        {/* ------------------------------------------------------------ */}
        {/* 3. PAYMENT SUCCESSFUL + COMPLETE FINAL INVOICE + SECOND QR    */}
        {/* ------------------------------------------------------------ */}
        {mode === 'PAID_SUCCESS' && isOnline && (
          <div className="space-y-6 animate-in fade-in zoom-in-95 duration-300">
            {/* Success Banner */}
            <div className="bg-white rounded-3xl shadow-lg border-2 border-emerald-300 p-6 sm:p-8 text-center space-y-3">
              <div className="mx-auto h-20 w-20 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center animate-bounce shadow-inner">
                <CheckCircle2 size={48} />
              </div>
              <h1 className="text-3xl sm:text-4xl font-black text-emerald-700 tracking-tight">
                PAYMENT SUCCESSFUL!
              </h1>
              <p className="text-base sm:text-lg text-slate-700 font-semibold">
                Thank you for shopping with us.
              </p>
              {autoResetCountdown !== null && (
                <p className="text-xs text-slate-400 pt-1">
                  Display resets automatically in {autoResetCountdown}s (or when cashier starts New Bill)
                </p>
              )}
            </div>

            {/* Complete Final Invoice + Second QR side-by-side on large screens */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Complete Final Invoice Card (8 cols) */}
              <div className="lg:col-span-8 bg-white rounded-3xl shadow-md border border-slate-200 overflow-hidden">
                <div className="bg-slate-900 text-white px-6 py-4 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center space-x-3">
                    <div className="h-9 w-9 rounded-lg bg-blue-600 flex items-center justify-center font-black text-base">
                      B
                    </div>
                    <div>
                      <h2 className="font-extrabold text-base">
                        {shop?.business_name || 'BENZWELL SUPERMARKET'}
                      </h2>
                      <p className="text-[11px] text-slate-300">
                        {shop?.address}, {shop?.city}, {shop?.state}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] uppercase tracking-widest text-blue-300 font-bold block">
                      Tax Invoice
                    </span>
                    <span className="font-mono font-black text-base">
                      #{finalizedInvoice?.invoice_number || session.invoice_number}
                    </span>
                  </div>
                </div>

                {/* Shop Contact, GSTIN, Invoice Meta */}
                <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="space-y-0.5 text-slate-600">
                    <p>
                      Phone: <strong className="text-slate-900">{shop?.phone}</strong>
                    </p>
                    {shop?.email && <p>Email: {shop.email}</p>}
                    {shop?.gstin && (
                      <p className="font-mono font-semibold text-slate-800">
                        GSTIN: {shop.gstin}
                      </p>
                    )}
                  </div>
                  <div className="sm:text-right space-y-0.5 text-slate-600">
                    <p>
                      Date:{' '}
                      <strong className="text-slate-900">
                        {formatDateTime(
                          finalizedInvoice?.invoice_date ||
                            session.payment_verified_at ||
                            session.updated_at
                        )}
                      </strong>
                    </p>
                    <p>
                      Payment Method:{' '}
                      <strong className="uppercase text-slate-900">
                        {finalizedInvoice?.payment_method || session.payment_method || 'UPI'}
                      </strong>
                    </p>
                    <p>
                      Payment Status:{' '}
                      <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-emerald-100 text-emerald-800">
                        PAID
                      </span>
                    </p>
                  </div>
                </div>

                {/* Items Table */}
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs sm:text-sm">
                    <thead className="bg-slate-100 text-slate-600 uppercase text-[11px] tracking-wider border-b border-slate-200">
                      <tr>
                        <th className="py-3 px-4">Product</th>
                        <th className="py-3 px-3 text-center">Qty</th>
                        <th className="py-3 px-3 text-right">Unit Price</th>
                        <th className="py-3 px-3 text-right">GST</th>
                        <th className="py-3 px-4 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(finalizedInvoice?.items || session.items).map((item, idx) => (
                        <tr key={idx}>
                          <td className="py-3 px-4">
                            <p className="font-bold text-slate-900">{item.product_name}</p>
                            {item.discount_amount > 0 && (
                              <p className="text-[11px] text-emerald-600">
                                Discount: -{formatCurrency(item.discount_amount)}
                              </p>
                            )}
                          </td>
                          <td className="py-3 px-3 text-center font-semibold">{item.quantity}</td>
                          <td className="py-3 px-3 text-right font-mono">
                            {formatCurrency(item.unit_price)}
                          </td>
                          <td className="py-3 px-3 text-right font-mono text-slate-500 text-xs">
                            {item.gst_rate}%
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-bold text-slate-900">
                            {formatCurrency(item.total_amount)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Totals Footer */}
                <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 space-y-1.5 text-xs sm:text-sm">
                  <div className="flex justify-between text-slate-600">
                    <span>Subtotal</span>
                    <span className="font-mono">{formatCurrency(session.subtotal)}</span>
                  </div>
                  {session.discount_amount > 0 && (
                    <div className="flex justify-between text-emerald-700">
                      <span>Discount</span>
                      <span className="font-mono">-{formatCurrency(session.discount_amount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-slate-600">
                    <span>GST (CGST + SGST)</span>
                    <span className="font-mono">{formatCurrency(session.total_tax)}</span>
                  </div>
                  <div className="pt-2 border-t border-slate-300 flex justify-between items-center text-lg sm:text-xl font-black text-benzwell-900">
                    <span>Grand Total</span>
                    <span className="font-mono text-emerald-700">
                      {formatCurrency(session.grand_total)}
                    </span>
                  </div>
                </div>
              </div>

              {/* SECOND QR CODE — SCAN TO DOWNLOAD YOUR BILL (4 cols) */}
              <div className="lg:col-span-4 bg-white rounded-3xl shadow-lg border-2 border-blue-300 p-6 text-center space-y-4">
                <div className="inline-flex items-center space-x-1.5 bg-blue-50 text-blue-700 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider">
                  <QrCode size={14} />
                  <span>Digital Invoice</span>
                </div>

                <h3 className="text-xl font-black text-slate-900 tracking-tight">
                  SCAN TO DOWNLOAD YOUR BILL
                </h3>

                <div className="flex justify-center">
                  <div className="p-4 bg-white rounded-2xl border-2 border-benzwell-900 shadow-md inline-block">
                    {invoiceQrDataUrl ? (
                      <img
                        src={invoiceQrDataUrl}
                        alt="Scan to Download Your Bill QR"
                        className="w-52 h-52 sm:w-56 sm:h-56 object-contain"
                      />
                    ) : (
                      <div className="w-52 h-52 flex items-center justify-center">
                        <RefreshCw className="animate-spin text-blue-600" size={28} />
                      </div>
                    )}
                  </div>
                </div>

                <p className="text-xs sm:text-sm text-slate-600 font-medium leading-relaxed">
                  Open your mobile camera, scan this QR code and download your invoice.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* ------------------------------------------------------------ */}
        {/* 4. UPI PAYMENT SCREEN (SCAN & PAY)                            */}
        {/* ------------------------------------------------------------ */}
        {mode === 'PAYMENT_PENDING' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start animate-in fade-in duration-200">
            {/* Left/Main: SCAN & PAY UPI QR Card (7 cols) */}
            <div className="lg:col-span-7 bg-white rounded-3xl shadow-xl border-2 border-blue-300 overflow-hidden">
              <div className="bg-benzwell-900 text-white px-6 py-4 flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold uppercase tracking-widest text-blue-300 block">
                    UPI Checkout
                  </span>
                  <h1 className="text-2xl font-black tracking-tight">SCAN &amp; PAY</h1>
                </div>
                <div className="text-right">
                  <span className="text-xs text-slate-300 block">Payable Amount</span>
                  <span className="text-3xl font-black font-mono text-white">
                    {formatCurrency(session.grand_total)}
                  </span>
                </div>
              </div>

              <div className="p-6 sm:p-8 text-center space-y-5">
                <p className="text-sm font-bold text-slate-700">
                  {shop?.business_name || 'BENZWELL SUPERMARKET'}
                </p>

                <div className="inline-block p-4 bg-white rounded-2xl border-2 border-slate-900 shadow-lg">
                  {paymentQrDataUrl ? (
                    <img
                      src={paymentQrDataUrl}
                      alt="Dynamic UPI Payment QR"
                      className="w-64 h-64 sm:w-72 sm:h-72 object-contain"
                    />
                  ) : (
                    <div className="w-64 h-64 flex items-center justify-center">
                      <RefreshCw className="animate-spin text-blue-600" size={34} />
                    </div>
                  )}
                </div>

                <div className="space-y-1">
                  <p className="text-xs sm:text-sm text-slate-600">
                    Merchant UPI ID:{' '}
                    <span className="font-mono font-extrabold text-slate-900">
                      {session.upi_vpa}
                    </span>
                  </p>
                  <p className="text-[11px] font-mono text-slate-400">
                    Ref: {session.invoice_number} (QR #{session.payment_qr_version})
                  </p>
                </div>

                <div className="p-4 bg-blue-50 border border-blue-200 rounded-2xl space-y-1.5 max-w-md mx-auto">
                  <p className="text-sm font-bold text-blue-950">
                    Scan the QR code using any UPI application to complete your payment.
                  </p>
                  <p className="text-xs font-semibold text-blue-700 flex items-center justify-center space-x-1.5">
                    <Clock size={14} className="animate-pulse text-amber-600" />
                    <span>Please wait while our cashier confirms your payment.</span>
                  </p>
                </div>
              </div>
            </div>

            {/* Right: Frozen Bill Summary (5 cols) */}
            <div className="lg:col-span-5 bg-white rounded-3xl shadow-sm border border-slate-200 p-6 space-y-4">
              <h3 className="font-bold text-slate-900 text-sm uppercase tracking-wider border-b border-slate-100 pb-2">
                Bill Summary ({session.items.reduce((s, i) => s + i.quantity, 0)} items)
              </h3>
              <div className="space-y-2 max-h-60 overflow-y-auto pr-1 text-xs sm:text-sm">
                {session.items.map((item) => (
                  <div key={item.product_id} className="flex justify-between items-center">
                    <span className="text-slate-700 truncate pr-2">
                      {item.product_name} × {item.quantity}
                    </span>
                    <span className="font-mono font-bold text-slate-900 shrink-0">
                      {formatCurrency(item.total_amount)}
                    </span>
                  </div>
                ))}
              </div>
              <div className="pt-3 border-t border-slate-200 space-y-1.5 text-xs sm:text-sm">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal</span>
                  <span className="font-mono">{formatCurrency(session.subtotal)}</span>
                </div>
                {session.discount_amount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Discount</span>
                    <span className="font-mono">-{formatCurrency(session.discount_amount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-slate-600">
                  <span>GST</span>
                  <span className="font-mono">{formatCurrency(session.total_tax)}</span>
                </div>
                <div className="bg-benzwell-900 text-white rounded-2xl p-4 flex justify-between items-center mt-2">
                  <span className="text-xs uppercase font-bold tracking-wider text-blue-300">
                    GRAND TOTAL
                  </span>
                  <span className="text-2xl font-black font-mono">
                    {formatCurrency(session.grand_total)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ------------------------------------------------------------ */}
        {/* 5. LIVE CUSTOMER BILL DISPLAY (READ-ONLY)                     */}
        {/* ------------------------------------------------------------ */}
        {mode === 'BILLING' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left: PRODUCT | QTY | PRICE | TOTAL Table (8 cols) */}
            <div className="lg:col-span-8 bg-white rounded-3xl shadow-md border border-slate-200 overflow-hidden">
              <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center space-x-2.5">
                  <ShoppingBag size={20} className="text-blue-600" />
                  <div>
                    <h1 className="font-extrabold text-slate-900 text-lg">
                      {session.customer_name && session.customer_name !== 'Walk-in Customer'
                        ? `Welcome, ${session.customer_name}!`
                        : 'Your Live Bill'}
                    </h1>
                    {session.customer_name && session.customer_name !== 'Walk-in Customer' && (
                      <p className="text-[11px] text-slate-500">Live itemized counter display</p>
                    )}
                  </div>
                </div>
                <span className="text-xs font-bold bg-blue-100 text-blue-700 px-3 py-1 rounded-full">
                  {session.items.reduce((s, i) => s + i.quantity, 0)} Items
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="bg-slate-100 text-slate-600 uppercase text-xs font-bold tracking-wider border-b border-slate-200">
                    <tr>
                      <th className="py-3.5 px-5">PRODUCT</th>
                      <th className="py-3.5 px-3 text-center">QTY</th>
                      <th className="py-3.5 px-3 text-right">PRICE</th>
                      <th className="py-3.5 px-5 text-right">TOTAL</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm sm:text-base">
                    {session.items.map((item, idx) => (
                      <tr
                        key={item.product_id}
                        className={`transition-all duration-300 ${
                          idx === 0 ? 'bg-blue-50/40' : 'hover:bg-blue-50/30'
                        }`}
                      >
                        <td className="py-4 px-5">
                          <div className="flex items-center space-x-3">
                            {item.image_url && (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={item.image_url}
                                alt={item.product_name}
                                className="h-10 w-10 rounded-lg object-cover border border-slate-200 shrink-0"
                              />
                            )}
                            <div>
                              <p className="font-bold text-slate-900">{item.product_name}</p>
                              <div className="flex items-center space-x-2 text-xs text-slate-400 mt-0.5">
                                {item.gst_rate > 0 && <span>GST {item.gst_rate}%</span>}
                                {item.mrp && item.mrp > item.unit_price && (
                                  <span className="text-emerald-600 font-semibold">
                                    MRP ₹{item.mrp.toFixed(0)} • Save ₹{((item.mrp - item.unit_price) * item.quantity).toFixed(2)}
                                  </span>
                                )}
                                {item.discount_amount > 0 && (
                                  <span className="text-emerald-600 font-semibold">
                                    Discount -{formatCurrency(item.discount_amount)}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-4 px-3 text-center font-extrabold text-slate-800">
                          {item.quantity}
                        </td>
                        <td className="py-4 px-3 text-right font-mono text-slate-600">
                          {formatCurrency(item.unit_price)}
                        </td>
                        <td className="py-4 px-5 text-right font-mono font-extrabold text-slate-900">
                          {formatCurrency(item.total_amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Right: Billing Summary & GRAND TOTAL (4 cols) */}
            <div className="lg:col-span-4 bg-white rounded-3xl shadow-md border border-slate-200 p-6 space-y-4">
              <h2 className="font-extrabold text-slate-900 text-sm uppercase tracking-wider border-b border-slate-100 pb-2">
                Bill Summary
              </h2>

              <div className="space-y-2.5 text-sm">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {formatCurrency(session.subtotal)}
                  </span>
                </div>
                <div className="flex justify-between text-emerald-700">
                  <span>Discount</span>
                  <span className="font-mono font-semibold">
                    {session.discount_amount > 0
                      ? `-${formatCurrency(session.discount_amount)}`
                      : formatCurrency(0)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>GST</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {formatCurrency(session.total_tax)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Other Charges</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {formatCurrency(session.additional_charges || 0)}
                  </span>
                </div>
              </div>

              <div className="bg-benzwell-900 text-white rounded-2xl p-5 shadow-lg space-y-1">
                <span className="text-xs font-bold uppercase tracking-widest text-blue-300 block">
                  GRAND TOTAL
                </span>
                <p className="text-4xl sm:text-5xl font-black tracking-tight font-mono">
                  {formatCurrency(session.grand_total)}
                </p>
              </div>

              {(() => {
                const mrpSavings = session.items.reduce(
                  (sum, it) =>
                    sum + Math.max(0, (it.mrp || it.unit_price) - it.unit_price) * it.quantity,
                  0
                );
                const totalSaved = Math.round((mrpSavings + (session.discount_amount || 0)) * 100) / 100;
                return totalSaved > 0 ? (
                  <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-center text-xs font-extrabold text-emerald-800">
                    Total Savings on this Bill: {formatCurrency(totalSaved)}!
                  </div>
                ) : null;
              })()}

              <div className="p-3 bg-blue-50 border border-blue-100 rounded-xl text-center text-xs font-semibold text-blue-800">
                Cashier is scanning your items. Payment QR will appear shortly.
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default function CustomerScreenPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-benzwell-900 text-white flex items-center justify-center p-6">
          <p className="font-bold text-lg">Loading BENZWELL Customer Display...</p>
        </div>
      }
    >
      <PermanentCustomerDisplayContent />
    </Suspense>
  );
}
