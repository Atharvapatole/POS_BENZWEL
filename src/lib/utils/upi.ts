// =====================================================================
// BENZWELL POS - Dynamic UPI QR Generator
// Specifications: NPCI UPI Deep-Link Format (upi://pay?...)
// =====================================================================

import QRCode from 'qrcode';

export interface UPIPaymentParams {
  vpa: string;            // Virtual Payment Address (e.g., benzwell@upi)
  merchantName: string;   // Merchant Business Name (e.g., BENZWELL STORE)
  amount: number;         // Exact bill amount (e.g., 499.00)
  invoiceNumber: string;  // Transaction reference / Invoice ID
  transactionNote?: string;
}

/**
 * Builds standard NPCI compliant UPI Intent URI
 * Example: upi://pay?pa=benzwell@upi&pn=BENZWELL%20STORE&am=499.00&cu=INR&tn=Invoice%20BENZ-1001&tr=BENZ-1001
 */
export function buildUPIPaymentURI(params: UPIPaymentParams): string {
  const { vpa, merchantName, amount, invoiceNumber, transactionNote } = params;

  // Format amount to exact 2 decimal places
  const formattedAmount = Number(amount).toFixed(2);
  const note = transactionNote || `Invoice ${invoiceNumber}`;

  const queryParams = new URLSearchParams({
    pa: vpa.trim(),
    pn: merchantName.trim(),
    am: formattedAmount,
    cu: 'INR',
    tn: note,
    tr: invoiceNumber.replace(/[^a-zA-Z0-9_-]/g, ''),
  });

  return `upi://pay?${queryParams.toString()}`;
}

/**
 * Generates an SVG or PNG Data URL representing the UPI QR Code
 */
export async function generateUPIQRCodeDataURL(params: UPIPaymentParams): Promise<string> {
  const uri = buildUPIPaymentURI(params);
  
  try {
    const dataUrl = await QRCode.toDataURL(uri, {
      width: 320,
      margin: 2,
      color: {
        dark: '#0B132B', // Benzwell Deep Charcoal
        light: '#FFFFFF',
      },
      errorCorrectionLevel: 'M',
    });
    return dataUrl;
  } catch (err) {
    console.error('Failed to generate UPI QR Code:', err);
    throw new Error('QR Code generation failed');
  }
}

/**
 * Validates UPI VPA format (e.g., username@bank, shop.pos@okaxis)
 */
export function isValidUPIVpa(vpa: string): boolean {
  if (!vpa) return false;
  const regex = /^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z0-9]{2,64}$/;
  return regex.test(vpa.trim());
}
