'use client';

// =====================================================================
// BENZWELL POS - AI Business Intelligence Assistant (/ai-assistant)
// Grounded retail Q&A, interactive charts, recommendations, and CSV export
// =====================================================================

import React, { useEffect, useState } from 'react';
import AppLayout from '@/components/layout/AppLayout';
import {
  Sparkles,
  Send,
  Calendar,
  Download,
  TrendingUp,
  Lightbulb,
  ShieldAlert,
  BarChart3,
  Cpu,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { benzwellStore, DEFAULT_SETTINGS } from '@/lib/storage/benzwell-store';
import { AssistantAnalyticsResponse } from '@/lib/analytics/retail-intelligence';
import { Profile, StoreSettings } from '@/types';

interface ChatTurn {
  id: string;
  question: string;
  timestamp: string;
  response: AssistantAnalyticsResponse & {
    providerMode?: string;
    aiConfigured?: boolean;
  };
}

const SUGGESTED_PROMPTS = [
  'What were my total sales today?',
  'Which products generated the highest profit?',
  'Which products are running low on stock?',
  'Which products are selling slowly?',
  'How much GST was collected this month?',
  'Which customers purchase most frequently?',
  'Which payment method is used most?',
  'Compare this month sales with last month',
  'Give me a complete executive summary',
];

export default function AiAssistantPage() {
  const [question, setQuestion] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [storeSettings, setStoreSettings] = useState<StoreSettings>(DEFAULT_SETTINGS);
  const [currentUser, setCurrentUser] = useState<Profile | null>(null);
  const [aiStatusNotice, setAiStatusNotice] = useState<{
    configured: boolean;
    mode: string;
  } | null>(null);

  useEffect(() => {
    setStoreSettings(benzwellStore.getSettings());
    setCurrentUser(benzwellStore.getProfile());
    const unsub = benzwellStore.subscribe(() => {
      setStoreSettings(benzwellStore.getSettings());
      setCurrentUser(benzwellStore.getProfile());
    });
    return () => unsub();
  }, []);

  const askAssistant = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || loading) return;

    setLoading(true);
    setErrorMsg('');

    try {
      const user = benzwellStore.getProfile();
      const settings = benzwellStore.getSettings();
      const res = await fetch('/api/ai/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: trimmed,
          role: user.role,
          storeName: settings.business_name,
          snapshot: {
            products: benzwellStore.getProducts(),
            categories: benzwellStore.getCategories(),
            invoices: benzwellStore.getInvoices(),
            customers: benzwellStore.getCustomers(),
            expenses: benzwellStore.getExpenses(),
            startDate: startDate || undefined,
            endDate: endDate || undefined,
          },
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Failed to get AI insights.');
        return;
      }

      setAiStatusNotice({
        configured: Boolean(data.aiConfigured),
        mode: data.providerMode || 'deterministic-analytics',
      });

      const turn: ChatTurn = {
        id: crypto.randomUUID(),
        question: trimmed,
        timestamp: new Date().toLocaleTimeString('en-IN', {
          timeZone: 'Asia/Kolkata',
          hour: '2-digit',
          minute: '2-digit',
        }),
        response: data,
      };
      setTurns((prev) => [turn, ...prev]);
      setQuestion('');
    } catch {
      setErrorMsg('Network error contacting AI analytics endpoint.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    askAssistant(question);
  };

  const exportTurnCsv = (turn: ChatTurn) => {
    const rows: string[][] = [
      ['BENZWELL AI Business Intelligence Report'],
      ['Store', storeSettings.business_name],
      ['Question', turn.question],
      ['Window', turn.response.dataWindow],
      ['Generated At (IST)', turn.timestamp],
      [],
      ['KPI', 'Value'],
      ...(turn.response.kpis || []).map((k) => [k.label, k.value]),
      [],
      ['Summary'],
      [turn.response.answer],
      [],
      ['Chart / Breakdown', 'Value'],
      ...(turn.response.chartData || []).map((c) => [c.label, String(c.value)]),
      [],
      ['Recommendations'],
      ...(turn.response.recommendations || []).map((r) => [r]),
    ];

    const csv =
      '\uFEFF' +
      rows
        .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
        .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `benzwell-ai-insight-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AppLayout>
      <div className="space-y-5">
        {/* Header Card */}
        <div className="bg-gradient-to-r from-[#0F172A] via-[#1E3A8A] to-[#1E293B] text-white p-6 rounded-2xl shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center space-x-2">
              <span className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full bg-blue-500/20 border border-blue-400/30 text-blue-200 text-[11px] font-bold uppercase tracking-wider">
                <Sparkles size={12} />
                <span>Grounded Retail Intelligence</span>
              </span>
              {currentUser && (
                <span className="px-2 py-0.5 rounded-full bg-white/10 text-slate-200 text-[10px] font-semibold uppercase">
                  Role: {currentUser.role}
                </span>
              )}
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight">
              AI Business Intelligence Assistant
            </h1>
            <p className="text-xs text-slate-300 max-w-2xl">
              Ask natural-language questions about sales, GST, profit margins, stock alerts,
              slow movers, and top customers. All numbers come directly from verified store records.
            </p>
          </div>

          <div className="bg-white/10 backdrop-blur-sm border border-white/15 rounded-xl p-3.5 text-xs space-y-1.5 min-w-[260px]">
            <div className="flex items-center justify-between">
              <span className="text-slate-300 font-medium flex items-center space-x-1.5">
                <Cpu size={14} className="text-blue-300" />
                <span>Intelligence Engine</span>
              </span>
              {aiStatusNotice?.configured ? (
                <span className="inline-flex items-center space-x-1 text-emerald-300 font-bold">
                  <CheckCircle2 size={13} />
                  <span>{aiStatusNotice.mode}</span>
                </span>
              ) : (
                <span className="text-amber-300 font-bold">Built-in Analytics</span>
              )}
            </div>
            <p className="text-[11px] text-slate-300 leading-relaxed">
              {aiStatusNotice && !aiStatusNotice.configured
                ? 'External LLM key (GEMINI_API_KEY / OPENAI_API_KEY) is optional. Deterministic store analytics is active with zero hallucinations.'
                : 'Computes verified POS metrics first, then formats insights safely without raw SQL access.'}
            </p>
          </div>
        </div>

        {/* Query Bar & Date Filter */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
          <form onSubmit={handleSubmit} className="flex flex-col md:flex-row gap-3">
            <div className="relative flex-1">
              <Sparkles
                size={16}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-blue-600"
              />
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Ask anything: e.g. Which products generated the highest profit this month?"
                className="w-full pl-10 pr-4 py-3 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600 text-slate-900"
              />
            </div>

            <div className="flex items-center space-x-2">
              <div className="flex items-center space-x-1.5 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs">
                <Calendar size={14} className="text-slate-400" />
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="bg-transparent text-slate-700 text-xs focus:outline-none"
                  aria-label="Start date"
                />
                <span className="text-slate-400">to</span>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="bg-transparent text-slate-700 text-xs focus:outline-none"
                  aria-label="End date"
                />
              </div>

              <button
                type="submit"
                disabled={loading || !question.trim()}
                className="px-5 py-3 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white font-bold text-xs rounded-xl flex items-center space-x-2 shadow-sm transition-colors"
              >
                <Send size={15} />
                <span>{loading ? 'Analyzing...' : 'Ask AI'}</span>
              </button>
            </div>
          </form>

          {errorMsg && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs flex items-center space-x-2">
              <AlertCircle size={15} />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Quick Prompts */}
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
              Quick Executive Questions
            </p>
            <div className="flex flex-wrap gap-2">
              {SUGGESTED_PROMPTS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => askAssistant(p)}
                  disabled={loading}
                  className="px-3 py-1.5 bg-slate-100 hover:bg-blue-50 hover:text-blue-700 border border-slate-200 hover:border-blue-200 rounded-full text-xs font-medium text-slate-700 transition-colors"
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Conversation History / Answers */}
        {turns.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
              <BarChart3 size={24} />
            </div>
            <h3 className="text-base font-bold text-slate-800">
              Ready to Analyze {storeSettings.business_name}
            </h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Click any quick question above or type your own business query. Charts, KPI cards,
              and actionable recommendations are generated live from your billing, GST, and inventory data.
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {turns.map((turn) => {
              const chartItems = turn.response.chartData || [];
              const maxVal = Math.max(1, ...chartItems.map((c) => Math.abs(c.value)));

              return (
                <div
                  key={turn.id}
                  className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden"
                >
                  {/* Question Header */}
                  <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center space-x-2.5">
                      <span className="px-2 py-0.5 bg-blue-600 text-white rounded-md text-[10px] font-bold uppercase">
                        Query
                      </span>
                      <h3 className="text-sm font-bold text-slate-900">{turn.question}</h3>
                    </div>
                    <div className="flex items-center space-x-3">
                      <span className="text-[11px] text-slate-500">
                        {turn.response.dataWindow} • {turn.timestamp} IST
                      </span>
                      <button
                        onClick={() => exportTurnCsv(turn)}
                        className="px-2.5 py-1 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg text-[11px] font-semibold text-slate-700 flex items-center space-x-1"
                      >
                        <Download size={12} />
                        <span>Export CSV</span>
                      </button>
                    </div>
                  </div>

                  <div className="p-5 space-y-5">
                    {/* Answer */}
                    <div className="p-4 bg-blue-50/50 border border-blue-100 rounded-xl text-sm text-slate-800 leading-relaxed whitespace-pre-line">
                      {turn.response.answer}
                    </div>

                    {/* KPI Strip */}
                    {turn.response.kpis && turn.response.kpis.length > 0 && (
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                        {turn.response.kpis.map((kpi) => (
                          <div
                            key={kpi.label}
                            className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/60"
                          >
                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                              {kpi.label}
                            </span>
                            <p className="text-lg font-black text-slate-900 mt-1 font-mono">
                              {kpi.value}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Chart + Recommendations */}
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                      {chartItems.length > 0 && (
                        <div className="lg:col-span-2 p-4 rounded-xl border border-slate-200 space-y-3">
                          <div className="flex items-center justify-between">
                            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center space-x-1.5">
                              <TrendingUp size={14} className="text-blue-600" />
                              <span>{turn.response.chartTitle || 'Breakdown'}</span>
                            </h4>
                          </div>
                          <div className="space-y-2.5">
                            {chartItems.map((item) => {
                              const pct = Math.min(
                                100,
                                Math.max(4, Math.round((Math.abs(item.value) / maxVal) * 100))
                              );
                              return (
                                <div key={item.label} className="space-y-1">
                                  <div className="flex justify-between text-xs">
                                    <span className="font-semibold text-slate-700 truncate pr-3">
                                      {item.label}
                                    </span>
                                    <span className="font-mono font-bold text-slate-900 shrink-0">
                                      {item.value.toLocaleString('en-IN')}
                                    </span>
                                  </div>
                                  <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                                    <div
                                      className={`h-full rounded-full ${
                                        item.value < 0 ? 'bg-rose-500' : 'bg-blue-600'
                                      }`}
                                      style={{ width: `${pct}%` }}
                                    />
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {turn.response.recommendations && turn.response.recommendations.length > 0 && (
                        <div
                          className={`${
                            chartItems.length > 0 ? 'lg:col-span-1' : 'lg:col-span-3'
                          } p-4 rounded-xl border border-amber-200 bg-amber-50/50 space-y-2.5`}
                        >
                          <h4 className="text-xs font-bold uppercase tracking-wider text-amber-800 flex items-center space-x-1.5">
                            <Lightbulb size={14} />
                            <span>Actionable Recommendations</span>
                          </h4>
                          <ul className="space-y-2 text-xs text-slate-700">
                            {turn.response.recommendations.map((rec, idx) => (
                              <li key={idx} className="flex items-start space-x-2">
                                <span className="text-amber-600 font-bold mt-0.5">•</span>
                                <span>{rec}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>

                    {currentUser?.role === 'cashier' && (
                      <div className="flex items-center space-x-1.5 text-[11px] text-slate-400">
                        <ShieldAlert size={13} />
                        <span>
                          Sensitive cost & profit margin answers are restricted for Cashier accounts.
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
