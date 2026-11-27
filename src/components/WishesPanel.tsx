import React from 'react';
import { Sparkles, Star, X } from 'lucide-react';
import type { DailyWish, HappinessRewardId } from '../types/game';
import { HAPPINESS_REWARDS } from '../services/lifeSystems';

interface WishesPanelProps {
  isOpen: boolean;
  onClose: () => void;
  wishes: DailyWish[];
  happinessPoints: number;
  unlockedRewards: HappinessRewardId[];
  onOpenRewardsShop: () => void;
}

export const WishesPanel: React.FC<WishesPanelProps> = ({
  isOpen,
  onClose,
  wishes,
  happinessPoints,
  unlockedRewards,
  onOpenRewardsShop,
}) => {
  if (!isOpen) return null;

  const nextReward = HAPPINESS_REWARDS.find((r) => !unlockedRewards.includes(r.id));
  const barGoal = nextReward ? nextReward.cost : 600;
  const barPct = Math.min(100, Math.round((happinessPoints / barGoal) * 100));
  const canRedeemAny = HAPPINESS_REWARDS.some(
    (r) => !unlockedRewards.includes(r.id) && happinessPoints >= r.cost
  );

  return (
    <div
      className="fixed bottom-[126px] sm:bottom-[92px] left-1/2 -translate-x-1/2 z-30 w-[calc(100vw-20px)] max-w-[340px] bg-[#FAF7F2]/98 backdrop-blur-md border border-[#DFD5C5] rounded-2xl shadow-2xl p-3.5 space-y-2.5"
      role="dialog"
      aria-label="Desejos do Dia e Felicidade Duradoura"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Star className="w-4 h-4 text-amber-500 fill-amber-400 shrink-0" />
          <h3 className="font-display font-bold text-xs text-[#2B2520] truncate">
            Desejos do Dia &amp; Felicidade
          </h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar desejos"
          className="p-1 rounded-lg text-[#6C6054] hover:text-[#2B2520] hover:bg-[#EFE8DC] cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Barra de Felicidade Duradoura */}
      <div className="bg-white border border-[#E5DDD0] rounded-xl p-2.5 space-y-1.5">
        <div className="flex items-center justify-between text-[11px] font-semibold">
          <span className="text-[#5C5044]">Barra de Felicidade</span>
          <span className="tabular-nums text-amber-800 font-bold">
            {happinessPoints}
            {nextReward ? ` / ${nextReward.cost} pts` : ' pts'}
          </span>
        </div>
        <div className="h-2 w-full bg-[#EFE8DC] rounded-full overflow-hidden">
          <div
            className="h-full bg-amber-500 rounded-full transition-all duration-300"
            style={{ width: `${Math.max(4, barPct)}%` }}
          />
        </div>
        <div className="flex items-center justify-between gap-2 pt-0.5">
          <span className="text-[10.5px] text-[#7A6E61] truncate">
            {nextReward
              ? `Próx: ${nextReward.emoji} ${nextReward.name}`
              : 'Todas recompensas liberadas!'}
          </span>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenRewardsShop();
            }}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10.5px] font-bold transition-colors cursor-pointer shrink-0 ${
              canRedeemAny
                ? 'bg-amber-600 text-white hover:bg-amber-700'
                : 'bg-[#EFE8DC] text-[#2B2520] hover:bg-[#E4DAC8]'
            }`}
          >
            <Sparkles className="w-3 h-3" />
            <span>Recompensas</span>
          </button>
        </div>
      </div>

      {/* Up to 3 Active Wishes */}
      <div className="space-y-1.5">
        {wishes.map((wish) => (
          <div
            key={wish.id}
            className="bg-white border border-[#E5DDD0] rounded-xl px-2.5 py-2 flex items-start justify-between gap-2"
          >
            <div className="min-w-0">
              <p className="text-[11.5px] font-bold text-[#2B2520] leading-tight">
                {wish.title}
              </p>
              <p className="text-[10.5px] text-[#6C6054] mt-0.5 leading-snug">
                {wish.description}
              </p>
            </div>
            <span className="text-[11px] font-bold text-amber-800 tabular-nums shrink-0">
              +{wish.points} pts
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};
