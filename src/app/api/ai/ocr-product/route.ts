import { NextResponse } from 'next/server';
import { checkRateLimit, getClientIdentifier } from '@/lib/server/rate-limit';
import { Product } from '@/types';

interface OcrRequestBody {
  imageBase64?: string;
  mimeType?: string;
  decodedBarcode?: string;
  labelHintText?: string;
  catalog?: Array<
    Pick<
      Product,
      'id' | 'name' | 'barcode' | 'sku' | 'selling_price' | 'mrp' | 'gst_rate' | 'unit' | 'stock_quantity'
    >
  >;
}

interface ExtractedSuggestion {
  name: string;
  brand?: string;
  weightOrSize?: string;
  mrp?: number;
  gstRate?: number;
  barcode?: string;
  notes?: string;
}

function parseLabelHeuristics(rawText: string, barcode?: string): ExtractedSuggestion {
  const cleaned = rawText.replace(/\s+/g, ' ').trim();
  const mrpMatch = cleaned.match(/(?:mrp|rs\.?|₹)\s*[:\-]?\s*(\d+(?:\.\d{1,2})?)/i);
  const weightMatch = cleaned.match(/(\d+(?:\.\d+)?\s*(?:kg|g|gm|ml|l|ltr|pcs|pack))/i);
  const gstMatch = cleaned.match(/(?:gst)\s*[:\-]?\s*(\d+(?:\.\d+)?)\s*%/i);

  return {
    name: cleaned ? cleaned.slice(0, 80) : 'Unrecognized Product Label (Enter Name)',
    weightOrSize: weightMatch ? weightMatch[1].toUpperCase() : undefined,
    mrp: mrpMatch ? Number(mrpMatch[1]) : undefined,
    gstRate: gstMatch ? Number(gstMatch[1]) : undefined,
    barcode: barcode || undefined,
    notes: cleaned
      ? 'Extracted from label text; verify MRP and GST before saving.'
      : 'No AI Vision key configured or readable text detected. Please verify fields manually before saving.',
  };
}

export async function POST(request: Request) {
  try {
    const clientIp = getClientIdentifier(request);
    const rate = checkRateLimit(`ai-ocr:${clientIp}`, 20, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Rate limit exceeded for smart label scanning. Please wait a minute.' },
        { status: 429 }
      );
    }

    const body = (await request.json()) as OcrRequestBody;
    const decodedBarcode = body.decodedBarcode?.trim();
    const labelHintText = body.labelHintText?.trim() || '';
    const catalog = Array.isArray(body.catalog) ? body.catalog : [];

    // 1. Check verified DB product match first (by exact barcode or SKU)
    const verifiedDbMatch = decodedBarcode
      ? catalog.find(
          (p) =>
            p.barcode.toLowerCase() === decodedBarcode.toLowerCase() ||
            (p.sku && p.sku.toLowerCase() === decodedBarcode.toLowerCase())
        ) || null
      : null;

    const geminiKey = process.env.GEMINI_API_KEY;
    const openAiKey = process.env.OPENAI_API_KEY;
    let aiSuggestion: ExtractedSuggestion | null = null;
    let extractionMode: 'gemini-vision' | 'openai-vision' | 'heuristic-fallback' =
      'heuristic-fallback';

    // Strip data URL prefix if present
    let base64Data = body.imageBase64 || '';
    let mimeType = body.mimeType || 'image/jpeg';
    if (base64Data.startsWith('data:')) {
      const commaIdx = base64Data.indexOf(',');
      if (commaIdx !== -1) {
        const meta = base64Data.slice(5, commaIdx);
        mimeType = meta.split(';')[0] || 'image/jpeg';
        base64Data = base64Data.slice(commaIdx + 1);
      }
    }

    if (base64Data && geminiKey) {
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(
            geminiKey
          )}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [
                {
                  parts: [
                    {
                      text:
                        'Inspect this retail product packaging photo. Extract ONLY clearly visible details as strict JSON: {"name": string, "brand": string|null, "weightOrSize": string|null, "mrp": number|null, "gstRate": number|null, "barcode": string|null, "notes": string}. Never guess unseen prices.',
                    },
                    {
                      inlineData: {
                        mimeType,
                        data: base64Data,
                      },
                    },
                  ],
                },
              ],
              generationConfig: {
                temperature: 0.1,
                responseMimeType: 'application/json',
              },
            }),
          }
        );

        if (res.ok) {
          const data = await res.json();
          const rawJson = data?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (rawJson) {
            const parsed = JSON.parse(rawJson);
            aiSuggestion = {
              name: String(parsed.name || 'Detected Product'),
              brand: parsed.brand || undefined,
              weightOrSize: parsed.weightOrSize || undefined,
              mrp: typeof parsed.mrp === 'number' ? parsed.mrp : undefined,
              gstRate: typeof parsed.gstRate === 'number' ? parsed.gstRate : undefined,
              barcode: parsed.barcode || decodedBarcode || undefined,
              notes: parsed.notes || 'AI Vision packaging extraction — confirm before saving.',
            };
            extractionMode = 'gemini-vision';
          }
        }
      } catch {
        // Fall back safely
      }
    } else if (base64Data && openAiKey) {
      try {
        const res = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${openAiKey}`,
          },
          body: JSON.stringify({
            model: 'gpt-4o-mini',
            temperature: 0.1,
            response_format: { type: 'json_object' },
            messages: [
              {
                role: 'user',
                content: [
                  {
                    type: 'text',
                    text: 'Inspect this retail packaging image and return JSON with keys: name, brand, weightOrSize, mrp (number or null), gstRate (number or null), barcode (string or null), notes.',
                  },
                  {
                    type: 'image_url',
                    image_url: { url: `data:${mimeType};base64,${base64Data}` },
                  },
                ],
              },
            ],
          }),
        });
        if (res.ok) {
          const data = await res.json();
          const rawJson = data?.choices?.[0]?.message?.content;
          if (rawJson) {
            const parsed = JSON.parse(rawJson);
            aiSuggestion = {
              name: String(parsed.name || 'Detected Product'),
              brand: parsed.brand || undefined,
              weightOrSize: parsed.weightOrSize || undefined,
              mrp: typeof parsed.mrp === 'number' ? parsed.mrp : undefined,
              gstRate: typeof parsed.gstRate === 'number' ? parsed.gstRate : undefined,
              barcode: parsed.barcode || decodedBarcode || undefined,
              notes: parsed.notes || 'AI Vision packaging extraction — confirm before saving.',
            };
            extractionMode = 'openai-vision';
          }
        }
      } catch {
        // Fall back safely
      }
    }

    if (!aiSuggestion) {
      aiSuggestion = parseLabelHeuristics(labelHintText, decodedBarcode);
    }

    return NextResponse.json({
      verifiedDbMatch,
      aiSuggestion,
      extractionMode,
      aiVisionConfigured: Boolean(geminiKey || openAiKey),
      requiresManualConfirmation: true,
    });
  } catch (err) {
    console.error('[AI OCR API] Error:', err);
    return NextResponse.json(
      { error: 'Failed to analyze product image.' },
      { status: 500 }
    );
  }
}
