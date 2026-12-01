'use client';

// =====================================================================
// BENZWELL POS - Customer Live Screen (/customer-screen)
// Responsive Mobile, Tablet & Secondary Counter Display
// Live Cart -> Proceed to Checkout -> Dynamic UPI QR -> Payment Confirmed -> Invoice QR
// =====================================================================

import React, { Suspense, useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'next/navigation';
import QRCode from 'qrcode';
import confetti from 'canvas-confetti';
import {
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  FileText,
  Package,
  QrCode,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Store,
  Wifi,
  WifiOff,
  XCircle,
  AlertTriangle,
  ArrowRight,
  Lock,
} from 'lucide-react';
import { PublicBillingSessionView, BillingSessionEventType } from '@/types';
import { useSessionRealtime } from '@/lib/realtime/useSessionRealtime';
import { formatCurrency, formatDateTime } from '@/lib/utils/format';

function getOrCreateCustomerClientId(): string {
  if (typeof window === 'undefined') return 'ssr-client';
  const key = 'BENZWELL_CUSTOMER_CLIENT_ID';
  let id = localStorage.getItem(key);
  if (!id) {
    id = `cust_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(key, id);
  }
  return id;
}

function CustomerScreenContent() {
  const searchParams = useSearchParams();
  const sessionToken = searchParams.get('session')?.trim() || null;

  const [session, setSession] = useState<PublicBillingSessionView | null>(null);
  const [loading, setLoading] = useState<boolean>(Boolean(sessionToken));
  const [errorState, setErrorState] = useState<{
    message: string;
    code?: string;
  } | null>(null);

  const [isRequestingCheckout, setIsRequestingCheckout] = useState(false);
  const [noticeBanner, setNoticeBanner] = useState<string | null>(null);

  // Payment UPI QR image
  const [paymentQrDataUrl, setPaymentQrDataUrl] = useState<string>('');
  // Second QR Code: Invoice Download QR image
  const [invoiceQrDataUrl, setInvoiceQrDataUrl] = useState<string>('');
  const [invoiceUrl, setInvoiceUrl] = useState<string>('');
  const [celebratedInvoice, setCelebratedInvoice] = useState<string | null>(null);

  // Handle real-time session updates
  const handleSessionUpdate = useCallback(
    (updated: PublicBillingSessionView, eventType?: BillingSessionEventType | 'INITIAL_STATE') => {
      setSession(updated);
      setLoading(false);
      setErrorState(null);

      if (eventType === 'PAYMENT_QR_INVALIDATED') {
        setNoticeBanner('Cashier updated the bill. Please review your updated items and total.');
        setTimeout(() => setNoticeBanner(null), 5000);
      } else if (eventType === 'CHECKOUT_REJECTED') {
        setNoticeBanner('Cashier returned the bill for adjustment. Please wait a moment.');
        setTimeout(() => setNoticeBanner(null), 5000);
      }
    },
    []
  );

  const handleRealtimeError = useCallback(
    (err: { message: string; code?: string }) => {
      setLoading(false);
      setErrorState(err);
    },
    []
  );

  // Pair customer device on mount / token change
  useEffect(() => {
    if (!sessionToken) {
      setLoading(false);
      setSession(null);
      setErrorState(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setErrorState(null);

    const clientId = getOrCreateCustomerClientId();
    localStorage.setItem('BENZWELL_LAST_CUSTOMER_SESSION', sessionToken);

    fetch(`/api/sessions/${encodeURIComponent(sessionToken)}/connect`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ clientId }),
    })
      .then(async (res) => {
        const json = await res.json();
        if (cancelled) return;
        if (!res.ok) {
          setErrorState({
            message: json.error || 'Unable to connect to billing counter.',
            code: json.code,
          });
          setLoading(false);
          return;
        }
        setSession(json.session);
        setLoading(false);
      })
      .catch(() => {
        if (!cancelled) {
          setErrorState({
            message: 'Network error connecting to BENZWELL POS counter.',
            code: 'NETWORK_ERROR',
          });
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [sessionToken]);

  // Real-time stream subscription
  const { isConnected, isOnline, refresh } = useSessionRealtime({
    sessionToken,
    enabled: Boolean(sessionToken && !errorState),
    onUpdate: handleSessionUpdate,
    onError: handleRealtimeError,
  });

  // Generate Dynamic UPI QR whenever payment_upi_uri changes
  useEffect(() => {
    let active = true;
    if (!session?.payment_upi_uri) {
      setPaymentQrDataUrl('');
      return;
    }

    QRCode.toDataURL(session.payment_upi_uri, {
      width: 340,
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
  }, [session?.payment_upi_uri, session?.payment_qr_version, session?.grand_total]);

  // Generate SECOND QR Code (Invoice Download QR) when payment confirmed
  useEffect(() => {
    let active = true;
    if (!session?.invoice_download_token || typeof window === 'undefined') {
      setInvoiceQrDataUrl('');
      setInvoiceUrl('');
      return;
    }

    const downloadLink = `${window.location.origin}/invoice-download/${session.invoice_download_token}`;
    setInvoiceUrl(downloadLink);

    QRCode.toDataURL(downloadLink, {
      width: 300,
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
          particleCount: 90,
          spread: 70,
          origin: { y: 0.55 },
          colors: ['#10B981', '#2563EB', '#34D399'],
        });
      } catch {
        // Ignore confetti errors
      }
    }

    return () => {
      active = false;
    };
  }, [session?.invoice_download_token, session?.invoice_number, celebratedInvoice]);

  // Customer clicks PROCEED TO CHECKOUT
  const handleProceedToCheckout = async () => {
    if (!sessionToken || !session) return;
    setIsRequestingCheckout(true);
    try {
      const clientId = getOrCreateCustomerClientId();
      const res = await fetch(
        `/api/sessions/${encodeURIComponent(sessionToken)}/checkout-request`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ clientId }),
        }
      );
      const json = await res.json();
      if (!res.ok) {
        setNoticeBanner(json.error || 'Could not request checkout.');
      } else if (json.session) {
        setSession(json.session);
      }
    } catch {
      setNoticeBanner('Connection interrupted. Please try again.');
    } finally {
      setIsRequestingCheckout(false);
    }
  };

  // ------------------------------------------------------------------
  // RENDER 1: NO SESSION IN URL -> CLEAN WAITING SCREEN
  // ------------------------------------------------------------------
  if (!sessionToken) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-benzwell-900 via-benzwell-900 to-slate-900 text-white flex flex-col items-center justify-center p-6">
        <div className="max-w-md w-full bg-white text-slate-900 rounded-3xl shadow-2xl p-8 text-center space-y-6 border border-slate-200">
          <div className="mx-auto h-16 w-16 rounded-2xl bg-blue-600 flex items-center justify-center font-black text-3xl text-white shadow-lg shadow-blue-600/30">
            B
          </div>

          <div>
            <h1 className="text-2xl font-black tracking-tight text-slate-900">
              BENZWELL <span className="text-blue-600">POS</span>
            </h1>
            <p className="text-xs uppercase tracking-widest text-slate-400 font-semibold mt-1">
              Customer Live Display
            </p>
          </div>

          <div className="p-6 bg-slate-50 rounded-2xl border border-dashed border-slate-300 space-y-3">
            <QrCode size={48} className="mx-auto text-blue-600" />
            <p className="text-sm font-semibold text-slate-800 leading-relaxed">
              Welcome! Please scan the QR code displayed at the billing counter to connect.
            </p>
          </div>

          <div className="flex items-center justify-center space-x-2 text-xs text-slate-400">
            <ShieldCheck size={14} className="text-emerald-500" />
            <span>Secure Live Billing Session</span>
          </div>
        </div>
      </div>
    );
  }

  // ------------------------------------------------------------------
  // RENDER 2: LOADING
  // ------------------------------------------------------------------
  if (loading && !session) {
    return (
      <div className="min-h-screen bg-slate-100 flex flex-col items-center justify-center p-6">
        <div className="bg-white rounded-2xl shadow-lg p-8 max-w-sm w-full text-center space-y-4 border border-slate-200">
          <RefreshCw size={36} className="mx-auto text-blue-600 animate-spin" />
          <h2 className="font-bold text-slate-900 text-lg">Connecting to Counter...</h2>
          <p className="text-xs text-slate-500">Syncing your live BENZWELL POS bill</p>
        </div>
      </div>
    );
  }

  // ------------------------------------------------------------------
  // RENDER 3: ERROR / EXPIRED / CANCELLED / OCCUPIED
  // ------------------------------------------------------------------
  if (errorState || session?.status === 'EXPIRED' || session?.status === 'CANCELLED') {
    const isCancelled =
      errorState?.code === 'BILL_CANCELLED' || session?.status === 'CANCELLED';
    const isExpired =
      errorState?.code === 'SESSION_EXPIRED' || session?.status === 'EXPIRED';
    const isOccupied = errorState?.code === 'SESSION_OCCUPIED';

    return (
      <div className="min-h-screen bg-slate-100 flex flex-col items-center justify-center p-6">
        <div className="bg-white rounded-3xl shadow-xl p-8 max-w-md w-full text-center space-y-5 border border-slate-200">
          <div
            className={`mx-auto h-16 w-16 rounded-full flex items-center justify-center ${
              isCancelled
                ? 'bg-rose-50 text-rose-600'
                : isOccupied
                ? 'bg-amber-50 text-amber-600'
                : 'bg-slate-100 text-slate-600'
            }`}
          >
            {isCancelled ? (
              <XCircle size={36} />
            ) : isOccupied ? (
              <Lock size={32} />
            ) : (
              <AlertTriangle size={34} />
            )}
          </div>

          <div>
            <h2 className="text-xl font-extrabold text-slate-900">
              {isCancelled
                ? 'Bill Cancelled'
                : isExpired
                ? 'Session QR Expired'
                : isOccupied
                ? 'Session Already Connected'
                : 'Session Unavailable'}
            </h2>
            <p className="text-sm text-slate-600 mt-2 leading-relaxed">
              {errorState?.message ||
                (isCancelled
                  ? 'This bill was cancelled by the cashier.'
                  : 'This billing session QR code is no longer active. Please scan a new QR code at the billing counter.')}
            </p>
          </div>

          <button
            onClick={() => window.location.reload()}
            className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-sm transition-colors inline-flex items-center space-x-2"
          >
            <RefreshCw size={14} />
            <span>Retry Connection</span>
          </button>
        </div>
      </div>
    );
  }

  if (!session) return null;

  const isPaymentSuccess =
    session.status === 'PAID' ||
    session.status === 'INVOICE_READY' ||
    session.status === 'COMPLETED';
  const isPaymentScreen =
    session.status === 'CHECKOUT_APPROVED' || session.status === 'PAYMENT_PENDING';
  const isCheckoutRequested = session.status === 'CHECKOUT_REQUESTED';

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 flex flex-col">
      {/* HEADER */}
      <header className="bg-benzwell-900 text-white px-4 sm:px-6 py-3.5 shadow-md sticky top-0 z-30">
        <div className="max-w-3xl mx-auto flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="h-10 w-10 rounded-xl bg-blue-600 flex items-center justify-center font-black text-lg text-white shadow-md shadow-blue-500/30 shrink-0">
              B
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="font-extrabold text-sm sm:text-base tracking-tight">
                  BENZWELL<span className="text-blue-400">POS</span>
                </span>
                <span className="text-[10px] font-mono bg-slate-800 text-slate-300 px-2 py-0.5 rounded">
                  {session.session_code}
                </span>
              </div>
              <p className="text-xs text-slate-300 flex items-center space-x-1">
                <Store size={11} className="text-blue-400" />
                <span className="truncate max-w-[180px] sm:max-w-xs">
                  {session.shop.business_name}
                </span>
              </p>
            </div>
          </div>

          <div className="text-right flex flex-col items-end space-y-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-300">
              Your Live Bill
            </span>
            <div
              className={`inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                !isOnline
                  ? 'bg-rose-500/20 text-rose-300'
                  : isConnected
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : 'bg-amber-500/20 text-amber-300'
              }`}
            >
              {isOnline ? <Wifi size={12} /> : <WifiOff size={12} />}
              <span>
                {!isOnline ? 'Offline' : isConnected ? 'Live Connected' : 'Syncing...'}
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* NOTICE BANNER */}
      {noticeBanner && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-2.5 text-center text-xs font-semibold text-amber-900">
          {noticeBanner}
        </div>
      )}

      {/* MAIN CONTENT */}
      <main className="flex-1 max-w-3xl w-full mx-auto p-4 sm:p-6 space-y-5">
        {/* ------------------------------------------------------------ */}
        {/* STAGE A: PAYMENT CONFIRMED + SECOND QR CODE (INVOICE)         */}
        {/* ------------------------------------------------------------ */}
        {isPaymentSuccess && (
          <div className="space-y-5 animate-in fade-in zoom-in-95 duration-300">
            {/* Success Card */}
            <div className="bg-white rounded-3xl shadow-lg border border-emerald-200 p-6 sm:p-8 text-center space-y-4">
              <div className="mx-auto h-20 w-20 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center animate-bounce shadow-inner">
                <CheckCircle2 size={46} />
              </div>

              <div>
                <h2 className="text-2xl sm:text-3xl font-black text-emerald-700 tracking-tight">
                  Payment Successful!
                </h2>
                <p className="text-sm text-slate-600 mt-1 font-medium">
                  Your payment has been confirmed.
                </p>
              </div>

              <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-4 grid grid-cols-2 gap-3 text-left text-xs max-w-md mx-auto">
                <div>
                  <span className="text-slate-500 block text-[10px] uppercase font-semibold">
                    Shop Name
                  </span>
                  <span className="font-bold text-slate-900">{session.shop.business_name}</span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[10px] uppercase font-semibold">
                    Amount Paid
                  </span>
                  <span className="font-black text-emerald-700 text-base">
                    {formatCurrency(session.grand_total)}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[10px] uppercase font-semibold">
                    Invoice Number
                  </span>
                  <span className="font-mono font-bold text-slate-900">
                    {session.invoice_number}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[10px] uppercase font-semibold">
                    Confirmed At
                  </span>
                  <span className="font-medium text-slate-800">
                    {formatDateTime(session.payment_verified_at || session.updated_at)}
                  </span>
                </div>
              </div>
            </div>

            {/* SECOND QR CODE — DOWNLOAD YOUR INVOICE */}
            <div className="bg-white rounded-3xl shadow-lg border border-blue-200 p-6 sm:p-8 text-center space-y-4">
              <div className="inline-flex items-center space-x-1.5 bg-blue-50 text-blue-700 px-3 py-1 rounded-full text-xs font-bold">
                <Sparkles size={14} />
                <span>Your payment is confirmed!</span>
              </div>

              <h3 className="text-lg sm:text-xl font-extrabold text-slate-900">
                Scan this QR code to download your bill.
              </h3>

              <div className="flex justify-center">
                <div className="p-4 bg-white rounded-2xl border-2 border-benzwell-900 shadow-md inline-block">
                  {invoiceQrDataUrl ? (
                    <img
                      src={invoiceQrDataUrl}
                      alt="Invoice Download QR Code"
                      className="w-52 h-52 sm:w-60 sm:h-60 object-contain"
                    />
                  ) : (
                    <div className="w-52 h-52 flex items-center justify-center">
                      <RefreshCw className="animate-spin text-blue-600" size={28} />
                    </div>
                  )}
                </div>
              </div>

              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                Anyone scanning this secure QR code can view, print, or download the official PDF tax invoice.
              </p>

              {invoiceUrl && (
                <div className="pt-2">
                  <a
                    href={invoiceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center space-x-2 px-6 py-3.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm rounded-2xl shadow-lg shadow-blue-600/30 transition-all"
                  >
                    <Download size={18} />
                    <span>Open & Download Invoice PDF</span>
                    <ExternalLink size={15} />
                  </a>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ------------------------------------------------------------ */}
        {/* STAGE B: DYNAMIC UPI QR PAYMENT SCREEN                        */}
        {/* ------------------------------------------------------------ */}
        {isPaymentScreen && (
          <div className="bg-white rounded-3xl shadow-xl border border-blue-200 overflow-hidden animate-in fade-in duration-300">
            <div className="bg-benzwell-900 text-white px-6 py-4 flex items-center justify-between">
              <div>
                <p className="text-xs text-blue-300 font-bold uppercase tracking-wider">
                  UPI Payment Checkout
                </p>
                <h2 className="text-lg font-extrabold">{session.shop.business_name}</h2>
              </div>
              <div className="text-right">
                <span className="text-[10px] text-slate-400 uppercase block">Payable Amount</span>
                <span className="text-2xl font-black text-white">
                  {formatCurrency(session.grand_total)}
                </span>
              </div>
            </div>

            <div className="p-6 sm:p-8 text-center space-y-5">
              {/* Dynamic QR */}
              <div className="inline-block p-4 bg-white rounded-2xl border-2 border-slate-900 shadow-md">
                {paymentQrDataUrl ? (
                  <img
                    src={paymentQrDataUrl}
                    alt="Dynamic UPI Payment QR"
                    className="w-60 h-60 sm:w-64 sm:h-64 object-contain"
                  />
                ) : (
                  <div className="w-60 h-60 flex items-center justify-center">
                    <RefreshCw className="animate-spin text-blue-600" size={32} />
                  </div>
                )}
              </div>

              <div className="space-y-1">
                <p className="text-xs text-slate-500">
                  Merchant UPI ID:{' '}
                  <span className="font-mono font-bold text-slate-900">{session.upi_vpa}</span>
                </p>
                <p className="text-[11px] font-mono text-slate-400">
                  Ref: {session.invoice_number} (QR v{session.payment_qr_version})
                </p>
              </div>

              {/* Required Payment Instruction */}
              <div className="p-4 bg-blue-50 border border-blue-200 rounded-2xl text-xs sm:text-sm text-blue-900 font-medium leading-relaxed max-w-md mx-auto">
                <div className="flex items-center justify-center space-x-2 font-bold text-blue-800 mb-1">
                  <Clock size={16} className="text-amber-500 animate-pulse" />
                  <span>Awaiting Cashier Verification</span>
                </div>
                Scan the QR code using any UPI application. After completing payment, please wait for the cashier to verify your payment.
              </div>

              {/* Mobile UPI App Deep Link */}
              {session.payment_upi_uri && (
                <a
                  href={session.payment_upi_uri}
                  className="inline-flex items-center justify-center space-x-2 px-6 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm rounded-2xl shadow-md transition-all"
                >
                  <QrCode size={18} />
                  <span>Pay {formatCurrency(session.grand_total)} with UPI App</span>
                </a>
              )}
            </div>
          </div>
        )}

        {/* ------------------------------------------------------------ */}
        {/* STAGE C: CHECKOUT REQUESTED CONFIRMATION                      */}
        {/* ------------------------------------------------------------ */}
        {isCheckoutRequested && (
          <div className="bg-amber-50 border-2 border-amber-300 rounded-2xl p-5 flex items-center space-x-4 shadow-sm animate-in fade-in duration-200">
            <div className="h-12 w-12 rounded-2xl bg-amber-500 text-white flex items-center justify-center shrink-0">
              <Clock size={24} className="animate-pulse" />
            </div>
            <div className="flex-1">
              <h3 className="font-extrabold text-amber-950 text-base">
                Checkout Requested!
              </h3>
              <p className="text-xs sm:text-sm text-amber-800 mt-0.5">
                The cashier has been notified and is reviewing your cart. Your payment QR will appear here as soon as the cashier approves checkout.
              </p>
            </div>
          </div>
        )}

        {/* ------------------------------------------------------------ */}
        {/* LIVE CART & SUMMARY (Always visible during billing/checkout)  */}
        {/* ------------------------------------------------------------ */}
        {!isPaymentSuccess && (
          <div className="grid grid-cols-1 gap-4">
            {/* Cart Items List */}
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
              <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <ShoppingBag size={18} className="text-blue-600" />
                  <h2 className="font-bold text-slate-900 text-sm sm:text-base">
                    Items in Your Bill
                  </h2>
                </div>
                <span className="text-xs font-bold bg-blue-100 text-blue-700 px-2.5 py-0.5 rounded-full">
                  {session.items.reduce((s, i) => s + i.quantity, 0)} items
                </span>
              </div>

              {session.items.length === 0 ? (
                <div className="p-10 text-center space-y-2 text-slate-400">
                  <ShoppingCart size={42} className="mx-auto text-slate-300" />
                  <p className="font-bold text-slate-600 text-sm">Your cart is currently empty</p>
                  <p className="text-xs text-slate-400">
                    Items will appear here live as the cashier scans them at the counter.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {session.items.map((item) => (
                    <div
                      key={item.product_id}
                      className="p-4 flex items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                    >
                      <div className="flex items-center space-x-3 min-w-0">
                        {item.image_url ? (
                          <img
                            src={item.image_url}
                            alt={item.product_name}
                            className="h-12 w-12 rounded-xl object-cover border border-slate-200 shrink-0"
                          />
                        ) : (
                          <div className="h-12 w-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0 border border-blue-100">
                            <Package size={20} />
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900 text-sm truncate">
                            {item.product_name}
                          </p>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {formatCurrency(item.unit_price)} × {item.quantity} {item.unit}
                            {item.discount_amount > 0 && (
                              <span className="ml-2 text-emerald-600 font-semibold">
                                (-{formatCurrency(item.discount_amount)})
                              </span>
                            )}
                          </p>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <p className="font-extrabold text-slate-900 text-sm sm:text-base font-mono">
                          {formatCurrency(item.total_amount)}
                        </p>
                        {item.gst_rate > 0 && (
                          <p className="text-[10px] text-slate-400">Incl. {item.gst_rate}% GST</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Billing Summary */}
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5 space-y-4">
              <h3 className="font-bold text-slate-900 text-sm uppercase tracking-wider border-b border-slate-100 pb-2">
                Billing Summary
              </h3>

              <div className="space-y-2 text-sm">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {formatCurrency(session.subtotal)}
                  </span>
                </div>

                {session.discount_amount > 0 && (
                  <div className="flex justify-between text-emerald-700 font-medium">
                    <span>Discount</span>
                    <span className="font-mono">-{formatCurrency(session.discount_amount)}</span>
                  </div>
                )}

                <div className="flex justify-between text-slate-600 text-xs">
                  <span>GST / Applicable Taxes</span>
                  <span className="font-mono">{formatCurrency(session.total_tax)}</span>
                </div>

                {session.additional_charges > 0 && (
                  <div className="flex justify-between text-slate-600 text-xs">
                    <span>Additional Charges</span>
                    <span className="font-mono">{formatCurrency(session.additional_charges)}</span>
                  </div>
                )}

                {session.round_off !== 0 && (
                  <div className="flex justify-between text-slate-400 text-xs">
                    <span>Round Off</span>
                    <span className="font-mono">
                      {session.round_off > 0 ? `+${session.round_off}` : session.round_off}
                    </span>
                  </div>
                )}
              </div>

              {/* Large Highly Visible Grand Total */}
              <div className="bg-benzwell-900 text-white rounded-2xl p-5 flex items-center justify-between shadow-md">
                <div>
                  <span className="text-xs uppercase tracking-widest text-blue-300 font-bold block">
                    Grand Total
                  </span>
                  <span className="text-[11px] text-slate-400">
                    {session.customer_name} • INR
                  </span>
                </div>
                <span className="text-3xl sm:text-4xl font-black tracking-tight font-mono">
                  {formatCurrency(session.grand_total)}
                </span>
              </div>

              {/* Status Banner & PROCEED TO CHECKOUT Button */}
              {!isPaymentScreen && !isCheckoutRequested && (
                <div className="space-y-3 pt-1">
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-center text-xs font-medium text-slate-600">
                    Your bill is being prepared. Please wait for checkout.
                  </div>

                  <button
                    onClick={handleProceedToCheckout}
                    disabled={session.items.length === 0 || isRequestingCheckout}
                    className="w-full py-4 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-extrabold text-base rounded-2xl shadow-lg shadow-blue-600/30 transition-all flex items-center justify-center space-x-2 active:scale-[0.99]"
                  >
                    <span>
                      {isRequestingCheckout ? 'Sending Request...' : 'PROCEED TO CHECKOUT'}
                    </span>
                    <ArrowRight size={20} />
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* FOOTER */}
      <footer className="py-4 px-6 text-center text-xs text-slate-400 flex items-center justify-center space-x-3">
        <span>Powered by BENZWELL POS</span>
        <button
          onClick={refresh}
          className="text-blue-600 hover:underline inline-flex items-center space-x-1"
        >
          <RefreshCw size={11} />
          <span>Refresh</span>
        </button>
      </footer>
    </div>
  );
}

export default function CustomerScreenPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-100 flex items-center justify-center p-6">
          <div className="bg-white rounded-2xl shadow p-6 text-sm font-semibold text-slate-700">
            Loading BENZWELL Customer Screen...
          </div>
        </div>
      }
    >
      <CustomerScreenContent />
    </Suspense>
  );
}
