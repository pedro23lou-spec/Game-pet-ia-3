import React, { useEffect, useState } from 'react';
import { Briefcase, Frame, Heart, Pencil, Star, X } from 'lucide-react';
import type {
  AccessoryStyle,
  HappinessRewardId,
  InitialTemperament,
  PetAppearance,
  PetGender,
  PetSkills,
  PetTraits,
  TraitKey,
} from '../types/game';
import {
  getEvolutionLabel,
  getGenderLabel,
  getTemperamentLabel,
} from '../services/petPersonality';
import { getCareerLevelInfo, HAPPINESS_REWARDS } from '../services/lifeSystems';
import { getSkillProgress, SKILL_META } from '../services/skillsAndCrafting';
import { ACCESSORY_LABELS } from '../world/mapData';
import { PetPortrait } from './PetPortrait';

interface PetProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  petName: string;
  onChangePetName: (newName: string) => void;
  appearance: PetAppearance;
  gender: PetGender;
  initialTemperament: InitialTemperament;
  mood: string;
  affinity: number;
  traits: PetTraits;
  skills: PetSkills;
  careerXp: number;
  workCount: number;
  happinessPoints: number;
  unlockedHappinessRewards: HappinessRewardId[];
  onRedeemHappinessReward: (id: HappinessRewardId) => void;
  equippedAccessory: AccessoryStyle;
  unlockedAccessories: AccessoryStyle[];
  onSelectAccessory: (acc: AccessoryStyle) => void;
  galleryTotalCount: number;
  hasUnreadGallery: boolean;
  onOpenGallery: () => void;
}

const TRAIT_META: Array<{ key: TraitKey; label: string }> = [
  { key: 'curioso', label: 'Curioso' },
  { key: 'nerd', label: 'Nerd' },
  { key: 'filosofo', label: 'Filósofo' },
  { key: 'artistico', label: 'Artístico' },
  { key: 'carinhoso', label: 'Carinhoso' },
  { key: 'trabalhador', label: 'Trabalhador' },
  { key: 'preguicoso', label: 'Preguiçoso' },
];

function getAffinityLabel(affinity: number): string {
  if (affinity >= 80) return 'Melhor Amigo';
  if (affinity >= 60) return 'Confiança Alta';
  if (affinity >= 40) return 'Amigável';
  return 'Emburrado';
}

export const PetProfileModal: React.FC<PetProfileModalProps> = ({
  isOpen,
  onClose,
  petName,
  onChangePetName,
  appearance,
  gender,
  initialTemperament,
  mood,
  affinity,
  traits,
  skills,
  careerXp,
  workCount,
  happinessPoints,
  unlockedHappinessRewards,
  onRedeemHappinessReward,
  equippedAccessory,
  unlockedAccessories,
  onSelectAccessory,
  galleryTotalCount,
  hasUnreadGallery,
  onOpenGallery,
}) => {
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState(petName);

  useEffect(() => {
    setDraftName(petName);
    setEditingName(false);
  }, [petName, isOpen]);

  if (!isOpen) return null;

  const affinityRounded = Math.round(affinity);
  const career = getCareerLevelInfo(careerXp);

  const commitName = () => {
    const cleaned = draftName.trim().slice(0, 24);
    if (cleaned.length > 0) {
      onChangePetName(cleaned);
    } else {
      setDraftName(petName);
    }
    setEditingName(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-[#1B1612]/65 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={`Perfil de ${petName}`}
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[88vh] bg-[#FAF7F2] border border-[#DFD5C5] rounded-3xl shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header with Portrait + Name */}
        <div className="px-5 py-4 border-b border-[#E5DDD0] bg-[#F5EFE6] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-16 h-16 rounded-2xl bg-[#EBF3E4] border border-[#DFD5C5] flex items-center justify-center shrink-0 overflow-hidden shadow-inner">
              <PetPortrait
                appearance={appearance}
                size={60}
                scale={0.95}
                isGrumpy={affinityRounded < 26}
                isHappyEyes={affinityRounded >= 75}
              />
            </div>

            <div className="min-w-0">
              {editingName ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    commitName();
                  }}
                >
                  <input
                    type="text"
                    value={draftName}
                    maxLength={24}
                    autoFocus
                    onChange={(e) => setDraftName(e.target.value)}
                    onBlur={commitName}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') {
                        setDraftName(petName);
                        setEditingName(false);
                      }
                    }}
                    className="font-display font-bold text-base sm:text-lg text-[#2B2520] bg-white border border-amber-500 rounded-lg px-2 py-0.5 w-44 focus:outline-none"
                  />
                </form>
              ) : (
                <div className="flex items-center gap-1.5 min-w-0">
                  <h2 className="font-display font-bold text-lg text-[#2B2520] truncate">
                    {petName}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setEditingName(true)}
                    title="Renomear pet"
                    className="p-1 rounded-lg text-[#7A6E61] hover:text-[#2B2520] hover:bg-[#E5DDD0]/60 cursor-pointer shrink-0"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              <p className="text-xs text-[#6C6054] truncate">
                {getGenderLabel(gender)} · {getTemperamentLabel(initialTemperament)} · Humor: {mood}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenGallery();
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer border whitespace-nowrap ${
                hasUnreadGallery
                  ? 'bg-amber-600 text-white border-amber-700 hover:bg-amber-700'
                  : 'bg-white text-[#2B2520] border-[#DFD5C5] hover:bg-[#EFE8DC]'
              }`}
            >
              <Frame className="w-3.5 h-3.5" />
              <span>Galeria ({galleryTotalCount})</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar perfil"
              className="p-2 rounded-xl text-[#6C6054] hover:text-[#2B2520] hover:bg-[#E5DDD0]/60 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Profile Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Affinity & Evolution */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-semibold gap-2">
              <span className="inline-flex items-center gap-1.5 text-[#2B2520]">
                <Heart className="w-4 h-4 text-rose-600 shrink-0" />
                {getEvolutionLabel(affinityRounded, initialTemperament, gender)} ·{' '}
                {getAffinityLabel(affinityRounded)}
              </span>
              <span className="tabular-nums font-bold text-[#2B2520]">{affinityRounded}/100</span>
            </div>
            <div className="h-2 w-full bg-[#E5DDD0] rounded-full overflow-hidden">
              <div
                className="h-full bg-rose-500 rounded-full transition-all duration-300"
                style={{ width: `${Math.max(4, Math.min(100, affinityRounded))}%` }}
              />
            </div>
          </div>

          {/* Traits */}
          <div className="pt-3 border-t border-[#E5DDD0] space-y-2">
            <h3 className="text-xs font-bold text-[#2B2520]">Personalidade &amp; Traços</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              {TRAIT_META.map((t) => (
                <div
                  key={t.key}
                  className="bg-white border border-[#E5DDD0] rounded-xl px-2.5 py-1.5 flex items-center justify-between"
                >
                  <span className="text-[#5C5044]">{t.label}</span>
                  <strong className="tabular-nums text-[#2B2520]">
                    {Math.round(traits[t.key])}
                  </strong>
                </div>
              ))}
            </div>
          </div>

          {/* 5 Skills Lv 1..5 */}
          <div className="pt-3 border-t border-[#E5DDD0] space-y-2.5">
            <h3 className="text-xs font-bold text-[#2B2520]">Habilidades do Pet (Nível 1–5)</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {SKILL_META.map((meta) => {
                const info = getSkillProgress(skills[meta.key]);
                return (
                  <div
                    key={meta.key}
                    className="bg-white border border-[#E5DDD0] rounded-xl px-3 py-2 space-y-1"
                    title={meta.description}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#2B2520] truncate">
                        {meta.emoji} {meta.label} ·{' '}
                        <span className="text-[#6C6054] font-normal">
                          Nv.{info.level} ({info.title})
                        </span>
                      </span>
                      <span className="tabular-nums text-[#5C5044] font-semibold shrink-0 ml-1">
                        {info.isMax ? 'Mestre' : `${info.currentLevelXp}/${info.requiredForNext}`}
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-[#E5DDD0] rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${meta.barColor}`}
                        style={{ width: `${info.progressPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Career & Happiness Rewards */}
          <div className="pt-3 border-t border-[#E5DDD0] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-bold text-[#2B2520]">
                <Briefcase className="w-3.5 h-3.5 text-amber-700" />
                Carreira: Nível {career.level} · {career.title}
              </span>
              <span className="tabular-nums text-[#6C6054]">
                {careerXp}
                {career.nextXp ? `/${career.nextXp} XP` : ' XP (Máx)'} · {workCount} turnos
              </span>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 font-bold text-[#2B2520]">
                  <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-400" />
                  Recompensas de Felicidade Duradoura
                </span>
                <span className="tabular-nums font-bold text-amber-800">{happinessPoints} pts</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {HAPPINESS_REWARDS.map((r) => {
                  const owned = unlockedHappinessRewards.includes(r.id);
                  const canBuy = !owned && happinessPoints >= r.cost;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      disabled={owned || !canBuy}
                      title={r.description}
                      onClick={() => onRedeemHappinessReward(r.id)}
                      className={`px-3 py-2 rounded-xl text-left border transition-colors ${
                        owned
                          ? 'bg-emerald-50 text-emerald-950 border-emerald-300 cursor-default'
                          : canBuy
                            ? 'bg-amber-600 text-white border-amber-700 hover:bg-amber-700 cursor-pointer'
                            : 'bg-white text-[#6C6054] border-[#DFD5C5] opacity-75 cursor-not-allowed'
                      }`}
                    >
                      <div className="text-xs font-bold flex items-center justify-between gap-1">
                        <span>
                          {r.emoji} {r.name}
                        </span>
                        <span className="tabular-nums text-[11px]">
                          {owned ? '✓' : `${r.cost} pts`}
                        </span>
                      </div>
                      <p
                        className={`text-[10.5px] mt-0.5 leading-snug ${
                          canBuy ? 'text-amber-100' : 'text-[#6C6054]'
                        }`}
                      >
                        {r.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Accessories Wardrobe */}
          <div className="pt-3 border-t border-[#E5DDD0] space-y-2">
            <h3 className="text-xs font-bold text-[#2B2520]">Guarda-roupa de Acessórios</h3>
            <div className="flex flex-wrap items-center gap-1.5">
              {(['none', ...unlockedAccessories.filter((a) => a !== 'none')] as AccessoryStyle[]).map(
                (acc) => {
                  const active = equippedAccessory === acc;
                  return (
                    <button
                      key={acc}
                      type="button"
                      onClick={() => onSelectAccessory(acc)}
                      className={`px-2.5 py-1 rounded-xl text-xs font-semibold transition-colors cursor-pointer border ${
                        active
                          ? 'bg-[#2B2520] text-[#FAF7F2] border-[#2B2520]'
                          : 'bg-white text-[#5C5044] border-[#DFD5C5] hover:bg-[#EFE8DC]'
                      }`}
                    >
                      {acc === 'none' ? 'Nenhum' : ACCESSORY_LABELS[acc]}
                    </button>
                  );
                }
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
