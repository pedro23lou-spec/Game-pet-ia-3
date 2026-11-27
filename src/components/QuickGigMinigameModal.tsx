import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Coins, PackageCheck, Sparkles, Timer, X } from 'lucide-react';
import type { PetAppearance } from '../types/game';
import { drawPetCharacter } from '../world/canvasRenderer';
import { soundFx } from '../world/soundFx';

interface QuickGigMinigameModalProps {
  isOpen: boolean;
  petName: string;
  appearance: PetAppearance;
  careerLevel: 1 | 2 | 3 | 4 | 5;
  onClose: () => void;
  onComplete: (result: { packagesSorted: number; coinsEarned: number; xpEarned: number }) => void;
}

interface ParcelNode {
  num: 1 | 2 | 3 | 4;
  x: number;
  y: number;
  color: string;
  ribbon: string;
  sorted: boolean;
  shakeTimer: number;
  popTimer: number;
}

interface StampParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  text: string;
  color: string;
  life: number;
}

const ROUND_DURATION_SEC = 15;
const CANVAS_W = 460;
const CANVAS_H = 270;
const PARCEL_R = 32;

const SLOT_COORDS: Array<{ x: number; y: number }> = [
  { x: 100, y: 105 },
  { x: 230, y: 92 },
  { x: 360, y: 108 },
  { x: 145, y: 200 },
  { x: 315, y: 198 },
];

const PARCEL_PALETTES: Array<{ color: string; ribbon: string }> = [
  { color: '#FDE68A', ribbon: '#D97706' },
  { color: '#BFDBFE', ribbon: '#2563EB' },
  { color: '#BBF7D0', ribbon: '#16A34A' },
  { color: '#FBCFE8', ribbon: '#DB2777' },
];

function createBatch(): ParcelNode[] {
  const nums: Array<1 | 2 | 3 | 4> = [1, 2, 3, 4];
  const slots = [...SLOT_COORDS].sort(() => Math.random() - 0.5).slice(0, 4);
  const shuffledNums = [...nums].sort(() => Math.random() - 0.5);
  return shuffledNums.map((num, idx) => ({
    num,
    x: slots[idx].x + (Math.random() - 0.5) * 14,
    y: slots[idx].y + (Math.random() - 0.5) * 10,
    color: PARCEL_PALETTES[num - 1].color,
    ribbon: PARCEL_PALETTES[num - 1].ribbon,
    sorted: false,
    shakeTimer: 0,
    popTimer: 0,
  }));
}

export function computeQuickGigCoins(careerLevel: 1 | 2 | 3 | 4 | 5, packagesSorted: number): number {
  const careerBase = 20 + (careerLevel - 1) * 2;
  const perfBonus = Math.min(7, Math.floor(packagesSorted / 2));
  return Math.min(35, Math.max(20, careerBase + perfBonus));
}

export const QuickGigMinigameModal: React.FC<QuickGigMinigameModalProps> = ({
  isOpen,
  petName,
  appearance,
  careerLevel,
  onClose,
  onComplete,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState<'ready' | 'playing' | 'done'>('ready');
  const [timeLeft, setTimeLeft] = useState(ROUND_DURATION_SEC);
  const [sortedCount, setSortedCount] = useState(0);
  const [batchesCount, setBatchesCount] = useState(0);
  const [nextExpected, setNextExpected] = useState<1 | 2 | 3 | 4>(1);

  const stateRef = useRef({
    phase: 'ready' as 'ready' | 'playing' | 'done',
    timeLeft: ROUND_DURATION_SEC,
    sortedCount: 0,
    batchesCount: 0,
    nextExpected: 1 as 1 | 2 | 3 | 4,
    parcels: createBatch(),
    particles: [] as StampParticle[],
  });

  useEffect(() => {
    if (!isOpen) return;
    stateRef.current = {
      phase: 'ready',
      timeLeft: ROUND_DURATION_SEC,
      sortedCount: 0,
      batchesCount: 0,
      nextExpected: 1,
      parcels: createBatch(),
      particles: [],
    };
    setPhase('ready');
    setTimeLeft(ROUND_DURATION_SEC);
    setSortedCount(0);
    setBatchesCount(0);
    setNextExpected(1);
  }, [isOpen]);

  const startRound = useCallback(() => {
    soundFx.unlock();
    soundFx.playPlace();
    stateRef.current = {
      phase: 'playing',
      timeLeft: ROUND_DURATION_SEC,
      sortedCount: 0,
      batchesCount: 0,
      nextExpected: 1,
      parcels: createBatch(),
      particles: [],
    };
    setPhase('playing');
    setTimeLeft(ROUND_DURATION_SEC);
    setSortedCount(0);
    setBatchesCount(0);
    setNextExpected(1);
  }, []);

  const handlePickNum = useCallback((pickedNum: 1 | 2 | 3 | 4) => {
    const st = stateRef.current;
    if (st.phase !== 'playing') return;
    const parcel = st.parcels.find((p) => p.num === pickedNum && !p.sorted);
    if (!parcel) return;

    if (pickedNum === st.nextExpected) {
      parcel.sorted = true;
      parcel.popTimer = 0.25;
      st.sortedCount += 1;
      setSortedCount(st.sortedCount);
      st.particles.push({
        x: parcel.x,
        y: parcel.y - 16,
        vx: 0,
        vy: -38,
        text: `✓ #${pickedNum}`,
        color: '#15803D',
        life: 0.75,
      });

      if (st.nextExpected === 4) {
        st.batchesCount += 1;
        setBatchesCount(st.batchesCount);
        st.nextExpected = 1;
        setNextExpected(1);
        soundFx.playCoin();
        st.particles.push({
          x: CANVAS_W / 2,
          y: 44,
          vx: 0,
          vy: -24,
          text: '📦 Lote despachado!',
          color: '#D97706',
          life: 0.9,
        });
        st.parcels = createBatch();
      } else {
        st.nextExpected = (st.nextExpected + 1) as 1 | 2 | 3 | 4;
        setNextExpected(st.nextExpected);
        soundFx.playPlace();
      }
    } else {
      parcel.shakeTimer = 0.28;
      soundFx.playCookMiss();
      st.particles.push({
        x: parcel.x,
        y: parcel.y - 16,
        vx: 0,
        vy: -24,
        text: `Ordem: #${st.nextExpected}!`,
        color: '#DC2626',
        life: 0.6,
      });
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (stateRef.current.phase !== 'playing') return;
      if (e.key === '1' || e.key === '2' || e.key === '3' || e.key === '4') {
        e.preventDefault();
        handlePickNum(Number(e.key) as 1 | 2 | 3 | 4);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handlePickNum, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    let rafId = 0;
    let lastTs = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      const st = stateRef.current;

      if (st.phase === 'playing') {
        st.timeLeft = Math.max(0, st.timeLeft - dt);
        setTimeLeft(st.timeLeft);
        if (st.timeLeft <= 0) {
          st.phase = 'done';
          setPhase('done');
          soundFx.playCoin();
        }
      }

      for (const p of st.parcels) {
        if (p.shakeTimer > 0) p.shakeTimer = Math.max(0, p.shakeTimer - dt);
        if (p.popTimer > 0) p.popTimer = Math.max(0, p.popTimer - dt);
      }
      st.particles = st.particles
        .map((pt) => ({
          ...pt,
          x: pt.x + pt.vx * dt,
          y: pt.y + pt.vy * dt,
          life: pt.life - dt,
        }))
        .filter((pt) => pt.life > 0);

      const canvas = canvasRef.current;
      if (canvas) {
        const dpr = window.devicePixelRatio || 1;
        if (canvas.width !== CANVAS_W * dpr || canvas.height !== CANVAS_H * dpr) {
          canvas.width = CANVAS_W * dpr;
          canvas.height = CANVAS_H * dpr;
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.save();
          ctx.scale(dpr, dpr);

          // Cozy delivery counter background
          const bg = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
          bg.addColorStop(0, '#FEF3C7');
          bg.addColorStop(1, '#F5EFE6');
          ctx.fillStyle = bg;
          ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

          // Conveyor / wooden desk stripe
          ctx.fillStyle = '#E5D3B3';
          ctx.fillRect(0, 56, CANVAS_W, 18);
          ctx.strokeStyle = '#C9B38C';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(0, 56);
          ctx.lineTo(CANVAS_W, 56);
          ctx.moveTo(0, 74);
          ctx.lineTo(CANVAS_W, 74);
          ctx.stroke();

          // Pet helper corner
          ctx.save();
          drawPetCharacter({
            ctx,
            x: 46,
            y: 234,
            appearance,
            timeSec: now / 1000,
            scale: 0.78,
            isHappyEyes: st.phase === 'done',
            isLookingAtScreen: true,
          });
          ctx.restore();

          // Top prompt banner inside canvas
          ctx.fillStyle = '#2B2520';
          ctx.font = 'bold 14px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(
            st.phase === 'ready'
              ? 'Toque ou tecle 1 → 2 → 3 → 4 em ordem!'
              : st.phase === 'done'
                ? `Expediente relâmpago concluído! (${st.sortedCount} pacotes)`
                : `Próximo pacote: #${st.nextExpected}`,
            CANVAS_W / 2,
            28
          );

          // Parcels
          for (const p of st.parcels) {
            if (p.sorted) continue;
            const shakeX = p.shakeTimer > 0 ? Math.sin(now * 0.08) * 6 : 0;
            const px = p.x + shakeX;
            const py = p.y;
            const isTarget = st.phase === 'playing' && p.num === st.nextExpected;

            ctx.save();
            // Shadow
            ctx.fillStyle = 'rgba(43, 37, 32, 0.14)';
            ctx.beginPath();
            ctx.roundRect(px - PARCEL_R + 3, py - PARCEL_R + 5, PARCEL_R * 2, PARCEL_R * 2, 14);
            ctx.fill();

            // Box
            ctx.fillStyle = p.color;
            ctx.strokeStyle = isTarget ? '#2B2520' : p.ribbon;
            ctx.lineWidth = isTarget ? 3 : 2;
            ctx.beginPath();
            ctx.roundRect(px - PARCEL_R, py - PARCEL_R, PARCEL_R * 2, PARCEL_R * 2, 14);
            ctx.fill();
            ctx.stroke();

            // Ribbon stripe
            ctx.fillStyle = p.ribbon;
            ctx.fillRect(px - 6, py - PARCEL_R + 2, 12, PARCEL_R * 2 - 4);

            // Center label badge
            ctx.fillStyle = '#FFFFFF';
            ctx.beginPath();
            ctx.arc(px, py, 16, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = p.ribbon;
            ctx.lineWidth = 2;
            ctx.stroke();

            ctx.fillStyle = '#2B2520';
            ctx.font = 'bold 18px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(String(p.num), px, py + 1);
            ctx.restore();
          }

          // Particles
          for (const pt of st.particles) {
            ctx.save();
            ctx.globalAlpha = Math.min(1, pt.life * 1.6);
            ctx.fillStyle = pt.color;
            ctx.font = 'bold 13px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(pt.text, pt.x, pt.y);
            ctx.restore();
          }

          ctx.restore();
        }
      }

      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, [appearance, isOpen]);

  if (!isOpen) return null;

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (stateRef.current.phase !== 'playing') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * CANVAS_W;
    const y = ((e.clientY - rect.top) / rect.height) * CANVAS_H;

    for (const p of stateRef.current.parcels) {
      if (p.sorted) continue;
      if (Math.abs(x - p.x) <= PARCEL_R + 6 && Math.abs(y - p.y) <= PARCEL_R + 6) {
        handlePickNum(p.num);
        break;
      }
    }
  };

  const estimatedCoins = computeQuickGigCoins(careerLevel, sortedCount);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-[#1B1612]/70 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Bico Rápido: Organizar Encomendas"
      onClick={(e) => {
        if (e.target === e.currentTarget && phase !== 'playing') onClose();
      }}
    >
      <div className="w-full max-w-lg bg-[#FAF7F2] border border-[#DFD5C5] rounded-3xl shadow-2xl overflow-hidden flex flex-col">
        <div className="px-5 py-4 border-b border-[#E5DDD0] bg-[#F5EFE6] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <PackageCheck className="w-5 h-5 text-amber-700" />
            <div>
              <h2 className="font-display font-bold text-base sm:text-lg text-[#2B2520]">
                ⚡ Bico Rápido: Organizar Encomendas
              </h2>
              <p className="text-xs text-[#6C6054]">
                Ajude {petName} a despachar pacotes em ordem (1 → 2 → 3 → 4)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar minigame"
            className="p-2 rounded-xl text-[#6C6054] hover:text-[#2B2520] hover:bg-[#E5DDD0]/60 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-3">
          <div className="grid grid-cols-3 gap-2 text-xs">
            <div className="bg-white border border-[#E5DDD0] rounded-xl px-3 py-2 flex items-center justify-between">
              <span className="inline-flex items-center gap-1 text-[#6C6054]">
                <Timer className="w-3.5 h-3.5 text-amber-700" />
                Tempo
              </span>
              <span className="font-bold text-[#2B2520] tabular-nums">
                {timeLeft.toFixed(1)}s
              </span>
            </div>
            <div className="bg-white border border-[#E5DDD0] rounded-xl px-3 py-2 flex items-center justify-between">
              <span className="text-[#6C6054]">Pacotes</span>
              <span className="font-bold text-emerald-700 tabular-nums">
                {sortedCount} ({batchesCount} lotes)
              </span>
            </div>
            <div className="bg-white border border-[#E5DDD0] rounded-xl px-3 py-2 flex items-center justify-between">
              <span className="text-[#6C6054]">Prêmio</span>
              <span className="font-bold text-amber-700 tabular-nums">
                +{estimatedCoins}🪙
              </span>
            </div>
          </div>

          <div className="h-2 w-full bg-[#EFE8DC] rounded-full overflow-hidden">
            <div
              className="h-full bg-amber-600 transition-all duration-75"
              style={{ width: `${Math.max(0, Math.min(100, (timeLeft / ROUND_DURATION_SEC) * 100))}%` }}
            />
          </div>

          <canvas
            ref={canvasRef}
            onPointerDown={handleCanvasPointerDown}
            className="w-full h-auto rounded-2xl border border-[#DFD5C5] touch-none cursor-pointer block"
          />

          {phase === 'ready' && (
            <button
              type="button"
              onClick={startRound}
              className="w-full py-3 rounded-2xl bg-[#2B2520] text-[#FAF7F2] font-display font-bold text-sm hover:bg-[#3E352D] transition-colors cursor-pointer"
            >
              ⚡ Começar Bico Rápido (15 segundos)
            </button>
          )}

          {phase === 'playing' && (
            <p className="text-center text-xs text-[#6C6054]">
              Toque nos pacotes ou pressione as teclas <strong>1</strong>, <strong>2</strong>,{' '}
              <strong>3</strong> e <strong>4</strong> na sequência correta! (Próximo:{' '}
              <strong>#{nextExpected}</strong>)
            </p>
          )}

          {phase === 'done' && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="font-display font-bold text-sm text-emerald-950">
                    Trabalho concluído na hora!
                  </p>
                  <p className="text-xs text-emerald-800">
                    {sortedCount} pacotes organizados · Carreira Nv. {careerLevel}
                  </p>
                </div>
                <div className="text-right tabular-nums text-xs font-bold space-y-0.5">
                  <div className="inline-flex items-center gap-1 text-amber-700">
                    <Coins className="w-3.5 h-3.5" />+{estimatedCoins} moedas
                  </div>
                  <div className="flex items-center justify-end gap-1 text-emerald-700">
                    <Sparkles className="w-3.5 h-3.5" />+10 XP Profissional
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  onComplete({
                    packagesSorted: sortedCount,
                    coinsEarned: estimatedCoins,
                    xpEarned: 10,
                  })
                }
                className="w-full py-2.5 rounded-xl bg-emerald-700 text-white text-xs font-bold hover:bg-emerald-800 transition-colors cursor-pointer"
              >
                Receber +{estimatedCoins} moedas e +10 XP
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
