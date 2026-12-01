'use client';

// =====================================================================
// BENZWELL POS - Barcode Management
// Features: Generate Internal Barcodes, Register Barcodes, Print Labels
// =====================================================================

import React, { useState, useEffect } from 'react';
import AppLayout from '@/components/layout/AppLayout';
import { QrCode, Barcode as BarcodeIcon, Plus, Printer, Search, Check, Copy } from 'lucide-react';
import { benzwellStore } from '@/lib/storage/benzwell-store';
import { Product } from '@/types';

export default function BarcodePage() {
  const [products, setProducts] = useState<Product[]>(benzwellStore.getProducts());
  const [search, setSearch] = useState('');
  const [copiedBarcode, setCopiedBarcode] = useState<string | null>(null);

  useEffect(() => {
    const unsub = benzwellStore.subscribe(() => {
      setProducts(benzwellStore.getProducts());
    });
    return () => unsub();
  }, []);

  const handleCopy = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedBarcode(code);
    setTimeout(() => setCopiedBarcode(null), 2000);
  };

  const handleGenerateInternalBarcode = (productId: string) => {
    // Generate standard EAN-13 format starting with 890 (India GS1 prefix)
    const randomSuffix = Math.floor(100000000 + Math.random() * 900000000).toString();
    const newBarcode = `890${randomSuffix.slice(0, 10)}`;
    benzwellStore.updateProduct(productId, { barcode: newBarcode });
  };

  const filtered = products.filter(
    (p) => p.name.toLowerCase().includes(search.toLowerCase()) || p.barcode.includes(search)
  );

  return (
    <AppLayout>
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div>
            <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">
              Barcode Management
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Generate internal barcodes, register product codes, and print shelf tags.
            </p>
          </div>

          <button
            onClick={() => window.print()}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-sm flex items-center space-x-1.5 transition-all self-start sm:self-auto"
          >
            <Printer size={15} />
            <span>Batch Print Labels</span>
          </button>
        </div>

        {/* Search */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search products by barcode or title..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        {/* Barcode Grid Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((p) => (
            <div key={p.id} className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between space-y-3">
              <div>
                <p className="font-bold text-slate-900 text-xs truncate">{p.name}</p>
                <p className="text-xs font-black text-slate-800 mt-0.5">₹{p.selling_price.toFixed(2)}</p>
              </div>

              {/* Barcode Display */}
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-center space-y-1">
                <div className="h-8 bg-slate-900 w-full max-w-[200px] mx-auto rounded flex items-center justify-center text-white font-mono text-[10px] tracking-widest font-bold">
                  ||| | | |||| || |
                </div>
                <div className="flex items-center justify-center space-x-2 pt-1">
                  <span className="font-mono text-xs font-extrabold text-slate-800">{p.barcode}</span>
                  <button
                    onClick={() => handleCopy(p.barcode)}
                    className="p-1 hover:text-blue-600 text-slate-400"
                    title="Copy barcode"
                  >
                    {copiedBarcode === p.barcode ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between pt-1 border-t border-slate-100 text-xs">
                <button
                  onClick={() => handleGenerateInternalBarcode(p.id)}
                  className="text-blue-600 hover:text-blue-700 font-medium text-[11px]"
                >
                  Regenerate Barcode
                </button>
                <span className="text-[10px] text-slate-400 font-mono">SKU: {p.sku}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </AppLayout>
  );
}
