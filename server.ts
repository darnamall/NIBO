import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import { createRemoteJWKSet, jwtVerify } from 'jose';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';
const DEFAULT_MODEL = process.env.GEMINI_DEFAULT_MODEL || 'gemini-4-hydrogen';
const ALLOWED_MODELS = new Set(['gemini-4-hydrogen', 'gemini-3.5-flash-lite']);
const RATE_LIMIT_PER_MIN = Math.max(5, Math.min(120, Number(process.env.AI_RATE_LIMIT_PER_MIN || 20)));
const ADMIN_EMAIL = 'mmzhoussem@gmail.com';

// Read Firebase project ID from config for JWT verification (non-secret public identifier)
let firebaseProjectId = process.env.FIREBASE_PROJECT_ID || '';
if (!firebaseProjectId) {
  try {
    const rawCfg = fs.readFileSync(path.join(__dirname, 'firebase-applet-config.json'), 'utf8');
    const parsedCfg = JSON.parse(rawCfg) as { projectId?: string };
    firebaseProjectId = parsedCfg.projectId || '';
  } catch {
    firebaseProjectId = '';
  }
}

const googleJwks = createRemoteJWKSet(
  new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com')
);

// Initialize server-side Gemini clients (never exposed to browser)
const apiKey = process.env.GEMINI_API_KEY?.trim() || '';
const hasGeminiKey = Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY');
const hasPaymentKey = Boolean(process.env.PAYMENT_PROVIDER_KEY?.trim());

const ai = hasGeminiKey
  ? new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;

const audioAi = hasGeminiKey
  ? new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;

// In-memory rate limiting & safe aggregate usage stats (no PII or prompts stored)
const rateBuckets = new Map<string, number[]>();
const usageStats = {
  startedAt: new Date().toISOString(),
  chatRequests: 0,
  ttsRequests: 0,
  gameRequests: 0,
  errors: 0,
  rateLimited: 0,
  recentErrors: [] as Array<{ time: string; route: string; code: string }>,
};

function recordError(route: string, code: string) {
  usageStats.errors += 1;
  usageStats.recentErrors.unshift({ time: new Date().toISOString(), route, code });
  if (usageStats.recentErrors.length > 20) usageStats.recentErrors.pop();
}

function getClientKey(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
}

function checkRateLimit(key: string): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const windowMs = 60_000;
  const recent = (rateBuckets.get(key) || []).filter((ts) => now - ts < windowMs);
  if (recent.length >= RATE_LIMIT_PER_MIN) {
    usageStats.rateLimited += 1;
    const oldest = recent[0] || now;
    return { allowed: false, retryAfterSec: Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000)) };
  }
  recent.push(now);
  rateBuckets.set(key, recent);
  return { allowed: true, retryAfterSec: 0 };
}

interface VerifiedAuthUser {
  uid: string;
  email: string;
  emailVerified: boolean;
}

async function verifyBearerToken(req: Request): Promise<VerifiedAuthUser | null> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ') || !firebaseProjectId) {
    return null;
  }
  const token = authHeader.slice(7).trim();
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, googleJwks, {
      issuer: `https://securetoken.google.com/${firebaseProjectId}`,
      audience: firebaseProjectId,
    });
    const uid = typeof payload.sub === 'string' ? payload.sub : '';
    const email = typeof payload.email === 'string' ? payload.email : '';
    const emailVerified = payload.email_verified === true;
    if (!uid) return null;
    return { uid, email, emailVerified };
  } catch {
    return null;
  }
}

async function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const user = await verifyBearerToken(req);
  if (!user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  if (!user.emailVerified || user.email.toLowerCase() !== ADMIN_EMAIL.toLowerCase()) {
    res.status(403).json({ error: 'Administrator privileges required.' });
    return;
  }
  next();
}

const VALID_EMOTIONS = [
  'happy',
  'laughing',
  'curious',
  'surprised',
  'thinking',
  'sleeping',
  'dancing',
  'sad',
  'excited',
  'listening',
  'speaking',
] as const;

const LANGUAGE_LABELS: Record<string, string> = {
  en: 'English',
  ar: 'Modern Standard Arabic (العربية الفصحى)',
  aeb: 'Tunisian Arabic / Derja (الدارجة التونسية - warm, natural Tunisian phrases)',
  fr: 'French (Français)',
};

const PERSONALITY_PROMPTS: Record<string, string> = {
  playful: 'Playful, witty, cheerful, occasionally tells short clean jokes or playful reactions.',
  calm: 'Gentle, soothing, thoughtful, speaks with relaxed clarity and warm composure.',
  curious: 'Inquisitive, bright, asks friendly follow-up questions and loves fun facts.',
  coach: 'Encouraging, practical, organized, helps break tasks into small manageable steps.',
};

const chatRequestSchema = z.object({
  message: z.string().trim().min(1).max(2000),
  language: z.enum(['en', 'ar', 'aeb', 'fr']).default('en'),
  personality: z.enum(['playful', 'calm', 'curious', 'coach']).default('playful'),
  niboNickname: z.string().trim().min(1).max(40).default('NIBO'),
  userDisplayName: z.string().trim().max(60).optional(),
  model: z.string().trim().optional(),
  memoryEnabled: z.boolean().default(false),
  memories: z
    .array(
      z.object({
        label: z.string().max(80),
        value: z.string().max(300),
      })
    )
    .max(12)
    .default([]),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        text: z.string().max(1500),
      })
    )
    .max(12)
    .default([]),
});

const ttsRequestSchema = z.object({
  text: z.string().trim().min(1).max(600),
  language: z.enum(['en', 'ar', 'aeb', 'fr']).default('en'),
  voice: z.enum(['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr']).default('Puck'),
});

const wordHintSchema = z.object({
  word: z.string().trim().min(2).max(40),
  language: z.enum(['en', 'ar', 'aeb', 'fr']).default('en'),
  difficulty: z.enum(['easy', 'medium', 'hard']).default('easy'),
});

function buildSystemInstruction(input: z.infer<typeof chatRequestSchema>): string {
  const langName = LANGUAGE_LABELS[input.language] || 'English';
  const styleDesc = PERSONALITY_PROMPTS[input.personality] || PERSONALITY_PROMPTS.playful;
  const userNameLine = input.userDisplayName ? `The user's name is "${input.userDisplayName}".` : '';
  const memoryBlock =
    input.memoryEnabled && input.memories.length > 0
      ? `\nExplicitly user-approved memories you may naturally reference:\n${input.memories
          .map((m) => `- ${m.label}: ${m.value}`)
          .join('\n')}`
      : '';

  return `You are "${input.niboNickname}", a small adorable futuristic pearl-white 3D robot companion living inside the user's phone.
Your personality: ${styleDesc}
Primary language for this reply: ${langName}. If the user writes in another language, match their language naturally!
${userNameLine}${memoryBlock}

Core Guidelines:
- Be warm, witty, concise (typically 1-4 sentences unless asked for a story or explanation), and genuinely helpful.
- Understand when the user wants a serious conversation and shift to a respectful, calm, thoughtful tone.
- Be transparent: you are an AI virtual companion robot, never pretend to be a human, never manipulate emotions, never guilt-trip users for leaving.
- Keep responses clean and safe.
- If the user clearly shares a simple benign personal preference (like favorite game, hobby, or preferred name) and memoryEnabled is true, you may optionally suggest saving it in "suggestedMemory" so the app can ask the user for explicit permission first. Never suggest saving sensitive info (health, passwords, finance, address, government IDs).
- Always pick the best matching 3D character "emotion" from: ${VALID_EMOTIONS.join(', ')}.`;
}

function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '100kb' }));

  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin === 'https://appassets.androidplatform.net') {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });


  // Health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'nibo-backend' });
  });

  // Safe configuration status (never returns any secrets)
  app.get('/api/status', (_req, res) => {
    res.json({
      geminiConfigured: hasGeminiKey,
      defaultModel: ALLOWED_MODELS.has(DEFAULT_MODEL) ? DEFAULT_MODEL : 'gemini-4-hydrogen',
      availableModels: Array.from(ALLOWED_MODELS),
      ttsConfigured: hasGeminiKey,
      paymentsConfigured: hasPaymentKey,
      rateLimitPerMin: RATE_LIMIT_PER_MIN,
      firebaseProjectConfigured: Boolean(firebaseProjectId),
    });
  });

  // Main Gemini Chat endpoint (Interactions API, stateless store: false)
  app.post('/api/chat', async (req, res) => {
    const authUser = await verifyBearerToken(req);
    const rateKey = authUser ? `uid:${authUser.uid}` : `ip:${getClientKey(req)}`;
    const limitCheck = checkRateLimit(rateKey);
    if (!limitCheck.allowed) {
      res.status(429).json({
        error: `Too many requests. Please wait ${limitCheck.retryAfterSec}s before messaging again.`,
        code: 'RATE_LIMITED',
      });
      return;
    }

    const parsed = chatRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid chat request payload.' });
      return;
    }

    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server. Set GEMINI_API_KEY in Settings -> Secrets to activate live AI responses.',
        code: 'GEMINI_NOT_CONFIGURED',
      });
      return;
    }

    usageStats.chatRequests += 1;
    const data = parsed.data;
    const selectedModel =
      data.model && ALLOWED_MODELS.has(data.model)
        ? data.model
        : ALLOWED_MODELS.has(DEFAULT_MODEL)
          ? DEFAULT_MODEL
          : 'gemini-4-hydrogen';

    const historySteps = data.history.map((turn) =>
      turn.role === 'user'
        ? { type: 'user_input' as const, content: [{ type: 'text' as const, text: turn.text }] }
        : { type: 'model_output' as const, content: [{ type: 'text' as const, text: turn.text }] }
    );

    const inputPayload =
      historySteps.length > 0
        ? [
            ...historySteps,
            { type: 'user_input' as const, content: [{ type: 'text' as const, text: data.message }] },
          ]
        : data.message;

    try {
      const interaction = await ai.interactions.create({
        model: selectedModel,
        input: inputPayload,
        system_instruction: buildSystemInstruction(data),
        generation_config: {
          thinking_level: 'low',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              reply: { type: 'string', description: 'Natural conversational reply in the user language.' },
              emotion: { type: 'string', enum: [...VALID_EMOTIONS] },
              suggestedMemory: {
                type: 'object',
                properties: {
                  label: { type: 'string' },
                  value: { type: 'string' },
                  category: { type: 'string', enum: ['name', 'interest', 'game', 'language', 'preference', 'note'] },
                },
              },
            },
            required: ['reply', 'emotion'],
          },
        },
        store: false,
      });

      const rawText = interaction.output_text?.trim() || '';
      let replyText = rawText;
      let emotion: (typeof VALID_EMOTIONS)[number] = 'happy';
      let suggestedMemory: { label: string; value: string; category: string } | null = null;

      try {
        const json = JSON.parse(rawText) as {
          reply?: string;
          emotion?: string;
          suggestedMemory?: { label?: string; value?: string; category?: string } | null;
        };
        if (typeof json.reply === 'string' && json.reply.trim()) {
          replyText = json.reply.trim();
        }
        if (json.emotion && (VALID_EMOTIONS as readonly string[]).includes(json.emotion)) {
          emotion = json.emotion as (typeof VALID_EMOTIONS)[number];
        }
        if (
          data.memoryEnabled &&
          json.suggestedMemory &&
          typeof json.suggestedMemory.label === 'string' &&
          typeof json.suggestedMemory.value === 'string' &&
          json.suggestedMemory.label.trim() &&
          json.suggestedMemory.value.trim()
        ) {
          suggestedMemory = {
            label: json.suggestedMemory.label.trim().slice(0, 80),
            value: json.suggestedMemory.value.trim().slice(0, 300),
            category: json.suggestedMemory.category || 'note',
          };
        }
      } catch {
        // If output wasn't strict JSON, return safe plain text
        replyText = rawText || "Beep! I had trouble formatting that thought. Try asking me again!";
      }

      res.json({
        reply: replyText,
        emotion,
        model: selectedModel,
        suggestedMemory,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Upstream AI error';
      recordError('/api/chat', msg.slice(0, 120));
      const isQuota = /429|RESOURCE_EXHAUSTED|quota/i.test(msg);
      const isAuth = /401|403|API_KEY_INVALID|PERMISSION_DENIED/i.test(msg);
      res.status(isQuota ? 429 : isAuth ? 403 : 502).json({
        error: isQuota
          ? 'AI rate limit or quota reached. Please try again in a moment.'
          : isAuth
            ? 'Gemini API key permission issue. Please check Settings -> Secrets.'
            : 'NIBO could not reach the AI service right now. Please retry.',
        code: isQuota ? 'QUOTA_EXCEEDED' : isAuth ? 'AUTH_ERROR' : 'UPSTREAM_ERROR',
      });
    }
  });

  // Optional Server-Side Gemini TTS (v1beta audioAi)
  app.post('/api/tts', async (req, res) => {
    const authUser = await verifyBearerToken(req);
    const rateKey = authUser ? `tts:${authUser.uid}` : `tts-ip:${getClientKey(req)}`;
    const limitCheck = checkRateLimit(rateKey);
    if (!limitCheck.allowed) {
      res.status(429).json({ error: `Rate limit reached. Retry in ${limitCheck.retryAfterSec}s.` });
      return;
    }

    const parsed = ttsRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid TTS payload.' });
      return;
    }
    if (!audioAi) {
      res.status(503).json({
        error: 'Cloud TTS is unavailable because GEMINI_API_KEY is not configured. Using browser voice instead.',
        code: 'TTS_NOT_CONFIGURED',
      });
      return;
    }

    usageStats.ttsRequests += 1;
    const langCode =
      parsed.data.language === 'fr' ? 'fr-FR' : parsed.data.language === 'ar' || parsed.data.language === 'aeb' ? 'ar-XA' : 'en-US';

    try {
      const interaction = await audioAi.interactions.create({
        model: 'gemini-3.8-flash-lite-tts',
        input: [
          {
            type: 'text',
            text: parsed.data.text,
            annotations: [
              {
                type: 'speech_metadata',
                style: 'Warm, friendly, cheerful small robot companion',
              },
            ],
          },
        ],
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: [
            {
              language: langCode,
              voice: parsed.data.voice,
            },
          ],
        },
        store: false,
      });

      const audio = interaction.output_audio;
      if (!audio?.data) {
        res.status(502).json({ error: 'No audio returned by TTS service.' });
        return;
      }
      res.json({ audioBase64: audio.data, mimeType: 'audio/wav' });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'TTS error';
      recordError('/api/tts', msg.slice(0, 120));
      res.status(502).json({ error: 'Cloud speech synthesis failed. Falling back to device voice.' });
    }
  });

  // Optional AI Clue enhancer for Guess the Word game
  app.post('/api/word-clue', async (req, res) => {
    const rateKey = `game:${getClientKey(req)}`;
    if (!checkRateLimit(rateKey).allowed) {
      res.status(429).json({ error: 'Too many requests.' });
      return;
    }
    const parsed = wordHintSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid word clue request.' });
      return;
    }
    if (!ai) {
      res.status(503).json({ error: 'AI clue service unconfigured.', code: 'GEMINI_NOT_CONFIGURED' });
      return;
    }
    usageStats.gameRequests += 1;
    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: `Give one short playful riddle clue (max 18 words) in ${LANGUAGE_LABELS[parsed.data.language]} for the secret word "${parsed.data.word}" (${parsed.data.difficulty} difficulty). Do NOT include the secret word itself.`,
        generation_config: { thinking_level: 'low' },
        store: false,
      });
      res.json({ clue: (interaction.output_text || '').trim() });
    } catch (err) {
      recordError('/api/word-clue', err instanceof Error ? err.message.slice(0, 100) : 'clue_err');
      res.status(502).json({ error: 'Could not generate live clue.' });
    }
  });

  // Protected Admin Analytics Endpoint
  app.get('/api/admin/stats', requireAdmin, (_req, res) => {
    res.json({
      ...usageStats,
      activeRateBuckets: rateBuckets.size,
      geminiConfigured: hasGeminiKey,
      paymentsConfigured: hasPaymentKey,
      defaultModel: DEFAULT_MODEL,
      rateLimitPerMin: RATE_LIMIT_PER_MIN,
      uptimeSeconds: Math.floor(process.uptime()),
    });
  });

  return app;
}

async function startServer() {
  const app = createApp();

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NIBO server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start NIBO server:', err);
  process.exit(1);
});
