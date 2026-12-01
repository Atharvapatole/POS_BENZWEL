'use client';

// =====================================================================
// BENZWELL POS - High-Speed Checkout & Billing Terminal
// Layout: 3-Column Desktop Optimized Layout
// F1: New Bill, F2: Barcode Input, F3: Product Search, F4: Checkout, F5: Scanner Toggle, F6: Customer
// =====================================================================

import React, { useState, useEffect, useRef, useCallback } from 'react';
import AppLayout from '@/components/layout/AppLayout';
import BarcodeCameraScanner from '@/components/scanner/BarcodeCameraScanner';
import PaymentModal from '@/components/billing/PaymentModal';
import ThermalReceiptModal from '@/components/billing/ThermalReceiptModal';
import ConnectCustomerModal from '@/components/billing/ConnectCustomerModal';
import CustomerSessionPanel from '@/components/billing/CustomerSessionPanel';
import MarkAsPaidDialog from '@/components/billing/MarkAsPaidDialog';
import { 
  ShoppingCart, 
  Trash2, 
  Plus, 
  Minus, 
  User, 
  Search, 
  ArrowRight, 
  Percent, 
  RotateCcw, 
  PackageSearch,
  Check,
  MonitorSmartphone,
  Wifi,
  WifiOff,
  CheckCircle2,
  XCircle,
  BellRing
} from 'lucide-react';
import { benzwellStore } from '@/lib/storage/benzwell-store';
import { formatCurrency, calculateItemTax } from '@/lib/utils/format';
import { soundManager } from '@/lib/utils/sound';
import { useSessionRealtime } from '@/lib/realtime/useSessionRealtime';
import { 
  Product, 
  CartItem, 
  Customer, 
  Invoice, 
  Payment, 
  PaymentMethod, 
  PublicBillingSessionView,
  BillingSessionEventType
} from '@/types';

export default function BillingPage() {
  const [storeSettings, setStoreSettings] = useState(benzwellStore.getSettings());
  const [allProducts, setAllProducts] = useState(benzwellStore.getProducts());
  const [allCustomers, setAllCustomers] = useState(benzwellStore.getCustomers());
  
  // Active Customer
  const [selectedCustomer, setSelectedCustomer] = useState<Customer>(() => {
    const walkin = benzwellStore.getCustomers().find((c) => c.phone === '9999999999');
    return walkin || benzwellStore.getCustomers()[0];
  });
  const [customerSearchQuery, setCustomerSearchQuery] = useState('');
  const [showCustomerSearch, setShowCustomerSearch] = useState(false);
  const [showAddCustomerModal, setShowAddCustomerModal] = useState(false);
  const [newCustomerName, setNewCustomerName] = useState('');
  const [newCustomerPhone, setNewCustomerPhone] = useState('');

  // Cart State
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [billDiscountPercent, setBillDiscountPercent] = useState<number>(0);
  const [notes, setNotes] = useState<string>('');

  // Product Search Modal (F3)
  const [showProductSearch, setShowProductSearch] = useState(false);
  const [productSearchQuery, setProductSearchQuery] = useState('');

  // Checkout & Payment Modals
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [activeInvoice, setActiveInvoice] = useState<Invoice | null>(null);
  const [showReceiptModal, setShowReceiptModal] = useState(false);
  const [invoiceDownloadToken, setInvoiceDownloadToken] = useState<string | null>(null);

  // Dual-Screen Live Customer Session State
  const [liveSessionToken, setLiveSessionToken] = useState<string | null>(null);
  const [liveSession, setLiveSession] = useState<PublicBillingSessionView | null>(null);
  const [showConnectCustomerModal, setShowConnectCustomerModal] = useState(false);
  const [showMarkPaidDialog, setShowMarkPaidDialog] = useState(false);
  const [sessionToast, setSessionToast] = useState<{ type: 'info' | 'warning' | 'success'; message: string } | null>(null);
  const isFinalizingRef = useRef(false);

  // Sync state with local store changes
  useEffect(() => {
    const unsub = benzwellStore.subscribe(() => {
      setStoreSettings(benzwellStore.getSettings());
      setAllProducts(benzwellStore.getProducts());
      setAllCustomers(benzwellStore.getCustomers());
    });
    return () => unsub();
  }, []);

  const showNotice = useCallback((type: 'info' | 'warning' | 'success', message: string) => {
    setSessionToast({ type, message });
    setTimeout(() => {
      setSessionToast((prev) => (prev?.message === message ? null : prev));
    }, 5000);
  }, []);

  // Build shop snapshot helper for session APIs
  const buildShopSnapshot = useCallback(() => ({
    business_name: storeSettings.business_name,
    trade_name: storeSettings.trade_name,
    address: storeSettings.address,
    city: storeSettings.city,
    state: storeSettings.state,
    state_code: storeSettings.state_code,
    phone: storeSettings.phone,
    email: storeSettings.email,
    gstin: storeSettings.gstin,
    terms_and_conditions: storeSettings.terms_and_conditions,
    footer_note: storeSettings.footer_note,
  }), [storeSettings]);

  // Create a brand new billing session on the server
  const createNewBillingSession = useCallback(async (initialItems: CartItem[] = []) => {
    try {
      const settings = benzwellStore.getSettings();
      const profile = benzwellStore.getProfile();
      const invNumber = `${settings.invoice_prefix}${settings.next_invoice_number}`;

      const res = await fetch('/api/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          store_id: null,
          invoice_number: invNumber,
          customer_name: selectedCustomer?.name || 'Walk-in Customer',
          customer_phone: selectedCustomer?.phone || '',
          shop: {
            business_name: settings.business_name,
            trade_name: settings.trade_name,
            address: settings.address,
            city: settings.city,
            state: settings.state,
            state_code: settings.state_code,
            phone: settings.phone,
            email: settings.email,
            gstin: settings.gstin,
            terms_and_conditions: settings.terms_and_conditions,
            footer_note: settings.footer_note,
          },
          upi_vpa: settings.upi_vpa,
          upi_merchant_name: settings.upi_merchant_name,
          upi_instructions: settings.upi_instructions,
          created_by: profile.full_name,
          items: initialItems.map((it) => ({
            product_id: it.product.id,
            product_name: it.product.name,
            barcode: it.product.barcode,
            sku: it.product.sku,
            hsn_code: it.product.hsn_code,
            image_url: it.product.image_url,
            unit: it.product.unit,
            quantity: it.quantity,
            unit_price: it.unit_price,
            mrp: it.product.mrp,
            discount_amount: it.discount_amount,
            gst_rate: it.gst_rate,
          })),
        }),
      });

      const json = await res.json();
      if (res.ok && json.sessionToken) {
        setLiveSessionToken(json.sessionToken);
        setLiveSession(json.session);
        localStorage.setItem('BENZWELL_ACTIVE_CASHIER_SESSION', json.sessionToken);
      }
    } catch (err) {
      console.error('Failed to create billing session:', err);
    }
  }, [selectedCustomer]);

  // Initialize or restore active billing session on mount
  useEffect(() => {
    let active = true;
    const savedToken = localStorage.getItem('BENZWELL_ACTIVE_CASHIER_SESSION');

    async function initSession() {
      if (savedToken) {
        try {
          const res = await fetch(`/api/sessions/${encodeURIComponent(savedToken)}`, {
            cache: 'no-store',
          });
          if (res.ok) {
            const json = await res.json();
            const status = json.session?.status;
            if (
              active &&
              json.session &&
              !['PAID', 'INVOICE_READY', 'COMPLETED', 'CANCELLED', 'EXPIRED'].includes(status)
            ) {
              setLiveSessionToken(savedToken);
              setLiveSession(json.session);
              return;
            }
          }
        } catch {
          // Fall through to create new session
        }
      }
      if (active) {
        await createNewBillingSession([]);
      }
    }

    initSession();
    return () => {
      active = false;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Subscribe to real-time updates from Customer Screen (connect, checkout request, etc.)
  const handleLiveSessionEvent = useCallback(
    (updated: PublicBillingSessionView, eventType?: BillingSessionEventType | 'INITIAL_STATE') => {
      setLiveSession(updated);
      if (eventType === 'CUSTOMER_CONNECTED') {
        showNotice('success', 'Customer screen connected!');
      } else if (eventType === 'CHECKOUT_REQUESTED') {
        soundManager.playScanSuccess();
        showNotice('warning', 'Customer requested checkout! Review cart and click Approve.');
      }
    },
    [showNotice]
  );

  useSessionRealtime({
    sessionToken: liveSessionToken,
    enabled: Boolean(liveSessionToken),
    onUpdate: handleLiveSessionEvent,
  });

  // Keyboard shortcut listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F1') {
        e.preventDefault();
        handleNewBill();
      } else if (e.key === 'F2') {
        e.preventDefault();
        const barcodeInput = document.querySelector('input[placeholder*="Scan or type barcode"]') as HTMLInputElement;
        if (barcodeInput) barcodeInput.focus();
      } else if (e.key === 'F3') {
        e.preventDefault();
        setShowProductSearch(true);
      } else if (e.key === 'F4') {
        e.preventDefault();
        if (cartItems.length > 0) {
          handleOpenCashierCheckout();
        }
      } else if (e.key === 'F6') {
        e.preventDefault();
        setShowCustomerSearch(true);
      } else if (e.key === 'Escape') {
        setShowPaymentModal(false);
        setShowProductSearch(false);
        setShowCustomerSearch(false);
        setShowAddCustomerModal(false);
        setShowConnectCustomerModal(false);
        setShowMarkPaidDialog(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  });

  // Recalculate Cart Item Taxes & Totals
  const computeCartItem = (product: Product, quantity: number, discountAmount: number = 0): CartItem => {
    const taxRes = calculateItemTax(product.selling_price, quantity, discountAmount, product.gst_rate);
    return {
      id: product.id,
      product,
      quantity,
      unit_price: product.selling_price,
      discount_amount: discountAmount,
      taxable_amount: taxRes.taxableAmount,
      gst_rate: product.gst_rate,
      cgst_amount: taxRes.cgstAmount,
      sgst_amount: taxRes.sgstAmount,
      igst_amount: taxRes.igstAmount,
      total_tax: taxRes.totalTax,
      total_amount: taxRes.finalPrice,
    };
  };

  // Add product to cart (TEST 2 & TEST 3: Duplicate scanning adds to quantity)
  const handleProductScanned = useCallback((product: Product, quantityToAdd: number = 1) => {
    setCartItems((prevItems) => {
      const existingIdx = prevItems.findIndex((item) => item.product.id === product.id);

      if (existingIdx !== -1) {
        // Product already exists: increment quantity
        const updated = [...prevItems];
        const currentItem = updated[existingIdx];
        const newQty = currentItem.quantity + quantityToAdd;
        updated[existingIdx] = computeCartItem(product, newQty, currentItem.discount_amount);
        return updated;
      } else {
        // New item in cart
        const newItem = computeCartItem(product, quantityToAdd, 0);
        return [newItem, ...prevItems];
      }
    });
  }, []);

  // Update item quantity
  const handleUpdateQuantity = (productId: string, newQty: number) => {
    if (newQty <= 0) {
      handleRemoveItem(productId);
      return;
    }
    setCartItems((prev) =>
      prev.map((item) =>
        item.product.id === productId ? computeCartItem(item.product, newQty, item.discount_amount) : item
      )
    );
  };

  // Remove item
  const handleRemoveItem = (productId: string) => {
    setCartItems((prev) => prev.filter((item) => item.product.id !== productId));
  };

  // Clear cart with confirmation
  const handleClearCart = () => {
    if (cartItems.length === 0) return;
    if (confirm('Are you sure you want to clear the active shopping cart?')) {
      setCartItems([]);
      setBillDiscountPercent(0);
    }
  };

  // Reset / New Bill (F1)
  const handleNewBill = () => {
    setCartItems([]);
    setBillDiscountPercent(0);
    setNotes('');
    setShowPaymentModal(false);
    setShowReceiptModal(false);
    setShowMarkPaidDialog(false);
    setActiveInvoice(null);
    setInvoiceDownloadToken(null);
    isFinalizingRef.current = false;
    const walkin = allCustomers.find((c) => c.phone === '9999999999') || allCustomers[0];
    if (walkin) setSelectedCustomer(walkin);
    createNewBillingSession([]);
  };

  // Next invoice number
  const upcomingInvoiceNumber = `${storeSettings.invoice_prefix}${storeSettings.next_invoice_number}`;

  // Sync cart, discounts, customer, and shop info to Live Customer Screen in real time
  useEffect(() => {
    if (!liveSessionToken) return;
    if (
      liveSession &&
      ['PAID', 'INVOICE_READY', 'COMPLETED', 'CANCELLED', 'EXPIRED'].includes(liveSession.status)
    ) {
      return;
    }

    const timer = setTimeout(() => {
      fetch(`/api/sessions/${encodeURIComponent(liveSessionToken)}/cart`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: cartItems.map((it) => ({
            product_id: it.product.id,
            product_name: it.product.name,
            barcode: it.product.barcode,
            sku: it.product.sku,
            hsn_code: it.product.hsn_code,
            image_url: it.product.image_url,
            unit: it.product.unit,
            quantity: it.quantity,
            unit_price: it.unit_price,
            mrp: it.product.mrp,
            discount_amount: it.discount_amount,
            gst_rate: it.gst_rate,
          })),
          discount_percent: billDiscountPercent,
          additional_charges: 0,
          customer_name: selectedCustomer?.name || 'Walk-in Customer',
          customer_phone: selectedCustomer?.phone || '',
          invoice_number: upcomingInvoiceNumber,
          upi_vpa: storeSettings.upi_vpa,
          upi_merchant_name: storeSettings.upi_merchant_name,
          shop: buildShopSnapshot(),
        }),
      })
        .then(async (res) => {
          if (res.ok) {
            const json = await res.json();
            if (json.session) setLiveSession(json.session);
          }
        })
        .catch(() => {
          // Offline mode - local cart continues uninterrupted
        });
    }, 80);

    return () => clearTimeout(timer);
  }, [
    liveSessionToken,
    cartItems,
    billDiscountPercent,
    selectedCustomer,
    upcomingInvoiceNumber,
    storeSettings,
    buildShopSnapshot,
  ]);

  // Add new customer
  const handleCreateCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCustomerName || !newCustomerPhone) return;

    const created = benzwellStore.addCustomer({
      name: newCustomerName.trim(),
      phone: newCustomerPhone.trim(),
      city: storeSettings.city,
      state: storeSettings.state,
    });

    setSelectedCustomer(created);
    setShowAddCustomerModal(false);
    setNewCustomerName('');
    setNewCustomerPhone('');
  };

  // Cart Calculations
  const grossAmount = cartItems.reduce((sum, item) => sum + item.unit_price * item.quantity, 0);
  const itemsDiscount = cartItems.reduce((sum, item) => sum + item.discount_amount, 0);
  const billDiscount = Math.round(((grossAmount - itemsDiscount) * (billDiscountPercent / 100) + Number.EPSILON) * 100) / 100;
  const totalDiscount = itemsDiscount + billDiscount;

  const totalTaxable = cartItems.reduce((sum, item) => sum + item.taxable_amount, 0);
  const totalCgst = cartItems.reduce((sum, item) => sum + item.cgst_amount, 0);
  const totalSgst = cartItems.reduce((sum, item) => sum + item.sgst_amount, 0);
  const totalIgst = cartItems.reduce((sum, item) => sum + item.igst_amount, 0);
  const totalTax = totalCgst + totalSgst + totalIgst;

  const rawTotal = Math.max(0, grossAmount - totalDiscount);
  const roundOff = Math.round((Math.round(rawTotal) - rawTotal + Number.EPSILON) * 100) / 100;
  const grandTotal = Math.round(rawTotal);

  const totalUnits = cartItems.reduce((sum, item) => sum + item.quantity, 0);

  // Persist finalized invoice into local BENZWELL store (increments sequence & deducts inventory atomically)
  const finalizeLocalInvoice = (payments: Payment[], primaryMethod: PaymentMethod, invoiceNo: string) => {
    if (isFinalizingRef.current) return null;
    isFinalizingRef.current = true;
    const currentProfile = benzwellStore.getProfile();

    const invoiceItemsPayload = cartItems.map((item) => ({
      product_id: item.product.id,
      product_name: item.product.name,
      barcode: item.product.barcode,
      sku: item.product.sku,
      hsn_code: item.product.hsn_code,
      quantity: item.quantity,
      unit_price: item.unit_price,
      mrp: item.product.mrp,
      discount_amount: item.discount_amount,
      taxable_amount: item.taxable_amount,
      gst_rate: item.gst_rate,
      cgst_amount: item.cgst_amount,
      sgst_amount: item.sgst_amount,
      igst_amount: item.igst_amount,
      total_amount: item.total_amount,
      created_at: new Date().toISOString(),
    }));

    const newInvoice = benzwellStore.createInvoice({
      invoice_number: invoiceNo,
      customer_id: selectedCustomer.id,
      customer_name: selectedCustomer.name,
      customer_phone: selectedCustomer.phone,
      cashier_id: currentProfile.id,
      cashier_name: currentProfile.full_name,
      invoice_date: new Date().toISOString(),
      subtotal: grossAmount,
      discount_amount: totalDiscount,
      discount_percent: billDiscountPercent,
      taxable_amount: totalTaxable,
      cgst_amount: totalCgst,
      sgst_amount: totalSgst,
      igst_amount: totalIgst,
      total_tax: totalTax,
      round_off: roundOff,
      grand_total: grandTotal,
      paid_amount: grandTotal,
      balance_due: 0,
      payment_status: 'paid',
      payment_method: primaryMethod,
      notes,
      print_count: 1,
      is_cancelled: false,
      items: invoiceItemsPayload as unknown as Invoice['items'],
      payments,
    });

    setActiveInvoice(newInvoice);
    return newInvoice;
  };

  // Cashier Controls for Live Customer Session
  const handleDisconnectCustomer = async () => {
    if (!liveSessionToken) return;
    const res = await fetch(`/api/sessions/${encodeURIComponent(liveSessionToken)}/disconnect`, {
      method: 'POST',
    });
    if (res.ok) {
      const json = await res.json();
      setLiveSession(json.session);
      showNotice('info', 'Customer screen disconnected.');
    }
  };

  const handleApproveCheckout = async () => {
    if (!liveSessionToken || cartItems.length === 0) return;
    const res = await fetch(`/api/sessions/${encodeURIComponent(liveSessionToken)}/checkout-decision`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'approve',
        upi_vpa: storeSettings.upi_vpa,
        upi_merchant_name: storeSettings.upi_merchant_name,
        invoice_number: upcomingInvoiceNumber,
      }),
    });
    const json = await res.json();
    if (res.ok && json.session) {
      setLiveSession(json.session);
      showNotice('success', 'Checkout approved! Dynamic UPI QR pushed to Customer Screen.');
    } else {
      showNotice('warning', json.error || 'Could not approve checkout.');
    }
  };

  const handleRejectCheckout = async () => {
    if (!liveSessionToken) return;
    const res = await fetch(`/api/sessions/${encodeURIComponent(liveSessionToken)}/checkout-decision`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'reject' }),
    });
    const json = await res.json();
    if (res.ok && json.session) {
      setLiveSession(json.session);
      showNotice('info', 'Checkout request returned for editing.');
    }
  };

  // Triggered when Cashier confirms "Have you received and verified the payment?" -> Confirm Payment
  const handleMarkSessionPaid = async ({
    payment_method,
    utr_reference,
  }: {
    payment_method: PaymentMethod;
    utr_reference?: string;
  }) => {
    if (!liveSessionToken) {
      throw new Error('No active billing session.');
    }
    const currentProfile = benzwellStore.getProfile();
    const res = await fetch(`/api/sessions/${encodeURIComponent(liveSessionToken)}/mark-paid`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        confirmed: true,
        payment_method,
        utr_reference,
        verified_by: `${currentProfile.full_name} (${currentProfile.role})`,
        verifier_role: currentProfile.role,
        invoice_number: upcomingInvoiceNumber,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json.error || 'Payment confirmation failed.');
    }

    setLiveSession(json.session);
    setInvoiceDownloadToken(json.invoiceDownloadToken || null);

    const paymentRec: Payment = {
      id: `pay-${Date.now()}`,
      invoice_id: '',
      store_id: storeSettings.store_id,
      payment_method,
      amount: grandTotal,
      status: 'paid',
      provider: payment_method === 'upi' ? 'direct_upi' : payment_method === 'cash' ? 'cash' : 'card_terminal',
      transaction_ref: upcomingInvoiceNumber,
      utr_number: utr_reference,
      confirmation_method: payment_method === 'cash' ? 'cash_collected' : 'cashier_verified',
      confirmed_by: currentProfile.full_name,
      confirmed_at: new Date().toISOString(),
      created_at: new Date().toISOString(),
    };

    finalizeLocalInvoice([paymentRec], payment_method, upcomingInvoiceNumber);
    setShowMarkPaidDialog(false);
    setShowPaymentModal(false);
    setShowReceiptModal(true);
    showNotice('success', 'Payment verified! Invoice QR sent to Customer Screen.');
  };

  const handleCancelSessionBill = async () => {
    if (!liveSessionToken) return;
    if (!confirm('Cancel this bill and notify the connected customer screen?')) return;
    const res = await fetch(`/api/sessions/${encodeURIComponent(liveSessionToken)}/cancel`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason: 'Cancelled by cashier' }),
    });
    if (res.ok) {
      const json = await res.json();
      setLiveSession(json.session);
      showNotice('warning', 'Bill cancelled. Starting a fresh session.');
      handleNewBill();
    }
  };

  const handleRegenerateInvoiceQr = async () => {
    if (!liveSessionToken) return;
    const currentProfile = benzwellStore.getProfile();
    const res = await fetch(
      `/api/sessions/${encodeURIComponent(liveSessionToken)}/regenerate-invoice-token`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: currentProfile.role }),
      }
    );
    const json = await res.json();
    if (res.ok) {
      setLiveSession(json.session);
      setInvoiceDownloadToken(json.invoiceDownloadToken);
      showNotice('success', 'New secure Invoice Download QR generated.');
    }
  };

  const handleOpenCashierCheckout = async () => {
    if (cartItems.length === 0) return;
    // Also push UPI QR to customer screen if session is active & not yet paid
    if (
      liveSessionToken &&
      liveSession &&
      !['PAID', 'INVOICE_READY', 'COMPLETED', 'CANCELLED', 'EXPIRED'].includes(liveSession.status)
    ) {
      fetch(`/api/sessions/${encodeURIComponent(liveSessionToken)}/checkout-decision`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'approve',
          upi_vpa: storeSettings.upi_vpa,
          upi_merchant_name: storeSettings.upi_merchant_name,
          invoice_number: upcomingInvoiceNumber,
        }),
      })
        .then(async (r) => {
          if (r.ok) {
            const j = await r.json();
            if (j.session) setLiveSession(j.session);
          }
        })
        .catch(() => {});
    }
    setShowPaymentModal(true);
  };

  // Complete Payment via PaymentModal (syncs both local store & customer screen!)
  const handlePaymentCompleted = async (payments: Payment[], primaryMethod: PaymentMethod) => {
    let dlToken: string | null = null;

    if (
      liveSessionToken &&
      liveSession &&
      !['PAID', 'INVOICE_READY', 'COMPLETED', 'CANCELLED', 'EXPIRED'].includes(liveSession.status)
    ) {
      try {
        const currentProfile = benzwellStore.getProfile();
        const res = await fetch(`/api/sessions/${encodeURIComponent(liveSessionToken)}/mark-paid`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            confirmed: true,
            payment_method: primaryMethod,
            utr_reference: payments[0]?.utr_number,
            verified_by: `${currentProfile.full_name} (${currentProfile.role})`,
            verifier_role: currentProfile.role,
            invoice_number: upcomingInvoiceNumber,
          }),
        });
        if (res.ok) {
          const json = await res.json();
          setLiveSession(json.session);
          dlToken = json.invoiceDownloadToken || null;
          setInvoiceDownloadToken(dlToken);
        }
      } catch {
        // Offline fallback
      }
    }

    finalizeLocalInvoice(payments, primaryMethod, upcomingInvoiceNumber);
    setShowPaymentModal(false);
    setShowReceiptModal(true);
  };

  return (
    <AppLayout>
      <div className="h-full flex flex-col space-y-3">
        {/* TOP STATUS BAR */}
        <div className="flex flex-wrap items-center justify-between gap-2 bg-white px-4 py-2.5 rounded-xl border border-slate-200 shadow-sm shrink-0">
          <div className="flex items-center space-x-3">
            <span className="font-mono text-xs font-bold bg-slate-900 text-white px-2.5 py-1 rounded-lg shadow-sm">
              NEXT BILL: {upcomingInvoiceNumber}
            </span>
            <span className="text-xs text-slate-500 hidden sm:inline">
              Store: <strong className="text-slate-800">{storeSettings.business_name}</strong>
            </span>
            {liveSession && (
              <span
                className={`inline-flex items-center space-x-1 text-[11px] font-bold px-2 py-0.5 rounded-full ${
                  liveSession.customer_device_connected
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-slate-100 text-slate-500 border border-slate-200'
                }`}
              >
                {liveSession.customer_device_connected ? <Wifi size={11} /> : <WifiOff size={11} />}
                <span className="hidden md:inline">
                  {liveSession.customer_device_connected ? 'Customer Connected' : 'Customer Disconnected'}
                </span>
              </span>
            )}
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={() => setShowConnectCustomerModal(true)}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg border flex items-center space-x-1.5 transition-all ${
                liveSession?.customer_device_connected
                  ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-300'
                  : 'bg-blue-50 hover:bg-blue-100 text-blue-700 border-blue-300'
              }`}
              title="Pair Customer Mobile/Tablet Live Screen via QR"
            >
              <MonitorSmartphone size={14} />
              <span>CONNECT CUSTOMER SCREEN</span>
            </button>

            <button
              onClick={() => setShowProductSearch(true)}
              className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg border border-slate-200 flex items-center space-x-1.5 transition-colors"
              title="Search product catalog (F3)"
            >
              <PackageSearch size={14} className="text-blue-600" />
              <span>Find Product (F3)</span>
            </button>

            <button
              onClick={handleNewBill}
              className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg shadow-sm flex items-center space-x-1.5 transition-all"
              title="Start a new billing session (F1)"
            >
              <RotateCcw size={13} />
              <span>New Bill (F1)</span>
            </button>
          </div>
        </div>

        {/* REAL-TIME CHECKOUT / SESSION NOTIFICATION BANNER */}
        {(sessionToast || liveSession?.status === 'CHECKOUT_REQUESTED') && (
          <div
            className={`px-4 py-2.5 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-xs font-semibold shrink-0 ${
              liveSession?.status === 'CHECKOUT_REQUESTED'
                ? 'bg-amber-50 border-amber-300 text-amber-950'
                : sessionToast?.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : sessionToast?.type === 'warning'
                ? 'bg-amber-50 border-amber-200 text-amber-900'
                : 'bg-blue-50 border-blue-200 text-blue-900'
            }`}
          >
            <div className="flex items-center space-x-2">
              <BellRing size={15} className="shrink-0 animate-bounce" />
              <span>
                {liveSession?.status === 'CHECKOUT_REQUESTED'
                  ? `Customer requested checkout for ${formatCurrency(grandTotal)}! Review cart and approve.`
                  : sessionToast?.message}
              </span>
            </div>

            {liveSession?.status === 'CHECKOUT_REQUESTED' && (
              <div className="flex items-center space-x-2">
                <button
                  onClick={handleApproveCheckout}
                  className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold flex items-center space-x-1"
                >
                  <CheckCircle2 size={13} />
                  <span>Approve Checkout</span>
                </button>
                <button
                  onClick={handleRejectCheckout}
                  className="px-3 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded-lg font-bold flex items-center space-x-1"
                >
                  <XCircle size={13} />
                  <span>Reject</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* 3-COLUMN DESKTOP LAYOUT */}
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-3 min-h-0 overflow-y-auto lg:overflow-hidden">
          
          {/* COLUMN 1: SCANNER & CAMERA (3 cols) */}
          <div className="lg:col-span-3 flex flex-col h-full min-h-[320px]">
            <BarcodeCameraScanner onProductScanned={handleProductScanned} />
          </div>

          {/* COLUMN 2: CUSTOMER & CART ITEMS (6 cols) */}
          <div className="lg:col-span-6 flex flex-col h-full bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
            {/* Customer Header */}
            <div className="p-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center space-x-2 overflow-hidden">
                <div className="h-8 w-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
                  <User size={16} />
                </div>
                <div className="truncate">
                  <p className="text-xs font-bold text-slate-900 truncate">
                    {selectedCustomer.name}
                  </p>
                  <p className="text-[11px] text-slate-500 font-mono">
                    {selectedCustomer.phone}
                  </p>
                </div>
              </div>

              <div className="flex items-center space-x-1.5">
                <button
                  onClick={() => setShowCustomerSearch(true)}
                  className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg transition-colors"
                  title="Search Customer (F6)"
                >
                  Change (F6)
                </button>
                <button
                  onClick={() => setShowAddCustomerModal(true)}
                  className="p-1 text-blue-600 hover:bg-blue-50 rounded-lg"
                  title="Add New Customer"
                >
                  <Plus size={16} />
                </button>
              </div>
            </div>

            {/* Shopping Cart Table */}
            <div className="flex-1 overflow-y-auto">
              {cartItems.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center p-8 text-slate-400">
                  <ShoppingCart size={44} className="text-slate-300 mb-2 stroke-[1.5]" />
                  <p className="text-sm font-bold text-slate-600">Cart is Empty</p>
                  <p className="text-xs text-slate-400 max-w-xs mt-1">
                    Point your camera or Camo Studio phone at a barcode, scan with a USB scanner, or click Find Product.
                  </p>
                  <div className="mt-4 flex flex-wrap gap-2 justify-center">
                    <button
                      onClick={() => {
                        // Quick demo add Test 1 product
                        const testProd = allProducts.find((p) => p.barcode === '8901234567890') || allProducts[0];
                        if (testProd) handleProductScanned(testProd);
                      }}
                      className="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-semibold rounded-lg border border-blue-200 transition-colors"
                    >
                      + Add Coca-Cola 750ml (Test 1)
                    </button>
                  </div>
                </div>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-100 text-slate-600 font-semibold uppercase text-[10px] tracking-wider sticky top-0 border-b border-slate-200 z-10">
                    <tr>
                      <th className="py-2.5 px-3">Product</th>
                      <th className="py-2.5 px-2 text-right">Price</th>
                      <th className="py-2.5 px-2 text-center w-28">Qty</th>
                      <th className="py-2.5 px-2 text-right">GST</th>
                      <th className="py-2.5 px-3 text-right">Total</th>
                      <th className="py-2.5 px-2 text-center w-8"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {cartItems.map((item) => (
                      <tr key={item.id} className="hover:bg-blue-50/40 transition-colors">
                        <td className="py-2.5 px-3">
                          <p className="font-semibold text-slate-800 line-clamp-1">{item.product.name}</p>
                          <p className="text-[10px] font-mono text-slate-400">
                            {item.product.barcode} • Stock: {item.product.stock_quantity}
                          </p>
                        </td>
                        <td className="py-2.5 px-2 text-right font-medium text-slate-700">
                          ₹{item.unit_price.toFixed(2)}
                        </td>
                        <td className="py-2.5 px-2 text-center">
                          <div className="inline-flex items-center space-x-1 bg-slate-100 p-0.5 rounded-lg border border-slate-200">
                            <button
                              onClick={() => handleUpdateQuantity(item.id, item.quantity - 1)}
                              className="p-1 hover:bg-white rounded text-slate-600 hover:text-slate-900"
                            >
                              <Minus size={12} />
                            </button>
                            <input
                              type="number"
                              min="1"
                              value={item.quantity}
                              onChange={(e) => handleUpdateQuantity(item.id, parseInt(e.target.value) || 1)}
                              className="w-10 text-center font-bold text-xs bg-transparent focus:outline-none"
                            />
                            <button
                              onClick={() => handleUpdateQuantity(item.id, item.quantity + 1)}
                              className="p-1 hover:bg-white rounded text-slate-600 hover:text-slate-900"
                            >
                              <Plus size={12} />
                            </button>
                          </div>
                        </td>
                        <td className="py-2.5 px-2 text-right text-[11px] text-slate-500">
                          {item.gst_rate}%
                        </td>
                        <td className="py-2.5 px-3 text-right font-bold text-slate-900">
                          ₹{item.total_amount.toFixed(2)}
                        </td>
                        <td className="py-2.5 px-2 text-center">
                          <button
                            onClick={() => handleRemoveItem(item.id)}
                            className="text-slate-400 hover:text-rose-600 p-1 transition-colors"
                            title="Remove item"
                          >
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            {/* Cart Footer */}
            {cartItems.length > 0 && (
              <div className="p-2.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs">
                <span className="text-slate-500 font-medium">
                  {cartItems.length} {cartItems.length === 1 ? 'item' : 'items'} ({totalUnits} units)
                </span>
                <button
                  onClick={handleClearCart}
                  className="text-rose-600 hover:text-rose-700 font-semibold text-xs flex items-center space-x-1"
                >
                  <Trash2 size={12} />
                  <span>Clear Cart</span>
                </button>
              </div>
            )}
          </div>

          {/* COLUMN 3: CUSTOMER SESSION CONTROLS + BILL SUMMARY & CHECKOUT (3 cols) */}
          <div className="lg:col-span-3 flex flex-col h-full gap-2.5 min-h-0 overflow-hidden">
            {/* Customer Live Screen Control Panel */}
            <div className="shrink-0">
              <CustomerSessionPanel
                session={liveSession}
                hasCartItems={cartItems.length > 0}
                onOpenConnectModal={() => setShowConnectCustomerModal(true)}
                onDisconnect={handleDisconnectCustomer}
                onApproveCheckout={handleApproveCheckout}
                onRejectCheckout={handleRejectCheckout}
                onOpenMarkPaid={() => setShowMarkPaidDialog(true)}
                onCancelBill={handleCancelSessionBill}
                onRegenerateInvoiceQr={handleRegenerateInvoiceQr}
              />
            </div>

            <div className="flex-1 flex flex-col min-h-0 bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="p-3 bg-slate-900 text-white font-bold text-sm border-b border-slate-800 shrink-0">
              Bill Summary
            </div>

            <div className="flex-1 p-4 overflow-y-auto space-y-3.5 text-xs">
              {/* Gross Subtotal */}
              <div className="flex justify-between items-center text-slate-600">
                <span>Gross Subtotal</span>
                <span className="font-semibold text-slate-900 font-mono">
                  {formatCurrency(grossAmount)}
                </span>
              </div>

              {/* Bill Level Discount */}
              <div className="space-y-1.5 pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between text-slate-700">
                  <span className="font-medium flex items-center space-x-1">
                    <Percent size={13} className="text-blue-600" />
                    <span>Special Discount (%)</span>
                  </span>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={billDiscountPercent || ''}
                    placeholder="0"
                    onChange={(e) => setBillDiscountPercent(Math.min(100, Math.max(0, parseFloat(e.target.value) || 0)))}
                    className="w-16 px-2 py-1 text-right text-xs border border-slate-300 rounded font-bold focus:ring-1 focus:ring-blue-500 focus:outline-none"
                  />
                </div>
                {totalDiscount > 0 && (
                  <div className="flex justify-between text-emerald-700 font-medium">
                    <span>Discount Amount</span>
                    <span className="font-mono">-{formatCurrency(totalDiscount)}</span>
                  </div>
                )}
              </div>

              {/* Tax Breakdown */}
              <div className="space-y-1 pt-2 border-t border-slate-100 text-[11px] text-slate-500">
                <div className="flex justify-between">
                  <span>Taxable Value:</span>
                  <span className="font-mono">{formatCurrency(totalTaxable)}</span>
                </div>
                {totalCgst > 0 && (
                  <div className="flex justify-between">
                    <span>CGST (Intra-state):</span>
                    <span className="font-mono">{formatCurrency(totalCgst)}</span>
                  </div>
                )}
                {totalSgst > 0 && (
                  <div className="flex justify-between">
                    <span>SGST (Intra-state):</span>
                    <span className="font-mono">{formatCurrency(totalSgst)}</span>
                  </div>
                )}
                <div className="flex justify-between font-semibold text-slate-700 pt-0.5">
                  <span>Total GST:</span>
                  <span className="font-mono">{formatCurrency(totalTax)}</span>
                </div>
              </div>

              {/* Round Off */}
              {roundOff !== 0 && (
                <div className="flex justify-between text-[11px] text-slate-500 pt-1 border-t border-slate-100">
                  <span>Round Off:</span>
                  <span className="font-mono">{roundOff > 0 ? `+${roundOff}` : roundOff}</span>
                </div>
              )}

              {/* Grand Total Card */}
              <div className="bg-benzwell-900 text-white p-4 rounded-xl shadow-md space-y-1">
                <span className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
                  Grand Total
                </span>
                <p className="text-3xl font-black tracking-tight text-white font-sans">
                  {formatCurrency(grandTotal)}
                </p>
                <p className="text-[10px] text-blue-300 font-mono">
                  {totalUnits} items in cart • Indian Rupee
                </p>
              </div>

              {/* Bill Notes */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Bill Note (Optional)
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Counter 1, Gift packed"
                  className="w-full text-xs px-2.5 py-1.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>
            </div>

            {/* Checkout Action Button (F4) */}
            <div className="p-3 bg-slate-50 border-t border-slate-200 shrink-0">
              <button
                onClick={handleOpenCashierCheckout}
                disabled={cartItems.length === 0}
                className="w-full py-3.5 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-bold text-sm rounded-xl shadow-md shadow-blue-600/30 transition-all flex items-center justify-center space-x-2"
                title="Proceed to payment & generate UPI QR (F4)"
              >
                <span>Checkout & Pay (F4)</span>
                <ArrowRight size={16} />
              </button>
            </div>
            </div>
          </div>
        </div>
      </div>

      {/* PRODUCT SEARCH MODAL (F3) */}
      {showProductSearch && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full p-6 border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center space-x-2">
                <PackageSearch className="text-blue-600" size={20} />
                <h3 className="font-bold text-slate-900 text-base">Search Products (F3)</h3>
              </div>
              <button onClick={() => setShowProductSearch(false)} className="text-slate-400 hover:text-slate-600">
                ✕
              </button>
            </div>

            <div className="mt-3 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
              <input
                type="text"
                autoFocus
                value={productSearchQuery}
                onChange={(e) => setProductSearchQuery(e.target.value)}
                placeholder="Search by name, barcode, or SKU..."
                className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>

            <div className="mt-3 max-h-60 overflow-y-auto divide-y divide-slate-100">
              {allProducts
                .filter(
                  (p) =>
                    p.name.toLowerCase().includes(productSearchQuery.toLowerCase()) ||
                    p.barcode.includes(productSearchQuery) ||
                    p.sku.toLowerCase().includes(productSearchQuery.toLowerCase())
                )
                .map((product) => (
                  <div
                    key={product.id}
                    onClick={() => {
                      handleProductScanned(product);
                      setShowProductSearch(false);
                      setProductSearchQuery('');
                    }}
                    className="p-2.5 hover:bg-blue-50 cursor-pointer rounded-lg flex items-center justify-between transition-colors"
                  >
                    <div>
                      <p className="text-xs font-bold text-slate-800">{product.name}</p>
                      <p className="text-[10px] font-mono text-slate-400">
                        {product.barcode} • Stock: {product.stock_quantity}
                      </p>
                    </div>
                    <span className="font-bold text-xs text-blue-600">
                      ₹{product.selling_price.toFixed(2)}
                    </span>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* CUSTOMER SEARCH MODAL (F6) */}
      {showCustomerSearch && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="font-bold text-slate-900 text-base">Select Customer (F6)</h3>
              <button onClick={() => setShowCustomerSearch(false)} className="text-slate-400 hover:text-slate-600">
                ✕
              </button>
            </div>

            <div className="mt-3 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
              <input
                type="text"
                autoFocus
                value={customerSearchQuery}
                onChange={(e) => setCustomerSearchQuery(e.target.value)}
                placeholder="Search by customer name or phone..."
                className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>

            <div className="mt-3 max-h-56 overflow-y-auto divide-y divide-slate-100">
              {allCustomers
                .filter(
                  (c) =>
                    c.name.toLowerCase().includes(customerSearchQuery.toLowerCase()) ||
                    c.phone.includes(customerSearchQuery)
                )
                .map((cust) => (
                  <div
                    key={cust.id}
                    onClick={() => {
                      setSelectedCustomer(cust);
                      setShowCustomerSearch(false);
                      setCustomerSearchQuery('');
                    }}
                    className={`p-2.5 hover:bg-blue-50 cursor-pointer rounded-lg flex items-center justify-between transition-colors ${
                      selectedCustomer.id === cust.id ? 'bg-blue-50 font-bold' : ''
                    }`}
                  >
                    <div>
                      <p className="text-xs font-bold text-slate-800">{cust.name}</p>
                      <p className="text-[10px] font-mono text-slate-400">{cust.phone}</p>
                    </div>
                    {selectedCustomer.id === cust.id && (
                      <Check size={16} className="text-blue-600" />
                    )}
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* ADD CUSTOMER MODAL */}
      {showAddCustomerModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="font-bold text-slate-900 text-base">Add New Customer</h3>
              <button onClick={() => setShowAddCustomerModal(false)} className="text-slate-400 hover:text-slate-600">
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateCustomer} className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Customer Name *</label>
                <input
                  type="text"
                  required
                  value={newCustomerName}
                  onChange={(e) => setNewCustomerName(e.target.value)}
                  placeholder="e.g. Ramesh Patil"
                  className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Mobile Phone Number *</label>
                <input
                  type="tel"
                  required
                  value={newCustomerPhone}
                  onChange={(e) => setNewCustomerPhone(e.target.value)}
                  placeholder="e.g. 9819012345"
                  className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none font-mono"
                />
              </div>

              <div className="flex justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddCustomerModal(false)}
                  className="px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg shadow-sm"
                >
                  Save & Select
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DYNAMIC UPI QR & CHECKOUT MODAL */}
      {showPaymentModal && (
        <PaymentModal
          invoiceNumber={upcomingInvoiceNumber}
          totalAmount={grandTotal}
          customer={selectedCustomer}
          settings={storeSettings}
          onClose={() => setShowPaymentModal(false)}
          onPaymentSuccess={handlePaymentCompleted}
        />
      )}

      {/* CONNECT CUSTOMER SCREEN QR MODAL */}
      {showConnectCustomerModal && (
        <ConnectCustomerModal
          sessionToken={liveSessionToken}
          session={liveSession}
          onClose={() => setShowConnectCustomerModal(false)}
          onDisconnect={handleDisconnectCustomer}
          onCreateNewSession={() => createNewBillingSession(cartItems)}
        />
      )}

      {/* MARK AS PAID VERIFICATION DIALOG */}
      {showMarkPaidDialog && (
        <MarkAsPaidDialog
          invoiceNumber={upcomingInvoiceNumber}
          totalAmount={grandTotal}
          defaultMethod="upi"
          onCancel={() => setShowMarkPaidDialog(false)}
          onConfirm={handleMarkSessionPaid}
        />
      )}

      {/* THERMAL RECEIPT & PRINT MODAL */}
      {showReceiptModal && activeInvoice && (
        <ThermalReceiptModal
          invoice={activeInvoice}
          settings={storeSettings}
          invoiceDownloadToken={invoiceDownloadToken}
          onClose={() => setShowReceiptModal(false)}
          onNewBill={handleNewBill}
        />
      )}
    </AppLayout>
  );
}
