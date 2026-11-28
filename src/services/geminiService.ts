import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type {
  AccessoryStyle,
  BackFeature,
  BodyShape,
  ChatMessage,
  EarType,
  FaceFeature,
  InitialTemperament,
  PetAppearance,
  PetGender,
  PetTraits,
  TimeOfDay,
  TraitKey,
  WeatherType,
} from '../types/game';

export type GeminiApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string; status: number; code?: string };

export const GEMINI_API_KEY_STORAGE_KEY = 'cantinho_pet_gemini_api_key_v1';

const GEMINI_MODELS = ['gemini-3.1-flash-lite', 'gemini-4-hydrogen'] as const;

const VALID_TRAITS: readonly TraitKey[] = [
  'curioso',
  'nerd',
  'filosofo',
  'artistico',
  'carinhoso',
  'trabalhador',
  'preguicoso',
];

const BODY_SHAPES: readonly BodyShape[] = ['round', 'boxy_robot', 'ghost_tail', 'chubby'];
const EAR_TYPES: readonly EarType[] = [
  'cat',
  'bat_pointed',
  'bear_round',
  'antennas',
  'horns',
  'none',
];
const BACK_FEATURES: readonly BackFeature[] = [
  'bat_wings',
  'angel_wings',
  'tail',
  'jetpack',
  'none',
];
const FACE_FEATURES: readonly FaceFeature[] = ['cute_eyes', 'robot_visor', 'fangs', 'beak'];
const ACCESSORY_STYLES: readonly AccessoryStyle[] = [
  'scarf',
  'crown',
  'bow',
  'glasses',
  'cap',
  'sunglasses',
  'headphones',
  'none',
];

const ALLOWED_TIME_LABELS: Record<string, string> = {
  day: 'dia ensolarado',
  dusk: 'entardecer dourado',
  night: 'noite aconchegante',
};

const ALLOWED_WEATHER_LABELS: Record<string, string> = {
  sunny: 'ensolarado e agradável',
  cloudy: 'nublado com nuvens passando',
  rainy: 'chuvoso lá fora no quintal',
};

export function getStoredGeminiApiKey(): string {
  try {
    return (window.localStorage.getItem(GEMINI_API_KEY_STORAGE_KEY) ?? '').trim();
  } catch {
    return '';
  }
}

export function setStoredGeminiApiKey(rawKey: string): string {
  const trimmed = rawKey.trim();
  try {
    if (!trimmed) {
      window.localStorage.removeItem(GEMINI_API_KEY_STORAGE_KEY);
    } else {
      window.localStorage.setItem(GEMINI_API_KEY_STORAGE_KEY, trimmed);
    }
  } catch {
    // Ignore storage restrictions
  }
  return trimmed;
}

export function clearStoredGeminiApiKey(): void {
  try {
    window.localStorage.removeItem(GEMINI_API_KEY_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export function hasStoredGeminiApiKey(): boolean {
  return getStoredGeminiApiKey().length > 0;
}

export async function getGeminiKeyAvailability(): Promise<{
  hasLocalKey: boolean;
  hasServerKey: boolean;
  hasAnyKey: boolean;
}> {
  const hasLocalKey = hasStoredGeminiApiKey();
  let hasServerKey = false;
  try {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 1800);
    const res = await fetch('/api/pet/status', { signal: controller.signal });
    window.clearTimeout(timeout);
    if (res.ok) {
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        hasServerKey?: boolean;
      } | null;
      hasServerKey = Boolean(json?.ok && json?.hasServerKey);
    }
  } catch {
    hasServerKey = false;
  }
  return {
    hasLocalKey,
    hasServerKey,
    hasAnyKey: hasLocalKey || hasServerKey,
  };
}

function clampNum(val: unknown, min: number, max: number, fallback: number): number {
  if (typeof val !== 'number' || Number.isNaN(val)) return fallback;
  return Math.round(Math.max(min, Math.min(max, val)));
}

function safeStr(val: unknown, maxLen: number, fallback = ''): string {
  if (typeof val !== 'string') return fallback;
  const trimmed = val.trim();
  return trimmed.length > 0 ? trimmed.slice(0, maxLen) : fallback;
}

function safeHexColor(val: unknown, fallback: string): string {
  if (typeof val !== 'string') return fallback;
  const trimmed = val.trim();
  return /^#[0-9a-fA-F]{6}$/.test(trimmed) ? trimmed : fallback;
}

function safeStrArray(val: unknown, maxItems: number, maxItemLen: number): string[] {
  if (!Array.isArray(val)) return [];
  return val
    .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    .map((item) => item.trim().slice(0, maxItemLen))
    .slice(0, maxItems);
}

function sanitizeTraits(raw: unknown): PetTraits {
  const base: PetTraits = {
    curioso: 20,
    nerd: 15,
    filosofo: 15,
    artistico: 20,
    carinhoso: 25,
    trabalhador: 15,
    preguicoso: 15,
  };
  if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    for (const key of VALID_TRAITS) {
      base[key] = clampNum(obj[key], 0, 100, base[key]);
    }
  }
  return base;
}

function parseJsonResponse<T>(rawText: string): T {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  const jsonSlice =
    firstBrace !== -1 && lastBrace > firstBrace
      ? cleaned.slice(firstBrace, lastBrace + 1)
      : cleaned;
  return JSON.parse(jsonSlice) as T;
}

function sanitizeSvgMarkup(rawSvg: string): string {
  const trimmed = rawSvg.trim();
  const svgMatch = trimmed.match(/<svg[\s\S]*<\/svg>/i);
  if (!svgMatch) {
    throw new Error('O modelo não retornou um código SVG válido.');
  }
  return svgMatch[0]
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/<iframe[\s\S]*?<\/iframe>/gi, '')
    .replace(/<object[\s\S]*?<\/object>/gi, '')
    .replace(/<embed[\s\S]*?>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(?:href|xlink:href)\s*=\s*(?:"\s*javascript:[^"]*"|'\s*javascript:[^']*')/gi, '');
}

function buildBrowserPersonalityBlock(params: {
  petName: string;
  gender: PetGender;
  initialTemperament: InitialTemperament;
  affinity: number;
  hunger?: number;
  hygiene?: number;
  isGrumpy?: boolean;
}): string {
  const { petName, gender, initialTemperament, affinity } = params;
  const hygiene = params.hygiene ?? 85;
  const hunger = params.hunger ?? 75;
  const genderRule =
    gender === 'feminino'
      ? `Gênero: Feminino. Use SEMPRE concordância gramatical feminina em primeira pessoa para ${petName}.`
      : `Gênero: Masculino. Use SEMPRE concordância gramatical masculina em primeira pessoa para ${petName}.`;

  const stage = affinity >= 66 ? 'parceirao' : affinity >= 26 ? 'media' : 'baixa';
  const tempLabels: Record<InitialTemperament, string> = {
    fofinho: 'Fofinho & Carinhoso',
    rabugento: 'Rabugento & Grotescão',
    descolado: 'Descolado & Zueiro',
    intelectual: 'Sério & Intelectual',
  };

  let stageRule = '';
  if (stage === 'baixa') {
    stageRule = `Estágio Afinidade Baixa (0-25): aja de forma intensa no temperamento ${tempLabels[initialTemperament]}.`;
  } else if (stage === 'media') {
    stageRule = `Estágio Afinidade Média (26-65): ganhando confiança mantendo o estilo ${tempLabels[initialTemperament]}.`;
  } else {
    stageRule = `Estágio Afinidade Alta (66-100 · Parceirão Leal): profundamente leal e próximo ao humano.`;
  }

  const neglectNotes: string[] = [];
  if (hygiene < 25) neglectNotes.push(`está sujo(a) (Higiene ${hygiene}%)`);
  if (hunger <= 5) neglectNotes.push('está com fome zerada');
  if (params.isGrumpy) neglectNotes.push('está emburrado(a)');

  return [
    genderRule,
    `Temperamento Inicial: ${tempLabels[initialTemperament]} | Afinidade atual: ${affinity}/100.`,
    stageRule,
    neglectNotes.length > 0 ? `Estado emocional atual: ${neglectNotes.join('; ')}.` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

function stripTrailingMetaTag(raw: string): {
  visibleText: string;
  affinityDelta?: number;
  traitKey?: TraitKey;
  traitDelta?: number;
} {
  const fullMatch = raw.match(/\[\[\s*(-?\d+)\s*\|\s*([^\s|\]]+)\s*\|\s*(\d+)\s*\]\]/i);
  const visibleText = raw.replace(/\[\[.*?\]\]/gs, '').replace(/\s+\n/g, '\n').trim();
  if (fullMatch) {
    const normalizedTrait = fullMatch[2]
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '') as TraitKey;
    return {
      visibleText,
      affinityDelta: clampNum(Number(fullMatch[1]), -5, 5, 1),
      traitKey: VALID_TRAITS.includes(normalizedTrait) ? normalizedTrait : 'carinhoso',
      traitDelta: clampNum(Number(fullMatch[3]), 0, 3, 1),
    };
  }
  return { visibleText };
}

function isApologyMessage(text: string): boolean {
  const normalized = text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  return /\b(desculp\w*|perdo\w*|perdao|foi mal|sinto muito|lamento|arrepend\w*|me perdoa)\b/.test(
    normalized
  );
}

async function generateInBrowserWithKey(
  apiKey: string,
  prompt: string,
  options?: {
    systemInstruction?: string;
    responseMimeType?: string;
    responseSchema?: Record<string, unknown>;
    imageBase64?: string;
    imageMimeType?: string;
  }
): Promise<GeminiApiResult<string>> {
  const ai = new GoogleGenAI({ apiKey });
  const contents = options?.imageBase64
    ? {
        parts: [
          {
            inlineData: {
              mimeType: options.imageMimeType || 'image/png',
              data: options.imageBase64,
            },
          },
          { text: prompt },
        ],
      }
    : prompt;

  let lastErr: GeminiApiResult<string> = {
    ok: false,
    status: 503,
    error: 'Não foi possível obter resposta da API Gemini agora. Tente novamente.',
  };

  for (const model of GEMINI_MODELS) {
    try {
      const config: Record<string, unknown> = {};
      if (model === 'gemini-4-hydrogen') {
        config.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
      }
      if (options?.systemInstruction) {
        config.systemInstruction = options.systemInstruction;
      }
      if (options?.responseMimeType) {
        config.responseMimeType = options.responseMimeType;
      }
      if (options?.responseSchema) {
        config.responseSchema = options.responseSchema;
      }

      const response = await ai.models.generateContent({
        model,
        contents,
        config,
      });

      const text = (response.text ?? '').trim();
      if (!text) {
        lastErr = {
          ok: false,
          status: 502,
          error: 'O modelo Gemini retornou uma resposta vazia. Tente novamente!',
        };
        continue;
      }
      return { ok: true, data: text };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Erro ao chamar a API Gemini.';
      const upper = message.toUpperCase();
      const status =
        typeof (err as { status?: unknown })?.status === 'number'
          ? (err as { status: number }).status
          : 500;

      if (
        status === 400 ||
        status === 401 ||
        status === 403 ||
        upper.includes('API_KEY_INVALID') ||
        upper.includes('API KEY NOT VALID') ||
        upper.includes('PERMISSION_DENIED')
      ) {
        return {
          ok: false,
          status: 403,
          code: 'INVALID_API_KEY',
          error: 'Chave da API Gemini inválida ou sem permissão. Verifique a chave configurada.',
        };
      }

      if (status === 429 || upper.includes('RESOURCE_EXHAUSTED') || upper.includes('QUOTA')) {
        lastErr = {
          ok: false,
          status: 429,
          code: 'QUOTA_EXCEEDED',
          error: 'Limite de cota da API Gemini atingido no momento. Tente novamente em instantes.',
        };
        continue;
      }

      lastErr = {
        ok: false,
        status: status >= 400 && status < 600 ? status : 500,
        error: message,
      };
    }
  }

  return lastErr;
}

async function runBrowserFallbackEndpoint<T>(
  endpoint: string,
  payload: Record<string, unknown>,
  apiKey: string
): Promise<GeminiApiResult<T>> {
  if (endpoint === '/api/pet/raw') {
    const prompt = safeStr(payload.prompt, 6000);
    if (!prompt) return { ok: false, status: 400, error: 'Prompt vazio.' };
    const res = await generateInBrowserWithKey(apiKey, prompt, {
      imageBase64: typeof payload.imageBase64 === 'string' ? payload.imageBase64 : undefined,
      imageMimeType:
        typeof payload.imageMimeType === 'string' ? payload.imageMimeType : 'image/png',
      responseMimeType:
        typeof payload.responseMimeType === 'string' ? payload.responseMimeType : undefined,
    });
    return res as GeminiApiResult<T>;
  }

  if (endpoint === '/api/pet/create') {
    const petName = safeStr(payload.petName, 24, 'Pipoca');
    const description = safeStr(payload.description, 240, 'um bichinho fofo e curioso');
    const gender: PetGender = payload.gender === 'feminino' ? 'feminino' : 'masculino';
    const initialTemperament: InitialTemperament =
      payload.initialTemperament === 'rabugento' ||
      payload.initialTemperament === 'descolado' ||
      payload.initialTemperament === 'intelectual'
        ? payload.initialTemperament
        : 'fofinho';

    const personalityBlock = buildBrowserPersonalityBlock({
      petName,
      gender,
      initialTemperament,
      affinity: 50,
    });

    const prompt = [
      `Você está criando a anatomia modular 2D e personalidade inicial de um virtual pet chamado "${petName}".`,
      `Descrição desejada pelo jogador: "${description}"`,
      personalityBlock,
      `Mapeie a espécie pedida para:`,
      `- bodyShape: "round" | "boxy_robot" | "ghost_tail" | "chubby"`,
      `- earType: "cat" | "bat_pointed" | "bear_round" | "antennas" | "horns" | "none"`,
      `- backFeature: "bat_wings" | "angel_wings" | "tail" | "jetpack" | "none"`,
      `- faceFeature: "cute_eyes" | "robot_visor" | "fangs" | "beak"`,
      `- primaryColor, secondaryColor, eyeColor, accentColor em formato hex #RRGGBB`,
      `- accessory: "scarf" | "crown" | "bow" | "glasses" | "cap" | "sunglasses" | "headphones" | "none"`,
      `- tagline: frase curta em primeira pessoa (pt-BR)`,
      `- traits: inteiros de 5 a 45 para curioso, nerd, filosofo, artistico, carinhoso, trabalhador, preguicoso`,
    ].join('\n');

    const res = await generateInBrowserWithKey(apiKey, prompt, {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          primaryColor: { type: Type.STRING },
          secondaryColor: { type: Type.STRING },
          eyeColor: { type: Type.STRING },
          accentColor: { type: Type.STRING },
          bodyShape: { type: Type.STRING },
          earType: { type: Type.STRING },
          backFeature: { type: Type.STRING },
          faceFeature: { type: Type.STRING },
          accessory: { type: Type.STRING },
          tagline: { type: Type.STRING },
          traits: {
            type: Type.OBJECT,
            properties: {
              curioso: { type: Type.INTEGER },
              nerd: { type: Type.INTEGER },
              filosofo: { type: Type.INTEGER },
              artistico: { type: Type.INTEGER },
              carinhoso: { type: Type.INTEGER },
              trabalhador: { type: Type.INTEGER },
              preguicoso: { type: Type.INTEGER },
            },
          },
        },
      },
    });
    if (!res.ok) return res;
    try {
      const parsed = parseJsonResponse<Record<string, unknown>>(res.data);
      const bodyShape = BODY_SHAPES.includes(parsed.bodyShape as BodyShape)
        ? (parsed.bodyShape as BodyShape)
        : 'round';
      const earType = EAR_TYPES.includes(parsed.earType as EarType)
        ? (parsed.earType as EarType)
        : 'cat';
      const backFeature = BACK_FEATURES.includes(parsed.backFeature as BackFeature)
        ? (parsed.backFeature as BackFeature)
        : 'tail';
      const faceFeature = FACE_FEATURES.includes(parsed.faceFeature as FaceFeature)
        ? (parsed.faceFeature as FaceFeature)
        : 'cute_eyes';
      const accessory = ACCESSORY_STYLES.includes(parsed.accessory as AccessoryStyle)
        ? (parsed.accessory as AccessoryStyle)
        : 'none';

      return {
        ok: true,
        data: {
          appearance: {
            primaryColor: safeHexColor(parsed.primaryColor, '#FFE3BF'),
            secondaryColor: safeHexColor(parsed.secondaryColor, '#FFF5E6'),
            eyeColor: safeHexColor(parsed.eyeColor, '#2B1B12'),
            accentColor: safeHexColor(parsed.accentColor, '#E07A5F'),
            bodyShape,
            earType,
            backFeature,
            faceFeature,
            accessory,
            descriptionPrompt: description,
          },
          traits: sanitizeTraits(parsed.traits),
          tagline: safeStr(parsed.tagline, 140, `Oi! Eu sou ${petName}, pronto para explorar!`),
        } as T,
      };
    } catch {
      return {
        ok: false,
        status: 502,
        error: 'O modelo retornou um JSON inválido ao criar o visual do pet.',
      };
    }
  }

  if (endpoint === '/api/pet/chat') {
    const userMessage = safeStr(payload.message, 400);
    if (!userMessage) return { ok: false, status: 400, error: 'Mensagem vazia.' };
    const petName = safeStr(payload.petName, 32, 'Pipoca');
    const gender: PetGender = payload.gender === 'feminino' ? 'feminino' : 'masculino';
    const initialTemperament: InitialTemperament =
      payload.initialTemperament === 'rabugento' ||
      payload.initialTemperament === 'descolado' ||
      payload.initialTemperament === 'intelectual'
        ? payload.initialTemperament
        : 'fofinho';
    const mood = safeStr(payload.mood, 60, 'feliz');
    const affinity = clampNum(payload.affinity, 0, 100, 50);
    const hunger = clampNum(payload.hunger, 0, 100, 75);
    const energy = clampNum(payload.energy, 0, 100, 75);
    const hygiene = clampNum(payload.hygiene, 0, 100, 85);
    const health = clampNum(payload.health, 0, 100, 85);
    const grumpyActive = Boolean(payload.isGrumpy) || affinity < 26 || hygiene < 25 || hunger <= 5;
    const apologyDetected = isApologyMessage(userMessage);
    const weatherLabel = ALLOWED_WEATHER_LABELS[String(payload.weather ?? 'sunny')] ?? 'ensolarado';
    const longTermMemory = safeStr(payload.longTermMemory, 400);
    const recentArtTitles = safeStrArray(payload.recentArtTitles, 5, 80);
    const recentDiscoveryTitles = safeStrArray(payload.recentDiscoveryTitles, 5, 80);
    const recentEvents = safeStrArray(payload.recentEvents, 4, 100);
    const rawHistory = Array.isArray(payload.history) ? payload.history : [];
    const historyItems = rawHistory
      .slice(-6)
      .map((m: unknown) => {
        if (!m || typeof m !== 'object') return null;
        const msg = m as { sender?: string; text?: unknown };
        const sender = msg.sender === 'user' ? 'Humano' : petName;
        const text = safeStr(msg.text, 220);
        return text ? `${sender}: ${text}` : null;
      })
      .filter((line): line is string => Boolean(line));

    const personalityBlock = buildBrowserPersonalityBlock({
      petName,
      gender,
      initialTemperament,
      affinity,
      hunger,
      hygiene,
      isGrumpy: grumpyActive,
    });

    const prompt = [
      `Você é ${petName}, um virtual pet com memória, gênero definido e personalidade evolutiva.`,
      personalityBlock,
      `Responda diretamente ao humano em português do Brasil em texto natural (NO MÁXIMO 2 ou 3 frases curtas, sem JSON).`,
      grumpyActive && apologyDetected
        ? `O humano pediu desculpas: reconheça o pedido de desculpas.`
        : '',
      `Status: Fome ${hunger}% | Energia ${energy}% | Higiene ${hygiene}% | Saúde ${health}% | Humor: ${mood} | Clima: ${weatherLabel}`,
      longTermMemory ? `Memória de longo prazo: ${longTermMemory}` : '',
      recentArtTitles.length > 0 ? `Artes criadas: ${recentArtTitles.join('; ')}` : '',
      recentDiscoveryTitles.length > 0
        ? `Descobertas recentes: ${recentDiscoveryTitles.join('; ')}`
        : '',
      recentEvents.length > 0 ? `Memórias recentes: ${recentEvents.join(' | ')}` : '',
      historyItems.length > 0 ? `Últimas mensagens:\n${historyItems.join('\n')}` : '',
      `Humano: ${userMessage}`,
      `Ao final, adicione [[affinityDelta|traitKey|traitDelta]] com affinityDelta de -5 a 5, traitKey em (curioso, nerd, filosofo, artistico, carinhoso, trabalhador, preguicoso) e traitDelta de 0 a 3.`,
    ]
      .filter(Boolean)
      .join('\n\n');

    const res = await generateInBrowserWithKey(apiKey, prompt, {
      systemInstruction:
        'Responda como o virtual pet em no máximo 2 ou 3 frases curtas em pt-BR, terminando com [[affinityDelta|traitKey|traitDelta]].',
    });
    if (!res.ok) return res;
    const parsed = stripTrailingMetaTag(res.data);
    const reply = parsed.visibleText.replace(/\[\[.*?\]\]/gs, '').trim().slice(0, 600);
    if (!reply) return { ok: false, status: 502, error: 'Resposta vazia no chat do pet.' };
    const baseDelta = parsed.affinityDelta ?? 2;
    const finalAffinityDelta = apologyDetected ? Math.max(3, baseDelta) : Math.max(2, baseDelta);
    return {
      ok: true,
      data: {
        reply,
        affinityDelta: finalAffinityDelta,
        traitKey: parsed.traitKey ?? 'carinhoso',
        traitDelta: parsed.traitDelta ?? 1,
      } as T,
    };
  }

  if (endpoint === '/api/pet/paint' || endpoint === '/api/pet/collab-paint') {
    const petName = safeStr(payload.petName, 32, 'Pipoca');
    const gender: PetGender = payload.gender === 'feminino' ? 'feminino' : 'masculino';
    const initialTemperament: InitialTemperament =
      payload.initialTemperament === 'rabugento' ||
      payload.initialTemperament === 'descolado' ||
      payload.initialTemperament === 'intelectual'
        ? payload.initialTemperament
        : 'fofinho';
    const affinity = clampNum(payload.affinity, 0, 100, 50);
    const hygiene = clampNum(payload.hygiene, 0, 100, 85);
    const hunger = clampNum(payload.hunger, 0, 100, 75);
    const mood = safeStr(payload.mood, 60, 'criativo');
    const timeLabel = ALLOWED_TIME_LABELS[String(payload.timeOfDay ?? 'day')] ?? 'dia ensolarado';
    const isCollab = endpoint === '/api/pet/collab-paint';
    const imageBase64 = typeof payload.imageBase64 === 'string' ? payload.imageBase64.trim() : '';

    const prompt = [
      isCollab
        ? `Você é ${petName}. Complete o esboço do jogador em um quadro SVG colorido 200x200.`
        : `Você é ${petName}, criando uma pintura original em SVG 200x200.`,
      buildBrowserPersonalityBlock({ petName, gender, initialTemperament, affinity, hunger, hygiene }),
      `Humor: ${mood} | Momento: ${timeLabel}`,
      `Retorne APENAS JSON com "title", "explanation" (pt-BR) e "svg" (<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg">...</svg> sem scripts).`,
    ].join('\n');

    const res = await generateInBrowserWithKey(apiKey, prompt, {
      imageBase64: isCollab ? imageBase64 : undefined,
      imageMimeType: 'image/png',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          explanation: { type: Type.STRING },
          svg: { type: Type.STRING },
        },
      },
    });
    if (!res.ok) return res;
    try {
      const parsed = parseJsonResponse<{ title?: string; explanation?: string; svg?: string }>(
        res.data
      );
      if (!parsed.title || !parsed.explanation || !parsed.svg) {
        return { ok: false, status: 502, error: 'Formato incompleto da pintura.' };
      }
      return {
        ok: true,
        data: {
          title: parsed.title.trim().slice(0, 120),
          explanation: parsed.explanation.trim().slice(0, 800),
          svg: sanitizeSvgMarkup(parsed.svg),
        } as T,
      };
    } catch (err: unknown) {
      return {
        ok: false,
        status: 502,
        error: err instanceof Error ? err.message : 'Erro ao interpretar pintura SVG.',
      };
    }
  }

  if (endpoint === '/api/pet/discover') {
    const petName = safeStr(payload.petName, 32, 'Pipoca');
    const gender: PetGender = payload.gender === 'feminino' ? 'feminino' : 'masculino';
    const initialTemperament: InitialTemperament =
      payload.initialTemperament === 'rabugento' ||
      payload.initialTemperament === 'descolado' ||
      payload.initialTemperament === 'intelectual'
        ? payload.initialTemperament
        : 'fofinho';
    const affinity = clampNum(payload.affinity, 0, 100, 50);
    const hygiene = clampNum(payload.hygiene, 0, 100, 85);
    const mood = safeStr(payload.mood, 60, 'curioso');
    const previousTopics = safeStrArray(payload.previousTopics, 8, 80);

    const prompt = [
      `Você é ${petName}, pesquisando uma curiosidade real na internet.`,
      buildBrowserPersonalityBlock({ petName, gender, initialTemperament, affinity, hygiene }),
      `Humor: ${mood}`,
      previousTopics.length > 0 ? `Evite repetir: ${previousTopics.join('; ')}` : '',
      `Retorne APENAS JSON: "topic", "learned" (2 a 3 frases pt-BR), "traitKey" ("curioso"|"nerd"|"filosofo"|"artistico"|"carinhoso"), "traitDelta" (2..5).`,
    ]
      .filter(Boolean)
      .join('\n');

    const res = await generateInBrowserWithKey(apiKey, prompt, {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          topic: { type: Type.STRING },
          learned: { type: Type.STRING },
          traitKey: { type: Type.STRING },
          traitDelta: { type: Type.INTEGER },
        },
      },
    });
    if (!res.ok) return res;
    try {
      const parsed = parseJsonResponse<{
        topic?: string;
        learned?: string;
        traitKey?: string;
        traitDelta?: number;
      }>(res.data);
      if (!parsed.topic || !parsed.learned) {
        return { ok: false, status: 502, error: 'Resposta incompleta ao gerar descoberta.' };
      }
      const allowed = ['curioso', 'nerd', 'filosofo', 'artistico', 'carinhoso'] as const;
      const traitKey = allowed.includes(parsed.traitKey as (typeof allowed)[number])
        ? (parsed.traitKey as (typeof allowed)[number])
        : 'curioso';
      return {
        ok: true,
        data: {
          topic: parsed.topic.trim().slice(0, 90),
          learned: parsed.learned.trim().slice(0, 420),
          traitKey,
          traitDelta: clampNum(parsed.traitDelta, 1, 6, 3),
        } as T,
      };
    } catch {
      return { ok: false, status: 502, error: 'Formato JSON inválido na descoberta.' };
    }
  }

  if (endpoint === '/api/pet/diary') {
    const petName = safeStr(payload.petName, 32, 'Pipoca');
    const gender: PetGender = payload.gender === 'feminino' ? 'feminino' : 'masculino';
    const initialTemperament: InitialTemperament =
      payload.initialTemperament === 'rabugento' ||
      payload.initialTemperament === 'descolado' ||
      payload.initialTemperament === 'intelectual'
        ? payload.initialTemperament
        : 'fofinho';
    const affinity = clampNum(payload.affinity, 0, 100, 50);
    const mood = safeStr(payload.mood, 60, 'reflexivo');
    const hunger = clampNum(payload.hunger, 0, 100, 75);
    const hygiene = clampNum(payload.hygiene, 0, 100, 85);
    const recentEvents = safeStrArray(payload.recentEvents, 6, 120);

    const prompt = [
      `Você é ${petName}, escrevendo no seu Diário Secreto.`,
      buildBrowserPersonalityBlock({ petName, gender, initialTemperament, affinity, hunger, hygiene }),
      `Humor: ${mood}`,
      recentEvents.length > 0 ? `Eventos: ${recentEvents.join(' | ')}` : '',
      `Retorne JSON com "title" e "content" (2 a 4 frases sinceras em pt-BR).`,
    ]
      .filter(Boolean)
      .join('\n');

    const res = await generateInBrowserWithKey(apiKey, prompt, {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          content: { type: Type.STRING },
        },
      },
    });
    if (!res.ok) return res;
    try {
      const parsed = parseJsonResponse<{ title?: string; content?: string }>(res.data);
      if (!parsed.title || !parsed.content) {
        return { ok: false, status: 502, error: 'Resposta incompleta no diário.' };
      }
      return {
        ok: true,
        data: {
          title: parsed.title.trim().slice(0, 120),
          content: parsed.content.trim().slice(0, 1200),
        } as T,
      };
    } catch {
      return { ok: false, status: 502, error: 'JSON inválido no diário.' };
    }
  }

  if (endpoint === '/api/pet/memory') {
    const petName = safeStr(payload.petName, 32, 'Pipoca');
    const currentMemory = safeStr(payload.currentMemory, 400);
    const recentEvents = safeStrArray(payload.recentEvents, 6, 110);
    const prompt = [
      `Resuma a memória de longo prazo do pet ${petName} com o humano em até 380 caracteres em pt-BR.`,
      currentMemory ? `Memória anterior: ${currentMemory}` : '',
      recentEvents.length > 0 ? `Eventos: ${recentEvents.join(' | ')}` : '',
      `Retorne JSON com "longTermMemory".`,
    ]
      .filter(Boolean)
      .join('\n');

    const res = await generateInBrowserWithKey(apiKey, prompt, {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: { longTermMemory: { type: Type.STRING } },
      },
    });
    if (!res.ok) return res;
    try {
      const parsed = parseJsonResponse<{ longTermMemory?: string }>(res.data);
      return {
        ok: true,
        data: { longTermMemory: safeStr(parsed.longTermMemory, 400, currentMemory) } as T,
      };
    } catch {
      return { ok: false, status: 502, error: 'Erro ao resumir memória.' };
    }
  }

  return {
    ok: false,
    status: 404,
    error: 'Endpoint de IA não encontrado.',
  };
}

async function postPetApi<T>(
  endpoint: string,
  payload: Record<string, unknown>
): Promise<GeminiApiResult<T>> {
  const userKey = getStoredGeminiApiKey();

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(userKey ? { 'x-gemini-api-key': userKey } : {}),
      },
      body: JSON.stringify(payload),
    });

    const json = (await response.json().catch(() => null)) as {
      ok?: boolean;
      data?: T;
      error?: string;
      code?: string;
    } | null;

    // On static hosts (like Vercel SPA without Express routes), /api/pet/* returns 404/405 or HTML (json === null)
    const isMissingApiRoute =
      response.status === 404 || response.status === 405 || json === null;

    if (isMissingApiRoute || json?.code === 'NO_API_KEY') {
      if (userKey) {
        return runBrowserFallbackEndpoint<T>(endpoint, payload, userKey);
      }
      return {
        ok: false,
        status: 401,
        code: 'NO_API_KEY',
        error:
          'Nenhuma chave API do Gemini configurada. Insira sua chave nas configurações de criação de pet ou use o modo visual local.',
      };
    }

    if (!response.ok || !json?.ok || json.data === undefined) {
      return {
        ok: false,
        status: response.status || 500,
        code: json?.code,
        error:
          json?.error?.trim() ||
          'Não foi possível completar a solicitação da IA agora. Tente novamente.',
      };
    }

    return { ok: true, data: json.data };
  } catch (err) {
    if (userKey) {
      return runBrowserFallbackEndpoint<T>(endpoint, payload, userKey);
    }
    return {
      ok: false,
      status: 502,
      code: 'NO_API_KEY',
      error:
        err instanceof Error && err.message
          ? `Servidor de IA indisponível (${err.message}). Configure sua chave API do Gemini localmente.`
          : 'Servidor de IA indisponível. Configure sua chave API do Gemini localmente.',
    };
  }
}

export async function callGeminiDirect(
  prompt: string,
  options?: {
    responseMimeType?: string;
    imageBase64?: string;
    imageMimeType?: string;
  }
): Promise<GeminiApiResult<string>> {
  return postPetApi<string>('/api/pet/raw', {
    prompt,
    responseMimeType: options?.responseMimeType,
    imageBase64: options?.imageBase64,
    imageMimeType: options?.imageMimeType,
  });
}

export async function createPetAppearance(payload: {
  petName: string;
  description: string;
  gender: PetGender;
  initialTemperament: InitialTemperament;
}): Promise<
  GeminiApiResult<{
    appearance: PetAppearance;
    traits: PetTraits;
    tagline: string;
  }>
> {
  return postPetApi('/api/pet/create', payload);
}

export async function paintPetArtwork(payload: {
  petName: string;
  gender: PetGender;
  initialTemperament: InitialTemperament;
  affinity: number;
  hygiene: number;
  mood: string;
  timeOfDay: TimeOfDay;
  hunger: number;
  energy: number;
  inspiration: number;
  nearbyObjects: string[];
  previousTitles: string[];
}): Promise<GeminiApiResult<{ title?: string; explanation?: string; svg?: string }>> {
  return postPetApi('/api/pet/paint', payload);
}

export async function collaborativePaintArtwork(payload: {
  imageBase64: string;
  petName: string;
  gender: PetGender;
  initialTemperament: InitialTemperament;
  affinity: number;
  hygiene: number;
  hunger: number;
  mood: string;
  timeOfDay: TimeOfDay;
}): Promise<GeminiApiResult<{ title: string; explanation: string; svg: string }>> {
  return postPetApi('/api/pet/collab-paint', payload);
}

export async function discoverPetKnowledge(payload: {
  petName: string;
  gender: PetGender;
  initialTemperament: InitialTemperament;
  affinity: number;
  hygiene: number;
  mood: string;
  traits: PetTraits;
  previousTopics: string[];
}): Promise<
  GeminiApiResult<{
    topic?: string;
    learned?: string;
    traitKey?: TraitKey;
    traitDelta?: number;
  }>
> {
  return postPetApi('/api/pet/discover', payload);
}

export async function writePetDiary(payload: {
  petName: string;
  gender: PetGender;
  initialTemperament: InitialTemperament;
  mood: string;
  affinity: number;
  hunger: number;
  energy: number;
  hygiene: number;
  health: number;
  traits: PetTraits;
  timeOfDay: TimeOfDay;
  weather?: WeatherType;
  recentEvents: string[];
  lastArtwork: string;
  lastDiscovery: string;
}): Promise<GeminiApiResult<{ title?: string; content?: string }>> {
  return postPetApi('/api/pet/diary', payload);
}

export async function chatWithPet(payload: {
  message: string;
  petName: string;
  gender: PetGender;
  initialTemperament: InitialTemperament;
  mood: string;
  affinity: number;
  hunger: number;
  energy: number;
  hygiene: number;
  health: number;
  isGrumpy: boolean;
  weather?: WeatherType;
  longTermMemory: string;
  recentArtTitles: string[];
  recentDiscoveryTitles: string[];
  recentEvents: string[];
  history: ChatMessage[];
}): Promise<
  GeminiApiResult<{
    reply: string;
    affinityDelta: number;
    traitKey: TraitKey;
    traitDelta: number;
  }>
> {
  return postPetApi('/api/pet/chat', payload);
}

export async function summarizePetMemory(payload: {
  petName: string;
  gender: PetGender;
  initialTemperament: InitialTemperament;
  affinity: number;
  currentMemory: string;
  recentMessages: ChatMessage[];
  recentEvents: string[];
}): Promise<GeminiApiResult<{ longTermMemory?: string }>> {
  return postPetApi('/api/pet/memory', payload);
}
