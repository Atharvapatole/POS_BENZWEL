'use client';

// =====================================================================
// BENZWELL POS - Smart Product Camera & Packaging Scanner (/smart-scanner)
// Camo/Webcam + File upload + @zxing/browser barcode decode + AI OCR
// Strictly separates Verified DB Match vs AI Suggestion + requires confirmation.
// =====================================================================

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import AppLayout from '@/components/layout/AppLayout';
import {
  Camera,
  Sparkles,
  ScanBarcode,
  Upload,
  CheckCircle2,
  AlertTriangle,
  Database,
  Save,
  RefreshCw,
} from 'lucide-react';
import { BrowserMultiFormatReader } from '@zxing/browser';
import { benzwellStore } from '@/lib/storage/benzwell-store';
import { Product, ProductCategory, Profile } from '@/types';
import { formatCurrency } from '@/lib/utils/format';

interface OcrResponse {
  verifiedDbMatch: Product | null;
  aiSuggestion: {
    name: string;
    brand?: string;
    weightOrSize?: string;
    mrp?: number;
    gstRate?: number;
    barcode?: string;
    notes?: string;
  } | null;
  extractionMode: string;
  aiVisionConfigured: boolean;
  requiresManualConfirmation: boolean;
}

export default function SmartScannerPage() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<ProductCategory[]>([]);
  const [profile, setProfile] = useState<Profile | null>(null);

  const [cameras, setCameras] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState('');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');

  const [capturedImage, setCapturedImage] = useState<string>('');
  const [decodedBarcode, setDecodedBarcode] = useState<string>('');
  const [labelHintText, setLabelHintText] = useState<string>('');
  const [analyzing, setAnalyzing] = useState(false);
  const [ocrResult, setOcrResult] = useState<OcrResponse | null>(null);
  const [saveBanner, setSaveBanner] = useState('');

  // Manual confirmation form fields before saving
  const [confirmName, setConfirmName] = useState('');
  const [confirmBrand, setConfirmBrand] = useState('');
  const [confirmBarcode, setConfirmBarcode] = useState('');
  const [confirmMrp, setConfirmMrp] = useState('');
  const [confirmSellingPrice, setConfirmSellingPrice] = useState('');
  const [confirmCostPrice, setConfirmCostPrice] = useState('0');
  const [confirmGstRate, setConfirmGstRate] = useState('18');
  const [confirmUnit, setConfirmUnit] = useState('pcs');
  const [confirmStock, setConfirmStock] = useState('25');
  const [confirmCategoryId, setConfirmCategoryId] = useState('');

  useEffect(() => {
    const sync = () => {
      const cats = benzwellStore.getCategories();
      setProducts(benzwellStore.getProducts());
      setCategories(cats);
      setProfile(benzwellStore.getProfile());
      setConfirmCategoryId((prev) => prev || cats[0]?.id || '');
    };
    sync();
    const unsub = benzwellStore.subscribe(sync);

    if (navigator.mediaDevices?.enumerateDevices) {
      navigator.mediaDevices
        .enumerateDevices()
        .then((list) => {
          const vids = list.filter((d) => d.kind === 'videoinput');
          setCameras(vids);
          if (vids.length > 0) {
            const camo = vids.find((v) => v.label.toLowerCase().includes('camo'));
            setSelectedDeviceId(camo?.deviceId || vids[0].deviceId);
          }
        })
        .catch(() => {});
    }

    return () => {
      unsub();
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const startCamera = async () => {
    setCameraError('');
    try {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: selectedDeviceId
          ? { deviceId: { exact: selectedDeviceId } }
          : { facingMode: 'environment' },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);
    } catch {
      setCameraError(
        'Could not start camera. Select Camo Studio / rear webcam or upload a product photo below.'
      );
      setCameraActive(false);
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  const runAnalysis = async (imageDataUrl: string, manualBarcode?: string) => {
    setAnalyzing(true);
    setSaveBanner('');
    let foundBarcode = (manualBarcode ?? decodedBarcode).trim();

    if (imageDataUrl && !foundBarcode) {
      try {
        const reader = new BrowserMultiFormatReader();
        const img = new Image();
        img.src = imageDataUrl;
        await new Promise((resolve) => {
          img.onload = resolve;
          img.onerror = resolve;
        });
        const decoded = await reader.decodeFromImageElement(img);
        if (decoded?.getText()) {
          foundBarcode = decoded.getText();
          setDecodedBarcode(foundBarcode);
        }
      } catch {
        // Barcode optional if packaging text/photo only
      }
    }

    try {
      const res = await fetch('/api/ai/ocr-product', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: imageDataUrl || undefined,
          decodedBarcode: foundBarcode || undefined,
          labelHintText: labelHintText || undefined,
          catalog: products.map((p) => ({
            id: p.id,
            name: p.name,
            barcode: p.barcode,
            sku: p.sku,
            selling_price: p.selling_price,
            mrp: p.mrp,
            gst_rate: p.gst_rate,
            unit: p.unit,
            stock_quantity: p.stock_quantity,
          })),
        }),
      });
      const data = (await res.json()) as OcrResponse;
      setOcrResult(data);

      // Populate confirmation form carefully without silently overwriting existing DB prices
      if (data.verifiedDbMatch) {
        setConfirmName(data.verifiedDbMatch.name);
        setConfirmBrand(data.verifiedDbMatch.brand || '');
        setConfirmBarcode(data.verifiedDbMatch.barcode);
        setConfirmMrp(String(data.verifiedDbMatch.mrp));
        setConfirmSellingPrice(String(data.verifiedDbMatch.selling_price));
        setConfirmCostPrice(String(data.verifiedDbMatch.purchase_price ?? 0));
        setConfirmGstRate(String(data.verifiedDbMatch.gst_rate));
        setConfirmUnit(data.verifiedDbMatch.unit);
      } else if (data.aiSuggestion) {
        setConfirmName(
          data.aiSuggestion.weightOrSize
            ? `${data.aiSuggestion.name} (${data.aiSuggestion.weightOrSize})`
            : data.aiSuggestion.name
        );
        setConfirmBrand(data.aiSuggestion.brand || '');
        setConfirmBarcode(data.aiSuggestion.barcode || foundBarcode || String(Date.now()));
        setConfirmMrp(data.aiSuggestion.mrp ? String(data.aiSuggestion.mrp) : '');
        setConfirmSellingPrice(data.aiSuggestion.mrp ? String(data.aiSuggestion.mrp) : '');
        setConfirmGstRate(
          data.aiSuggestion.gstRate !== undefined ? String(data.aiSuggestion.gstRate) : '18'
        );
      }
    } finally {
      setAnalyzing(false);
    }
  };

  const captureFromVideo = () => {
    if (!videoRef.current || !canvasRef.current) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    setCapturedImage(dataUrl);
    runAnalysis(dataUrl);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      setCapturedImage(dataUrl);
      runAnalysis(dataUrl);
    };
    reader.readAsDataURL(file);
  };

  const handleConfirmSaveProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (profile?.role === 'cashier') return;

    const sellingPrice = Number(confirmSellingPrice);
    const mrp = Number(confirmMrp || sellingPrice);
    const purchasePrice = Number(confirmCostPrice || 0);
    const gstRate = Number(confirmGstRate || 18);
    const stock = parseInt(confirmStock || '0', 10);

    if (!confirmName.trim() || !confirmBarcode.trim() || isNaN(sellingPrice) || sellingPrice <= 0) {
      return;
    }

    const existing = benzwellStore.getProductByBarcode(confirmBarcode.trim());
    if (existing) {
      benzwellStore.updateProduct(existing.id, {
        name: confirmName.trim(),
        brand: confirmBrand.trim() || existing.brand,
        mrp: !isNaN(mrp) ? mrp : existing.mrp,
        selling_price: sellingPrice,
        gst_rate: !isNaN(gstRate) ? gstRate : existing.gst_rate,
        image_url: capturedImage || existing.image_url,
      });
      setSaveBanner(`Updated verified product "${confirmName.trim()}" after manual confirmation.`);
    } else {
      benzwellStore.addProduct({
        category_id: confirmCategoryId || categories[0]?.id,
        name: confirmName.trim(),
        barcode: confirmBarcode.trim(),
        sku: `SKU-${Math.floor(1000 + Math.random() * 9000)}`,
        brand: confirmBrand.trim() || undefined,
        purchase_price: isNaN(purchasePrice) ? 0 : purchasePrice,
        selling_price: sellingPrice,
        mrp: isNaN(mrp) ? sellingPrice : mrp,
        gst_rate: isNaN(gstRate) ? 18 : gstRate,
        stock_quantity: isNaN(stock) ? 0 : stock,
        min_stock_threshold: 10,
        unit: confirmUnit || 'pcs',
        status: 'active',
        is_active: true,
        image_url: capturedImage || undefined,
      });
      setSaveBanner(`Registered new product "${confirmName.trim()}" in BENZWELL catalog!`);
    }
  };

  return (
    <AppLayout>
      <div className="space-y-5">
        {/* Header */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-extrabold text-slate-900 tracking-tight flex items-center space-x-2">
              <Sparkles size={20} className="text-blue-600" />
              <span>Smart Product Camera & Packaging Scanner</span>
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Decode barcodes & inspect product labels via Camo Studio webcam or photo upload. Always requires cashier/manager confirmation before saving.
            </p>
          </div>
          <Link
            href="/products"
            className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold"
          >
            Back to Product Catalog
          </Link>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Left: Camera & Image Capture */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900 flex items-center space-x-2">
                <Camera size={16} className="text-blue-600" />
                <span>Camera Capture (Camo / Webcam)</span>
              </h2>
              <div className="flex items-center space-x-2">
                <select
                  value={selectedDeviceId}
                  onChange={(e) => setSelectedDeviceId(e.target.value)}
                  className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg max-w-[190px]"
                >
                  {cameras.length === 0 ? (
                    <option value="">Default Camera</option>
                  ) : (
                    cameras.map((cam, idx) => (
                      <option key={cam.deviceId} value={cam.deviceId}>
                        {cam.label || `Camera ${idx + 1}`}
                      </option>
                    ))
                  )}
                </select>
                {!cameraActive ? (
                  <button
                    onClick={startCamera}
                    className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold"
                  >
                    Start Camera
                  </button>
                ) : (
                  <button
                    onClick={stopCamera}
                    className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-bold"
                  >
                    Stop
                  </button>
                )}
              </div>
            </div>

            {cameraError && (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800">
                {cameraError}
              </div>
            )}

            <div className="relative aspect-video bg-slate-950 rounded-xl overflow-hidden flex items-center justify-center">
              <video
                ref={videoRef}
                playsInline
                muted
                className={`w-full h-full object-cover ${cameraActive ? 'block' : 'hidden'}`}
              />
              {!cameraActive && capturedImage && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={capturedImage}
                  alt="Captured Product"
                  className="w-full h-full object-contain"
                />
              )}
              {!cameraActive && !capturedImage && (
                <div className="text-center text-slate-400 text-xs p-6 space-y-2">
                  <ScanBarcode size={36} className="mx-auto text-slate-600" />
                  <p>Start live camera or upload a product photo to scan barcode & packaging text</p>
                </div>
              )}
            </div>
            <canvas ref={canvasRef} className="hidden" />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={captureFromVideo}
                disabled={!cameraActive || analyzing}
                className="py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white rounded-xl text-xs font-bold flex items-center justify-center space-x-1.5"
              >
                <Camera size={15} />
                <span>{analyzing ? 'Analyzing...' : 'Capture & Detect Product'}</span>
              </button>

              <label className="py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold flex items-center justify-center space-x-1.5 cursor-pointer">
                <Upload size={15} />
                <span>Upload Packaging Photo</span>
                <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
              </label>
            </div>

            {/* Optional Manual Barcode / Label Hint Run */}
            <div className="pt-2 border-t border-slate-100 space-y-2 text-xs">
              <label className="font-semibold text-slate-700 block">
                Optional Barcode / Packaging Text Hint (for quick lookup or offline OCR)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={decodedBarcode}
                  onChange={(e) => setDecodedBarcode(e.target.value)}
                  placeholder="Barcode (e.g. 8901058891234)"
                  className="w-1/2 px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
                <input
                  type="text"
                  value={labelHintText}
                  onChange={(e) => setLabelHintText(e.target.value)}
                  placeholder="Label text e.g. Amul Butter 500g MRP 285"
                  className="w-1/2 px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <button
                type="button"
                onClick={() => runAnalysis(capturedImage, decodedBarcode)}
                disabled={analyzing}
                className="w-full py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold flex items-center justify-center space-x-1.5"
              >
                <RefreshCw size={14} className={analyzing ? 'animate-spin' : ''} />
                <span>Run Verified Lookup & AI Extraction</span>
              </button>
            </div>
          </div>

          {/* Right: Verified DB Match vs AI Suggestion & Manual Confirmation */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
            <h2 className="text-sm font-bold text-slate-900">
              Detection Results & Manual Confirmation
            </h2>

            {ocrResult?.verifiedDbMatch ? (
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center space-x-1 text-emerald-800 text-xs font-bold">
                    <Database size={14} />
                    <span>VERIFIED STORE DATABASE MATCH</span>
                  </span>
                  <span className="font-mono text-xs font-black text-emerald-900">
                    {formatCurrency(ocrResult.verifiedDbMatch.selling_price)}
                  </span>
                </div>
                <p className="text-xs text-emerald-800 font-semibold">
                  {ocrResult.verifiedDbMatch.name} (Barcode: {ocrResult.verifiedDbMatch.barcode}) • Stock:{' '}
                  {ocrResult.verifiedDbMatch.stock_quantity}
                </p>
                <p className="text-[11px] text-emerald-700">
                  Existing catalog price is preserved and will never be silently overwritten by OCR.
                </p>
              </div>
            ) : ocrResult ? (
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 space-y-1">
                <span className="inline-flex items-center space-x-1 text-amber-800 text-xs font-bold">
                  <AlertTriangle size={14} />
                  <span>
                    UNVERIFIED AI / OCR SUGGESTION ({ocrResult.extractionMode})
                  </span>
                </span>
                <p className="text-[11px] text-amber-800">
                  Not found in existing store catalog. Review every field below carefully before saving.
                  {!ocrResult.aiVisionConfigured &&
                    ' (Optional GEMINI_API_KEY / OPENAI_API_KEY enables full packaging photo vision OCR.)'}
                </p>
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-500">
                Capture or upload a product photo, or enter a barcode / label text to compare against verified catalog records.
              </div>
            )}

            {saveBanner && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 flex items-center space-x-2">
                <CheckCircle2 size={15} className="text-emerald-600 shrink-0" />
                <span className="font-semibold">{saveBanner}</span>
              </div>
            )}

            <form onSubmit={handleConfirmSaveProduct} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Product Name *</label>
                  <input
                    type="text"
                    required
                    value={confirmName}
                    onChange={(e) => setConfirmName(e.target.value)}
                    placeholder="Confirmed product name"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg font-semibold"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Barcode *</label>
                  <input
                    type="text"
                    required
                    value={confirmBarcode}
                    onChange={(e) => setConfirmBarcode(e.target.value)}
                    placeholder="EAN / UPC barcode"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Brand</label>
                  <input
                    type="text"
                    value={confirmBrand}
                    onChange={(e) => setConfirmBrand(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Category</label>
                  <select
                    value={confirmCategoryId}
                    onChange={(e) => setConfirmCategoryId(e.target.value)}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Unit</label>
                  <input
                    type="text"
                    value={confirmUnit}
                    onChange={(e) => setConfirmUnit(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Purchase Cost (₹)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={confirmCostPrice}
                    onChange={(e) => setConfirmCostPrice(e.target.value)}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Selling Price (₹) *</label>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    required
                    value={confirmSellingPrice}
                    onChange={(e) => setConfirmSellingPrice(e.target.value)}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">MRP (₹)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={confirmMrp}
                    onChange={(e) => setConfirmMrp(e.target.value)}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">GST %</label>
                  <select
                    value={confirmGstRate}
                    onChange={(e) => setConfirmGstRate(e.target.value)}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg"
                  >
                    <option value="0">0%</option>
                    <option value="5">5%</option>
                    <option value="12">12%</option>
                    <option value="18">18%</option>
                    <option value="28">28%</option>
                  </select>
                </div>
              </div>

              {!ocrResult?.verifiedDbMatch && (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Opening Stock Qty</label>
                  <input
                    type="number"
                    min="0"
                    value={confirmStock}
                    onChange={(e) => setConfirmStock(e.target.value)}
                    className="w-32 px-3 py-2 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={profile?.role === 'cashier'}
                className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white rounded-xl font-bold flex items-center justify-center space-x-2 shadow-sm"
              >
                <Save size={15} />
                <span>
                  {profile?.role === 'cashier'
                    ? 'Manager / Owner Role Required to Save Catalog Changes'
                    : ocrResult?.verifiedDbMatch
                    ? 'Confirm & Update Product Photo / Details'
                    : 'Confirm & Save New Product to Catalog'}
                </span>
              </button>
            </form>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
