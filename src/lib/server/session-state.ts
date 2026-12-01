import { BillingSessionStatus, SessionCartItem } from '@/types';
import { calculateItemTax } from '@/lib/utils/format';

export const VALID_STATUS_TRANSITIONS: Record<BillingSessionStatus, BillingSessionStatus[]> = {
  CREATED: ['CUSTOMER_CONNECTED', 'BILLING_IN_PROGRESS', 'CHECKOUT_REQUESTED', 'CHECKOUT_APPROVED', 'PAYMENT_PENDING', 'CANCELLED', 'EXPIRED'],
  CUSTOMER_CONNECTED: ['BILLING_IN_PROGRESS', 'CHECKOUT_REQUESTED', 'CHECKOUT_APPROVED', 'PAYMENT_PENDING', 'CANCELLED', 'EXPIRED'],
  BILLING_IN_PROGRESS: ['CHECKOUT_REQUESTED', 'CHECKOUT_APPROVED', 'PAYMENT_PENDING', 'CANCELLED', 'EXPIRED'],
  CHECKOUT_REQUESTED: ['CHECKOUT_APPROVED', 'BILLING_IN_PROGRESS', 'PAYMENT_PENDING', 'CANCELLED', 'EXPIRED'],
  CHECKOUT_APPROVED: ['PAYMENT_PENDING', 'BILLING_IN_PROGRESS', 'PAID', 'CANCELLED', 'EXPIRED'],
  PAYMENT_PENDING: ['PAID', 'BILLING_IN_PROGRESS', 'CANCELLED', 'EXPIRED'],
  PAID: ['INVOICE_READY', 'COMPLETED'],
  INVOICE_READY: ['COMPLETED'],
  COMPLETED: [],
  CANCELLED: [],
  EXPIRED: [],
};

export function canTransitionStatus(
  from: BillingSessionStatus,
  to: BillingSessionStatus
): boolean {
  if (from === to) return true;
  const allowed = VALID_STATUS_TRANSITIONS[from] || [];
  return allowed.includes(to);
}

export function isTerminalStatus(status: BillingSessionStatus): boolean {
  return status === 'COMPLETED' || status === 'CANCELLED' || status === 'EXPIRED';
}

export interface ServerRecalculatedTotals {
  items: SessionCartItem[];
  subtotal: number;
  discount_percent: number;
  discount_amount: number;
  taxable_amount: number;
  cgst_amount: number;
  sgst_amount: number;
  igst_amount: number;
  total_tax: number;
  additional_charges: number;
  round_off: number;
  grand_total: number;
}

export interface CartItemInput {
  product_id: string;
  product_name: string;
  barcode?: string;
  sku?: string;
  hsn_code?: string;
  image_url?: string;
  unit?: string;
  quantity: number;
  unit_price: number;
  mrp?: number;
  discount_amount?: number;
  gst_rate?: number;
}

/**
 * Authoritatively recalculates line-item taxes, discounts, round-off, and grand total on the server.
 */
export function recalculateSessionTotals(
  rawItems: CartItemInput[],
  discountPercent = 0,
  additionalCharges = 0,
  isInterState = false
): ServerRecalculatedTotals {
  const safeDiscountPercent = Math.min(100, Math.max(0, Number(discountPercent) || 0));
  const safeAdditional = Math.max(0, Number(additionalCharges) || 0);

  const items: SessionCartItem[] = (rawItems || [])
    .filter((it) => it && it.product_id && Number(it.quantity) > 0)
    .map((it) => {
      const qty = Math.max(1, Math.floor(Number(it.quantity)));
      const unitPrice = Math.max(0, Number(it.unit_price) || 0);
      const mrp = Math.max(unitPrice, Number(it.mrp) || unitPrice);
      const lineDiscount = Math.max(0, Number(it.discount_amount) || 0);
      const gstRate = Math.max(0, Number(it.gst_rate) || 0);
      const tax = calculateItemTax(unitPrice, qty, lineDiscount, gstRate, isInterState);

      return {
        product_id: String(it.product_id),
        product_name: String(it.product_name || 'Item').slice(0, 200),
        barcode: it.barcode ? String(it.barcode).slice(0, 100) : undefined,
        sku: it.sku ? String(it.sku).slice(0, 100) : undefined,
        hsn_code: it.hsn_code ? String(it.hsn_code).slice(0, 50) : undefined,
        image_url: it.image_url ? String(it.image_url).slice(0, 500) : undefined,
        unit: it.unit ? String(it.unit).slice(0, 30) : 'pcs',
        quantity: qty,
        unit_price: round2(unitPrice),
        mrp: round2(mrp),
        discount_amount: round2(lineDiscount),
        taxable_amount: tax.taxableAmount,
        gst_rate: gstRate,
        cgst_amount: tax.cgstAmount,
        sgst_amount: tax.sgstAmount,
        igst_amount: tax.igstAmount,
        total_tax: tax.totalTax,
        total_amount: tax.finalPrice,
      };
    });

  const subtotal = round2(items.reduce((s, it) => s + it.unit_price * it.quantity, 0));
  const lineDiscounts = round2(items.reduce((s, it) => s + it.discount_amount, 0));
  const billDiscount = round2((subtotal - lineDiscounts) * (safeDiscountPercent / 100));
  const discount_amount = round2(lineDiscounts + billDiscount);

  // Scale taxable/tax proportionally if bill-level discount applies
  const afterLine = Math.max(0.01, subtotal - lineDiscounts);
  const billFactor = subtotal > 0 ? Math.max(0, subtotal - discount_amount) / afterLine : 1;

  const taxable_amount = round2(items.reduce((s, it) => s + it.taxable_amount, 0) * billFactor);
  const cgst_amount = round2(items.reduce((s, it) => s + it.cgst_amount, 0) * billFactor);
  const sgst_amount = round2(items.reduce((s, it) => s + it.sgst_amount, 0) * billFactor);
  const igst_amount = round2(items.reduce((s, it) => s + it.igst_amount, 0) * billFactor);
  const total_tax = round2(cgst_amount + sgst_amount + igst_amount);

  const rawTotal = Math.max(0, subtotal - discount_amount + safeAdditional);
  const grand_total = Math.round(rawTotal);
  const round_off = round2(grand_total - rawTotal);

  return {
    items,
    subtotal,
    discount_percent: safeDiscountPercent,
    discount_amount,
    taxable_amount,
    cgst_amount,
    sgst_amount,
    igst_amount,
    total_tax,
    additional_charges: round2(safeAdditional),
    round_off,
    grand_total,
  };
}

function round2(val: number): number {
  return Math.round((val + Number.EPSILON) * 100) / 100;
}
