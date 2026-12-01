'use client';

// =====================================================================
// BENZWELL POS - Sales History & Invoice Archive
// =====================================================================

import React, { useState, useEffect } from 'react';
import AppLayout from '@/components/layout/AppLayout';
import { History, Search, Printer, Download, ArrowUpRight, Filter, Receipt } from 'lucide-react';
import { benzwellStore } from '@/lib/storage/benzwell-store';
import { Invoice } from '@/types';
import { formatCurrency, formatDateTime } from '@/lib/utils/format';
import { generateA4InvoicePDF } from '@/lib/utils/pdf';
import ThermalReceiptModal from '@/components/billing/ThermalReceiptModal';

export default function SalesHistoryPage() {
  const [invoices, setInvoices] = useState<Invoice[]>(benzwellStore.getInvoices());
  const [storeSettings] = useState(benzwellStore.getSettings());
  const [search, setSearch] = useState('');
  const [paymentFilter, setPaymentFilter] = useState('all');
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);

  useEffect(() => {
    const unsub = benzwellStore.subscribe(() => {
      setInvoices(benzwellStore.getInvoices());
    });
    return () => unsub();
  }, []);

  const handleDownloadPDF = (inv: Invoice) => {
    const doc = generateA4InvoicePDF(inv, storeSettings);
    doc.save(`Invoice_${inv.invoice_number}.pdf`);
  };

  const filtered = invoices.filter((inv) => {
    const matchesSearch =
      inv.invoice_number.toLowerCase().includes(search.toLowerCase()) ||
      inv.customer_name.toLowerCase().includes(search.toLowerCase()) ||
      (inv.customer_phone && inv.customer_phone.includes(search));

    const matchesPayment = paymentFilter === 'all' || inv.payment_method === paymentFilter;
    return matchesSearch && matchesPayment;
  });

  return (
    <AppLayout>
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div>
            <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">
              Sales History & Receipts
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Archive of all completed supermarket checkout invoices.
            </p>
          </div>

          <div className="font-mono text-xs font-bold text-slate-700 bg-slate-100 px-3 py-1.5 rounded-lg border border-slate-200">
            Total Invoices: {invoices.length}
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-center gap-3">
          <div className="relative flex-1 w-full">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by invoice number (BENZ-...), customer name, or phone..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <select
            value={paymentFilter}
            onChange={(e) => setPaymentFilter(e.target.value)}
            className="text-xs border border-slate-300 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 w-full sm:w-auto"
          >
            <option value="all">All Payment Methods</option>
            <option value="upi">UPI</option>
            <option value="cash">Cash</option>
            <option value="card">Card</option>
            <option value="split">Split</option>
          </select>
        </div>

        {/* Invoices Table */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] tracking-wider border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Invoice #</th>
                  <th className="py-3 px-3">Date & Time</th>
                  <th className="py-3 px-3">Customer</th>
                  <th className="py-3 px-3">Items</th>
                  <th className="py-3 px-3 text-right">Taxable</th>
                  <th className="py-3 px-3 text-right">GST</th>
                  <th className="py-3 px-3 text-right">Grand Total</th>
                  <th className="py-3 px-3 text-center">Payment</th>
                  <th className="py-3 px-3">Cashier</th>
                  <th className="py-3 px-4 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="text-center py-12 text-slate-400">
                      No matching invoices found.
                    </td>
                  </tr>
                ) : (
                  filtered.map((inv) => (
                    <tr key={inv.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4 font-mono font-bold text-blue-600">
                        {inv.invoice_number}
                      </td>
                      <td className="py-3 px-3 text-slate-500 whitespace-nowrap">
                        {formatDateTime(inv.invoice_date)}
                      </td>
                      <td className="py-3 px-3 font-semibold text-slate-800">
                        {inv.customer_name}
                      </td>
                      <td className="py-3 px-3 text-slate-600">
                        {inv.items?.length || 0} items
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-slate-600">
                        {formatCurrency(inv.taxable_amount)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-slate-600">
                        {formatCurrency(inv.total_tax)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-extrabold text-slate-900">
                        {formatCurrency(inv.grand_total)}
                      </td>
                      <td className="py-3 px-3 text-center">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-blue-50 text-blue-700">
                          {inv.payment_method}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-slate-500 text-[11px]">
                        {inv.cashier_name}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <div className="flex items-center justify-center space-x-1">
                          <button
                            onClick={() => setSelectedInvoice(inv)}
                            className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-slate-100 rounded-lg transition-colors"
                            title="Print / View Receipt"
                          >
                            <Printer size={15} />
                          </button>
                          <button
                            onClick={() => handleDownloadPDF(inv)}
                            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
                            title="Download A4 PDF"
                          >
                            <Download size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Invoice Viewer / Reprint Modal */}
        {selectedInvoice && (
          <ThermalReceiptModal
            invoice={selectedInvoice}
            settings={storeSettings}
            onClose={() => setSelectedInvoice(null)}
            onNewBill={() => setSelectedInvoice(null)}
          />
        )}
      </div>
    </AppLayout>
  );
}
