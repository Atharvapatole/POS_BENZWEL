'use client';

// =====================================================================
// BENZWELL POS - Inventory Management & Stock Movements Ledger
// Real-time stock valuation, adjustments, and auditable movement tracking
// =====================================================================

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import AppLayout from '@/components/layout/AppLayout';
import {
  Boxes,
  AlertTriangle,
  Sparkles,
  TrendingUp,
  TrendingDown,
  ShoppingBag,
  Search,
  X,
  CheckCircle2,
  SlidersHorizontal,
} from 'lucide-react';
import { benzwellStore } from '@/lib/storage/benzwell-store';
import { computeInventoryPredictions } from '@/lib/analytics/retail-intelligence';
import { Invoice, Product, StockMovement } from '@/types';
import { formatCurrency, formatDateTime } from '@/lib/utils/format';

export default function InventoryPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [activeTab, setActiveTab] = useState<'inventory' | 'predictions' | 'movements'>('inventory');
  const [search, setSearch] = useState('');
  const [windowDays, setWindowDays] = useState<number>(30);
  const [poToast, setPoToast] = useState<string>('');

  // Stock & Reorder Settings Modal
  const [adjustingProduct, setAdjustingProduct] = useState<Product | null>(null);
  const [adjustQty, setAdjustQty] = useState('');
  const [adjustType, setAdjustType] = useState<'add' | 'subtract'>('add');
  const [adjustNotes, setAdjustNotes] = useState('');

  // Reorder Config Modal
  const [configProduct, setConfigProduct] = useState<Product | null>(null);
  const [leadTimeInput, setLeadTimeInput] = useState('5');
  const [safetyStockInput, setSafetyStockInput] = useState('10');
  const [reorderQtyInput, setReorderQtyInput] = useState('50');

  useEffect(() => {
    const sync = () => {
      setProducts(benzwellStore.getProducts());
      setMovements(benzwellStore.getStockMovements());
      setInvoices(benzwellStore.getInvoices());
    };
    sync();
    return benzwellStore.subscribe(sync);
  }, []);

  const predictionSummary = useMemo(
    () => computeInventoryPredictions(products, invoices, windowDays),
    [products, invoices, windowDays]
  );

  const handleGenerateSuggestedPO = (itemsToOrder = predictionSummary.predictions.filter((p) => p.needs_reorder && p.recommended_reorder_qty > 0)) => {
    if (itemsToOrder.length === 0) return;
    const suppliers = benzwellStore.getSuppliers();
    const defaultSupplier = suppliers[0];
    const prodMap = new Map(products.map((p) => [p.id, p]));

    const poItems = itemsToOrder.map((pred) => {
      const prod = prodMap.get(pred.product_id);
      const unitCost = prod?.purchase_price ?? 0;
      const qty = pred.recommended_reorder_qty;
      const totalCost = Math.round(unitCost * qty * 100) / 100;
      return {
        id: `poi-${Date.now()}-${pred.product_id.slice(-4)}`,
        purchase_id: '',
        product_id: pred.product_id,
        product_name: pred.product_name,
        quantity: qty,
        unit_cost: unitCost,
        tax_rate: prod?.gst_rate ?? 0,
        total_cost: totalCost,
        created_at: new Date().toISOString(),
      };
    });

    const subtotal = poItems.reduce((s, i) => s + i.total_cost, 0);
    const poNum = `PO-AI-${String(Date.now()).slice(-5)}`;
    benzwellStore.createPurchase({
      purchase_number: poNum,
      supplier_id: defaultSupplier?.id,
      supplier_name: defaultSupplier?.name || 'Primary Supplier',
      purchase_date: new Date().toISOString().slice(0, 10),
      subtotal,
      tax_amount: 0,
      total_amount: subtotal,
      payment_status: 'pending',
      notes: `Smart Reorder Suggestion generated from ${windowDays}d sales velocity prediction`,
      items: poItems,
    });
    setPoToast(`Purchase Order ${poNum} generated for ${poItems.length} product(s) (${formatCurrency(subtotal)}). Stock inward updated.`);
    setTimeout(() => setPoToast(''), 5500);
  };

  const handleSaveReorderConfig = (e: React.FormEvent) => {
    e.preventDefault();
    if (!configProduct) return;
    benzwellStore.updateProduct(configProduct.id, {
      lead_time_days: Math.max(1, parseInt(leadTimeInput, 10) || 5),
      safety_stock: Math.max(0, parseInt(safetyStockInput, 10) || 10),
      reorder_quantity: Math.max(1, parseInt(reorderQtyInput, 10) || 50),
    });
    setConfigProduct(null);
  };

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

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setActiveTab('inventory')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
                activeTab === 'inventory' ? 'bg-blue-600 text-white shadow-sm' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              Current Stock ({products.length})
            </button>
            <button
              onClick={() => setActiveTab('predictions')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center space-x-1.5 ${
                activeTab === 'predictions' ? 'bg-blue-600 text-white shadow-sm' : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
              }`}
            >
              <Sparkles size={14} />
              <span>Smart Predictions ({predictionSummary.predictions.filter((p) => p.needs_reorder).length})</span>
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

        {poToast && (
          <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <CheckCircle2 size={16} className="text-emerald-600" />
              <span className="font-semibold">{poToast}</span>
            </div>
            <Link href="/purchases" className="font-bold underline text-emerald-900">
              View in Purchases
            </Link>
          </div>
        )}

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

        {/* TAB 2: SMART INVENTORY PREDICTION ENGINE */}
        {activeTab === 'predictions' && (
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3 bg-indigo-50/40">
              <div className="space-y-0.5">
                <h3 className="font-bold text-slate-900 text-sm flex items-center space-x-1.5">
                  <Sparkles size={15} className="text-indigo-600" />
                  <span>Demand Forecast & Stockout Prediction</span>
                </h3>
                <p className="text-[11px] text-slate-600">
                  Calculation window: <strong>Last {predictionSummary.windowDays} days</strong> •{' '}
                  Observed active sales days: <strong>{predictionSummary.activeDaysObserved}</strong>{' '}
                  (Predictions update automatically with every completed bill).
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={windowDays}
                  onChange={(e) => setWindowDays(Number(e.target.value))}
                  className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white font-semibold text-slate-700"
                >
                  <option value={7}>7-Day Window</option>
                  <option value={30}>30-Day Window</option>
                  <option value={60}>60-Day Window</option>
                </select>
                <button
                  onClick={() => handleGenerateSuggestedPO()}
                  disabled={!predictionSummary.predictions.some((p) => p.needs_reorder)}
                  className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white rounded-lg text-xs font-bold flex items-center space-x-1.5 shadow-sm"
                >
                  <ShoppingBag size={14} />
                  <span>Generate Suggested PO (All Reorder Items)</span>
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] tracking-wider border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">Product</th>
                    <th className="py-3 px-3 text-center">Stock</th>
                    <th className="py-3 px-3 text-center">Avg Daily Sales</th>
                    <th className="py-3 px-3 text-center">Days Remaining</th>
                    <th className="py-3 px-3 text-center">Velocity & Trend</th>
                    <th className="py-3 px-3 text-center">Reorder Qty</th>
                    <th className="py-3 px-3">Confidence Note</th>
                    <th className="py-3 px-4 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {predictionSummary.predictions.map((pred) => {
                    const product = products.find((p) => p.id === pred.product_id);
                    return (
                      <tr key={pred.product_id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4">
                          <div className="font-bold text-slate-900">{pred.product_name}</div>
                          <div className="text-[10px] text-slate-400 font-mono">
                            Lead: {pred.lead_time_days}d • Safety: {pred.safety_stock}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-center">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              pred.stock_health === 'critical'
                                ? 'bg-rose-50 text-rose-700'
                                : pred.stock_health === 'warning'
                                ? 'bg-amber-50 text-amber-700'
                                : pred.stock_health === 'overstock'
                                ? 'bg-purple-50 text-purple-700'
                                : 'bg-emerald-50 text-emerald-700'
                            }`}
                          >
                            {pred.current_stock}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-center font-mono font-semibold text-slate-700">
                          {pred.avg_daily_sales}/day
                        </td>
                        <td className="py-3 px-3 text-center font-bold">
                          {pred.days_remaining === null ? (
                            <span className="text-slate-400">No recent sales</span>
                          ) : (
                            <span
                              className={
                                pred.days_remaining <= pred.lead_time_days
                                  ? 'text-rose-600'
                                  : 'text-slate-800'
                              }
                            >
                              ~{pred.days_remaining}d
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-center">
                          <div className="flex flex-col items-center gap-1">
                            <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-bold uppercase">
                              {pred.velocity_class.replace('_', ' ')}
                            </span>
                            {pred.trend === 'spike' && (
                              <span className="inline-flex items-center space-x-0.5 text-[10px] font-bold text-emerald-600">
                                <TrendingUp size={11} />
                                <span>Demand Spike</span>
                              </span>
                            )}
                            {pred.trend === 'declining' && (
                              <span className="inline-flex items-center space-x-0.5 text-[10px] font-bold text-amber-600">
                                <TrendingDown size={11} />
                                <span>Declining</span>
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-center font-mono font-bold text-indigo-700">
                          {pred.needs_reorder ? `+${pred.recommended_reorder_qty}` : '-'}
                        </td>
                        <td className="py-3 px-3 text-[11px] text-slate-500 max-w-[220px]">
                          <span
                            className={`inline-block px-1.5 py-0.5 rounded text-[9px] font-bold uppercase mr-1 ${
                              pred.confidence === 'high'
                                ? 'bg-emerald-100 text-emerald-800'
                                : pred.confidence === 'medium'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-slate-200 text-slate-700'
                            }`}
                          >
                            {pred.confidence}
                          </span>
                          {pred.confidence_note}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <div className="flex items-center justify-center space-x-1.5">
                            {product && (
                              <button
                                onClick={() => {
                                  setConfigProduct(product);
                                  setLeadTimeInput(String(product.lead_time_days ?? 5));
                                  setSafetyStockInput(String(product.safety_stock ?? product.min_stock_threshold ?? 10));
                                  setReorderQtyInput(String(product.reorder_quantity ?? 50));
                                }}
                                title="Configure lead time & safety stock"
                                className="p-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg"
                              >
                                <SlidersHorizontal size={13} />
                              </button>
                            )}
                            {pred.needs_reorder && pred.recommended_reorder_qty > 0 && (
                              <button
                                onClick={() => handleGenerateSuggestedPO([pred])}
                                className="px-2 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-[11px] rounded-lg border border-indigo-200"
                              >
                                Order +{pred.recommended_reorder_qty}
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 3: AUDITABLE STOCK MOVEMENTS LEDGER */}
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
        {/* REORDER THRESHOLD CONFIG MODAL */}
        {configProduct && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 border border-slate-200">
              <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                <h3 className="font-bold text-slate-900 text-base">Configure Reorder Parameters</h3>
                <button onClick={() => setConfigProduct(null)} className="text-slate-400 hover:text-slate-600">
                  <X size={18} />
                </button>
              </div>
              <form onSubmit={handleSaveReorderConfig} className="mt-4 space-y-3 text-xs">
                <p className="font-bold text-slate-800">{configProduct.name}</p>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">Lead Time (Days)</label>
                    <input
                      type="number"
                      min="1"
                      value={leadTimeInput}
                      onChange={(e) => setLeadTimeInput(e.target.value)}
                      className="w-full px-2.5 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">Safety Stock</label>
                    <input
                      type="number"
                      min="0"
                      value={safetyStockInput}
                      onChange={(e) => setSafetyStockInput(e.target.value)}
                      className="w-full px-2.5 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">Target Reorder</label>
                    <input
                      type="number"
                      min="1"
                      value={reorderQtyInput}
                      onChange={(e) => setReorderQtyInput(e.target.value)}
                      className="w-full px-2.5 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>
                <div className="flex justify-end space-x-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setConfigProduct(null)}
                    className="px-3 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl"
                  >
                    Save Parameters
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
