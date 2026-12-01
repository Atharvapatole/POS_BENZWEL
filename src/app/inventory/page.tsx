'use client';

// =====================================================================
// BENZWELL POS - Inventory Management & Stock Movements Ledger
// Real-time stock valuation, adjustments, and auditable movement tracking
// =====================================================================

import React, { useState, useEffect } from 'react';
import AppLayout from '@/components/layout/AppLayout';
import { 
  Boxes, 
  AlertTriangle, 
  ArrowUpRight, 
  ArrowDownRight, 
  Plus, 
  Minus, 
  History, 
  Search, 
  X,
  Filter
} from 'lucide-react';
import { benzwellStore } from '@/lib/storage/benzwell-store';
import { Product, StockMovement } from '@/types';
import { formatCurrency, formatDateTime } from '@/lib/utils/format';

export default function InventoryPage() {
  const [products, setProducts] = useState<Product[]>(benzwellStore.getProducts());
  const [movements, setMovements] = useState<StockMovement[]>(benzwellStore.getStockMovements());
  const [activeTab, setActiveTab] = useState<'inventory' | 'movements'>('inventory');
  const [search, setSearch] = useState('');

  // Stock Adjustment Modal
  const [adjustingProduct, setAdjustingProduct] = useState<Product | null>(null);
  const [adjustQty, setAdjustQty] = useState('');
  const [adjustType, setAdjustType] = useState<'add' | 'subtract'>('add');
  const [adjustNotes, setAdjustNotes] = useState('');

  useEffect(() => {
    const unsub = benzwellStore.subscribe(() => {
      setProducts(benzwellStore.getProducts());
      setMovements(benzwellStore.getStockMovements());
    });
    return () => unsub();
  }, []);

  const totalStockUnits = products.reduce((acc, p) => acc + Math.max(0, p.stock_quantity), 0);
  const totalValuation = products.reduce((acc, p) => acc + p.purchase_price * Math.max(0, p.stock_quantity), 0);
  const lowStockProducts = products.filter((p) => p.stock_quantity > 0 && p.stock_quantity <= p.min_stock_threshold);
  const outOfStockProducts = products.filter((p) => p.stock_quantity <= 0);

  const handleSaveAdjustment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustingProduct || !adjustQty) return;

    const qty = parseInt(adjustQty, 10);
    if (isNaN(qty) || qty <= 0) return;

    const diff = adjustType === 'add' ? qty : -qty;
    const newStock = adjustingProduct.stock_quantity + diff;

    benzwellStore.updateProduct(adjustingProduct.id, {
      stock_quantity: Math.max(0, newStock),
    });

    setAdjustingProduct(null);
    setAdjustQty('');
    setAdjustNotes('');
  };

  const filteredProducts = products.filter(
    (p) => p.name.toLowerCase().includes(search.toLowerCase()) || p.barcode.includes(search)
  );

  return (
    <AppLayout>
      <div className="space-y-4">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div>
            <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">
              Inventory & Stock Management
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Live stock levels, inventory valuation, and auditable movement ledger.
            </p>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={() => setActiveTab('inventory')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
                activeTab === 'inventory' ? 'bg-blue-600 text-white shadow-sm' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              Current Stock ({products.length})
            </button>
            <button
              onClick={() => setActiveTab('movements')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
                activeTab === 'movements' ? 'bg-blue-600 text-white shadow-sm' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              Stock Ledger ({movements.length})
            </button>
          </div>
        </div>

        {/* Metrics Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Total Units in Stock</span>
            <p className="text-2xl font-black text-slate-900 mt-1 font-sans">{totalStockUnits}</p>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Inventory Valuation</span>
            <p className="text-2xl font-black text-slate-900 mt-1 font-sans">{formatCurrency(totalValuation)}</p>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Low Stock Warnings</span>
            <p className="text-2xl font-black text-amber-600 mt-1 font-sans">{lowStockProducts.length}</p>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Out of Stock</span>
            <p className="text-2xl font-black text-rose-600 mt-1 font-sans">{outOfStockProducts.length}</p>
          </div>
        </div>

        {/* TAB 1: CURRENT STOCK */}
        {activeTab === 'inventory' && (
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between">
              <div className="relative flex-1 max-w-sm">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter stock by name or barcode..."
                  className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] tracking-wider border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">Product</th>
                    <th className="py-3 px-3">Barcode</th>
                    <th className="py-3 px-3 text-right">Cost Price</th>
                    <th className="py-3 px-3 text-right">Selling Price</th>
                    <th className="py-3 px-3 text-center">Available Stock</th>
                    <th className="py-3 px-3 text-center">Min Threshold</th>
                    <th className="py-3 px-4 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredProducts.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-bold text-slate-900">{p.name}</td>
                      <td className="py-3 px-3 font-mono text-slate-500">{p.barcode}</td>
                      <td className="py-3 px-3 text-right font-mono text-slate-600">₹{p.purchase_price.toFixed(2)}</td>
                      <td className="py-3 px-3 text-right font-mono font-bold text-slate-900">₹{p.selling_price.toFixed(2)}</td>
                      <td className="py-3 px-3 text-center">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          p.stock_quantity <= 0 
                            ? 'bg-rose-50 text-rose-700' 
                            : p.stock_quantity <= p.min_stock_threshold 
                            ? 'bg-amber-50 text-amber-700' 
                            : 'bg-emerald-50 text-emerald-700'
                        }`}>
                          {p.stock_quantity} {p.unit}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-center text-slate-500">{p.min_stock_threshold}</td>
                      <td className="py-3 px-4 text-center">
                        <button
                          onClick={() => {
                            setAdjustingProduct(p);
                            setAdjustQty('');
                            setAdjustType('add');
                          }}
                          className="px-2.5 py-1 bg-slate-100 hover:bg-blue-50 text-blue-700 font-semibold text-xs rounded-lg border border-slate-200 transition-colors"
                        >
                          Adjust Stock
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 2: AUDITABLE STOCK MOVEMENTS LEDGER */}
        {activeTab === 'movements' && (
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-200">
              <h3 className="font-bold text-slate-900 text-sm">Stock Movement Ledger</h3>
              <p className="text-xs text-slate-500">Every sale, purchase inward, and manual adjustment is tracked permanently.</p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] tracking-wider border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">Date & Time</th>
                    <th className="py-3 px-3">Product Name</th>
                    <th className="py-3 px-3 text-center">Type</th>
                    <th className="py-3 px-3 text-center">Qty Change</th>
                    <th className="py-3 px-3 text-center">Previous Stock</th>
                    <th className="py-3 px-3 text-center">New Stock</th>
                    <th className="py-3 px-4">Notes / Reference</th>
                    <th className="py-3 px-3">Recorded By</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {movements.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="text-center py-8 text-slate-400">
                        No stock movements logged yet.
                      </td>
                    </tr>
                  ) : (
                    movements.map((m) => (
                      <tr key={m.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 text-slate-500 whitespace-nowrap">{formatDateTime(m.created_at)}</td>
                        <td className="py-3 px-3 font-semibold text-slate-900">{m.product_name || 'Product'}</td>
                        <td className="py-3 px-3 text-center">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                            m.movement_type === 'sale' 
                              ? 'bg-rose-50 text-rose-700' 
                              : m.movement_type === 'purchase' || m.movement_type === 'initial_stock'
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-blue-50 text-blue-700'
                          }`}>
                            {m.movement_type.replace('_', ' ')}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-center font-bold font-mono">
                          <span className={m.quantity > 0 ? 'text-emerald-600' : 'text-rose-600'}>
                            {m.quantity > 0 ? `+${m.quantity}` : m.quantity}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-center font-mono text-slate-600">{m.previous_stock}</td>
                        <td className="py-3 px-3 text-center font-mono font-bold text-slate-900">{m.new_stock}</td>
                        <td className="py-3 px-4 text-slate-600">{m.notes || '-'}</td>
                        <td className="py-3 px-3 text-slate-500 text-[11px]">{m.created_by}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ADJUST STOCK MODAL */}
        {adjustingProduct && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 border border-slate-200">
              <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                <h3 className="font-bold text-slate-900 text-base">Adjust Stock Quantity</h3>
                <button onClick={() => setAdjustingProduct(null)} className="text-slate-400 hover:text-slate-600">
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleSaveAdjustment} className="mt-4 space-y-3">
                <p className="text-xs text-slate-700">
                  Product: <strong className="font-bold text-slate-900">{adjustingProduct.name}</strong>
                </p>
                <p className="text-xs text-slate-500">
                  Current Stock: <strong className="font-mono text-slate-800">{adjustingProduct.stock_quantity} {adjustingProduct.unit}</strong>
                </p>

                <div className="grid grid-cols-2 gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setAdjustType('add')}
                    className={`py-2 text-xs font-bold rounded-lg border transition-all ${
                      adjustType === 'add' ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-slate-50 text-slate-700'
                    }`}
                  >
                    + Stock In (Add)
                  </button>
                  <button
                    type="button"
                    onClick={() => setAdjustType('subtract')}
                    className={`py-2 text-xs font-bold rounded-lg border transition-all ${
                      adjustType === 'subtract' ? 'bg-rose-600 text-white border-rose-600' : 'bg-slate-50 text-slate-700'
                    }`}
                  >
                    - Stock Out (Deduct)
                  </button>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Quantity to Adjust *</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={adjustQty}
                    onChange={(e) => setAdjustQty(e.target.value)}
                    placeholder="e.g. 10"
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none font-bold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Reason / Notes</label>
                  <input
                    type="text"
                    value={adjustNotes}
                    onChange={(e) => setAdjustNotes(e.target.value)}
                    placeholder="e.g. Physical inventory audit, damaged box"
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                </div>

                <div className="flex justify-end space-x-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setAdjustingProduct(null)}
                    className="px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-sm"
                  >
                    Confirm Adjustment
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
