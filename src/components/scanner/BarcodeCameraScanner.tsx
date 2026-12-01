'use client';

// =====================================================================
// BENZWELL POS - Live Camera Barcode Scanner Module
// Support for Camo Studio Camera, USB Webcams, and Integrated Cameras
// Uses @zxing/browser with Debounce & Duplicate Frame Protection
// =====================================================================

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
  Camera, 
  Video, 
  Play, 
  Pause, 
  Square, 
  AlertCircle, 
  Barcode as BarcodeIcon, 
  Search, 
  PlusCircle, 
  CheckCircle2, 
  RefreshCw,
  X
} from 'lucide-react';
import { BrowserMultiFormatReader, IScannerControls } from '@zxing/browser';
import { soundManager } from '@/lib/utils/sound';
import { benzwellStore } from '@/lib/storage/benzwell-store';
import { Product } from '@/types';

interface BarcodeCameraScannerProps {
  onProductScanned: (product: Product, quantity?: number) => void;
  onUnknownBarcode?: (barcode: string) => void;
}

export default function BarcodeCameraScanner({
  onProductScanned,
  onUnknownBarcode,
}: BarcodeCameraScannerProps) {
  // Camera state
  const [videoDevices, setVideoDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');
  const [isScanning, setIsScanning] = useState<boolean>(false);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  // Scanner status & feedback
  const [lastScannedBarcode, setLastScannedBarcode] = useState<string | null>(null);
  const [scanSuccessFeedback, setScanSuccessFeedback] = useState<boolean>(false);
  const [manualBarcode, setManualBarcode] = useState<string>('');

  // Unknown barcode modal
  const [unknownBarcodeModal, setUnknownBarcodeModal] = useState<string | null>(null);
  const [quickAddName, setQuickAddName] = useState<string>('');
  const [quickAddPrice, setQuickAddPrice] = useState<string>('');
  const [quickAddStock, setQuickAddStock] = useState<string>('50');

  // References
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const codeReaderRef = useRef<BrowserMultiFormatReader | null>(null);
  const controlsRef = useRef<IScannerControls | null>(null);
  const lastScanTimeRef = useRef<number>(0);
  const lastScanCodeRef = useRef<string>('');

  const storeSettings = benzwellStore.getSettings();
  const currentProfile = benzwellStore.getProfile();

  // Enumerate video devices on mount
  const enumerateCameras = useCallback(async () => {
    try {
      setCameraError(null);
      // Ask for permission initially if needed to get labels
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      // Immediately stop temporary stream
      stream.getTracks().forEach((track) => track.stop());

      const devices = await navigator.mediaDevices.enumerateDevices();
      const videoInputs = devices.filter((d) => d.kind === 'videoinput');
      setVideoDevices(videoInputs);

      // Check saved device or prefer Camo Studio Camera
      const savedDevice = localStorage.getItem('BENZWELL_SELECTED_CAMERA');
      const camoDevice = videoInputs.find(
        (d) => d.label.toLowerCase().includes('camo') || d.label.toLowerCase().includes('phone')
      );

      if (savedDevice && videoInputs.some((d) => d.deviceId === savedDevice)) {
        setSelectedDeviceId(savedDevice);
      } else if (camoDevice) {
        setSelectedDeviceId(camoDevice.deviceId);
      } else if (videoInputs.length > 0) {
        setSelectedDeviceId(videoInputs[0].deviceId);
      }
    } catch (err: unknown) {
      console.error('Camera access error:', err);
      setCameraError(
        'Camera permission was denied or camera is disconnected. Please allow camera permissions in your browser or connect your phone via Camo Studio.'
      );
    }
  }, []);

  useEffect(() => {
    enumerateCameras();

    return () => {
      stopScanner();
    };
  }, [enumerateCameras]);

  // Handle scanned barcode with debounce and database lookup
  const handleBarcodeDecoded = useCallback(
    (barcodeText: string) => {
      const now = Date.now();
      const cooldownMs = storeSettings.scan_cooldown_ms || 1500;

      // Cooldown / debounce duplicate protection
      if (
        barcodeText === lastScanCodeRef.current &&
        now - lastScanTimeRef.current < cooldownMs
      ) {
        return; // Ignore repetitive scan of identical frame
      }

      lastScanTimeRef.current = now;
      lastScanCodeRef.current = barcodeText;
      setLastScannedBarcode(barcodeText);

      // Play audio beep
      if (storeSettings.sound_on_scan) {
        soundManager.playScanSuccess();
      }

      // Visual success animation
      setScanSuccessFeedback(true);
      setTimeout(() => setScanSuccessFeedback(false), 800);

      // Look up product in database / store cache
      const product = benzwellStore.getProductByBarcode(barcodeText);

      if (product) {
        onProductScanned(product);
      } else {
        // Unknown barcode detected!
        if (onUnknownBarcode) {
          onUnknownBarcode(barcodeText);
        } else {
          setUnknownBarcodeModal(barcodeText);
          setQuickAddName('');
          setQuickAddPrice('');
        }
      }
    },
    [storeSettings.scan_cooldown_ms, storeSettings.sound_on_scan, onProductScanned, onUnknownBarcode]
  );

  // Start scanner
  const startScanner = async () => {
    try {
      setCameraError(null);
      if (!selectedDeviceId) {
        await enumerateCameras();
      }

      if (!codeReaderRef.current) {
        codeReaderRef.current = new BrowserMultiFormatReader();
      }

      if (videoRef.current) {
        setIsScanning(true);
        setIsPaused(false);

        // Save selected camera
        if (selectedDeviceId) {
          localStorage.setItem('BENZWELL_SELECTED_CAMERA', selectedDeviceId);
        }

        const constraints: MediaStreamConstraints = {
          video: selectedDeviceId ? { deviceId: { exact: selectedDeviceId } } : true,
        };

        controlsRef.current = await codeReaderRef.current.decodeFromConstraints(
          constraints,
          videoRef.current,
          (result, error) => {
            if (result) {
              handleBarcodeDecoded(result.getText());
            }
            if (error && !(error.name === 'NotFoundException')) {
              // Ignore standard frame-empty exceptions
            }
          }
        );
      }
    } catch (err: unknown) {
      console.error('Failed to start scanner:', err);
      setIsScanning(false);
      setCameraError('Failed to initialize selected camera stream. Ensure Camo Studio or webcam is running.');
    }
  };

  // Pause scanner
  const pauseScanner = () => {
    if (controlsRef.current) {
      controlsRef.current.stop();
      controlsRef.current = null;
    }
    setIsPaused(true);
  };

  // Stop scanner
  const stopScanner = () => {
    if (controlsRef.current) {
      controlsRef.current.stop();
      controlsRef.current = null;
    }
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach((track) => track.stop());
      videoRef.current.srcObject = null;
    }
    setIsScanning(false);
    setIsPaused(false);
  };

  // Camera switch handler
  const handleCameraChange = async (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newDeviceId = e.target.value;
    setSelectedDeviceId(newDeviceId);
    localStorage.setItem('BENZWELL_SELECTED_CAMERA', newDeviceId);

    if (isScanning && !isPaused) {
      stopScanner();
      setTimeout(() => {
        startScanner();
      }, 300);
    }
  };

  // Manual barcode submission (USB barcode scanner keyboard wedge / manual entry)
  const handleManualBarcodeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualBarcode.trim()) return;

    handleBarcodeDecoded(manualBarcode.trim());
    setManualBarcode('');
  };

  // Quick add product for unknown barcode
  const handleQuickAddProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!unknownBarcodeModal || !quickAddName || !quickAddPrice) return;

    const price = parseFloat(quickAddPrice);
    const stock = parseInt(quickAddStock, 10) || 50;

    const newProd = benzwellStore.addProduct({
      name: quickAddName.trim(),
      barcode: unknownBarcodeModal.trim(),
      sku: `SKU-${unknownBarcodeModal.substring(0, 8)}`,
      brand: 'General',
      purchase_price: Math.round(price * 0.8),
      selling_price: price,
      mrp: price,
      gst_rate: 18,
      stock_quantity: stock,
      min_stock_threshold: 10,
      unit: 'pcs',
      status: 'active',
      is_active: true,
    });

    onProductScanned(newProd);
    setUnknownBarcodeModal(null);
  };

  return (
    <div className="flex flex-col h-full bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
      {/* Scanner Header & Camera Selection */}
      <div className="p-3 bg-slate-900 text-white flex flex-col sm:flex-row items-center justify-between gap-2 border-b border-slate-800">
        <div className="flex items-center space-x-2">
          <Camera className="text-blue-400" size={18} />
          <span className="font-bold text-sm tracking-wide">Live Barcode Scanner</span>
          {isScanning && !isPaused && (
            <span className="flex items-center space-x-1 text-[11px] bg-emerald-500/20 text-emerald-400 px-2 py-0.5 rounded-full font-medium animate-pulse">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
              <span>Scanning</span>
            </span>
          )}
        </div>

        {/* Camera Selector Dropdown */}
        <div className="flex items-center space-x-2 w-full sm:w-auto">
          <select
            value={selectedDeviceId}
            onChange={handleCameraChange}
            className="w-full sm:w-56 bg-slate-800 text-slate-100 text-xs rounded-lg px-2.5 py-1.5 border border-slate-700 focus:outline-none focus:ring-1 focus:ring-blue-500 font-medium truncate"
          >
            {videoDevices.length === 0 ? (
              <option value="">No cameras detected</option>
            ) : (
              videoDevices.map((device, idx) => {
                const isCamo = device.label.toLowerCase().includes('camo');
                return (
                  <option key={device.deviceId || idx} value={device.deviceId}>
                    {isCamo ? '★ ' : ''}
                    {device.label || `Camera ${idx + 1}`}
                  </option>
                );
              })
            )}
          </select>

          <button
            onClick={enumerateCameras}
            className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg transition-colors"
            title="Refresh Cameras List"
          >
            <RefreshCw size={14} />
          </button>
        </div>
      </div>

      {/* Camera Video Viewport */}
      <div className="relative flex-1 bg-black min-h-[220px] max-h-[300px] flex items-center justify-center overflow-hidden">
        <video
          ref={videoRef}
          className="w-full h-full object-cover"
          playsInline
          muted
        />

        {/* Laser Sweep & Reticle when scanning */}
        {isScanning && !isPaused && (
          <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
            {/* Reticle Box */}
            <div className="relative w-64 h-36 border-2 border-dashed border-blue-400/80 rounded-lg shadow-[0_0_15px_rgba(37,99,235,0.3)]">
              {/* Corner brackets */}
              <div className="absolute -top-1 -left-1 w-4 h-4 border-t-2 border-l-2 border-blue-400"></div>
              <div className="absolute -top-1 -right-1 w-4 h-4 border-t-2 border-r-2 border-blue-400"></div>
              <div className="absolute -bottom-1 -left-1 w-4 h-4 border-b-2 border-l-2 border-blue-400"></div>
              <div className="absolute -bottom-1 -right-1 w-4 h-4 border-b-2 border-r-2 border-blue-400"></div>

              {/* Animated Laser line */}
              <div className="absolute left-0 right-0 h-0.5 bg-red-500 shadow-[0_0_10px_#ef4444] animate-laser"></div>
            </div>
          </div>
        )}

        {/* Scan Success Overlay */}
        {scanSuccessFeedback && (
          <div className="absolute inset-0 bg-emerald-500/30 flex items-center justify-center backdrop-blur-[1px] transition-all">
            <div className="bg-emerald-600 text-white px-4 py-2 rounded-xl flex items-center space-x-2 shadow-lg animate-bounce">
              <CheckCircle2 size={22} />
              <span className="font-bold text-sm">Product Scanned!</span>
            </div>
          </div>
        )}

        {/* Idle / Error Placeholders */}
        {!isScanning && (
          <div className="absolute inset-0 bg-slate-900/90 flex flex-col items-center justify-center p-4 text-center">
            <Video size={40} className="text-slate-600 mb-2" />
            <p className="text-sm font-semibold text-slate-300">Camera is Inactive</p>
            <p className="text-xs text-slate-400 max-w-xs mt-1">
              Select Camo Camera or your webcam above and click Start Scanner to begin barcode detection.
            </p>
            <button
              onClick={startScanner}
              className="mt-4 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg shadow-md transition-all flex items-center space-x-1.5"
            >
              <Play size={14} />
              <span>Start Scanner</span>
            </button>
          </div>
        )}

        {isPaused && (
          <div className="absolute inset-0 bg-slate-900/80 flex flex-col items-center justify-center text-center p-4">
            <Pause size={36} className="text-amber-400 mb-2" />
            <p className="text-sm font-semibold text-white">Scanner Paused</p>
            <button
              onClick={startScanner}
              className="mt-3 px-3.5 py-1.5 bg-blue-600 text-white text-xs font-bold rounded-lg"
            >
              Resume Scanner
            </button>
          </div>
        )}

        {cameraError && (
          <div className="absolute inset-0 bg-red-950/90 text-red-200 flex flex-col items-center justify-center p-4 text-center">
            <AlertCircle size={36} className="text-red-400 mb-2" />
            <p className="text-xs font-medium max-w-xs">{cameraError}</p>
            <button
              onClick={enumerateCameras}
              className="mt-3 px-3 py-1 bg-red-800 hover:bg-red-700 text-white text-xs rounded-md"
            >
              Retry Camera
            </button>
          </div>
        )}
      </div>

      {/* Scanner Controls Bar */}
      <div className="p-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
        <div className="flex items-center space-x-1.5">
          {!isScanning ? (
            <button
              onClick={startScanner}
              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold flex items-center space-x-1 transition-all"
            >
              <Play size={13} />
              <span>Start</span>
            </button>
          ) : (
            <>
              {isPaused ? (
                <button
                  onClick={startScanner}
                  className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold flex items-center space-x-1"
                >
                  <Play size={13} />
                  <span>Resume</span>
                </button>
              ) : (
                <button
                  onClick={pauseScanner}
                  className="px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-white rounded-lg text-xs font-bold flex items-center space-x-1"
                >
                  <Pause size={13} />
                  <span>Pause</span>
                </button>
              )}
              <button
                onClick={stopScanner}
                className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-bold flex items-center space-x-1"
              >
                <Square size={13} />
                <span>Stop</span>
              </button>
            </>
          )}
        </div>

        {/* Last Scanned indicator */}
        <div className="text-right">
          <p className="text-[10px] uppercase font-semibold text-slate-500">Last Scanned</p>
          <p className="text-xs font-mono font-bold text-slate-800">
            {lastScannedBarcode || 'None'}
          </p>
        </div>
      </div>

      {/* Manual / USB Barcode Input */}
      <div className="p-3 border-t border-slate-200 bg-white">
        <form onSubmit={handleManualBarcodeSubmit} className="flex items-center space-x-2">
          <div className="relative flex-1">
            <BarcodeIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
            <input
              type="text"
              value={manualBarcode}
              onChange={(e) => setManualBarcode(e.target.value)}
              placeholder="Scan or type barcode (Enter to add)..."
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
            />
          </div>
          <button
            type="submit"
            className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg shrink-0"
          >
            Add
          </button>
        </form>
        <p className="text-[10px] text-slate-400 mt-1 pl-1">
          Supports USB barcode scanners, keyboard wedge, or manual input.
        </p>
      </div>

      {/* UNKNOWN BARCODE MODAL (TEST 4 REQUIREMENT) */}
      {unknownBarcodeModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 border border-slate-200 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center space-x-2 text-rose-600">
                <AlertCircle size={22} />
                <h3 className="font-bold text-slate-900 text-lg">Product Not Found</h3>
              </div>
              <button 
                onClick={() => setUnknownBarcodeModal(null)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X size={18} />
              </button>
            </div>

            <div className="mt-3 bg-amber-50 border border-amber-200 rounded-lg p-3 text-xs text-amber-800">
              Scanned Barcode: <span className="font-mono font-bold text-slate-900">{unknownBarcodeModal}</span>
              <p className="mt-1 text-slate-600">
                This barcode is not registered in the BENZWELL catalog.
              </p>
            </div>

            {/* Quick Add Product Form (Only for Owner or Manager) */}
            {currentProfile.role !== 'cashier' ? (
              <form onSubmit={handleQuickAddProduct} className="mt-4 space-y-3">
                <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center space-x-1">
                  <PlusCircle size={14} className="text-blue-600" />
                  <span>Register & Add to Cart</span>
                </h4>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Product Name *</label>
                  <input
                    type="text"
                    required
                    value={quickAddName}
                    onChange={(e) => setQuickAddName(e.target.value)}
                    placeholder="e.g. Sprite 750ml Bottle"
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Selling Price (₹) *</label>
                    <input
                      type="number"
                      step="0.01"
                      required
                      value={quickAddPrice}
                      onChange={(e) => setQuickAddPrice(e.target.value)}
                      placeholder="40.00"
                      className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Initial Stock</label>
                    <input
                      type="number"
                      value={quickAddStock}
                      onChange={(e) => setQuickAddStock(e.target.value)}
                      className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex justify-end space-x-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setUnknownBarcodeModal(null)}
                    className="px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg shadow-sm"
                  >
                    Save & Add to Bill
                  </button>
                </div>
              </form>
            ) : (
              <div className="mt-4 text-center py-2">
                <p className="text-xs text-slate-500 mb-3">
                  Cashiers are not permitted to register new products. Please ask a Manager or Owner to register this barcode.
                </p>
                <button
                  type="button"
                  onClick={() => setUnknownBarcodeModal(null)}
                  className="px-4 py-2 bg-slate-800 text-white text-xs font-bold rounded-lg"
                >
                  Close & Continue
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
