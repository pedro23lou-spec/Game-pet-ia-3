import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Briefcase,
  Clock,
  Coins,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import type { PetTraits, WorkGig } from '../types/game';
import { WORK_GIGS } from '../world/mapData';
import { getCareerLevelInfo, getScaledWorkReward } from '../services/lifeSystems';

interface WorkGateModalProps {
  isOpen: boolean;
  onClose: () => void;
  petName: string;
  hunger: number;
  energy: number;
  affinity: number;
  isAlreadyWorking: boolean;
  workStartTime?: number;
  workDurationMs?: number;
  workEndTime?: number;
  activeWorkReward?: number;
  activeWorkXp?: number;
  activeWorkLabel?: string | null;
  workCount: number;
  careerXp: number;
  traits: PetTraits;
  coins: number;
  hasFoodInFridge: boolean;
  quickGigCooldownEndTime: number;
  onSelectGig: (gig: WorkGig) => void;
  onStartQuickGig: () => void;
  onAbandonWorkEarly: () => void;
}

const FIVE_MINUTES_MS = 5 * 60 * 1000;

function formatShiftRemaining(remainingMs: number): string {
  const totalSec = Math.max(0, Math.ceil(remainingMs / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) {
    return `${h}h ${m.toString().padStart(2, '0')}m ${s.toString().padStart(2, '0')}s`;
  }
  return `${m.toString().padStart(2, '0')}m ${s.toString().padStart(2, '0')}s`;
}

function formatCooldownClock(remainingMs: number): string {
  const totalSec = Math.max(0, Math.ceil(remainingMs / 1000));
  const m = Math.floor(totalSec / 60)
    .toString()
    .padStart(2, '0');
  const s = (totalSec % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

export function computeEarlyAbandonPayout(params: {
  nowMs: number;
  workStartTime?: number;
  workDurationMs?: number;
  workEndTime?: number;
  activeWorkReward?: number;
  activeWorkXp?: number;
}): { elapsedMs: number; coins: number; xp: number; underMinimumTime: boolean } {
  const fullReward = Math.max(0, params.activeWorkReward ?? 0);
  const fullXp = Math.max(0, params.activeWorkXp ?? 0);
  const durationMs = Math.max(
    1,
    params.workDurationMs ??
      (params.workEndTime && params.workStartTime
        ? params.workEndTime - params.workStartTime
        : 2 * 3600 * 1000)
  );
  const startTime =
    params.workStartTime ??
    (params.workEndTime ? params.workEndTime - durationMs : params.nowMs);
  const elapsedMs = Math.max(0, params.nowMs - startTime);

  if (elapsedMs < FIVE_MINUTES_MS) {
    return { elapsedMs, coins: 0, xp: 0, underMinimumTime: true };
  }

  const proporcaoTrabalhada = Math.min(1, elapsedMs / durationMs);
  const coins = Math.floor((fullReward * proporcaoTrabalhada) * 0.5);
  const xp = Math.floor((fullXp * proporcaoTrabalhada) * 0.5);
  return { elapsedMs, coins, xp, underMinimumTime: false };
}

export const WorkGateModal: React.FC<WorkGateModalProps> = ({
  isOpen,
  onClose,
  petName,
  hunger,
  energy,
  affinity,
  isAlreadyWorking,
  workStartTime,
  workDurationMs,
  workEndTime,
  activeWorkReward,
  activeWorkXp,
  activeWorkLabel,
  workCount,
  careerXp,
  traits,
  coins,
  hasFoodInFridge,
  quickGigCooldownEndTime,
  onSelectGig,
  onStartQuickGig,
  onAbandonWorkEarly,
}) => {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [confirmAbandon, setConfirmAbandon] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setConfirmAbandon(false);
      return;
    }
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [isOpen]);

  if (!isOpen) return null;

  const isGrumpy = affinity < 40;
  const isSurvivalNeed = hunger < 30 && (coins < 25 || !hasFoodInFridge);
  const isLowNeeds = hunger < 30 || energy < 30;
  const career = getCareerLevelInfo(careerXp);
  const levelSpan = career.nextXp ? career.nextXp - career.minXp : 1;
  const levelProgressPct = career.nextXp
    ? Math.min(100, Math.max(4, Math.round(((careerXp - career.minXp) / levelSpan) * 100)))
    : 100;

  const quickGigCooldownMs = Math.max(0, quickGigCooldownEndTime - nowMs);
  const quickGigOnCooldown = quickGigCooldownMs > 0;
  const quickGigLowEnergy = energy < 10;
  const quickGigMinCoins = 20 + (career.level - 1) * 2;
  const quickGigMaxCoins = Math.min(35, quickGigMinCoins + 7);

  const earlyPayout = computeEarlyAbandonPayout({
    nowMs,
    workStartTime,
    workDurationMs,
    workEndTime,
    activeWorkReward,
    activeWorkXp,
  });

  const habitText =
    traits.trabalhador >= 45
      ? `${petName} criou rotina de trabalho e já faz bicos quando faltam moedas!`
      : traits.preguicoso >= 45
        ? `${petName} está com perfil Preguiçoso (${Math.round(traits.preguicoso)}/100) e pode reclamar.`
        : `Complete turnos para ganhar Experiência Profissional e subir de cargo!`;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#1B1612]/65 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Portão de Trabalho"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg bg-[#FAF7F2] border border-[#DFD5C5] rounded-3xl shadow-2xl overflow-hidden flex flex-col">
        <div className="px-5 py-4 border-b border-[#E5DDD0] bg-[#F5EFE6] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Briefcase className="w-5 h-5 text-amber-700" />
            <div>
              <h2 className="font-display font-bold text-lg text-[#2B2520]">
                Carreira · Portão da Cidade
              </h2>
              <p className="text-xs text-[#6C6054] tabular-nums">
                Turnos: {workCount} · Trabalhador {Math.round(traits.trabalhador)} · Preguiçoso{' '}
                {Math.round(traits.preguicoso)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="p-2 rounded-xl text-[#6C6054] hover:text-[#2B2520] hover:bg-[#E5DDD0]/60 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-3.5 max-h-[75vh] overflow-y-auto">
          {/* Quick Gig (1x every 10 real minutes) at top of Career menu */}
          <div className="bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-300 rounded-2xl p-4 flex items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-1.5">
                <Zap className="w-4 h-4 text-amber-600 shrink-0" />
                <h3 className="font-display font-bold text-sm text-[#2B2520]">
                  ⚡ Bico Rápido (Minigame — ~1 min)
                </h3>
              </div>
              <p className="text-xs text-[#5C5044] tabular-nums">
                <span className="font-semibold text-amber-800">
                  +{quickGigMinCoins}–{quickGigMaxCoins} moedas
                </span>{' '}
                · <span className="font-semibold text-emerald-700">+10 XP Profissional</span> · -10%
                Energia · Recarga 10 min
              </p>
              <p className="text-[11px] text-[#7A6D5F]">
                Organize pacotes no balcão em 15s (Livre-Arbítrio 50%)
              </p>
            </div>

            <button
              type="button"
              disabled={isAlreadyWorking || quickGigOnCooldown || quickGigLowEnergy}
              onClick={onStartQuickGig}
              className={`px-3.5 py-2.5 rounded-xl text-xs font-bold transition-colors shrink-0 tabular-nums ${
                isAlreadyWorking || quickGigOnCooldown || quickGigLowEnergy
                  ? 'bg-[#E5DDD0] text-[#7A6D5F] cursor-not-allowed'
                  : 'bg-amber-600 text-white hover:bg-amber-700 cursor-pointer shadow-xs'
              }`}
            >
              {isAlreadyWorking
                ? 'Em turno'
                : quickGigOnCooldown
                  ? `⏳ ${formatCooldownClock(quickGigCooldownMs)}`
                  : quickGigLowEnergy
                    ? 'Sem energia'
                    : '⚡ Fazer Bico'}
            </button>
          </div>

          {/* Career Level Progress Card */}
          <div className="bg-white border border-[#E5DDD0] rounded-2xl p-3.5 space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-display font-bold text-[#2B2520]">
                Nível {career.level} · {career.title}
              </span>
              <span className="px-2 py-0.5 rounded-lg bg-amber-100 text-amber-900 font-bold tabular-nums text-[11px]">
                Pagamento x{career.payMultiplier.toFixed(2).replace('.00', '')}
              </span>
            </div>
            <div className="h-2 w-full bg-[#EFE8DC] rounded-full overflow-hidden">
              <div
                className="h-full bg-amber-600 rounded-full transition-all duration-300"
                style={{ width: `${levelProgressPct}%` }}
              />
            </div>
            <p className="text-[11px] text-[#6C6054] tabular-nums">
              {career.nextXp
                ? `Experiência Profissional: ${careerXp} / ${career.nextXp} XP para promoção`
                : `Cargo Máximo atingido (${careerXp} XP)!`}
            </p>
          </div>

          <p className="text-xs text-[#4A4036] bg-[#F3ECE1] border border-[#E5DDD0] rounded-xl px-3.5 py-2.5 leading-relaxed">
            {habitText}
          </p>

          {isGrumpy && isSurvivalNeed && (
            <div className="flex items-start gap-2 text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-2.5 leading-relaxed">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
              <span>
                <strong>Trabalho por necessidade:</strong> {petName} está emburrado (Afinidade{' '}
                {Math.round(affinity)}/100), mas está com fome ({Math.round(hunger)}%) e faltam
                recursos — ele vai aceitar trabalhar resmungando para conseguir comida!
              </span>
            </div>
          )}

          {isGrumpy && !isSurvivalNeed && (
            <div className="flex items-start gap-2 text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5 leading-relaxed">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
              <span>
                <strong>{petName} está emburrado</strong> (Afinidade {Math.round(affinity)}/100) e
                vai recusar trabalhar até você reconquistar a confiança dele com comida ou atenção.
              </span>
            </div>
          )}

          {!isGrumpy && isLowNeeds && (
            <div className="flex items-start gap-2 text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-2.5 leading-relaxed">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
              <span>
                <strong>Cuidado:</strong> Fome ({Math.round(hunger)}%) ou Energia (
                {Math.round(energy)}%) está abaixo de 30%. Mandá-lo trabalhar agora reduz a Afinidade!
              </span>
            </div>
          )}

          {isAlreadyWorking ? (
            <div className="bg-white border border-emerald-200 rounded-2xl p-4 space-y-3">
              <div className="text-center space-y-1">
                <p className="font-display font-bold text-sm text-emerald-900">
                  {petName} está cumprindo turno na cidade!
                </p>
                {activeWorkLabel && (
                  <p className="text-xs font-medium text-[#5C5044]">{activeWorkLabel}</p>
                )}
                {workEndTime && (
                  <p className="text-xs text-[#5C5044] tabular-nums">
                    Retorno em: <strong>{formatShiftRemaining(workEndTime - nowMs)}</strong>
                  </p>
                )}
                <p className="text-[11px] text-[#6C6054] tabular-nums">
                  Trabalhado até agora: {formatShiftRemaining(earlyPayout.elapsedMs)} · Saída
                  antecipada (50% proporcional):{' '}
                  <strong>
                    {earlyPayout.underMinimumTime
                      ? '0 moedas (<5 min)'
                      : `+${earlyPayout.coins} moedas · +${earlyPayout.xp} XP`}
                  </strong>
                </p>
              </div>

              {!confirmAbandon ? (
                <button
                  type="button"
                  onClick={() => setConfirmAbandon(true)}
                  className="w-full py-2.5 px-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold hover:bg-rose-100 transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 tabular-nums"
                >
                  {earlyPayout.underMinimumTime
                    ? '🏠 Voltar para Casa Agora (0 moedas · <5 min)'
                    : `🏠 Voltar para Casa Agora (Receber +${earlyPayout.coins} moedas)`}
                </button>
              ) : (
                <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 space-y-2.5">
                  <p className="text-xs text-rose-900 leading-relaxed text-center">
                    {earlyPayout.underMinimumTime ? (
                      <>
                        Menos de 5 minutos trabalhados: encerrar agora traz {petName} para casa com{' '}
                        <strong>0 moedas</strong>.
                      </>
                    ) : (
                      <>
                        Encerrar o turno agora paga 50% do proporcional trabalhado:{' '}
                        <strong>
                          +{earlyPayout.coins} moedas e +{earlyPayout.xp} XP
                        </strong>
                        .
                      </>
                    )}
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmAbandon(false)}
                      className="py-2 rounded-xl bg-white border border-[#DFD5C5] text-[#4A4036] text-xs font-semibold hover:bg-[#F5EFE6] cursor-pointer"
                    >
                      Continuar Turno
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmAbandon(false);
                        onAbandonWorkEarly();
                      }}
                      className="py-2 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 cursor-pointer"
                    >
                      Confirmar Volta
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-2.5">
              {WORK_GIGS.map((gig) => {
                const scaledPay = getScaledWorkReward(gig.rewardCoins, careerXp);
                return (
                  <div
                    key={gig.id}
                    className="bg-white border border-[#E5DDD0] rounded-2xl p-4 flex items-center justify-between gap-3"
                  >
                    <div>
                      <h3 className="font-display font-bold text-sm text-[#2B2520]">
                        {gig.title}
                      </h3>
                      <div className="mt-1 flex items-center gap-2 text-xs text-[#6C6054] flex-wrap tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          Turno {gig.shiftHours}h
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                          <Coins className="w-3 h-3" />+{scaledPay} moedas
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                          <Sparkles className="w-3 h-3" />+{gig.xpReward} XP
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>-{gig.energyCost} Energia</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onSelectGig(gig)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer shrink-0 ${
                        isGrumpy && !isSurvivalNeed
                          ? 'bg-rose-100 text-rose-800 border border-rose-300 hover:bg-rose-200'
                          : 'bg-[#2B2520] text-[#FAF7F2] hover:bg-[#3E352D]'
                      }`}
                    >
                      {isGrumpy && !isSurvivalNeed ? 'Tentar Enviar' : 'Enviar'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
