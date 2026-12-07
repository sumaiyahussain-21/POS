import 'dotenv/config';
import express from 'express';
import fs from 'fs/promises';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';

const PORT = Number(process.env.PORT) || 3000;
const app = express();
app.use(express.json({ limit: '8mb' }));

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.resolve(DATA_DIR, 'biteflow-db.json');

function ensureConfinedDbPath(targetPath) {
  const resolved = path.resolve(targetPath);
  if (!resolved.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid storage path outside data directory.');
  }
  return resolved;
}

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// ---------------------------------------------------------------------------
// Persistent Server-Side Database Routes (Atomic JSON File Store)
// ---------------------------------------------------------------------------
app.get('/api/state', async (_req, res) => {
  try {
    const safePath = ensureConfinedDbPath(DB_FILE);
    const raw = await fs.readFile(safePath, 'utf8');
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      res.json({ exists: false });
      return;
    }
    res.json({
      exists: true,
      persisted: true,
      store: parsed.store ?? null,
      state: parsed.store ?? null,
      erp: parsed.erp ?? null,
      updatedAt: parsed.updatedAt ?? null,
    });
  } catch (err) {
    if (err && err.code === 'ENOENT') {
      res.json({ exists: false, persisted: false });
      return;
    }
    console.error('[api/state GET]', err);
    res.status(500).json({ error: 'Unable to read persisted database state.' });
  }
});

app.put('/api/state', async (req, res) => {
  try {
    const storePayload = req.body?.store ?? req.body?.state;
    const erp = req.body?.erp;
    if (!storePayload || typeof storePayload !== 'object' || !erp || typeof erp !== 'object') {
      res.status(400).json({ error: 'Invalid state payload: store/state and erp objects are required.' });
      return;
    }
    await fs.mkdir(DATA_DIR, { recursive: true });
    const safePath = ensureConfinedDbPath(DB_FILE);
    const tmpPath = ensureConfinedDbPath(path.join(DATA_DIR, `biteflow-db.${Date.now()}.tmp`));
    const payload = {
      version: 4,
      updatedAt: new Date().toISOString(),
      store: storePayload,
      erp,
    };
    await fs.writeFile(tmpPath, JSON.stringify(payload), 'utf8');
    await fs.rename(tmpPath, safePath);
    res.json({ ok: true, updatedAt: payload.updatedAt });
  } catch (err) {
    console.error('[api/state PUT]', err);
    res.status(500).json({ error: 'Failed to persist database state.' });
  }
});

app.post('/api/state/reset', async (_req, res) => {
  try {
    const safePath = ensureConfinedDbPath(DB_FILE);
    await fs.unlink(safePath).catch((err) => {
      if (err && err.code !== 'ENOENT') throw err;
    });
    res.json({ ok: true });
  } catch (err) {
    console.error('[api/state/reset]', err);
    res.status(500).json({ error: 'Failed to reset persisted database state.' });
  }
});

// Honest Server-Side External Integration Status (Never exposes secrets)
app.get('/api/integrations/status', (_req, res) => {
  const hasGemini = Boolean(
    process.env.GEMINI_API_KEY?.trim() && process.env.GEMINI_API_KEY.trim() !== 'MY_GEMINI_API_KEY'
  );
  const hasPayment = Boolean(process.env.PAYMENT_GATEWAY_SECRET_KEY?.trim());
  const hasEmail = Boolean(process.env.SMTP_HOST?.trim() && process.env.SMTP_USER?.trim());
  const hasWhatsAppApi = Boolean(
    process.env.WHATSAPP_CLOUD_TOKEN?.trim() && process.env.WHATSAPP_PHONE_ID?.trim()
  );

  const emailStatus = {
    connected: hasEmail,
    host: hasEmail ? process.env.SMTP_HOST.trim() : null,
    label: hasEmail
      ? `Connected (${process.env.SMTP_HOST.trim()})`
      : 'Not Connected (Uses mailto: draft fallback until SMTP credentials are set)',
  };
  const whatsappStatus = {
    connected: hasWhatsAppApi,
    label: hasWhatsAppApi
      ? 'Connected (WhatsApp Cloud API)'
      : 'Direct wa.me Link Mode (Cloud API token not configured)',
  };

  res.json({
    ok: true,
    geminiAi: {
      connected: hasGemini,
      label: hasGemini ? 'Connected (Gemini 4 API)' : 'Not Configured',
    },
    paymentGateway: {
      connected: hasPayment,
      provider: process.env.PAYMENT_GATEWAY_PROVIDER?.trim() || 'Not Configured',
      label: hasPayment
        ? `Connected (${process.env.PAYMENT_GATEWAY_PROVIDER?.trim() || 'Gateway'})`
        : 'Not Connected (Add PAYMENT_GATEWAY_SECRET_KEY in Settings > Secrets)',
    },
    emailSmtp: emailStatus,
    smtpEmail: emailStatus,
    whatsappBusinessApi: whatsappStatus,
    whatsappCloud: whatsappStatus,
  });
});

// ---------------------------------------------------------------------------
// High-grade Gemini 4 ERP Voice & Operations AI Assistant API
// ---------------------------------------------------------------------------
app.post('/api/voice-agent', async (req, res) => {
  try {
    const { transcript, context } = req.body ?? {};
    if (!transcript || typeof transcript !== 'string') {
      res.status(400).json({ error: 'Missing voice or text command transcript.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets to enable the AI Voice Agent.',
      });
      return;
    }

    const systemInstruction = `You are Chef BiteFlow, the high-speed Restaurant ERP Voice & Operations AI Assistant for BiteFlow Burgers (Lahore).
You understand English, Urdu, and Roman Urdu restaurant commands cleanly.
Given the live ERP snapshot and the user's command:
1. Give a crisp, warm, executive spoken reply in 1-2 short sentences citing exact real numbers from the live ERP snapshot.
2. Decide the best concrete UI action to take:
   - "open_modal" with modal one of: "pos-order", "receive-stock", "restock-supplier", "add-item", "add-supplier", "log-wastage"
   - "navigate_tab" with tab one of: "dashboard", "pos-terminal", "orders", "sales-ledger", "sales-invoices", "shift-zreport", "web-tracker-admin", "web-menu-setup", "delivery-zones", "loyalty-promos", "kds", "menu", "production", "inventory", "rop-uom", "batch-expiry", "wastage-log", "stock-take", "purchase-orders", "grn-receiving", "suppliers", "auto-po-rules", "supplier-bills", "expenses-petty-cash", "pnl-food-cost", "ai-sales", "ai-marketing", "ai-menu-rnd", "staff-roles", "hardware-tax", "alert-center"
   - "run_mrp" when the user asks to run MRP, plan production, or calculate material shortages
   - "info_only" when answering a financial, P&L, AP aging, inventory valuation, or analytics question directly.
3. Only pick inventoryItemId or menuItemId from the IDs actually provided in the context.`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Live ERP Snapshot:\n${JSON.stringify(context ?? {})}\n\nManager Command: "${transcript}"`,
      config: {
        systemInstruction,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            replyText: {
              type: Type.STRING,
              description: 'Concise 1-2 sentence spoken response with exact live metrics.',
            },
            actionType: {
              type: Type.STRING,
              description: 'One of: open_modal, navigate_tab, run_mrp, info_only',
            },
            modal: {
              type: Type.STRING,
              description:
                'If actionType is open_modal: pos-order | receive-stock | restock-supplier | add-item | add-supplier | log-wastage',
            },
            tab: {
              type: Type.STRING,
              description: 'Target ERP screen ID if actionType is navigate_tab',
            },
            inventoryItemId: { type: Type.STRING },
            menuItemId: { type: Type.STRING },
            quantity: { type: Type.NUMBER },
            itemName: { type: Type.STRING },
          },
          required: ['replyText', 'actionType'],
        },
      },
    });

    const rawText = (response.text ?? '').trim();
    const parsed = JSON.parse(rawText || '{}');
    res.json({
      ok: true,
      model: 'gemini-4-hydrogen',
      ...parsed,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Voice Agent API request failed.';
    console.error('[api/voice-agent]', message);
    res.status(500).json({ error: message });
  }
});

// ---------------------------------------------------------------------------
// AI Growth & Menu R&D Endpoints (Screens 28, 29, 30)
// ---------------------------------------------------------------------------
app.post('/api/ai/sales-optimizer', async (req, res) => {
  try {
    const { salesSummary, menuCosting, goal } = req.body ?? {};
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Analyze this restaurant's live sales & menu costing data and generate concrete revenue growth recommendations.\nFocus Goal: ${goal || 'Maximize average order value and move slow items'}\nSales Summary: ${JSON.stringify(salesSummary ?? {})}\nMenu Costing: ${JSON.stringify(menuCosting ?? [])}`,
      config: {
        systemInstruction:
          'You are a senior QSR revenue & menu engineering strategist for BiteFlow Burgers (currency: PKR). Cite real dish names and realistic PKR pricing from the supplied data.',
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            executiveInsight: { type: Type.STRING },
            slowMovingActions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  itemName: { type: Type.STRING },
                  diagnosis: { type: Type.STRING },
                  recommendedAction: { type: Type.STRING },
                },
                required: ['itemName', 'diagnosis', 'recommendedAction'],
              },
            },
            comboRecommendations: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  comboName: { type: Type.STRING },
                  includedItems: { type: Type.ARRAY, items: { type: Type.STRING } },
                  recommendedPricePkr: { type: Type.NUMBER },
                  estimatedMarginPct: { type: Type.NUMBER },
                  rationale: { type: Type.STRING },
                },
                required: ['comboName', 'includedItems', 'recommendedPricePkr', 'estimatedMarginPct', 'rationale'],
              },
            },
            upsellOpportunities: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  triggerItem: { type: Type.STRING },
                  upsellSuggestion: { type: Type.STRING },
                  expectedLiftPkr: { type: Type.NUMBER },
                },
                required: ['triggerItem', 'upsellSuggestion', 'expectedLiftPkr'],
              },
            },
            offPeakPromo: {
              type: Type.OBJECT,
              properties: {
                windowLabel: { type: Type.STRING },
                promoCode: { type: Type.STRING },
                discountPct: { type: Type.NUMBER },
                minOrderPkr: { type: Type.NUMBER },
                pitch: { type: Type.STRING },
              },
              required: ['windowLabel', 'promoCode', 'discountPct', 'minOrderPkr', 'pitch'],
            },
          },
          required: ['executiveInsight', 'slowMovingActions', 'comboRecommendations', 'upsellOpportunities', 'offPeakPromo'],
        },
      },
    });

    res.json({ ok: true, data: JSON.parse((response.text ?? '{}').trim()) });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'AI Sales Optimizer failed.';
    console.error('[api/ai/sales-optimizer]', message);
    res.status(500).json({ error: message });
  }
});

app.post('/api/ai/marketing-studio', async (req, res) => {
  try {
    const { segment, offerGoal, topDishes, customerCount } = req.body ?? {};
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Generate a high-converting restaurant marketing campaign for BiteFlow Burgers (Lahore, currency PKR).\nTarget Segment: ${segment || 'Lapsed Customers'}\nCampaign Objective: ${offerGoal || 'Win back customers with a crispy combo offer'}\nAudience Size: ${customerCount || 0}\nFeatured Menu Items: ${JSON.stringify(topDishes ?? [])}`,
      config: {
        systemInstruction:
          'You are a QSR growth marketer for BiteFlow Burgers. Write punchy, appetizing, authentic WhatsApp, SMS, and Social Media campaign copy with a clear PKR offer and promo code.',
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            campaignTitle: { type: Type.STRING },
            recommendedPromoCode: { type: Type.STRING },
            discountType: { type: Type.STRING, description: 'Percent or Fixed' },
            discountValue: { type: Type.NUMBER },
            minOrderPkr: { type: Type.NUMBER },
            whatsappCopy: { type: Type.STRING },
            smsCopy: { type: Type.STRING },
            socialPostCopy: { type: Type.STRING },
            bestSendTime: { type: Type.STRING },
          },
          required: [
            'campaignTitle',
            'recommendedPromoCode',
            'discountType',
            'discountValue',
            'minOrderPkr',
            'whatsappCopy',
            'smsCopy',
            'socialPostCopy',
            'bestSendTime',
          ],
        },
      },
    });

    res.json({ ok: true, data: JSON.parse((response.text ?? '{}').trim()) });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'AI Marketing Studio failed.';
    console.error('[api/ai/marketing-studio]', message);
    res.status(500).json({ error: message });
  }
});

app.post('/api/ai/menu-rnd', async (req, res) => {
  try {
    const { seasonTheme, targetMarginPct, inventoryCatalog } = req.body ?? {};
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Design 3 profitable seasonal menu R&D concepts for BiteFlow Burgers.\nSeason / Trend Focus: ${seasonTheme || 'Winter Comfort & Crispy Crunch'}\nTarget Gross Margin: ${targetMarginPct || 62}%\nAvailable Kitchen Raw Materials (MUST ONLY pick inventoryItemId from this list): ${JSON.stringify(inventoryCatalog ?? [])}`,
      config: {
        systemInstruction:
          'You are an executive QSR R&D Chef and food-cost accountant. Suggest 3 realistic menu items using ONLY inventoryItemId values from the provided inventoryCatalog so each suggestion can be converted directly into a live Recipe & BoM.',
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            seasonalTrendBrief: { type: Type.STRING },
            concepts: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  category: {
                    type: Type.STRING,
                    description:
                      'One of: Signature Burgers, Crispy Box Deals, Everyday Value, Fries & Sides, Beverages',
                  },
                  description: { type: Type.STRING },
                  recommendedPricePkr: { type: Type.NUMBER },
                  estimatedFoodCostPkr: { type: Type.NUMBER },
                  prepStation: { type: Type.STRING, description: 'Fryer & Grill, Burger Assembly, or Cold & Drinks' },
                  prepNotes: { type: Type.STRING },
                  recipe: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        inventoryItemId: { type: Type.STRING },
                        ingredientName: { type: Type.STRING },
                        quantity: { type: Type.NUMBER },
                        unit: { type: Type.STRING },
                      },
                      required: ['inventoryItemId', 'ingredientName', 'quantity', 'unit'],
                    },
                  },
                },
                required: [
                  'name',
                  'category',
                  'description',
                  'recommendedPricePkr',
                  'estimatedFoodCostPkr',
                  'prepStation',
                  'prepNotes',
                  'recipe',
                ],
              },
            },
          },
          required: ['seasonalTrendBrief', 'concepts'],
        },
      },
    });

    res.json({ ok: true, data: JSON.parse((response.text ?? '{}').trim()) });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'AI Menu R&D failed.';
    console.error('[api/ai/menu-rnd]', message);
    res.status(500).json({ error: message });
  }
});

// High-grade Gemini 3.8 Flash Lite Text-to-Speech Voice Reply API
app.post('/api/voice-tts', async (req, res) => {
  try {
    const { text } = req.body ?? {};
    if (!text || typeof text !== 'string') {
      res.status(400).json({ error: 'Missing text for speech synthesis.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured for voice synthesis.',
      });
      return;
    }

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash-lite-tts',
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: text.slice(0, 320),
              speechMetadata: {
                style: 'Warm, upbeat, crisp restaurant operations assistant',
              },
            },
          ],
        },
      ],
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: 'Kore' },
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) {
      res.status(502).json({ error: 'No audio returned from Gemini TTS model.' });
      return;
    }

    res.json({
      ok: true,
      mimeType: 'audio/wav',
      audioBase64: base64Audio,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'TTS request failed.';
    console.error('[api/voice-tts]', message);
    res.status(500).json({ error: message });
  }
});

async function startServer() {
  const publicAssetsDir = path.resolve(process.cwd(), 'public/assets');
  app.use(
    '/assets',
    express.static(publicAssetsDir, {
      maxAge: '7d',
      etag: true,
    })
  );

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir, { maxAge: '7d', etag: true }));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BiteFlow Burgers ERP server listening on http://localhost:${PORT}`);
  });
}

startServer();
