'use client';

// =====================================================================
// BENZWELL POS - Hardware Device Integration Centre (/devices)
// Manage scanners, thermal printers, WebSerial scales, cash drawers,
// permanent counter display, RFID readers & Local Bridge (ws://127.0.0.1:9100)
// =====================================================================

import React, { useEffect, useState } from 'react';
import AppLayout from '@/components/layout/AppLayout';
import {
  Cpu,
  Printer,
  Scale,
  ScanBarcode,
  Monitor,
  Radio,
  Plus,
  CheckCircle2,
  XCircle,
  RefreshCw,
  HelpCircle,
  PlugZap,
  X,
} from 'lucide-react';
import { benzwellStore } from '@/lib/storage/benzwell-store';
import {
  HardwareConnectionMode,
  HardwareDevice,
  HardwareDeviceType,
} from '@/types';
import { formatDateTime } from '@/lib/utils/format';

export default function DevicesPage() {
  const [devices, setDevices] = useState<HardwareDevice[]>([]);
  const [scannerTestValue, setScannerTestValue] = useState('');
  const [scannerLastResult, setScannerLastResult] = useState('');
  const [scaleStatus, setScaleStatus] = useState<'idle' | 'reading' | 'unsupported' | 'error'>('idle');
  const [scaleWeightText, setScaleWeightText] = useState('Not connected');
  const [bridgeStatus, setBridgeStatus] = useState<'idle' | 'checking' | 'connected' | 'offline'>('idle');
  const [showAddModal, setShowAddModal] = useState(false);

  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState<HardwareDeviceType>('weighing_scale');
  const [newMode, setNewMode] = useState<HardwareConnectionMode>('web_serial');
  const [newNotes, setNewNotes] = useState('');

  useEffect(() => {
    const sync = () => setDevices(benzwellStore.getDevices());
    sync();
    return benzwellStore.subscribe(sync);
  }, []);

  const handleTestScannerKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && scannerTestValue.trim()) {
      e.preventDefault();
      setScannerLastResult(`Captured barcode "${scannerTestValue.trim()}" via Keyboard Wedge (HID)`);
      setScannerTestValue('');
      const usb = devices.find((d) => d.device_type === 'usb_scanner');
      if (usb) {
        benzwellStore.updateDeviceStatus(usb.id, 'connected', 'Verified HID Enter-suffix scan test');
      }
    }
  };

  const handleConnectWebSerialScale = async () => {
    const nav = navigator as unknown as {
      serial?: {
        requestPort: () => Promise<{
          open: (opts: { baudRate: number }) => Promise<void>;
          readable: ReadableStream<Uint8Array> | null;
        }>;
      };
    };

    if (!nav.serial) {
      setScaleStatus('unsupported');
      setScaleWeightText(
        'WebSerial API unavailable in this browser. Use Chrome/Edge over HTTPS or Local Bridge ws://127.0.0.1:9100.'
      );
      return;
    }

    try {
      setScaleStatus('reading');
      const port = await nav.serial.requestPort();
      await port.open({ baudRate: 9600 });
      setScaleWeightText('Serial port open at 9600 baud — waiting for frame...');
      const scaleDev = devices.find((d) => d.device_type === 'weighing_scale');
      if (scaleDev) {
        benzwellStore.updateDeviceStatus(scaleDev.id, 'connected', 'WebSerial port opened (9600 baud)');
      }

      if (port.readable) {
        const reader = port.readable.getReader();
        const { value } = await reader.read();
        if (value) {
          const decoded = new TextDecoder().decode(value).trim();
          setScaleWeightText(`Scale reading: ${decoded || '0.000 kg'}`);
        }
        reader.releaseLock();
      }
    } catch {
      setScaleStatus('error');
      setScaleWeightText('Serial port selection cancelled or permission denied.');
    }
  };

  const handleTestBridge = () => {
    setBridgeStatus('checking');
    try {
      const ws = new WebSocket('ws://127.0.0.1:9100');
      const timer = setTimeout(() => {
        setBridgeStatus('offline');
        try {
          ws.close();
        } catch {
          // ignore
        }
      }, 2000);
      ws.onopen = () => {
        clearTimeout(timer);
        setBridgeStatus('connected');
        ws.send(JSON.stringify({ type: 'PING', client: 'BENZWELL-POS' }));
        ws.close();
      };
      ws.onerror = () => {
        clearTimeout(timer);
        setBridgeStatus('offline');
      };
    } catch {
      setBridgeStatus('offline');
    }
  };

  const handleTestThermalPrint = () => {
    window.print();
    const printer = devices.find((d) => d.device_type === 'thermal_printer');
    if (printer) {
      benzwellStore.updateDeviceStatus(printer.id, 'connected', 'Browser thermal print dialog triggered');
    }
  };

  const handleAddDevice = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    benzwellStore.addDevice({
      name: newName.trim(),
      device_type: newType,
      connection_mode: newMode,
      status: 'disconnected',
      config: {},
      notes: newNotes.trim() || undefined,
    });
    setNewName('');
    setNewNotes('');
    setShowAddModal(false);
  };

  const iconForType = (type: HardwareDeviceType) => {
    switch (type) {
      case 'usb_scanner':
      case 'bluetooth_scanner':
        return <ScanBarcode size={18} className="text-blue-600" />;
      case 'thermal_printer':
      case 'label_printer':
        return <Printer size={18} className="text-emerald-600" />;
      case 'weighing_scale':
        return <Scale size={18} className="text-amber-600" />;
      case 'customer_display':
        return <Monitor size={18} className="text-indigo-600" />;
      case 'rfid_reader':
        return <Radio size={18} className="text-purple-600" />;
      default:
        return <Cpu size={18} className="text-slate-600" />;
    }
  };

  return (
    <AppLayout>
      <div className="space-y-5">
        {/* Header */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">
              Hardware & Peripheral Device Centre
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Connect USB/Bluetooth barcode scanners, thermal/label printers, WebSerial scales, cash drawers, and permanent counter displays.
            </p>
          </div>
          <button
            onClick={() => setShowAddModal(true)}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold flex items-center space-x-1.5 shadow-sm"
          >
            <Plus size={15} />
            <span>Register Device</span>
          </button>
        </div>

        {/* Registered Devices Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {devices.map((dev) => (
            <div
              key={dev.id}
              className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 space-y-3 flex flex-col justify-between"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center space-x-2.5">
                    <div className="p-2 rounded-lg bg-slate-100">{iconForType(dev.device_type)}</div>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">{dev.name}</h3>
                      <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                        {dev.device_type.replace('_', ' ')} • {dev.connection_mode.replace('_', ' ')}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                      dev.status === 'connected'
                        ? 'bg-emerald-50 text-emerald-700'
                        : dev.status === 'error'
                        ? 'bg-rose-50 text-rose-700'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {dev.status === 'connected' ? <CheckCircle2 size={11} /> : <XCircle size={11} />}
                    <span>{dev.status}</span>
                  </span>
                </div>

                {dev.notes && <p className="text-xs text-slate-600">{dev.notes}</p>}

                <p className="text-[11px] text-slate-400">
                  Last connected:{' '}
                  {dev.last_connected_at ? formatDateTime(dev.last_connected_at) : 'Never tested'}
                </p>
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                <button
                  onClick={() =>
                    benzwellStore.updateDeviceStatus(
                      dev.id,
                      dev.status === 'connected' ? 'disconnected' : 'connected',
                      'Manual status toggle from Device Centre'
                    )
                  }
                  className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-[11px] font-bold flex items-center space-x-1"
                >
                  <RefreshCw size={12} />
                  <span>{dev.status === 'connected' ? 'Disconnect' : 'Mark Connected'}</span>
                </button>

                {dev.device_type === 'thermal_printer' && (
                  <button
                    onClick={handleTestThermalPrint}
                    className="px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded-lg text-[11px] font-bold"
                  >
                    Test Print
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Live Hardware Diagnostic Panels */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* 1. USB / Bluetooth HID Scanner Test */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center space-x-2">
              <ScanBarcode size={16} className="text-blue-600" />
              <span>USB / Bluetooth Scanner Tester</span>
            </h3>
            <p className="text-xs text-slate-500">
              Focus the input below and scan any retail barcode with your physical scanner (Keyboard Wedge HID + Enter).
            </p>
            <input
              type="text"
              value={scannerTestValue}
              onChange={(e) => setScannerTestValue(e.target.value)}
              onKeyDown={handleTestScannerKey}
              placeholder="Click here & scan barcode..."
              className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            />
            {scannerLastResult && (
              <p className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-800 font-semibold">
                {scannerLastResult}
              </p>
            )}
          </div>

          {/* 2. WebSerial Digital Weighing Scale */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center space-x-2">
              <Scale size={16} className="text-amber-600" />
              <span>Digital Weighing Scale (WebSerial)</span>
            </h3>
            <p className="text-xs text-slate-500">
              Read live weight directly from RS-232 / USB-Serial scales in Chrome or Edge without third-party drivers.
            </p>
            <button
              onClick={handleConnectWebSerialScale}
              className="w-full py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold"
            >
              Connect Serial Scale (9600 baud)
            </button>
            <div
              className={`p-2.5 rounded-lg text-xs font-mono ${
                scaleStatus === 'unsupported' || scaleStatus === 'error'
                  ? 'bg-amber-50 text-amber-800 border border-amber-200'
                  : 'bg-slate-50 text-slate-700 border border-slate-200'
              }`}
            >
              {scaleWeightText}
            </div>
          </div>

          {/* 3. Local Connector Bridge Architecture */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center space-x-2">
              <PlugZap size={16} className="text-indigo-600" />
              <span>Local Hardware Bridge (ws://127.0.0.1:9100)</span>
            </h3>
            <p className="text-xs text-slate-500">
              Required only when silently printing raw ESC/POS commands, triggering RJ11 cash drawers without browser prompts, or reading OS-locked RFID/COM ports.
            </p>
            <button
              onClick={handleTestBridge}
              className="w-full py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold"
            >
              {bridgeStatus === 'checking' ? 'Pinging 127.0.0.1:9100...' : 'Test Local Bridge Connection'}
            </button>
            {bridgeStatus === 'connected' && (
              <p className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-800 font-semibold">
                Local Hardware Bridge detected and online on port 9100.
              </p>
            )}
            {bridgeStatus === 'offline' && (
              <p className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-[11px] text-slate-600">
                Bridge offline on ws://127.0.0.1:9100. Standard browser thermal printing & USB HID scanning still work without the bridge.
              </p>
            )}
          </div>
        </div>

        {/* Troubleshooting Guide */}
        <div className="bg-slate-50 rounded-2xl border border-slate-200 p-5 space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center space-x-1.5">
            <HelpCircle size={14} className="text-blue-600" />
            <span>Hardware Troubleshooting & Compatibility</span>
          </h3>
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs text-slate-600">
            <li>• <strong>USB/Bluetooth Scanner:</strong> Ensure scanner suffix is set to Carriage Return (Enter). Works instantly on /billing.</li>
            <li>• <strong>Thermal Printer (80mm / 58mm):</strong> Enable Background Graphics and set Margins = None in system print dialog.</li>
            <li>• <strong>WebSerial / WebUSB:</strong> Requires Chromium browser (Chrome/Edge) over HTTPS (Vercel) or localhost.</li>
            <li>• <strong>Cash Drawer Kick:</strong> Triggered automatically via ESC/POS printer RJ11 port or Local Connector Bridge.</li>
          </ul>
        </div>

        {/* Register Device Modal */}
        {showAddModal && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 border border-slate-200">
              <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                <h3 className="font-bold text-slate-900 text-base">Register Hardware Device</h3>
                <button onClick={() => setShowAddModal(false)} className="text-slate-400 hover:text-slate-600">
                  <X size={18} />
                </button>
              </div>
              <form onSubmit={handleAddDevice} className="mt-4 space-y-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Device Name *</label>
                  <input
                    type="text"
                    required
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="e.g. Counter 2 Epson TM-T82"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Device Type</label>
                    <select
                      value={newType}
                      onChange={(e) => setNewType(e.target.value as HardwareDeviceType)}
                      className="w-full px-2.5 py-2 border border-slate-300 rounded-lg"
                    >
                      <option value="usb_scanner">USB Barcode Scanner</option>
                      <option value="bluetooth_scanner">Bluetooth Scanner</option>
                      <option value="thermal_printer">Thermal Printer</option>
                      <option value="label_printer">Barcode Label Printer</option>
                      <option value="weighing_scale">Digital Weighing Scale</option>
                      <option value="cash_drawer">Cash Drawer</option>
                      <option value="customer_display">Customer Display</option>
                      <option value="rfid_reader">RFID / NFC Reader</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Connection Mode</label>
                    <select
                      value={newMode}
                      onChange={(e) => setNewMode(e.target.value as HardwareConnectionMode)}
                      className="w-full px-2.5 py-2 border border-slate-300 rounded-lg"
                    >
                      <option value="keyboard_wedge">Keyboard Wedge (HID)</option>
                      <option value="browser_print">Browser Print CSS</option>
                      <option value="web_serial">WebSerial API</option>
                      <option value="web_usb">WebUSB API</option>
                      <option value="local_connector">Local Bridge (ws:9100)</option>
                      <option value="network_websocket">Network WebSocket</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Notes</label>
                  <input
                    type="text"
                    value={newNotes}
                    onChange={(e) => setNewNotes(e.target.value)}
                    placeholder="e.g. COM4 9600 baud or USB Port 1"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div className="flex justify-end space-x-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowAddModal(false)}
                    className="px-3 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl"
                  >
                    Register Device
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
