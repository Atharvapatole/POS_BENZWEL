import { NextResponse } from 'next/server';
import {
  buildGroundedBusinessAnswer,
  BusinessSnapshotInput,
} from '@/lib/analytics/retail-intelligence';
import { checkRateLimit, getClientIdentifier } from '@/lib/server/rate-limit';
import { UserRole } from '@/types';

interface AssistantRequestBody {
  question?: string;
  role?: UserRole;
  storeName?: string;
  snapshot?: BusinessSnapshotInput;
}

const RESTRICTED_FINANCIAL_PATTERNS = [
  'profit',
  'margin',
  'cost',
  'cogs',
  'expense',
  'net income',
  'supplier price',
];

export async function POST(request: Request) {
  try {
    const clientIp = getClientIdentifier(request);
    const rate = checkRateLimit(`ai-assistant:${clientIp}`, 25, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Too many AI queries. Please wait a moment and try again.' },
        { status: 429 }
      );
    }

    const body = (await request.json()) as AssistantRequestBody;
    const question = (body.question || '').trim();
    const role: UserRole = body.role || 'cashier';
    const storeName = body.storeName || 'BENZWELL Main Store';

    if (!question || question.length > 600) {
      return NextResponse.json(
        { error: 'Please enter a valid question (1–600 characters).' },
        { status: 400 }
      );
    }

    // Role-based access protection: cashiers cannot inspect purchase costs / profits
    const lowerQ = question.toLowerCase();
    if (
      role === 'cashier' &&
      RESTRICTED_FINANCIAL_PATTERNS.some((kw) => lowerQ.includes(kw))
    ) {
      return NextResponse.json({
        answer:
          'Access scoped for Cashier role: Profit margins, purchase costs, and expense reports are restricted to Store Owners and Managers. Ask about product availability, low stock alerts, or active counter totals instead.',
        recommendations: [
          'Sign in as Owner or Manager to inspect profit margins and COGS breakdowns.',
        ],
        kpis: [],
        dataWindow: 'Permission Scoped',
        providerMode: 'rbac-guarded',
        aiConfigured: Boolean(process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY),
      });
    }

    const rawSnapshot = body.snapshot;
    const snapshot: BusinessSnapshotInput = {
      products: Array.isArray(rawSnapshot?.products) ? rawSnapshot.products : [],
      categories: Array.isArray(rawSnapshot?.categories) ? rawSnapshot.categories : [],
      invoices: Array.isArray(rawSnapshot?.invoices) ? rawSnapshot.invoices : [],
      customers: Array.isArray(rawSnapshot?.customers) ? rawSnapshot.customers : [],
      expenses:
        role === 'cashier'
          ? []
          : Array.isArray(rawSnapshot?.expenses)
          ? rawSnapshot.expenses
          : [],
      startDate: rawSnapshot?.startDate,
      endDate: rawSnapshot?.endDate,
    };

    // Deterministic, grounded computation directly from actual store data (never raw SQL)
    const grounded = buildGroundedBusinessAnswer(question, snapshot);

    const geminiKey = process.env.GEMINI_API_KEY;
    const openAiKey = process.env.OPENAI_API_KEY;
    let enhancedAnswer = grounded.answer;
    let providerMode: 'gemini' | 'openai' | 'deterministic-analytics' =
      'deterministic-analytics';

    if (geminiKey) {
      try {
        const prompt = [
          `You are BENZWELL POS Business Intelligence Assistant for "${storeName}".`,
          `User Role: ${role}. Timezone: Asia/Kolkata. Currency: INR (₹).`,
          `User Question: ${question}`,
          `Verified Store Analytics JSON (ONLY cite numbers from this JSON; never invent figures):`,
          JSON.stringify(grounded),
          `Write a crisp executive summary (max 140 words) answering the question using only the verified JSON numbers above.`,
        ].join('\n\n');

        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(
            geminiKey
          )}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ parts: [{ text: prompt }] }],
              generationConfig: { temperature: 0.2, maxOutputTokens: 320 },
            }),
          }
        );
        if (res.ok) {
          const data = await res.json();
          const text = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
          if (text) {
            enhancedAnswer = text;
            providerMode = 'gemini';
          }
        }
      } catch {
        // Fall back cleanly to deterministic grounded answer
      }
    } else if (openAiKey) {
      try {
        const res = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${openAiKey}`,
          },
          body: JSON.stringify({
            model: 'gpt-4o-mini',
            temperature: 0.2,
            max_tokens: 320,
            messages: [
              {
                role: 'system',
                content: `You are BENZWELL POS Business Intelligence Assistant for ${storeName}. Currency INR (₹), timezone Asia/Kolkata. Answer concisely using ONLY numbers from the provided verified JSON.`,
              },
              {
                role: 'user',
                content: `Question: ${question}\n\nVerified JSON:\n${JSON.stringify(grounded)}`,
              },
            ],
          }),
        });
        if (res.ok) {
          const data = await res.json();
          const text = data?.choices?.[0]?.message?.content?.trim();
          if (text) {
            enhancedAnswer = text;
            providerMode = 'openai';
          }
        }
      } catch {
        // Fall back cleanly to deterministic grounded answer
      }
    }

    return NextResponse.json({
      ...grounded,
      answer: enhancedAnswer,
      providerMode,
      aiConfigured: Boolean(geminiKey || openAiKey),
    });
  } catch (err) {
    console.error('[AI Assistant API] Error:', err);
    return NextResponse.json(
      { error: 'Unable to process analytics query right now.' },
      { status: 500 }
    );
  }
}
