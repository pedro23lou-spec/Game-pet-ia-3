import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Eye, EyeOff, KeyRound, RefreshCw, Sparkles, Trash2, X } from 'lucide-react';
import type {
  InitialTemperament,
  PetAppearance,
  PetGender,
  PetTraits,
} from '../types/game';
import {
  clearStoredGeminiApiKey,
  createPetAppearance,
  getGeminiKeyAvailability,
  getStoredGeminiApiKey,
  setStoredGeminiApiKey,
} from '../services/geminiService';
import { generateLocalPetAppearance } from '../services/localPetGenerator';
import {
  GENDER_OPTIONS,
  TEMPERAMENT_OPTIONS,
  getTemperamentLabel,
} from '../services/petPersonality';
import { drawPetCharacter } from '../world/canvasRenderer';
import { DEFAULT_APPEARANCE } from '../world/mapData';
import { SOCIAL_BATTERY_MAX, formatBatteryTimer } from '../services/socialBattery';

interface CompanionCreatorModalProps {
  isOpen: boolean;
  canCancel: boolean;
  onCancel: () => void;
  socialBattery: number;
  socialBatteryNextRechargeMs: number;
  onConsumeSocialBattery: (cost: number) => boolean;
  onConfirmCompanion: (payload: {
    name: string;
    gender: PetGender;
    initialTemperament: InitialTemperament;
    appearance: PetAppearance;
    traits: PetTraits;
    tagline: string;
  }) => void;
}

const DEFAULT_TRAITS: PetTraits = {
  curioso: 22,
  nerd: 14,
  filosofo: 16,
  artistico: 24,
  carinhoso: 28,
  trabalhador: 15,
  preguicoso: 15,
};

const QUICK_IDEAS = [
  'um morcego roxo com asas abertas e presinhas',
  'um mini robô azul com visor e jetpack',
  'um fantasminha branco fofo de gravata borboleta',
  'um dragãozinho esmeralda com chifres e coroa',
];

export const CompanionCreatorModal: React.FC<CompanionCreatorModalProps> = ({
  isOpen,
  canCancel,
  onCancel,
  socialBattery,
  socialBatteryNextRechargeMs,
  onConsumeSocialBattery,
  onConfirmCompanion,
}) => {
  const [name, setName] = useState('Pipoca');
  const [gender, setGender] = useState<PetGender>('masculino');
  const [initialTemperament, setInitialTemperament] =
    useState<InitialTemperament>('fofinho');
  const [description, setDescription] = useState(
    'um morcego roxo com asas abertas e presinhas'
  );
  const [appearance, setAppearance] = useState<PetAppearance>(DEFAULT_APPEARANCE);
  const [traits, setTraits] = useState<PetTraits>(DEFAULT_TRAITS);
  const [tagline, setTagline] = useState('Oi! Estou pronto para explorar nossa casa!');
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);
  const [hasGeneratedOnce, setHasGeneratedOnce] = useState(false);
  const [localVariationCount, setLocalVariationCount] = useState(0);

  // Optional Gemini API Key UI state (stored in localStorage for standalone Vercel deployments)
  const [isKeySectionOpen, setIsKeySectionOpen] = useState(false);
  const [apiKeyInput, setApiKeyInput] = useState(() => getStoredGeminiApiKey());
  const [savedLocalKey, setSavedLocalKey] = useState(() => getStoredGeminiApiKey());
  const [hasServerKey, setHasServerKey] = useState(false);
  const [showApiKeyText, setShowApiKeyText] = useState(false);
  const [keySavedFeedback, setKeySavedFeedback] = useState<string | null>(null);

  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const currentLocal = getStoredGeminiApiKey();
    setSavedLocalKey(currentLocal);
    setApiKeyInput(currentLocal);
    let cancelled = false;
    void getGeminiKeyAvailability().then((status) => {
      if (!cancelled) {
        setHasServerKey(status.hasServerKey);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    let animId = 0;
    const renderLoop = (now: number) => {
      const canvas = previewCanvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const dpr = window.devicePixelRatio || 1;
          const size = 180;
          if (canvas.width !== size * dpr) {
            canvas.width = size * dpr;
            canvas.height = size * dpr;
          }
          ctx.save();
          ctx.scale(dpr, dpr);
          ctx.clearRect(0, 0, size, size);

          // Cozy grass circle backdrop
          ctx.fillStyle = '#EBF3E4';
          ctx.beginPath();
          ctx.arc(size / 2, size / 2 + 8, 72, 0, Math.PI * 2);
          ctx.fill();

          const t = now / 1000;
          const blink = t % 3.6 > 3.45;
          drawPetCharacter({
            ctx,
            x: size / 2,
            y: size / 2 + 4,
            appearance,
            timeSec: t,
            scale: 2.0,
            isBlinking: blink,
            isLookingAtScreen: true,
          });
          ctx.restore();
        }
      }
      animId = window.requestAnimationFrame(renderLoop);
    };
    animId = window.requestAnimationFrame(renderLoop);
    return () => window.cancelAnimationFrame(animId);
  }, [isOpen, appearance]);

  if (!isOpen) return null;

  const hasEnoughBattery = socialBattery >= 2;
  const hasActiveApiKey = savedLocalKey.length > 0 || hasServerKey;

  const handleSaveApiKey = () => {
    const cleaned = setStoredGeminiApiKey(apiKeyInput);
    setSavedLocalKey(cleaned);
    setApiKeyInput(cleaned);
    setErrorMsg(null);
    setNoticeMsg(null);
    if (cleaned) {
      setKeySavedFeedback('Chave salva neste navegador! Ela será usada na criação visual e nas conversas.');
    } else {
      setKeySavedFeedback('Chave removida. O modo visual local automático está ativo.');
    }
  };

  const handleClearApiKey = () => {
    clearStoredGeminiApiKey();
    setSavedLocalKey('');
    setApiKeyInput('');
    setErrorMsg(null);
    setKeySavedFeedback('Chave removida deste navegador.');
  };

  const applyLocalVisualGeneration = (desc: string, showGuidanceNotice: boolean) => {
    const nextSeed = localVariationCount;
    const generated = generateLocalPetAppearance({
      petName: name.trim() || 'Pipoca',
      description: desc,
      gender,
      initialTemperament,
      variationSeed: nextSeed,
    });
    setLocalVariationCount((prev) => prev + 1);
    setAppearance(generated.appearance);
    setTraits(generated.traits);
    setTagline(generated.tagline);
    setHasGeneratedOnce(true);
    setErrorMsg(null);
    if (showGuidanceNotice) {
      setNoticeMsg(
        'Sem chave API configurada: visual gerado instantaneamente pelo modo local automático (sem gastar ⚡). Para gerar com IA e conversar, insira sua Chave API do Gemini no bloco acima.'
      );
    }
  };

  const handleGenerate = async (overrideDesc?: string) => {
    const desc = (overrideDesc ?? description).trim();
    if (!desc || isGenerating) return;

    setErrorMsg(null);
    setNoticeMsg(null);

    // Without any API key configured (e.g. Vercel static build without key), use instant local generator without spending ⚡
    if (!hasActiveApiKey) {
      applyLocalVisualGeneration(desc, true);
      return;
    }

    if (!hasEnoughBattery) {
      const displayPet = name.trim() || 'Seu companheiro';
      setErrorMsg(
        `${displayPet} precisa de um tempo para descansar a mente 💤. Gerar visual com IA custa 2 ⚡ (próximo ponto em ${formatBatteryTimer(socialBatteryNextRechargeMs)}).`
      );
      return;
    }

    setIsGenerating(true);

    const res = await createPetAppearance({
      petName: name.trim() || 'Pipoca',
      description: desc,
      gender,
      initialTemperament,
    });

    if (res.ok) {
      onConsumeSocialBattery(2);
      setAppearance(res.data.appearance);
      setTraits(res.data.traits);
      setTagline(res.data.tagline);
      setHasGeneratedOnce(true);
    } else if (res.code === 'NO_API_KEY') {
      // Graceful automatic local fallback if server key was missing/unavailable
      setHasServerKey(false);
      applyLocalVisualGeneration(desc, true);
    } else if (res.code === 'INVALID_API_KEY') {
      setIsKeySectionOpen(true);
      setErrorMsg(
        'A chave API do Gemini informada parece inválida ou sem permissão. Confira no campo "Configurar Chave API do Gemini" acima.'
      );
    } else {
      setErrorMsg(res.error);
    }
    setIsGenerating(false);
  };

  const handleConfirm = () => {
    onConfirmCompanion({
      name: name.trim().slice(0, 24) || 'Pipoca',
      gender,
      initialTemperament,
      appearance,
      traits,
      tagline,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-[#1B1612]/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Criador de Companheiro"
    >
      <div className="w-full max-w-3xl max-h-[92vh] bg-[#FAF7F2] border border-[#DFD5C5] rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E5DDD0] flex flex-wrap items-center justify-between gap-3 bg-[#F5EFE6]">
          <div>
            <h2 className="font-display font-bold text-lg sm:text-xl text-[#2B2520]">
              Criar Novo Companheiro
            </h2>
            <p className="text-xs text-[#6C6054]">
              Escolha gênero, temperamento inicial e a espécie dos seus sonhos!
            </p>
          </div>
          <div className="flex items-center gap-2 ml-auto">
            <span
              className={`px-2.5 py-1.5 rounded-xl border text-xs font-semibold tabular-nums whitespace-nowrap ${
                hasEnoughBattery || !hasActiveApiKey
                  ? 'bg-white border-[#DFD5C5] text-[#2B2520]'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}
            >
              ⚡ {socialBattery}/{SOCIAL_BATTERY_MAX}
            </span>
            {canCancel && (
              <button
                type="button"
                onClick={onCancel}
                aria-label="Fechar criador"
                className="p-2 rounded-xl text-[#6C6054] hover:text-[#2B2520] hover:bg-[#E5DDD0]/60 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
          {/* Live Animated Canvas Preview */}
          <div className="md:col-span-5 flex flex-col items-center text-center bg-[#F3ECE1]/70 border border-[#E5DDD0] rounded-2xl p-4">
            <canvas
              ref={previewCanvasRef}
              className="w-[180px] h-[180px] block"
              aria-label="Preview animado do pet"
            />
            <p className="mt-2 font-display font-bold text-base text-[#2B2520]">
              {name.trim() || 'Pipoca'}
            </p>
            <p className="text-[11px] font-semibold text-amber-800 mt-0.5">
              {GENDER_OPTIONS.find((g) => g.value === gender)?.label} ·{' '}
              {getTemperamentLabel(initialTemperament)}
            </p>
            <p className="mt-1.5 text-xs text-[#5C5044] italic leading-relaxed">
              “{tagline}”
            </p>
            <div className="mt-3 pt-3 border-t border-[#E5DDD0] w-full text-[11px] text-[#6C6054] flex flex-wrap justify-center gap-x-2 gap-y-1">
              <span>Curioso {traits.curioso}</span>
              <span>·</span>
              <span>Artístico {traits.artistico}</span>
              <span>·</span>
              <span>Nerd {traits.nerd}</span>
            </div>
          </div>

          {/* Prompt & Identity Controls */}
          <div className="md:col-span-7 space-y-3.5">
            <div>
              <label
                htmlFor="creator-pet-name"
                className="block text-xs font-semibold text-[#2B2520] mb-1"
              >
                Nome do Companheiro
              </label>
              <input
                id="creator-pet-name"
                type="text"
                value={name}
                maxLength={24}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex: Pipoca, Salem, Zorp..."
                className="w-full bg-white border border-[#DFD5C5] rounded-xl px-3.5 py-2 text-sm text-[#2B2520] focus:outline-none focus:border-amber-600"
              />
            </div>

            {/* Required Gender Selector */}
            <div>
              <span className="block text-xs font-semibold text-[#2B2520] mb-1.5">
                Gênero (obrigatório)
              </span>
              <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Gênero do pet">
                {GENDER_OPTIONS.map((opt) => {
                  const active = gender === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setGender(opt.value)}
                      className={`px-3 py-2.5 rounded-xl border text-center text-xs font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#2B2520] text-[#FAF7F2] border-[#2B2520]'
                          : 'bg-white text-[#2B2520] border-[#DFD5C5] hover:bg-[#EFE8DC]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Required Initial Temperament Selector */}
            <div>
              <span className="block text-xs font-semibold text-[#2B2520] mb-1.5">
                Temperamento Inicial (obrigatório)
              </span>
              <div
                className="grid grid-cols-1 sm:grid-cols-2 gap-2"
                role="radiogroup"
                aria-label="Temperamento inicial do pet"
              >
                {TEMPERAMENT_OPTIONS.map((opt) => {
                  const active = initialTemperament === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setInitialTemperament(opt.value)}
                      className={`px-3 py-2 rounded-xl border text-left transition-colors cursor-pointer ${
                        active
                          ? 'bg-amber-600 text-white border-amber-700'
                          : 'bg-white text-[#2B2520] border-[#DFD5C5] hover:bg-[#EFE8DC]'
                      }`}
                    >
                      <span className="block text-xs font-semibold">{opt.label}</span>
                      <span
                        className={`block text-[10px] leading-tight mt-0.5 ${
                          active ? 'text-amber-50' : 'text-[#6C6054]'
                        }`}
                      >
                        {opt.shortDesc}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label
                htmlFor="creator-pet-desc"
                className="block text-xs font-semibold text-[#2B2520] mb-1"
              >
                Descreva a espécie, cores e acessórios
              </label>
              <textarea
                id="creator-pet-desc"
                rows={2}
                value={description}
                maxLength={220}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Ex: um morcego roxo com asas abertas, presinhas e cachecol..."
                className="w-full bg-white border border-[#DFD5C5] rounded-xl px-3.5 py-2 text-sm text-[#2B2520] focus:outline-none focus:border-amber-600 resize-none"
              />

              <div className="mt-2 flex flex-wrap gap-1.5">
                {QUICK_IDEAS.map((idea) => (
                  <button
                    key={idea}
                    type="button"
                    onClick={() => {
                      setDescription(idea);
                      void handleGenerate(idea);
                    }}
                    className="text-[11px] px-2.5 py-1 rounded-lg bg-[#EFE8DC] hover:bg-[#E5DDD0] text-[#4A4036] transition-colors cursor-pointer text-left"
                  >
                    {idea}
                  </button>
                ))}
              </div>
            </div>

            {/* Discrete Expandable Gemini API Key Section */}
            <div className="rounded-xl border border-[#DFD5C5] bg-[#F5EFE6]/80">
              <button
                type="button"
                onClick={() => {
                  setIsKeySectionOpen((prev) => !prev);
                  setKeySavedFeedback(null);
                }}
                aria-expanded={isKeySectionOpen}
                className="w-full px-3 py-2 flex items-center justify-between gap-2 text-left text-xs text-[#2B2520] hover:bg-[#EFE8DC]/70 rounded-xl transition-colors cursor-pointer"
              >
                <span className="inline-flex items-center gap-1.5 font-semibold truncate">
                  <KeyRound className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                  <span className="truncate">🔑 Configurar Chave API do Gemini (Opcional)</span>
                </span>
                <span className="inline-flex items-center gap-2 shrink-0 text-[11px] font-medium">
                  <span className={hasActiveApiKey ? 'text-emerald-700' : 'text-amber-700'}>
                    {hasActiveApiKey ? '✅ Chave ativa' : '⚠️ Sem chave configurada'}
                  </span>
                  {isKeySectionOpen ? (
                    <ChevronUp className="w-3.5 h-3.5 text-[#6C6054]" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5 text-[#6C6054]" />
                  )}
                </span>
              </button>

              {isKeySectionOpen && (
                <div className="px-3 pb-3 pt-1.5 border-t border-[#E5DDD0] space-y-2">
                  <p className="text-[11px] text-[#5C5044] leading-relaxed">
                    Salve sua chave do Google Gemini localmente neste navegador para criar visuais com IA e conversar com o pet mesmo fora do AI Studio (ex: Vercel). Sem chave, o modo visual local funciona normalmente sem gastar ⚡.
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative flex-1 min-w-[180px]">
                      <input
                        type={showApiKeyText ? 'text' : 'password'}
                        value={apiKeyInput}
                        onChange={(e) => {
                          setApiKeyInput(e.target.value);
                          setKeySavedFeedback(null);
                        }}
                        placeholder="Cole sua chave Gemini (AIza...)"
                        aria-label="Chave API do Gemini"
                        className="w-full bg-white border border-[#DFD5C5] rounded-lg pl-3 pr-9 py-1.5 text-xs text-[#2B2520] focus:outline-none focus:border-amber-600"
                      />
                      <button
                        type="button"
                        onClick={() => setShowApiKeyText((prev) => !prev)}
                        aria-label={showApiKeyText ? 'Ocultar chave' : 'Mostrar chave'}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-[#6C6054] hover:text-[#2B2520] p-0.5 cursor-pointer"
                      >
                        {showApiKeyText ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={handleSaveApiKey}
                      className="px-3 py-1.5 rounded-lg bg-[#2B2520] text-[#FAF7F2] text-xs font-semibold hover:bg-[#3E352D] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Salvar Chave
                    </button>
                    {savedLocalKey && (
                      <button
                        type="button"
                        onClick={handleClearApiKey}
                        title="Remover chave salva"
                        aria-label="Remover chave salva"
                        className="p-1.5 rounded-lg border border-[#DFD5C5] bg-white text-[#6C6054] hover:text-rose-700 hover:border-rose-200 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  {keySavedFeedback && (
                    <p className="text-[11px] text-emerald-700 font-medium">{keySavedFeedback}</p>
                  )}
                </div>
              )}
            </div>

            {noticeMsg && (
              <p
                role="status"
                className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 leading-relaxed"
              >
                {noticeMsg}
              </p>
            )}

            {errorMsg && (
              <p
                role="alert"
                className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2 leading-relaxed"
              >
                {errorMsg}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => void handleGenerate()}
                disabled={isGenerating || !description.trim() || (hasActiveApiKey && !hasEnoughBattery)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                {isGenerating ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Gerando espécie...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>
                      {hasActiveApiKey
                        ? `${hasGeneratedOnce ? 'Gerar outro visual' : 'Gerar Visual'} (2 ⚡)`
                        : hasGeneratedOnce
                          ? 'Gerar outro visual (Local)'
                          : 'Gerar Visual (Local · Grátis)'}
                    </span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleConfirm}
                disabled={isGenerating}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#2B2520] text-[#FAF7F2] text-xs font-semibold hover:bg-[#3E352D] transition-colors cursor-pointer"
              >
                Começar Aventura
              </button>
            </div>

            <p className="text-[11px] text-[#7A6E61] leading-relaxed">
              Você começa em uma casa humilde com <strong>100 Moedas</strong>, uma Tigela básica,
              um Colchonete e seu Diário Secreto. A personalidade evolui conforme a convivência!
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
