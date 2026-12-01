'use client';

// =====================================================================
// BENZWELL POS - Sales Returns & Refunds
// Allows returning items with inventory restoration and refund tracking
// =====================================================================

import React, { useState, useEffect } from 'react';
import AppLayout from '@/components/layout/AppLayout';
import { RotateCcw, Search, Plus, CheckCircle2, AlertCircle, X } from 'lucide-react';
import { benzwellStore } from '@/lib/storage/benzwell-store';
import { ReturnOrder, Invoice } from '@/types';
import { formatCurrency, formatDateTime } from '@/lib/utils/format';

export default function ReturnsPage() {
  const [returns, setReturns] = useState<ReturnOrder[]>(benzwellStore.getReturns());
  const [invoices, setInvoices] = useState<Invoice[]>(benzwellStore.getInvoices());
  const [showAddModal, setShowAddModal] = useState(false);

  // Return modal states
  const [searchInvoiceNumber, setSearchInvoiceNumber] = useState('');
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [returnedItemIndex, setReturnedItemIndex] = useState<number>(0);
  const [returnQty, setReturnQty] = useState<number>(1);
  const [refundMethod, setRefundMethod] = useState<'cash' | 'upi' | 'store_credit'>('cash');
  const [returnReason, setReturnReason] = useState('Customer changed mind / unopened');

  useEffect(() => {
    const unsub = benzwellStore.subscribe(() => {
      setReturns(benzwellStore.getReturns());
      setInvoices(benzwellStore.getInvoices());
    });
    return () => unsub();
  }, []);

  const handleSearchInvoice = () => {
    const found = invoices.find(
      (inv) => inv.invoice_number.trim().toLowerCase() === searchInvoiceNumber.trim().toLowerCase()
    );
    if (found) {
      setSelectedInvoice(found);
      setReturnedItemIndex(0);
      setReturnQty(1);
    } else {
      alert(`Invoice "${searchInvoiceNumber}" not found.`);
    }
  };

  const handleProcessReturn = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInvoice || !selectedInvoice.items || selectedInvoice.items.length === 0) return;

    const item = selectedInvoice.items[returnedItemIndex];
    if (!item) return;

    const refundAmt = item.unit_price * returnQty;

    benzwellStore.createReturn({
      invoice_id: selectedInvoice.id,
      invoice_number: selectedInvoice.invoice_number,
      return_number: `RET-${Date.now().toString().slice(-6)}`,
      customer_id: selectedInvoice.customer_id,
      customer_name: selectedInvoice.customer_name,
      return_date: new Date().toISOString(),
      total_refund_amount: refundAmt,
      refund_method: refundMethod,
      refund_status: 'completed',
      reason: returnReason,
      created_by: benzwellStore.getProfile().full_name,
      items: [
        {
          id: `ritem-${Date.now()}`,
          return_id: '',
          product_id: item.product_id,
          product_name: item.product_name,
          returned_quantity: returnQty,
          unit_price: item.unit_price,
          refund_amount: refundAmt,
          condition: 'good',
          created_at: new Date().toISOString(),
        },
      ],
    });

    setShowAddModal(false);
    setSelectedInvoice(null);
    setSearchInvoiceNumber('');
  };

  return (
    <AppLayout>
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div>
            <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">
              Returns & Refunds
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Handle customer item returns, credit notes, and automatic inventory restoration.
            </p>
          </div>

          <button
            onClick={() => setShowAddModal(true)}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-sm flex items-center space-x-1.5 transition-all self-start sm:self-auto"
          >
            <Plus size={15} />
            <span>Process Return</span>
          </button>
        </div>

        {/* Returns Table */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] tracking-wider border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Return #</th>
                  <th className="py-3 px-3">Date</th>
                  <th className="py-3 px-3">Original Invoice</th>
                  <th className="py-3 px-3">Customer</th>
                  <th className="py-3 px-3">Returned Items</th>
                  <th className="py-3 px-3 text-right">Refund Amount</th>
                  <th className="py-3 px-3 text-center">Refund Method</th>
                  <th className="py-3 px-3">Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {returns.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="text-center py-10 text-slate-400">
                      No customer returns processed yet.
                    </td>
                  </tr>
                ) : (
                  returns.map((ret) => (
                    <tr key={ret.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono font-bold text-rose-600">{ret.return_number}</td>
                      <td className="py-3 px-3 text-slate-500">{formatDateTime(ret.return_date)}</td>
                      <td className="py-3 px-3 font-mono font-bold text-blue-600">{ret.invoice_number}</td>
                      <td className="py-3 px-3 font-semibold text-slate-800">{ret.customer_name}</td>
                      <td className="py-3 px-3 text-slate-600">
                        {ret.items?.map((it) => `${it.product_name} (${it.returned_quantity})`).join(', ')}
                      </td>
                      <td className="py-3 px-3 text-right font-extrabold text-rose-600 font-mono">
                        {formatCurrency(ret.total_refund_amount)}
                      </td>
                      <td className="py-3 px-3 text-center uppercase font-bold text-[10px] text-slate-700">
                        {ret.refund_method}
                      </td>
                      <td className="py-3 px-3 text-slate-500">{ret.reason}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Process Return Modal */}
        {showAddModal && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full p-6 border border-slate-200">
              <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                <h3 className="font-bold text-slate-900 text-base">Process Sales Return</h3>
                <button onClick={() => setShowAddModal(false)} className="text-slate-400 hover:text-slate-600">
                  <X size={18} />
                </button>
              </div>

              {/* Step 1: Search Invoice */}
              {!selectedInvoice ? (
                <div className="mt-4 space-y-4">
                  <p className="text-xs text-slate-600">
                    Enter the original invoice number printed on the customer receipt.
                  </p>
                  <div className="flex space-x-2">
                    <input
                      type="text"
                      placeholder="e.g. BENZ-1001"
                      value={searchInvoiceNumber}
                      onChange={(e) => setSearchInvoiceNumber(e.target.value)}
                      className="flex-1 text-xs px-3 py-2 border border-slate-300 rounded-lg font-mono focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    />
                    <button
                      onClick={handleSearchInvoice}
                      className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg"
                    >
                      Search
                    </button>
                  </div>
                </div>
              ) : (
                /* Step 2: Select Items to Return */
                <form onSubmit={handleProcessReturn} className="mt-4 space-y-3">
                  <div className="p-3 bg-blue-50 rounded-xl text-xs space-y-1">
                    <div className="flex justify-between font-bold text-blue-900">
                      <span>Invoice: {selectedInvoice.invoice_number}</span>
                      <span>Total: {formatCurrency(selectedInvoice.grand_total)}</span>
                    </div>
                    <p className="text-blue-700">Customer: {selectedInvoice.customer_name}</p>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Select Item to Return</label>
                    <select
                      value={returnedItemIndex}
                      onChange={(e) => setReturnedItemIndex(parseInt(e.target.value, 10))}
                      className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    >
                      {selectedInvoice.items?.map((it, idx) => (
                        <option key={idx} value={idx}>
                          {it.product_name} (Purchased Qty: {it.quantity}) - ₹{it.unit_price} each
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Return Quantity</label>
                      <input
                        type="number"
                        min="1"
                        max={selectedInvoice.items?.[returnedItemIndex]?.quantity || 1}
                        value={returnQty}
                        onChange={(e) => setReturnQty(parseInt(e.target.value, 10) || 1)}
                        className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none font-bold"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Refund Method</label>
                      <select
                        value={refundMethod}
                        onChange={(e) => setRefundMethod(e.target.value as any)}
                        className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none uppercase font-bold"
                      >
                        <option value="cash">Cash</option>
                        <option value="upi">UPI</option>
                        <option value="store_credit">Store Credit</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Return Reason</label>
                    <input
                      type="text"
                      value={returnReason}
                      onChange={(e) => setReturnReason(e.target.value)}
                      className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    />
                  </div>

                  <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex justify-between font-bold text-xs text-rose-900">
                    <span>Refund Amount:</span>
                    <span>{formatCurrency((selectedInvoice.items?.[returnedItemIndex]?.unit_price || 0) * returnQty)}</span>
                  </div>

                  <div className="flex justify-end space-x-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setSelectedInvoice(null)}
                      className="px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
                    >
                      Back
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl shadow-sm"
                    >
                      Authorize Refund & Restore Stock
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
