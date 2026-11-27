import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  Coins,
  Crosshair,
  Frame,
  Pause,
  Pencil,
  Play,
  FastForward,
  RotateCcw,
  Settings,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { TimeOfDay, WeatherType } from '../types/game';

export type SimTimeScale = 0 | 1 | 2;

interface TopHudProps {
  petName: string;
  onChangePetName: (newName: string) => void;
  coins: number;
  timeOfDay: TimeOfDay;
  weather: WeatherType;
  onCycleWeather: () => void;
  clockText: string;
  timeScale: SimTimeScale;
  onChangeTimeScale: (scale: SimTimeScale) => void;
  cameraFollowsPet: boolean;
  onCenterOnPet: () => void;
  galleryTotalCount: number;
  hasUnreadGallery: boolean;
  onOpenGallery: () => void;
  onResetNewPet: () => void;
  isMuted: boolean;
  onToggleMute: () => void;
}

const TIME_META: Record<TimeOfDay, { label: string; emoji: string }> = {
  day: { label: 'Dia', emoji: '☀️' },
  dusk: { label: 'Tarde', emoji: '🌅' },
  night: { label: 'Noite', emoji: '🌙' },
};

const WEATHER_META: Record<WeatherType, { label: string; emoji: string }> = {
  sunny: { label: 'Sol', emoji: '🌤️' },
  cloudy: { label: 'Nublado', emoji: '☁️' },
  rainy: { label: 'Chuva', emoji: '🌧️' },
};

export const TopHud: React.FC<TopHudProps> = ({
  petName,
  onChangePetName,
  coins,
  timeOfDay,
  weather,
  onCycleWeather,
  clockText,
  timeScale,
  onChangeTimeScale,
  cameraFollowsPet,
  onCenterOnPet,
  galleryTotalCount,
  hasUnreadGallery,
  onOpenGallery,
  onResetNewPet,
  isMuted,
  onToggleMute,
}) => {
  const [clockMenuOpen, setClockMenuOpen] = useState(false);
  const [gearMenuOpen, setGearMenuOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [draftName, setDraftName] = useState(petName);

  const clockWrapRef = useRef<HTMLDivElement>(null);
  const gearWrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setDraftName(petName);
  }, [petName]);

  useEffect(() => {
    if (!clockMenuOpen && !gearMenuOpen) return;
    const handleOutside = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (clockMenuOpen && clockWrapRef.current && !clockWrapRef.current.contains(target)) {
        setClockMenuOpen(false);
      }
      if (gearMenuOpen && gearWrapRef.current && !gearWrapRef.current.contains(target)) {
        setGearMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', handleOutside);
    return () => document.removeEventListener('pointerdown', handleOutside);
  }, [clockMenuOpen, gearMenuOpen]);

  const { label: timeLabel, emoji: timeEmoji } = TIME_META[timeOfDay];
  const { label: weatherLabel, emoji: weatherEmoji } = WEATHER_META[weather];

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = draftName.trim().slice(0, 24);
    if (cleaned.length > 0) {
      onChangePetName(cleaned);
    } else {
      setDraftName(petName);
    }
  };

  return (
    <>
      <header className="pointer-events-none fixed top-0 inset-x-0 z-25 px-3 pt-2.5 sm:px-4 sm:pt-3 flex items-start justify-between gap-3">
        {/* Left: Retractable Clock + Balance */}
        <div ref={clockWrapRef} className="pointer-events-auto relative">
          <button
            type="button"
            onClick={() => {
              setClockMenuOpen((prev) => !prev);
              setGearMenuOpen(false);
            }}
            aria-expanded={clockMenuOpen}
            aria-label="Relógio, saldo e velocidade do tempo"
            title={`Horário (${timeLabel}) · Clique para pausar ou mudar velocidade`}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-2xl border backdrop-blur-md shadow-[0_6px_20px_rgba(32,24,16,0.14)] text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
              timeScale === 0
                ? 'bg-amber-50/95 border-amber-400 text-[#2B2520]'
                : 'bg-[#FAF7F2]/92 border-[#DFD5C5] text-[#2B2520] hover:bg-[#FAF7F2]'
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              <span aria-hidden="true">{timeEmoji}</span>
              <span className="tabular-nums font-bold tracking-tight">{clockText}</span>
              {timeScale === 0 && (
                <span className="text-[10.5px] font-bold text-amber-800">⏸</span>
              )}
              {timeScale === 2 && (
                <span className="text-[10.5px] font-bold text-emerald-700">2x</span>
              )}
            </span>

            <span aria-hidden="true" className="text-[#C7B9A5]">
              ·
            </span>

            <span className="inline-flex items-center gap-1 text-amber-800 font-bold tabular-nums">
              <Coins className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              <span>{coins}</span>
            </span>

            <ChevronDown
              className={`w-3.5 h-3.5 text-[#7A6E61] transition-transform duration-150 ${
                clockMenuOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {/* Floating Speed Popover */}
          {clockMenuOpen && (
            <div
              role="group"
              aria-label="Controles de tempo"
              className="absolute left-0 top-full mt-2 bg-[#FAF7F2]/96 backdrop-blur-md border border-[#DFD5C5] rounded-2xl shadow-xl p-1.5 flex items-center gap-1 z-30"
            >
              <button
                type="button"
                onClick={() => {
                  onChangeTimeScale(0);
                  setClockMenuOpen(false);
                }}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  timeScale === 0
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'text-[#5C5044] hover:bg-[#EFE8DC] hover:text-[#2B2520]'
                }`}
              >
                <Pause className="w-3.5 h-3.5" />
                <span>Pause</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onChangeTimeScale(1);
                  setClockMenuOpen(false);
                }}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  timeScale === 1
                    ? 'bg-[#2B2520] text-[#FAF7F2] shadow-xs'
                    : 'text-[#5C5044] hover:bg-[#EFE8DC] hover:text-[#2B2520]'
                }`}
              >
                <Play className="w-3.5 h-3.5" />
                <span>1x</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onChangeTimeScale(2);
                  setClockMenuOpen(false);
                }}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  timeScale === 2
                    ? 'bg-emerald-700 text-white shadow-xs'
                    : 'text-[#5C5044] hover:bg-[#EFE8DC] hover:text-[#2B2520]'
                }`}
              >
                <FastForward className="w-3.5 h-3.5" />
                <span>2x</span>
              </button>
            </div>
          )}
        </div>

        {/* Right: Minimalist Settings Gear Button */}
        <div ref={gearWrapRef} className="pointer-events-auto relative">
          <button
            type="button"
            onClick={() => {
              setGearMenuOpen((prev) => !prev);
              setClockMenuOpen(false);
            }}
            aria-expanded={gearMenuOpen}
            aria-label="Menu de configurações"
            title="Menu, Som e Novo Pet"
            className="relative flex items-center justify-center w-9 h-9 rounded-2xl bg-[#FAF7F2]/92 backdrop-blur-md border border-[#DFD5C5] text-[#2B2520] hover:bg-[#FAF7F2] shadow-[0_6px_20px_rgba(32,24,16,0.14)] transition-colors cursor-pointer"
          >
            <Settings className="w-4 h-4" />
            {hasUnreadGallery && (
              <span
                className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-amber-500 border border-white"
                aria-hidden="true"
              />
            )}
          </button>

          {gearMenuOpen && (
            <div
              role="menu"
              aria-label="Menu do jogo"
              className="absolute right-0 top-full mt-2 w-52 bg-[#FAF7F2]/98 backdrop-blur-md border border-[#DFD5C5] rounded-2xl shadow-xl p-1.5 flex flex-col gap-0.5 z-30"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onToggleMute();
                }}
                className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-[#2B2520] hover:bg-[#EFE8DC] transition-colors cursor-pointer text-left"
              >
                <span className="inline-flex items-center gap-2">
                  {isMuted ? (
                    <VolumeX className="w-4 h-4 text-rose-600 shrink-0" />
                  ) : (
                    <Volume2 className="w-4 h-4 text-emerald-700 shrink-0" />
                  )}
                  <span>Som</span>
                </span>
                <span className="text-[11px] text-[#6C6054]">
                  {isMuted ? 'Silenciado' : 'Ligado'}
                </span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setGearMenuOpen(false);
                  setSettingsModalOpen(true);
                }}
                className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-[#2B2520] hover:bg-[#EFE8DC] transition-colors cursor-pointer text-left"
              >
                <span className="inline-flex items-center gap-2">
                  <SlidersHorizontal className="w-4 h-4 text-[#5C5044] shrink-0" />
                  <span>Configurações</span>
                </span>
                {hasUnreadGallery && (
                  <span className="text-[10.5px] font-bold text-amber-700">Nova arte</span>
                )}
              </button>

              <div className="my-1 border-t border-[#E5DDD0]" />

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setGearMenuOpen(false);
                  setConfirmResetOpen(true);
                }}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer text-left"
              >
                <RotateCcw className="w-4 h-4 shrink-0" />
                <span>Novo Pet</span>
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Configurações Modal */}
      {settingsModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1B1612]/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Configurações"
          onClick={() => setSettingsModalOpen(false)}
        >
          <div
            className="w-full max-w-md bg-[#FAF7F2] border border-[#DFD5C5] rounded-3xl shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-[#E5DDD0] bg-[#F5EFE6] flex items-center justify-between">
              <h2 className="font-display font-bold text-base text-[#2B2520]">Configurações</h2>
              <button
                type="button"
                onClick={() => setSettingsModalOpen(false)}
                aria-label="Fechar configurações"
                className="p-1.5 rounded-xl text-[#6C6054] hover:text-[#2B2520] hover:bg-[#E5DDD0]/60 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              {/* Pet Name */}
              <form onSubmit={handleSaveName} className="space-y-1.5">
                <label className="block font-bold text-[#2B2520]" htmlFor="settings-pet-name">
                  Nome do Pet
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="settings-pet-name"
                    type="text"
                    value={draftName}
                    maxLength={24}
                    onChange={(e) => setDraftName(e.target.value)}
                    className="flex-1 min-w-0 bg-white border border-[#DFD5C5] rounded-xl px-3 py-2 text-xs text-[#2B2520] focus:outline-none focus:border-amber-600"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#2B2520] text-[#FAF7F2] font-semibold hover:bg-[#3E352E] cursor-pointer shrink-0"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Salvar</span>
                  </button>
                </div>
              </form>

              {/* Audio & Camera */}
              <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-[#E5DDD0]">
                <button
                  type="button"
                  onClick={onToggleMute}
                  className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-white border border-[#DFD5C5] hover:bg-[#EFE8DC] text-[#2B2520] font-semibold cursor-pointer"
                >
                  <span>Áudio</span>
                  <span className="inline-flex items-center gap-1 text-[#5C5044]">
                    {isMuted ? (
                      <>
                        <VolumeX className="w-3.5 h-3.5 text-rose-600" />
                        Mudo
                      </>
                    ) : (
                      <>
                        <Volume2 className="w-3.5 h-3.5 text-emerald-700" />
                        Ativo
                      </>
                    )}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onCycleWeather}
                  className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-white border border-[#DFD5C5] hover:bg-[#EFE8DC] text-[#2B2520] font-semibold cursor-pointer"
                >
                  <span>Clima</span>
                  <span className="text-[#5C5044]">
                    {weatherEmoji} {weatherLabel}
                  </span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    onCenterOnPet();
                    setSettingsModalOpen(false);
                  }}
                  className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-white border border-[#DFD5C5] hover:bg-[#EFE8DC] text-[#2B2520] font-semibold cursor-pointer"
                >
                  <Crosshair className="w-3.5 h-3.5" />
                  <span>{cameraFollowsPet ? 'Seguindo Pet' : 'Focar no Pet'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSettingsModalOpen(false);
                    onOpenGallery();
                  }}
                  className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-white border border-[#DFD5C5] hover:bg-[#EFE8DC] text-[#2B2520] font-semibold cursor-pointer"
                >
                  <Frame className="w-3.5 h-3.5" />
                  <span>Galeria ({galleryTotalCount})</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Permanent Reset Confirmation Modal for "Novo Pet" */}
      {confirmResetOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1B1612]/70 backdrop-blur-xs"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="reset-pet-title"
          aria-describedby="reset-pet-desc"
          onClick={() => setConfirmResetOpen(false)}
        >
          <div
            className="w-full max-w-md bg-[#FAF7F2] border border-[#DFD5C5] rounded-3xl shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-rose-200 bg-rose-50 flex items-center gap-2.5">
              <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
              <h2 id="reset-pet-title" className="font-display font-bold text-base text-rose-950">
                Criar Novo Pet?
              </h2>
            </div>

            <div className="p-5 space-y-4">
              <p id="reset-pet-desc" className="text-xs sm:text-sm text-[#3D352E] leading-relaxed">
                Atenção: ao iniciar um novo jogo,{' '}
                <strong className="text-rose-800">
                  o pet atual ({petName}), sua casa e todo o progresso serão excluídos permanentemente
                </strong>{' '}
                antes de reiniciar. Essa ação não pode ser desfeita.
              </p>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setConfirmResetOpen(false)}
                  className="px-4 py-2 rounded-xl border border-[#DFD5C5] bg-white text-[#2B2520] text-xs font-semibold hover:bg-[#EFE8DC] transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmResetOpen(false);
                    onResetNewPet();
                  }}
                  className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 transition-colors cursor-pointer"
                >
                  Excluir Tudo e Criar Novo Pet
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
