'use client';

// =====================================================================
// BENZWELL POS - Inward Purchases & Stock Procurement
// =====================================================================

import React, { useState, useEffect } from 'react';
import AppLayout from '@/components/layout/AppLayout';
import { Receipt, Plus, Search, Truck, Calendar, Check, X } from 'lucide-react';
import { benzwellStore } from '@/lib/storage/benzwell-store';
import { Purchase, Supplier, Product } from '@/types';
import { formatCurrency, formatDate } from '@/lib/utils/format';

export default function PurchasesPage() {
  const [purchases, setPurchases] = useState<Purchase[]>(benzwellStore.getPurchases());
  const [suppliers, setSuppliers] = useState<Supplier[]>(benzwellStore.getSuppliers());
  const [products, setProducts] = useState<Product[]>(benzwellStore.getProducts());
  const [showAddModal, setShowAddModal] = useState(false);

  // Form
  const [supplierId, setSupplierId] = useState('');
  const [selectedProductId, setSelectedProductId] = useState('');
  const [quantity, setQuantity] = useState('50');
  const [unitCost, setUnitCost] = useState('30');
  const [purchaseNumber, setPurchaseNumber] = useState(`PO-${Date.now().toString().slice(-6)}`);

  useEffect(() => {
    const unsub = benzwellStore.subscribe(() => {
      setPurchases(benzwellStore.getPurchases());
      setSuppliers(benzwellStore.getSuppliers());
      setProducts(benzwellStore.getProducts());
    });
    return () => unsub();
  }, []);

  const handleCreatePurchase = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProductId || !quantity || !unitCost) return;

    const prod = products.find((p) => p.id === selectedProductId);
    const supp = suppliers.find((s) => s.id === supplierId);
    if (!prod) return;

    const qty = parseInt(quantity, 10) || 1;
    const cost = parseFloat(unitCost) || 0;
    const total = qty * cost;

    benzwellStore.createPurchase({
      purchase_number: purchaseNumber,
      supplier_id: supplierId || undefined,
      supplier_name: supp?.name || 'Local Distributor',
      purchase_date: new Date().toISOString().split('T')[0],
      subtotal: total,
      tax_amount: 0,
      total_amount: total,
      payment_status: 'paid',
      items: [
        {
          id: `pitem-${Date.now()}`,
          purchase_id: '',
          product_id: prod.id,
          product_name: prod.name,
          quantity: qty,
          unit_cost: cost,
          tax_rate: prod.gst_rate,
          total_cost: total,
          created_at: new Date().toISOString(),
        },
      ],
    });

    setShowAddModal(false);
    setPurchaseNumber(`PO-${Date.now().toString().slice(-6)}`);
  };

  return (
    <AppLayout>
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div>
            <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">
              Inward Purchases & Goods Receipt
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Record new inventory arrivals from FMCG manufacturers and suppliers.
            </p>
          </div>

          <button
            onClick={() => setShowAddModal(true)}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-sm flex items-center space-x-1.5 transition-all self-start sm:self-auto"
          >
            <Plus size={15} />
            <span>Record New Purchase</span>
          </button>
        </div>

        {/* Purchases Table */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] tracking-wider border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">PO Number</th>
                  <th className="py-3 px-3">Date</th>
                  <th className="py-3 px-3">Supplier</th>
                  <th className="py-3 px-3">Items Purchased</th>
                  <th className="py-3 px-3 text-right">Total Amount</th>
                  <th className="py-3 px-3 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {purchases.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center py-10 text-slate-400">
                      No inward purchases recorded yet.
                    </td>
                  </tr>
                ) : (
                  purchases.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono font-bold text-blue-600">{p.purchase_number}</td>
                      <td className="py-3 px-3 text-slate-500">{formatDate(p.purchase_date)}</td>
                      <td className="py-3 px-3 font-semibold text-slate-800">{p.supplier_name}</td>
                      <td className="py-3 px-3 text-slate-600">
                        {p.items?.map((it) => `${it.product_name} (${it.quantity})`).join(', ')}
                      </td>
                      <td className="py-3 px-3 text-right font-extrabold text-slate-900 font-mono">
                        {formatCurrency(p.total_amount)}
                      </td>
                      <td className="py-3 px-3 text-center">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-emerald-50 text-emerald-700">
                          {p.payment_status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Add Purchase Modal */}
        {showAddModal && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full p-6 border border-slate-200">
              <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                <h3 className="font-bold text-slate-900 text-base">Record Inward Stock Purchase</h3>
                <button onClick={() => setShowAddModal(false)} className="text-slate-400 hover:text-slate-600">
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleCreatePurchase} className="mt-4 space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Purchase Order #</label>
                    <input
                      type="text"
                      required
                      value={purchaseNumber}
                      onChange={(e) => setPurchaseNumber(e.target.value)}
                      className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg font-mono focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Supplier</label>
                    <select
                      value={supplierId}
                      onChange={(e) => setSupplierId(e.target.value)}
                      className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    >
                      <option value="">Select Supplier</option>
                      {suppliers.map((s) => (
                        <option key={s.id} value={s.id}>{s.name}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Product to Restock *</label>
                  <select
                    required
                    value={selectedProductId}
                    onChange={(e) => {
                      setSelectedProductId(e.target.value);
                      const sel = products.find((p) => p.id === e.target.value);
                      if (sel) setUnitCost(sel.purchase_price.toString());
                    }}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none font-semibold"
                  >
                    <option value="">Select Product from Catalog</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} (Current Stock: {p.stock_quantity})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Quantity *</label>
                    <input
                      type="number"
                      min="1"
                      required
                      value={quantity}
                      onChange={(e) => setQuantity(e.target.value)}
                      className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none font-bold"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Unit Cost (₹) *</label>
                    <input
                      type="number"
                      step="0.01"
                      required
                      value={unitCost}
                      onChange={(e) => setUnitCost(e.target.value)}
                      className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none font-bold"
                    />
                  </div>
                </div>

                <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-xs text-blue-900 flex justify-between font-bold">
                  <span>Total Inward Cost:</span>
                  <span>{formatCurrency((parseInt(quantity, 10) || 0) * (parseFloat(unitCost) || 0))}</span>
                </div>

                <div className="flex justify-end space-x-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowAddModal(false)}
                    className="px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-sm"
                  >
                    Receive Goods & Update Inventory
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
