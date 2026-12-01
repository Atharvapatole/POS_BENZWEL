// =====================================================================
// BENZWELL POS - PDF Invoice & Receipt Generator
// Engine: jsPDF + autoTable
// =====================================================================

import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Invoice, StoreSettings } from '@/types';
import { formatCurrency, formatDateTime } from './format';

export function generateA4InvoicePDF(invoice: Invoice, settings: StoreSettings): jsPDF {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();

  // Header Banner
  doc.setFillColor(11, 19, 43); // Benzwell Navy
  doc.rect(0, 0, pageWidth, 32, 'F');

  // Brand Name
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(22);
  doc.setFont('helvetica', 'bold');
  doc.text('BENZWELL POS', 14, 18);

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text('Retail Billing & Point of Sale System', 14, 25);

  // Invoice Title
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text('TAX INVOICE', pageWidth - 14, 18, { align: 'right' });

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(`# ${invoice.invoice_number}`, pageWidth - 14, 25, { align: 'right' });

  // Store & Customer Columns
  let y = 42;
  doc.setTextColor(30, 41, 59);

  // Store Details (Left)
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text(settings.business_name || 'BENZWELL SUPERMARKET', 14, y);

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.text(`${settings.address}, ${settings.city}, ${settings.state} - ${settings.state_code}`, 14, y + 5);
  doc.text(`Phone: ${settings.phone} | Email: ${settings.email}`, 14, y + 10);
  if (settings.gstin) {
    doc.text(`GSTIN: ${settings.gstin}`, 14, y + 15);
  }

  // Invoice & Customer Details (Right)
  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.text('Invoice Details:', pageWidth - 80, y);
  doc.setFont('helvetica', 'normal');
  doc.text(`Date & Time: ${formatDateTime(invoice.invoice_date)}`, pageWidth - 80, y + 5);
  doc.text(`Cashier: ${invoice.cashier_name}`, pageWidth - 80, y + 10);
  doc.text(`Payment: ${invoice.payment_method.toUpperCase()} (${invoice.payment_status.toUpperCase()})`, pageWidth - 80, y + 15);

  y += 24;
  doc.setDrawColor(226, 232, 240);
  doc.line(14, y, pageWidth - 14, y);

  y += 6;
  doc.setFont('helvetica', 'bold');
  doc.text('Billed To:', 14, y);
  doc.setFont('helvetica', 'normal');
  doc.text(`${invoice.customer_name} ${invoice.customer_phone ? `(${invoice.customer_phone})` : ''}`, 35, y);

  // Items Table
  const tableData = (invoice.items || []).map((item, idx) => [
    idx + 1,
    item.product_name,
    item.hsn_code || '-',
    item.quantity,
    item.unit_price.toFixed(2),
    `${item.gst_rate}%`,
    (item.cgst_amount + item.sgst_amount + item.igst_amount).toFixed(2),
    item.total_amount.toFixed(2),
  ]);

  autoTable(doc, {
    startY: y + 6,
    head: [['#', 'Item Description', 'HSN', 'Qty', 'Rate', 'GST', 'Tax Amt', 'Total']],
    body: tableData,
    theme: 'striped',
    headStyles: {
      fillColor: [28, 37, 65],
      textColor: [255, 255, 255],
      fontSize: 9,
      fontStyle: 'bold',
    },
    bodyStyles: {
      fontSize: 8.5,
      textColor: [15, 23, 42],
    },
    columnStyles: {
      0: { cellWidth: 10, halign: 'center' },
      1: { cellWidth: 'auto' },
      2: { cellWidth: 20, halign: 'center' },
      3: { cellWidth: 15, halign: 'center' },
      4: { cellWidth: 22, halign: 'right' },
      5: { cellWidth: 18, halign: 'center' },
      6: { cellWidth: 24, halign: 'right' },
      7: { cellWidth: 26, halign: 'right' },
    },
    margin: { left: 14, right: 14 },
  });

  // Totals Area
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const finalY = (doc as any).lastAutoTable.finalY + 8;
  const rightColX = pageWidth - 14;

  doc.setFontSize(9);
  doc.text('Subtotal:', rightColX - 50, finalY);
  doc.text(formatCurrency(invoice.subtotal), rightColX, finalY, { align: 'right' });

  if (invoice.discount_amount > 0) {
    doc.text('Discount:', rightColX - 50, finalY + 5);
    doc.text(`-${formatCurrency(invoice.discount_amount)}`, rightColX, finalY + 5, { align: 'right' });
  }

  doc.text('Taxable Amount:', rightColX - 50, finalY + 10);
  doc.text(formatCurrency(invoice.taxable_amount), rightColX, finalY + 10, { align: 'right' });

  doc.text('Total GST:', rightColX - 50, finalY + 15);
  doc.text(formatCurrency(invoice.total_tax), rightColX, finalY + 15, { align: 'right' });

  if (invoice.round_off !== 0) {
    doc.text('Round Off:', rightColX - 50, finalY + 20);
    doc.text(formatCurrency(invoice.round_off), rightColX, finalY + 20, { align: 'right' });
  }

  doc.setFillColor(241, 245, 249);
  doc.rect(rightColX - 55, finalY + 24, 55, 10, 'F');
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(11, 19, 43);
  doc.text('Grand Total:', rightColX - 50, finalY + 31);
  doc.text(formatCurrency(invoice.grand_total), rightColX, finalY + 31, { align: 'right' });

  // Footer / Terms
  const footerY = doc.internal.pageSize.getHeight() - 25;
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  doc.text(settings.terms_and_conditions || 'Goods once sold will not be taken back.', 14, footerY);
  doc.text('Thank you for choosing BENZWELL POS!', 14, footerY + 12);

  return doc;
}
