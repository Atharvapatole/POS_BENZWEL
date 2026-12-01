// =====================================================================
// BENZWELL POS - Formatting & Tax Calculation Utilities
// Currency: INR (₹), Timezone: Asia/Kolkata
// =====================================================================

export function formatCurrency(amount: number): string {
  const rounded = Math.round((amount + Number.EPSILON) * 100) / 100;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(rounded);
}

export function formatNumber(val: number): string {
  return new Intl.NumberFormat('en-IN').format(val);
}

export function formatDateTime(dateString?: string): string {
  if (!dateString) return '-';
  const date = new Date(dateString);
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date);
}

export function formatDate(dateString?: string): string {
  if (!dateString) return '-';
  const date = new Date(dateString);
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  }).format(date);
}

export interface TaxCalculationResult {
  taxableAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  totalTax: number;
  finalPrice: number;
}

/**
 * Calculates GST components for a given selling price, quantity, discount, and tax rate.
 * Supports intra-state (CGST + SGST) and inter-state (IGST).
 * Products in Indian retail stores usually have prices inclusive of GST.
 */
export function calculateItemTax(
  unitPrice: number,
  quantity: number,
  discountAmount: number = 0,
  gstRate: number = 0,
  isInterState: boolean = false
): TaxCalculationResult {
  const gross = Math.max(0, unitPrice * quantity - discountAmount);
  
  if (gstRate <= 0) {
    return {
      taxableAmount: gross,
      cgstAmount: 0,
      sgstAmount: 0,
      igstAmount: 0,
      totalTax: 0,
      finalPrice: gross,
    };
  }

  // Assuming Retail MRP/Selling Price is GST-Inclusive:
  // Taxable = Gross / (1 + Rate / 100)
  // Tax = Gross - Taxable
  const taxableAmount = gross / (1 + gstRate / 100);
  const totalTax = gross - taxableAmount;

  let cgstAmount = 0;
  let sgstAmount = 0;
  let igstAmount = 0;

  if (isInterState) {
    igstAmount = totalTax;
  } else {
    cgstAmount = totalTax / 2;
    sgstAmount = totalTax / 2;
  }

  return {
    taxableAmount: Math.round((taxableAmount + Number.EPSILON) * 100) / 100,
    cgstAmount: Math.round((cgstAmount + Number.EPSILON) * 100) / 100,
    sgstAmount: Math.round((sgstAmount + Number.EPSILON) * 100) / 100,
    igstAmount: Math.round((igstAmount + Number.EPSILON) * 100) / 100,
    totalTax: Math.round((totalTax + Number.EPSILON) * 100) / 100,
    finalPrice: Math.round((gross + Number.EPSILON) * 100) / 100,
  };
}
