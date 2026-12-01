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
import CustomerSessionPanel from '@/components/billing/CustomerSessionPanel';
import MarkAsPaidDialog from '@/components/billing/MarkAsPaidDialog';
import VoicePosAssistant from '@/components/billing/VoicePosAssistant';
import {
  ShoppingCart,
  Trash2,
  Plus,
  Minus,
  User,
  Search,
  Percent,
  RotateCcw,
  PackageSearch,
  Check,
  MonitorSmartphone,
  QrCode,
  ShieldCheck,
  Lock,
  ExternalLink,
  BellRing,
  Tag,
  Award,
} from 'lucide-react';
import {
  benzwellStore,
  DEFAULT_CUSTOMERS,
  DEFAULT_PRODUCTS,
  DEFAULT_SETTINGS,
} from '@/lib/storage/benzwell-store';
import { formatCurrency, calculateItemTax } from '@/lib/utils/format';
import { useDisplayRealtime } from '@/lib/realtime/useDisplayRealtime';
import { 
  Product, 
  CartItem, 
  Customer, 
  Invoice, 
  Payment, 
  PaymentMethod, 
  PermanentDisplayState
} from '@/types';

export default function BillingPage() {
  const [storeSettings, setStoreSettings] = useState(DEFAULT_SETTINGS);
  const [allProducts, setAllProducts] = useState(DEFAULT_PRODUCTS);
  const [allCustomers, setAllCustomers] = useState(DEFAULT_CUSTOMERS);
  
  // Active Customer
  const [selectedCustomer, setSelectedCustomer] = useState<Customer>(() => {
    const walkin = DEFAULT_CUSTOMERS.find((c) => c.phone === '9999999999');
    return walkin || DEFAULT_CUSTOMERS[0];
  });
  const [customerSearchQuery, setCustomerSearchQuery] = useState('');
  const [showCustomerSearch, setShowCustomerSearch] = useState(false);
  const [showAddCustomerModal, setShowAddCustomerModal] = useState(false);
  const [newCustomerName, setNewCustomerName] = useState('');
  const [newCustomerPhone, setNewCustomerPhone] = useState('');

  // Cart State
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [billDiscountPercent, setBillDiscountPercent] = useState<number>(0);
  const [couponCode, setCouponCode] = useState<string>('');
  const [appliedPromoDiscount, setAppliedPromoDiscount] = useState<number>(0);
  const [appliedPromoLabel, setAppliedPromoLabel] = useState<string>('');
  const [promoMsg, setPromoMsg] = useState<string>('');
  const [redeemPoints, setRedeemPoints] = useState<number>(0);
  const [notes, setNotes] = useState<string>('');

  // Product Search Modal (F3)
  const [showProductSearch, setShowProductSearch] = useState(false);
  const [productSearchQuery, setProductSearchQuery] = useState('');

  // Checkout & Payment Modals
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [activeInvoice, setActiveInvoice] = useState<Invoice | null>(null);
  const [showReceiptModal, setShowReceiptModal] = useState(false);
  const [invoiceDownloadToken, setInvoiceDownloadToken] = useState<string | null>(null);

  // Permanent Counter Customer Display State
  const [displayState, setDisplayState] = useState<PermanentDisplayState | null>(null);
  const [showMarkPaidDialog, setShowMarkPaidDialog] = useState(false);
  const [sessionToast, setSessionToast] = useState<{ type: 'info' | 'warning' | 'success'; message: string } | null>(null);
  const isFinalizingRef = useRef(false);

  const [mounted, setMounted] = useState(false);

  // Sync state with local store on client mount & subsequent changes (avoids SSR hydration mismatch)
  useEffect(() => {
    setMounted(true);
    setStoreSettings(benzwellStore.getSettings());
    setAllProducts(benzwellStore.getProducts());
    setAllCustomers(benzwellStore.getCustomers());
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

  // Build shop snapshot helper for display APIs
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

  const handleDisplayRealtime = useCallback((nextDisplay: PermanentDisplayState) => {
    setDisplayState(nextDisplay);
  }, []);

  useDisplayRealtime({
    storeSlug: 'benzwell-main',
    enabled: true,
    onUpdate: handleDisplayRealtime,
  });

  const isBillFrozen = displayState?.mode === 'PAYMENT_PENDING';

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
        if (!isBillFrozen) setShowProductSearch(true);
      } else if (e.key === 'F4') {
        e.preventDefault();
        if (cartItems.length > 0 && !isBillFrozen) {
          handleProceedToCheckout();
        } else if (isBillFrozen) {
          setShowMarkPaidDialog(true);
        }
      } else if (e.key === 'F6') {
        e.preventDefault();
        if (!isBillFrozen) setShowCustomerSearch(true);
      } else if (e.key === 'Escape') {
        setShowPaymentModal(false);
        setShowProductSearch(false);
        setShowCustomerSearch(false);
        setShowAddCustomerModal(false);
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
    if (isBillFrozen) {
      showNotice('warning', 'Bill is frozen for UPI payment! Cancel pending payment to edit items.');
      return;
    }
    setCartItems((prevItems) => {
      const existingIdx = prevItems.findIndex((item) => item.product.id === product.id);

      if (existingIdx !== -1) {
        const updated = [...prevItems];
        const currentItem = updated[existingIdx];
        const newQty = currentItem.quantity + quantityToAdd;
        updated[existingIdx] = computeCartItem(product, newQty, currentItem.discount_amount);
        return updated;
      } else {
        const newItem = computeCartItem(product, quantityToAdd, 0);
        return [newItem, ...prevItems];
      }
    });
  }, [isBillFrozen, showNotice]);

  // Update item quantity
  const handleUpdateQuantity = (productId: string, newQty: number) => {
    if (isBillFrozen) {
      showNotice('warning', 'Cancel pending payment before modifying quantities.');
      return;
    }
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
    if (isBillFrozen) {
      showNotice('warning', 'Cancel pending payment before removing items.');
      return;
    }
    setCartItems((prev) => prev.filter((item) => item.product.id !== productId));
  };

  // Clear cart with confirmation
  const handleClearCart = () => {
    if (cartItems.length === 0 || isBillFrozen) return;
    if (confirm('Are you sure you want to clear the active shopping cart?')) {
      setCartItems([]);
      setBillDiscountPercent(0);
    }
  };

  // Next invoice number (wait until client mount so SSR matches initial render)
  const upcomingInvoiceNumber = mounted
    ? `${storeSettings.invoice_prefix}${storeSettings.next_invoice_number}`
    : `${storeSettings.invoice_prefix}1001`;

  // Reset / New Bill (F1) -> Resets permanent customer display to WELCOME!
  const handleNewBill = async () => {
    setCartItems([]);
    setBillDiscountPercent(0);
    setCouponCode('');
    setAppliedPromoDiscount(0);
    setAppliedPromoLabel('');
    setPromoMsg('');
    setRedeemPoints(0);
    setNotes('');
    setShowPaymentModal(false);
    setShowReceiptModal(false);
    setShowMarkPaidDialog(false);
    setActiveInvoice(null);
    setInvoiceDownloadToken(null);
    isFinalizingRef.current = false;
    const walkin = allCustomers.find((c) => c.phone === '9999999999') || allCustomers[0];
    if (walkin) setSelectedCustomer(walkin);

    try {
      const res = await fetch('/api/display/new-bill', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          store_slug: 'benzwell-main',
          reason: 'cashier_new_bill',
        }),
      });
      if (res.ok) {
        const json = await res.json();
        if (json.display) setDisplayState(json.display);
      }
    } catch {
      // Offline mode - local reset still works
    }
  };

  // Cart Calculations (declared before display sync hook)
  const grossAmount = cartItems.reduce((sum, item) => sum + item.unit_price * item.quantity, 0);
  const itemsDiscount = cartItems.reduce((sum, item) => sum + item.discount_amount, 0);
  const billDiscount = Math.round(((grossAmount - itemsDiscount) * (billDiscountPercent / 100) + Number.EPSILON) * 100) / 100;
  const pointValueRs = storeSettings.point_value_inr ?? 1;
  const loyaltyDiscountRs = Math.round(redeemPoints * pointValueRs * 100) / 100;
  const extraDiscount = appliedPromoDiscount + loyaltyDiscountRs;
  const netAfterItems = Math.max(0, grossAmount - itemsDiscount);
  const effectiveBillDiscountPercent =
    netAfterItems > 0
      ? Math.min(100, billDiscountPercent + (extraDiscount / netAfterItems) * 100)
      : billDiscountPercent;
  const totalDiscount = Math.min(grossAmount, itemsDiscount + billDiscount + extraDiscount);

  const totalTaxable = cartItems.reduce((sum, item) => sum + item.taxable_amount, 0);
  const totalCgst = cartItems.reduce((sum, item) => sum + item.cgst_amount, 0);
  const totalSgst = cartItems.reduce((sum, item) => sum + item.sgst_amount, 0);
  const totalIgst = cartItems.reduce((sum, item) => sum + item.igst_amount, 0);
  const totalTax = totalCgst + totalSgst + totalIgst;

  const rawTotal = Math.max(0, grossAmount - totalDiscount);
  const roundOff = Math.round((Math.round(rawTotal) - rawTotal + Number.EPSILON) * 100) / 100;
  const grandTotal = Math.round(rawTotal);

  const totalUnits = cartItems.reduce((sum, item) => sum + item.quantity, 0);

  // Sync cart, discounts, customer, and shop info to Permanent Customer Display in real time
  useEffect(() => {
    if (
      displayState?.mode === 'PAYMENT_PENDING' ||
      displayState?.mode === 'PAID_SUCCESS'
    ) {
      return;
    }

    const timer = setTimeout(() => {
      const profile = benzwellStore.getProfile();
      fetch('/api/display/sync-cart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          store_slug: 'benzwell-main',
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
          discount_percent: effectiveBillDiscountPercent,
          additional_charges: 0,
          customer_name: selectedCustomer?.name || 'Walk-in Customer',
          customer_phone: selectedCustomer?.phone || '',
          invoice_number: upcomingInvoiceNumber,
          upi_vpa: storeSettings.upi_vpa,
          upi_merchant_name: storeSettings.upi_merchant_name,
          upi_instructions: storeSettings.upi_instructions,
          created_by: profile.full_name,
          shop: buildShopSnapshot(),
        }),
      })
        .then(async (res) => {
          if (res.ok) {
            const json = await res.json();
            if (json.display) setDisplayState(json.display);
          }
        })
        .catch(() => {
          // Offline mode - local cart continues uninterrupted
        });
    }, 80);

    return () => clearTimeout(timer);
  }, [
    cartItems,
    effectiveBillDiscountPercent,
    selectedCustomer,
    upcomingInvoiceNumber,
    storeSettings,
    buildShopSnapshot,
    displayState?.mode,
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

  const handleApplyCoupon = async () => {
    if (isBillFrozen || cartItems.length === 0) return;
    setPromoMsg('');
    try {
      const res = await fetch('/api/promotions/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cartItems,
          grossSubtotal: netAfterItems,
          promotions: benzwellStore.getPromotions(),
          couponCode: couponCode.trim() || undefined,
          customerTier: selectedCustomer.loyalty_tier || 'bronze',
        }),
      });
      const data = await res.json();
      if (data.rejectedReason) {
        setAppliedPromoDiscount(0);
        setAppliedPromoLabel('');
        setPromoMsg(data.rejectedReason);
      } else {
        setAppliedPromoDiscount(data.totalPromoDiscount || 0);
        const names = (data.appliedPromotions || []).map((a: { name: string }) => a.name).join(', ');
        setAppliedPromoLabel(names);
        setPromoMsg(
          data.totalPromoDiscount > 0
            ? `Applied ${names}: -${formatCurrency(data.totalPromoDiscount)}`
            : 'No eligible active promotions matched current cart.'
        );
      }
    } catch {
      setPromoMsg('Could not validate promotion.');
    }
  };

  const handleDiscountInputChange = (nextPct: number) => {
    const clean = Math.min(100, Math.max(0, isNaN(nextPct) ? 0 : nextPct));
    const currentRole = benzwellStore.getProfile().role;
    const cap = storeSettings.max_cashier_discount_pct ?? 10;
    if (currentRole === 'cashier' && clean > cap) {
      showNotice('warning', `Cashier discount limit is ${cap}%. Owner/Manager role required for higher discounts.`);
      setBillDiscountPercent(cap);
      return;
    }
    setBillDiscountPercent(clean);
  };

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
      discount_percent: Math.round(effectiveBillDiscountPercent * 100) / 100,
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
      notes: [appliedPromoLabel ? `Promo: ${appliedPromoLabel}` : '', notes].filter(Boolean).join(' | '),
      loyalty_points_redeemed: redeemPoints,
      print_count: 1,
      is_cancelled: false,
      items: invoiceItemsPayload as unknown as Invoice['items'],
      payments,
    });

    setActiveInvoice(newInvoice);
    return newInvoice;
  };

  // Cashier clicks PROCEED TO CHECKOUT -> Freezes bill & displays SCAN & PAY UPI QR on /customer-screen
  const handleProceedToCheckout = async () => {
    if (cartItems.length === 0) return;
    const profile = benzwellStore.getProfile();
    try {
      const res = await fetch('/api/display/proceed-checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          store_slug: 'benzwell-main',
          invoice_number: upcomingInvoiceNumber,
          customer_name: selectedCustomer?.name || 'Walk-in Customer',
          customer_phone: selectedCustomer?.phone || '',
          shop: buildShopSnapshot(),
          upi_vpa: storeSettings.upi_vpa,
          upi_merchant_name: storeSettings.upi_merchant_name,
          upi_instructions: storeSettings.upi_instructions,
          created_by: profile.full_name,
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
          discount_percent: effectiveBillDiscountPercent,
          additional_charges: 0,
        }),
      });
      const json = await res.json();
      if (res.ok && json.display) {
        setDisplayState(json.display);
        showNotice('success', 'Customer display switched to SCAN & PAY with Dynamic UPI QR!');
      } else {
        showNotice('warning', json.error || 'Could not start checkout.');
      }
    } catch {
      showNotice('warning', 'Network error pushing checkout to customer display. Opening local payment modal.');
      setShowPaymentModal(true);
    }
  };

  // Cancel pending UPI payment so cashier can edit the bill and generate a fresh QR
  const handleCancelPendingPayment = async () => {
    try {
      const res = await fetch('/api/display/cancel-payment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ store_slug: 'benzwell-main' }),
      });
      const json = await res.json();
      if (res.ok && json.display) {
        setDisplayState(json.display);
        showNotice('info', 'Pending payment cancelled. You can now modify items and regenerate QR.');
      }
    } catch {
      showNotice('warning', 'Could not cancel pending payment.');
    }
  };

  // Triggered when Cashier confirms "Have you received and verified the payment?" -> YES, PAYMENT RECEIVED
  const handleConfirmPaymentDone = async ({
    payment_method,
    utr_reference,
  }: {
    payment_method: PaymentMethod;
    utr_reference?: string;
  }) => {
    const currentProfile = benzwellStore.getProfile();
    const res = await fetch('/api/display/payment-done', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        store_slug: 'benzwell-main',
        confirmed: true,
        payment_method,
        utr_reference,
        verified_by: `${currentProfile.full_name} (${currentProfile.role})`,
        verifier_role: currentProfile.role,
        invoice_number: upcomingInvoiceNumber,
        customer_name: selectedCustomer?.name || 'Walk-in Customer',
        customer_phone: selectedCustomer?.phone || '',
        shop: buildShopSnapshot(),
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
        discount_percent: effectiveBillDiscountPercent,
      }),
    });

    const json = await res.json();
    if (!res.ok) {
      throw new Error(json.error || 'Payment confirmation failed.');
    }

    setDisplayState(json.display);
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
    showNotice('success', 'PAYMENT DONE! Customer display updated with final invoice & download QR.');
  };

  const handleCancelBill = async () => {
    if (!confirm('Cancel this bill and notify the customer display?')) return;
    try {
      const res = await fetch('/api/display/cancel-bill', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ store_slug: 'benzwell-main', reason: 'Cancelled by cashier' }),
      });
      if (res.ok) {
        const json = await res.json();
        setDisplayState(json.display);
      }
    } catch {
      // ignore
    }
    setCartItems([]);
    setBillDiscountPercent(0);
    setNotes('');
    showNotice('warning', 'Bill cancelled.');
  };

  // Complete Payment via Cash/Card/Split PaymentModal (syncs permanent customer display!)
  const handlePaymentCompleted = async (payments: Payment[], primaryMethod: PaymentMethod) => {
    let dlToken: string | null = null;
    try {
      const currentProfile = benzwellStore.getProfile();
      const res = await fetch('/api/display/payment-done', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          store_slug: 'benzwell-main',
          confirmed: true,
          payment_method: primaryMethod,
          utr_reference: payments[0]?.utr_number,
          verified_by: `${currentProfile.full_name} (${currentProfile.role})`,
          verifier_role: currentProfile.role,
          invoice_number: upcomingInvoiceNumber,
          customer_name: selectedCustomer?.name || 'Walk-in Customer',
          customer_phone: selectedCustomer?.phone || '',
          shop: buildShopSnapshot(),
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
        }),
      });
      if (res.ok) {
        const json = await res.json();
        setDisplayState(json.display);
        dlToken = json.invoiceDownloadToken || null;
        setInvoiceDownloadToken(dlToken);
      }
    } catch {
      // Offline fallback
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
          </div>

          <div className="flex items-center space-x-2">
            <a
              href="/customer-screen"
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 text-xs font-bold rounded-lg border bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-300 flex items-center space-x-1.5 transition-all"
              title="Open Permanent Counter Customer Display"
            >
              <MonitorSmartphone size={14} />
              <span>Customer Display</span>
              <ExternalLink size={12} />
            </a>

            <button
              onClick={() => !isBillFrozen && setShowProductSearch(true)}
              disabled={isBillFrozen}
              className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-slate-700 text-xs font-semibold rounded-lg border border-slate-200 flex items-center space-x-1.5 transition-colors"
              title="Search product catalog (F3)"
            >
              <PackageSearch size={14} className="text-blue-600" />
              <span>Find Product (F3)</span>
            </button>

            <button
              onClick={handleNewBill}
              className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg shadow-sm flex items-center space-x-1.5 transition-all"
              title="Complete previous bill & reset customer display for next customer (F1)"
            >
              <RotateCcw size={13} />
              <span>NEW BILL (F1)</span>
            </button>
          </div>
        </div>

        {/* VOICE POS ASSISTANT BAR */}
        <VoicePosAssistant
          products={allProducts}
          todaySales={
            mounted
              ? benzwellStore
                  .getInvoices()
                  .filter(
                    (i) =>
                      !i.is_cancelled &&
                      i.invoice_date.slice(0, 10) ===
                        new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
                  )
                  .reduce((s, i) => s + i.grand_total, 0)
              : 0
          }
          todayBillCount={
            mounted
              ? benzwellStore
                  .getInvoices()
                  .filter(
                    (i) =>
                      !i.is_cancelled &&
                      i.invoice_date.slice(0, 10) ===
                        new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
                  ).length
              : 0
          }
          cartCount={totalUnits}
          cartTotal={grandTotal}
          isFrozen={isBillFrozen}
          onAddProductByQuantity={(prod, qty) => {
            handleProductScanned(prod, qty);
            showNotice('success', `Voice added ${qty} × ${prod.name}`);
          }}
          onSearchQuery={(q) => {
            setProductSearchQuery(q);
            setShowProductSearch(true);
          }}
          onRemoveLastItem={() => {
            if (cartItems.length > 0) {
              handleRemoveItem(cartItems[0].id);
            }
          }}
          onApplyDiscountRupees={(rupees) => {
            if (netAfterItems > 0) {
              const pct = Math.min(100, Math.round((rupees / netAfterItems) * 10000) / 100);
              handleDiscountInputChange(pct);
            }
          }}
          onShowSummaryToast={(msg) => showNotice('info', msg)}
        />

        {/* REAL-TIME CHECKOUT / FROZEN PAYMENT BANNER */}
        {(sessionToast || isBillFrozen) && (
          <div
            className={`px-4 py-2.5 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-xs font-semibold shrink-0 ${
              isBillFrozen
                ? 'bg-amber-50 border-amber-300 text-amber-950'
                : sessionToast?.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : sessionToast?.type === 'warning'
                ? 'bg-amber-50 border-amber-200 text-amber-900'
                : 'bg-blue-50 border-blue-200 text-blue-900'
            }`}
          >
            <div className="flex items-center space-x-2">
              {isBillFrozen ? (
                <Lock size={15} className="shrink-0 text-amber-700" />
              ) : (
                <BellRing size={15} className="shrink-0" />
              )}
              <span>
                {isBillFrozen
                  ? `PAYMENT PENDING — Amount: ${formatCurrency(grandTotal)}. Bill is frozen while customer scans UPI QR.`
                  : sessionToast?.message}
              </span>
            </div>

            {isBillFrozen && (
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => setShowMarkPaidDialog(true)}
                  className="px-3.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-extrabold flex items-center space-x-1 shadow-sm"
                >
                  <ShieldCheck size={13} />
                  <span>PAYMENT DONE</span>
                </button>
                <button
                  onClick={handleCancelPendingPayment}
                  className="px-3 py-1 bg-white hover:bg-rose-50 text-rose-700 border border-rose-200 rounded-lg font-bold"
                >
                  Cancel &amp; Edit Bill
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
                              disabled={isBillFrozen}
                              value={item.quantity}
                              onChange={(e) => handleUpdateQuantity(item.id, parseInt(e.target.value) || 1)}
                              className="w-10 text-center font-bold text-xs bg-transparent focus:outline-none disabled:opacity-60"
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
                  disabled={isBillFrozen}
                  className="text-rose-600 hover:text-rose-700 disabled:opacity-40 font-semibold text-xs flex items-center space-x-1"
                >
                  <Trash2 size={12} />
                  <span>Clear Cart</span>
                </button>
              </div>
            )}
          </div>

          {/* COLUMN 3: CUSTOMER SESSION CONTROLS + BILL SUMMARY & CHECKOUT (3 cols) */}
          <div className="lg:col-span-3 flex flex-col h-full gap-2.5 min-h-0 overflow-hidden">
            {/* Permanent Customer Display Control Panel */}
            <div className="shrink-0">
              <CustomerSessionPanel
                display={displayState}
                hasCartItems={cartItems.length > 0}
                grandTotal={grandTotal}
                onProceedToCheckout={handleProceedToCheckout}
                onCancelPendingPayment={handleCancelPendingPayment}
                onOpenPaymentDone={() => setShowMarkPaidDialog(true)}
                onCancelBill={handleCancelBill}
                onNewBill={handleNewBill}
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
                    disabled={isBillFrozen}
                    value={billDiscountPercent || ''}
                    placeholder="0"
                    onChange={(e) => handleDiscountInputChange(parseFloat(e.target.value) || 0)}
                    className="w-16 px-2 py-1 text-right text-xs border border-slate-300 rounded font-bold focus:ring-1 focus:ring-blue-500 focus:outline-none disabled:bg-slate-100 disabled:opacity-60"
                  />
                </div>

                {/* Coupon / Promotion Code */}
                <div className="flex items-center gap-1.5 pt-1">
                  <div className="relative flex-1">
                    <Tag size={12} className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      disabled={isBillFrozen || cartItems.length === 0}
                      value={couponCode}
                      onChange={(e) => setCouponCode(e.target.value)}
                      placeholder="Promo coupon (e.g. BENZ10)"
                      className="w-full pl-6 pr-2 py-1 text-[11px] font-mono uppercase border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:bg-slate-100"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={isBillFrozen || cartItems.length === 0}
                    onClick={handleApplyCoupon}
                    className="px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded text-[11px] font-bold disabled:opacity-50"
                  >
                    Apply
                  </button>
                </div>
                {promoMsg && (
                  <p className="text-[10px] font-medium text-indigo-700">{promoMsg}</p>
                )}

                {/* Loyalty Points Redemption */}
                {(selectedCustomer.loyalty_points || 0) >= (storeSettings.min_redemption_points ?? 50) && (
                  <div className="p-2 rounded-lg bg-amber-50 border border-amber-200 space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-amber-800 flex items-center space-x-1">
                        <Award size={12} />
                        <span>Redeem ({selectedCustomer.loyalty_points} pts)</span>
                      </span>
                      <button
                        type="button"
                        disabled={isBillFrozen}
                        onClick={() =>
                          setRedeemPoints(
                            redeemPoints > 0
                              ? 0
                              : Math.min(
                                  selectedCustomer.loyalty_points || 0,
                                  Math.floor(netAfterItems / (storeSettings.point_value_inr ?? 1))
                                )
                          )
                        }
                        className="px-2 py-0.5 rounded bg-amber-600 hover:bg-amber-700 text-white font-bold text-[10px]"
                      >
                        {redeemPoints > 0 ? 'Remove' : 'Redeem Max'}
                      </button>
                    </div>
                    {redeemPoints > 0 && (
                      <p className="text-[10px] text-amber-800 font-semibold">
                        Using {redeemPoints} pts (-{formatCurrency(loyaltyDiscountRs)})
                      </p>
                    )}
                  </div>
                )}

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

            {/* Checkout Action Buttons */}
            <div className="p-3 bg-slate-50 border-t border-slate-200 shrink-0 space-y-2">
              {isBillFrozen ? (
                <button
                  onClick={() => setShowMarkPaidDialog(true)}
                  className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-sm rounded-xl shadow-md shadow-emerald-600/30 transition-all flex items-center justify-center space-x-2"
                >
                  <ShieldCheck size={17} />
                  <span>PAYMENT DONE</span>
                </button>
              ) : displayState?.mode === 'PAID_SUCCESS' ? (
                <button
                  onClick={handleNewBill}
                  className="w-full py-3.5 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-sm rounded-xl shadow-md transition-all flex items-center justify-center space-x-2"
                >
                  <RotateCcw size={16} />
                  <span>NEW BILL (F1)</span>
                </button>
              ) : (
                <>
                  <button
                    onClick={handleProceedToCheckout}
                    disabled={cartItems.length === 0}
                    className="w-full py-3.5 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-extrabold text-sm rounded-xl shadow-md shadow-blue-600/30 transition-all flex items-center justify-center space-x-2"
                    title="Freeze bill & display Dynamic UPI QR on Customer Display (F4)"
                  >
                    <QrCode size={16} />
                    <span>PROCEED TO CHECKOUT</span>
                  </button>
                  <button
                    onClick={() => setShowPaymentModal(true)}
                    disabled={cartItems.length === 0}
                    className="w-full py-2 bg-white hover:bg-slate-100 disabled:opacity-40 text-slate-700 border border-slate-300 font-bold text-xs rounded-xl transition-all"
                  >
                    Cash / Card / Split Checkout
                  </button>
                </>
              )}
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

      {/* PAYMENT DONE VERIFICATION DIALOG */}
      {showMarkPaidDialog && (
        <MarkAsPaidDialog
          invoiceNumber={upcomingInvoiceNumber}
          totalAmount={grandTotal}
          defaultMethod="upi"
          onCancel={() => setShowMarkPaidDialog(false)}
          onConfirm={handleConfirmPaymentDone}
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
