'use client';

// =====================================================================
// BENZWELL POS - Product Management
// Features: Full CRUD, Barcodes, CSV Import/Export, Label Printing
// =====================================================================

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import AppLayout from '@/components/layout/AppLayout';
import {
  Package,
  Plus,
  Search,
  Upload,
  Download,
  Edit,
  Trash2,
  Printer,
  Barcode,
  Filter,
  X,
  CheckCircle2,
  AlertTriangle,
  Camera,
} from 'lucide-react';
import { benzwellStore } from '@/lib/storage/benzwell-store';
import { Product, ProductCategory } from '@/types';
import { formatCurrency } from '@/lib/utils/format';

export default function ProductsPage() {
  const [products, setProducts] = useState(benzwellStore.getProducts());
  const [categories, setCategories] = useState(benzwellStore.getCategories());
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');

  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [showImportModal, setShowImportModal] = useState(false);
  const [labelPrintProduct, setLabelPrintProduct] = useState<Product | null>(null);

  // Form fields
  const [formName, setFormName] = useState('');
  const [formBarcode, setFormBarcode] = useState('');
  const [formSku, setFormSku] = useState('');
  const [formCategory, setFormCategory] = useState('');
  const [formBrand, setFormBrand] = useState('');
  const [formPurchasePrice, setFormPurchasePrice] = useState('0');
  const [formSellingPrice, setFormSellingPrice] = useState('');
  const [formMrp, setFormMrp] = useState('');
  const [formGstRate, setFormGstRate] = useState('18');
  const [formHsnCode, setFormHsnCode] = useState('');
  const [formStock, setFormStock] = useState('100');
  const [formMinStock, setFormMinStock] = useState('10');
  const [formUnit, setFormUnit] = useState('pcs');

  // CSV Import State
  const [csvText, setCsvText] = useState('');
  const [importSummary, setImportSummary] = useState<string | null>(null);

  useEffect(() => {
    const unsub = benzwellStore.subscribe(() => {
      setProducts(benzwellStore.getProducts());
      setCategories(benzwellStore.getCategories());
    });
    return () => unsub();
  }, []);

  const handleOpenAdd = () => {
    setEditingProduct(null);
    setFormName('');
    setFormBarcode(Date.now().toString());
    setFormSku(`SKU-${Math.floor(1000 + Math.random() * 9000)}`);
    setFormCategory(categories[0]?.id || '');
    setFormBrand('');
    setFormPurchasePrice('0');
    setFormSellingPrice('');
    setFormMrp('');
    setFormGstRate('18');
    setFormHsnCode('');
    setFormStock('100');
    setFormMinStock('10');
    setFormUnit('pcs');
    setShowAddModal(true);
  };

  const handleOpenEdit = (p: Product) => {
    setEditingProduct(p);
    setFormName(p.name);
    setFormBarcode(p.barcode);
    setFormSku(p.sku);
    setFormCategory(p.category_id || '');
    setFormBrand(p.brand || '');
    setFormPurchasePrice(p.purchase_price.toString());
    setFormSellingPrice(p.selling_price.toString());
    setFormMrp(p.mrp.toString());
    setFormGstRate(p.gst_rate.toString());
    setFormHsnCode(p.hsn_code || '');
    setFormStock(p.stock_quantity.toString());
    setFormMinStock(p.min_stock_threshold.toString());
    setFormUnit(p.unit);
    setShowAddModal(true);
  };

  const handleSaveProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName || !formBarcode || !formSellingPrice) return;

    const payload = {
      name: formName.trim(),
      barcode: formBarcode.trim(),
      sku: formSku.trim() || `SKU-${formBarcode.slice(-6)}`,
      category_id: formCategory || undefined,
      brand: formBrand.trim() || undefined,
      purchase_price: parseFloat(formPurchasePrice) || 0,
      selling_price: parseFloat(formSellingPrice) || 0,
      mrp: parseFloat(formMrp) || parseFloat(formSellingPrice) || 0,
      gst_rate: parseFloat(formGstRate) || 0,
      hsn_code: formHsnCode.trim() || undefined,
      stock_quantity: parseInt(formStock, 10) || 0,
      min_stock_threshold: parseInt(formMinStock, 10) || 10,
      unit: formUnit || 'pcs',
      status: 'active' as const,
      is_active: true,
    };

    if (editingProduct) {
      benzwellStore.updateProduct(editingProduct.id, payload);
    } else {
      benzwellStore.addProduct(payload);
    }

    setShowAddModal(false);
  };

  const handleDeleteProduct = (id: string, name: string) => {
    if (confirm(`Are you sure you want to delete product "${name}"?`)) {
      benzwellStore.deleteProduct(id);
    }
  };

  // CSV Export
  const handleExportCSV = () => {
    const headers = ['Product Name', 'Barcode', 'SKU', 'Brand', 'Purchase Price', 'Selling Price', 'MRP', 'GST %', 'Stock Quantity', 'Unit'];
    const rows = products.map((p) => [
      `"${p.name.replace(/"/g, '""')}"`,
      `"${p.barcode}"`,
      `"${p.sku}"`,
      `"${p.brand || ''}"`,
      p.purchase_price,
      p.selling_price,
      p.mrp,
      p.gst_rate,
      p.stock_quantity,
      p.unit,
    ]);

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `BENZWELL_Products_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // CSV Import parser
  const handleImportCSVSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!csvText.trim()) return;

    try {
      const lines = csvText.trim().split('\n');
      if (lines.length < 2) {
        setImportSummary('Error: CSV must contain a header row and at least one data row.');
        return;
      }

      let importedCount = 0;
      // Skip header row
      for (let i = 1; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line) continue;
        const cols = line.split(',').map((c) => c.replace(/^"|"$/g, '').trim());

        // Expected format: Name, Barcode, Price, MRP, Stock, GST
        const name = cols[0];
        const barcode = cols[1] || `BAR-${Date.now()}-${i}`;
        const price = parseFloat(cols[2]) || 0;
        const mrp = parseFloat(cols[3]) || price;
        const stock = parseInt(cols[4], 10) || 50;
        const gst = parseFloat(cols[5]) || 18;

        if (name && price > 0) {
          benzwellStore.addProduct({
            name,
            barcode,
            sku: `SKU-${barcode.substring(0, 6)}`,
            purchase_price: Math.round(price * 0.8),
            selling_price: price,
            mrp,
            gst_rate: gst,
            stock_quantity: stock,
            min_stock_threshold: 10,
            unit: 'pcs',
            status: 'active',
            is_active: true,
          });
          importedCount++;
        }
      }

      setImportSummary(`Successfully imported ${importedCount} products into BENZWELL.`);
      setTimeout(() => {
        setShowImportModal(false);
        setImportSummary(null);
        setCsvText('');
      }, 1500);
    } catch (err) {
      setImportSummary(`Import failed: ${(err as Error).message}`);
    }
  };

  // Filtered products list
  const filteredProducts = products.filter((p) => {
    const matchesSearch =
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.barcode.includes(searchQuery) ||
      p.sku.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesCategory = selectedCategory === 'all' || p.category_id === selectedCategory;
    const matchesStatus = selectedStatus === 'all' || p.status === selectedStatus;

    return matchesSearch && matchesCategory && matchesStatus;
  });

  return (
    <AppLayout>
      <div className="space-y-4">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div>
            <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">
              Products Catalog
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Manage product barcodes, prices, taxes, and stock inventory.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/smart-scanner"
              className="px-3.5 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold rounded-xl border border-indigo-200 flex items-center space-x-1.5 transition-colors"
            >
              <Camera size={14} />
              <span>Smart Camera Scan</span>
            </Link>

            <button
              onClick={() => setShowImportModal(true)}
              className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl border border-slate-200 flex items-center space-x-1.5 transition-colors"
            >
              <Upload size={14} />
              <span>Import CSV</span>
            </button>

            <button
              onClick={handleExportCSV}
              className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl border border-slate-200 flex items-center space-x-1.5 transition-colors"
            >
              <Download size={14} />
              <span>Export CSV</span>
            </button>

            <button
              onClick={handleOpenAdd}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-sm flex items-center space-x-1.5 transition-all"
            >
              <Plus size={15} />
              <span>Add Product</span>
            </button>
          </div>
        </div>

        {/* Filters & Search */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-center gap-3">
          <div className="relative flex-1 w-full">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by product name, barcode (890...), or SKU..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="flex items-center space-x-2 w-full sm:w-auto">
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="text-xs border border-slate-300 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>

            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="text-xs border border-slate-300 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">All Status</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
        </div>

        {/* Products Table */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] tracking-wider border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Product Name</th>
                  <th className="py-3 px-3">Barcode</th>
                  <th className="py-3 px-3">SKU</th>
                  <th className="py-3 px-3 text-right">Selling Price</th>
                  <th className="py-3 px-3 text-right">MRP</th>
                  <th className="py-3 px-3 text-center">GST %</th>
                  <th className="py-3 px-3 text-center">Stock</th>
                  <th className="py-3 px-3 text-center">Status</th>
                  <th className="py-3 px-4 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredProducts.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="text-center py-10 text-slate-400">
                      No products match your search query.
                    </td>
                  </tr>
                ) : (
                  filteredProducts.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4">
                        <p className="font-bold text-slate-900">{p.name}</p>
                        {p.brand && <p className="text-[10px] text-slate-400">Brand: {p.brand}</p>}
                      </td>
                      <td className="py-3 px-3 font-mono font-semibold text-slate-700">
                        {p.barcode}
                      </td>
                      <td className="py-3 px-3 font-mono text-slate-500">
                        {p.sku}
                      </td>
                      <td className="py-3 px-3 text-right font-black text-slate-900 font-mono">
                        ₹{p.selling_price.toFixed(2)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-slate-500">
                        ₹{p.mrp.toFixed(2)}
                      </td>
                      <td className="py-3 px-3 text-center">
                        <span className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded font-semibold text-[10px]">
                          {p.gst_rate}%
                        </span>
                      </td>
                      <td className="py-3 px-3 text-center font-bold">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] ${
                          p.stock_quantity <= 0 
                            ? 'bg-rose-50 text-rose-700' 
                            : p.stock_quantity <= p.min_stock_threshold 
                            ? 'bg-amber-50 text-amber-700' 
                            : 'bg-emerald-50 text-emerald-700'
                        }`}>
                          {p.stock_quantity} {p.unit}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-center">
                        <span className="text-[10px] uppercase font-bold text-slate-500">
                          {p.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <div className="flex items-center justify-center space-x-1.5">
                          <button
                            onClick={() => setLabelPrintProduct(p)}
                            className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-slate-100 rounded-lg transition-colors"
                            title="Print Barcode Label"
                          >
                            <Barcode size={15} />
                          </button>
                          <button
                            onClick={() => handleOpenEdit(p)}
                            className="p-1.5 text-slate-500 hover:text-emerald-600 hover:bg-slate-100 rounded-lg transition-colors"
                            title="Edit Product"
                          >
                            <Edit size={15} />
                          </button>
                          <button
                            onClick={() => handleDeleteProduct(p.id, p.name)}
                            className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-slate-100 rounded-lg transition-colors"
                            title="Delete Product"
                          >
                            <Trash2 size={15} />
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
      </div>

      {/* ADD / EDIT PRODUCT MODAL */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden border border-slate-200">
            <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between shrink-0">
              <h3 className="font-bold text-base">
                {editingProduct ? 'Edit Product' : 'Add New Product'}
              </h3>
              <button onClick={() => setShowAddModal(false)} className="text-slate-400 hover:text-white">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="flex-1 overflow-y-auto p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Product Name *</label>
                  <input
                    type="text"
                    required
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="e.g. Coca-Cola 750ml Bottle"
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Barcode (EAN-13 / UPC) *</label>
                  <input
                    type="text"
                    required
                    value={formBarcode}
                    onChange={(e) => setFormBarcode(e.target.value)}
                    placeholder="8901234567890"
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">SKU Code</label>
                  <input
                    type="text"
                    value={formSku}
                    onChange={(e) => setFormSku(e.target.value)}
                    placeholder="BEV-COKE-750"
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  >
                    <option value="">Select Category</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Brand</label>
                  <input
                    type="text"
                    value={formBrand}
                    onChange={(e) => setFormBrand(e.target.value)}
                    placeholder="e.g. Coca-Cola"
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Selling Price (₹) *</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={formSellingPrice}
                    onChange={(e) => setFormSellingPrice(e.target.value)}
                    placeholder="40.00"
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none font-bold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">MRP (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={formMrp}
                    onChange={(e) => setFormMrp(e.target.value)}
                    placeholder="40.00"
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">GST Tax Rate (%)</label>
                  <select
                    value={formGstRate}
                    onChange={(e) => setFormGstRate(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none font-semibold"
                  >
                    <option value="0">0% (Nil)</option>
                    <option value="5">5%</option>
                    <option value="12">12%</option>
                    <option value="18">18%</option>
                    <option value="28">28%</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Stock Quantity</label>
                  <input
                    type="number"
                    value={formStock}
                    onChange={(e) => setFormStock(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none font-bold"
                  />
                </div>
              </div>

              <div className="flex justify-end space-x-2 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-sm"
                >
                  {editingProduct ? 'Update Product' : 'Save Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CSV IMPORT MODAL */}
      {showImportModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full p-6 border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center space-x-2">
                <Upload className="text-blue-600" size={20} />
                <h3 className="font-bold text-slate-900 text-base">Bulk CSV Product Import</h3>
              </div>
              <button onClick={() => setShowImportModal(false)} className="text-slate-400 hover:text-slate-600">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleImportCSVSubmit} className="mt-4 space-y-3">
              <p className="text-xs text-slate-500">
                Paste your CSV data below or copy-paste columns: <br />
                <code className="text-blue-600 font-mono text-[10px]">
                  Product Name, Barcode, Selling Price, MRP, Stock, GST
                </code>
              </p>

              <textarea
                rows={8}
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
                placeholder={`Product Name,Barcode,Selling Price,MRP,Stock,GST\nMaggi 2-Minute Noodles 70g,8901058852110,14,14,200,5\nCadbury Dairy Milk 50g,8901233020011,40,40,150,18`}
                className="w-full text-xs font-mono p-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />

              {importSummary && (
                <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-xs text-blue-800 font-semibold">
                  {importSummary}
                </div>
              )}

              <div className="flex justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowImportModal(false)}
                  className="px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-sm"
                >
                  Import Products
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* BARCODE LABEL PRINT MODAL */}
      {labelPrintProduct && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-sm w-full p-6 border border-slate-200 text-center">
            <h3 className="font-bold text-slate-900 text-base mb-3">Barcode Shelf Label</h3>
            
            <div className="p-4 border-2 border-dashed border-slate-300 rounded-xl bg-slate-50 space-y-1">
              <p className="font-bold text-xs uppercase text-slate-900">{labelPrintProduct.name}</p>
              <p className="text-xl font-black text-black">₹{labelPrintProduct.selling_price.toFixed(2)}</p>
              <div className="py-2 flex justify-center">
                <div className="h-10 bg-slate-900 w-44 rounded flex items-center justify-center text-white font-mono text-[11px] tracking-widest font-bold">
                  ||| | | |||| || |
                </div>
              </div>
              <p className="font-mono text-xs font-bold text-slate-700">{labelPrintProduct.barcode}</p>
              <p className="text-[10px] text-slate-400">BENZWELL SUPERMARKET</p>
            </div>

            <div className="mt-4 flex justify-center space-x-2">
              <button
                onClick={() => setLabelPrintProduct(null)}
                className="px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
              >
                Close
              </button>
              <button
                onClick={() => window.print()}
                className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg shadow-sm flex items-center space-x-1"
              >
                <Printer size={13} />
                <span>Print Label</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </AppLayout>
  );
}
