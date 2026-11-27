import React, { useEffect, useRef, useState } from 'react';
import {
  Bath,
  BatteryCharging,
  Brain,
  Briefcase,
  CircleDot,
  Droplets,
  Gamepad2,
  Hammer,
  HeartPulse,
  Mail,
  MessageCircle,
  Move,
  Palette,
  ShoppingBag,
  Sofa,
  Sprout,
  Star,
  User,
  Utensils,
  Wrench,
  X,
} from 'lucide-react';
import type {
  FurnitureType,
  PetAppearance,
  PetState,
  PlacedFurniture,
  SeedType,
} from '../types/game';
import {
  FURNITURE_CATALOG,
  getFurnitureSellPrice,
  isBathFurniture,
  isIndoorOnlyFurniture,
  isNaturalYardDecor,
  isStoveFurniture,
  isYardOnlyFurniture,
  SEED_CATALOG,
} from '../world/mapData';
import {
  isBlockedByUtilityCut,
  isBreakableFurniture,
  TECHNICIAN_REPAIR_COST,
} from '../services/lifeSystems';
import type { ShopTab } from './ShopModal';
import { PetPortrait } from './PetPortrait';

interface InventoryBarProps {
  coins: number;
  petName: string;
  petAppearance: PetAppearance;
  petState: PetState['state'];
  petAffinity: number;
  hunger: number;
  energy: number;
  hygiene: number;
  mentalEnergy: number;
  health: number;
  inspiration: number;
  socialBattery: number;
  socialBatteryMax: number;
  chatOpen: boolean;
  wishesOpen: boolean;
  canRedeemWish: boolean;
  profileOpen: boolean;
  hasUnreadGallery: boolean;
  placingType: FurnitureType | null;
  movingFurnitureId: string | null;
  movingFurnitureType: FurnitureType | null;
  canConfirmEdit: boolean;
  activeSeedToPlant: SeedType | null;
  onConfirmPlacement: () => void;
  onCancelPlacementOrSeed: () => void;
  selectedFurniture: PlacedFurniture | null;
  onStartMoveFurniture: (id: string) => void;
  fridgeTotalCount: number;
  toolkits: number;
  utilitiesCut: boolean;
  hasUnpaidBill: boolean;
  onOpenFridge: (id: string) => void;
  onOpenCooking: (id: string) => void;
  onMaintainFurniture: (id: string) => void;
  onCallTechnician: (id: string) => void;
  onRepairWithToolkit: (id: string) => void;
  onOpenMailbox: () => void;
  onOpenDiary: (id: string) => void;
  onOpenCollabPaint: () => void;
  onSuggestPcResearch: (id: string) => void;
  onOpenPenaltyGame: () => void;
  onOpenFishingGame: (id: string) => void;
  onOpenBasketballGame: (id: string) => void;
  onOpenFlappyGame: (id: string) => void;
  onOpenSimonGame: (id: string) => void;
  onSendToBath: (id: string) => void;
  dirtyDishes: number;
  onWashHands: (id: string) => void;
  onWashDishes: (id: string) => void;
  onSellFurniture: (id: string) => void;
  onClearSelection: () => void;
  onToggleChat: () => void;
  onOpenShop: (tab?: ShopTab) => void;
  onOpenWorkGate: () => void;
  onToggleWishes: () => void;
  onOpenProfile: () => void;
  cameraFollowsPet: boolean;
  onCenterOnPet: () => void;
}

export const InventoryBar: React.FC<InventoryBarProps> = ({
  coins,
  petName,
  petAppearance,
  petState,
  petAffinity,
  hunger,
  energy,
  hygiene,
  mentalEnergy,
  health,
  inspiration,
  socialBattery,
  socialBatteryMax,
  chatOpen,
  wishesOpen,
  canRedeemWish,
  profileOpen,
  hasUnreadGallery,
  placingType,
  movingFurnitureId,
  movingFurnitureType,
  canConfirmEdit,
  activeSeedToPlant,
  onConfirmPlacement,
  onCancelPlacementOrSeed,
  selectedFurniture,
  onStartMoveFurniture,
  fridgeTotalCount,
  toolkits,
  utilitiesCut,
  hasUnpaidBill,
  onOpenFridge,
  onOpenCooking,
  onMaintainFurniture,
  onCallTechnician,
  onRepairWithToolkit,
  onOpenMailbox,
  onOpenDiary,
  onOpenCollabPaint,
  onSuggestPcResearch,
  onOpenPenaltyGame,
  onOpenFishingGame,
  onOpenBasketballGame,
  onOpenFlappyGame,
  onOpenSimonGame,
  onSendToBath,
  dirtyDishes,
  onWashHands,
  onWashDishes,
  onSellFurniture,
  onClearSelection,
  onToggleChat,
  onOpenShop,
  onOpenWorkGate,
  onToggleWishes,
  onOpenProfile,
  cameraFollowsPet,
  onCenterOnPet,
}) => {
  const [buildMenuOpen, setBuildMenuOpen] = useState(false);
  const buildWrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!buildMenuOpen) return;
    const handleOutside = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (target && buildWrapRef.current && !buildWrapRef.current.contains(target)) {
        setBuildMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', handleOutside);
    return () => document.removeEventListener('pointerdown', handleOutside);
  }, [buildMenuOpen]);

  const hungerPct = Math.round(hunger);
  const energyPct = Math.round(energy);
  const hygienePct = Math.round(hygiene);
  const mentalPct = Math.round(mentalEnergy);
  const healthPct = Math.round(health);
  const inspPct = Math.round(inspiration);

  const isBuildActive = Boolean(buildMenuOpen || placingType || movingFurnitureId || activeSeedToPlant);
  const isWorking = petState === 'WORKING';
  const isSleeping = petState === 'SLEEPING';

  return (
    <div className="pointer-events-none fixed bottom-0 inset-x-0 z-20 px-2 pb-2 sm:px-4 sm:pb-3 flex flex-col items-center gap-2">
      {/* Contextual: Seed Planting Bar */}
      {activeSeedToPlant && (
        <div className="pointer-events-auto max-w-[calc(100vw-16px)] flex items-center gap-2.5 bg-[#2B2520]/95 text-[#FAF7F2] px-3.5 py-2 rounded-xl text-xs font-medium shadow-md">
          <span className="truncate">
            Plantando <strong>{SEED_CATALOG[activeSeedToPlant].name}</strong> — clique em um
            canteiro no quintal
          </span>
          <button
            type="button"
            onClick={onCancelPlacementOrSeed}
            className="inline-flex items-center gap-1 text-amber-300 hover:text-amber-200 cursor-pointer whitespace-nowrap shrink-0"
          >
            <X className="w-3.5 h-3.5" />
            Cancelar
          </button>
        </div>
      )}

      {/* Contextual: Sims 3 Grid Edit Confirmation Bar */}
      {(placingType || movingFurnitureId) &&
        !activeSeedToPlant &&
        (() => {
          const editType = placingType ?? movingFurnitureType;
          const editName = editType ? FURNITURE_CATALOG[editType].name : 'Móvel';
          const bathOnly = editType ? isBathFurniture(editType) : false;
          const yardOnly = editType ? isYardOnlyFurniture(editType) : false;
          const indoorOnly = editType ? isIndoorOnlyFurniture(editType) : false;
          return (
            <div className="pointer-events-auto max-w-[calc(100vw-16px)] flex flex-wrap items-center justify-center gap-2 bg-[#2B2520]/95 text-[#FAF7F2] border border-white/10 px-3.5 py-2 rounded-2xl text-xs font-medium shadow-xl">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-amber-200">{editName}</span>
                <span aria-hidden="true" className="text-white/30">
                  ·
                </span>
                <span className="text-white/85">
                  {bathOnly
                    ? 'Toque ou arraste na grade do Banheiro'
                    : yardOnly
                      ? 'Toque ou arraste na grade do Quintal'
                      : indoorOnly
                        ? 'Toque ou arraste na grade dentro de Casa'
                        : 'Toque ou arraste nos quadradinhos da grade'}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onConfirmPlacement}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    canConfirmEdit
                      ? 'bg-emerald-600 text-white hover:bg-emerald-500 shadow-xs'
                      : 'bg-rose-900/70 text-rose-200 border border-rose-500/40 hover:bg-rose-900'
                  }`}
                >
                  ✅ Confirmar Posição
                </button>
                <button
                  type="button"
                  onClick={onCancelPlacementOrSeed}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white/10 text-white hover:bg-white/20 font-semibold transition-colors cursor-pointer whitespace-nowrap"
                >
                  ❌ Cancelar
                </button>
              </div>
            </div>
          );
        })()}

      {/* Contextual: Selected Furniture Quick Actions */}
      {!placingType &&
        !movingFurnitureId &&
        !activeSeedToPlant &&
        selectedFurniture &&
        (() => {
          const sellValue = getFurnitureSellPrice(selectedFurniture.type);
          const isBroken = Boolean(selectedFurniture.isBroken);
          const powerCutBlocked =
            utilitiesCut && isBlockedByUtilityCut(selectedFurniture.type);

          return (
            <div className="pointer-events-auto max-w-[calc(100vw-16px)] flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 bg-[#FAF7F2]/96 backdrop-blur-md border border-[#DFD5C5] text-[#2B2520] px-3 py-2 rounded-2xl text-xs font-medium shadow-lg">
              <span className="font-semibold">
                {FURNITURE_CATALOG[selectedFurniture.type].name}
              </span>

              {isBroken && (
                <>
                  <span className="px-2 py-0.5 rounded-lg bg-rose-100 text-rose-800 font-bold text-[11px]">
                    Quebrado!
                  </span>
                  <button
                    type="button"
                    disabled={coins < TECHNICIAN_REPAIR_COST}
                    onClick={() => onCallTechnician(selectedFurniture.id)}
                    className="px-2.5 py-1 rounded-lg bg-rose-700 text-white hover:bg-rose-800 disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap font-semibold tabular-nums"
                  >
                    🔧 Técnico ({TECHNICIAN_REPAIR_COST}🪙)
                  </button>
                  <button
                    type="button"
                    disabled={toolkits <= 0}
                    onClick={() => onRepairWithToolkit(selectedFurniture.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#2B2520] text-white hover:bg-[#3E352D] disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap font-semibold tabular-nums"
                  >
                    <Wrench className="w-3.5 h-3.5" />
                    Kit Ferramentas (x{toolkits})
                  </button>
                </>
              )}

              {selectedFurniture.type === 'fridge' && !isBroken && (
                <>
                  <span aria-hidden="true" className="text-[#9E9080]">
                    ·
                  </span>
                  <span className="tabular-nums text-[#5C5044]">
                    Estoque: {fridgeTotalCount} porções
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenFridge(selectedFurniture.id)}
                    className="px-2.5 py-1 rounded-lg bg-amber-600 text-white hover:bg-amber-700 transition-colors cursor-pointer whitespace-nowrap font-semibold"
                  >
                    🧊 Abrir Geladeira
                  </button>
                </>
              )}

              {selectedFurniture.type === 'diary' && (
                <button
                  type="button"
                  onClick={() => onOpenDiary(selectedFurniture.id)}
                  className="px-2.5 py-1 rounded-lg bg-[#7C2D49] text-white hover:bg-[#64223A] transition-colors cursor-pointer whitespace-nowrap"
                >
                  Abrir Diário
                </button>
              )}

              {selectedFurniture.type === 'easel' && (
                <button
                  type="button"
                  onClick={onOpenCollabPaint}
                  className="px-2.5 py-1 rounded-lg bg-amber-600 text-white hover:bg-amber-700 transition-colors cursor-pointer whitespace-nowrap font-semibold"
                >
                  🎨 Desenhar Juntos (1 ⚡)
                </button>
              )}

              {selectedFurniture.type === 'computer' && !isBroken && (
                <button
                  type="button"
                  disabled={powerCutBlocked}
                  onClick={() => onSuggestPcResearch(selectedFurniture.id)}
                  className="px-2.5 py-1 rounded-lg bg-sky-700 text-white hover:bg-sky-800 disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap font-semibold"
                >
                  {powerCutBlocked
                    ? '🔌 Sem Luz/Água'
                    : '💻 Sugerir pesquisar no PC (1 ⚡)'}
                </button>
              )}

              {selectedFurniture.type === 'ball' && (
                <button
                  type="button"
                  onClick={onOpenPenaltyGame}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-lime-700 text-white hover:bg-lime-800 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <CircleDot className="w-3.5 h-3.5" />
                  Jogar Pênaltis Juntos
                </button>
              )}

              {selectedFurniture.type === 'fishing_rod' && (
                <button
                  type="button"
                  onClick={() => onOpenFishingGame(selectedFurniture.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-700 text-white hover:bg-sky-800 transition-colors cursor-pointer whitespace-nowrap font-semibold"
                >
                  <span aria-hidden="true">🎣</span>
                  Pescar no Lago
                </button>
              )}

              {selectedFurniture.type === 'basketball_hoop' && (
                <button
                  type="button"
                  onClick={() => onOpenBasketballGame(selectedFurniture.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-orange-600 text-white hover:bg-orange-700 transition-colors cursor-pointer whitespace-nowrap font-semibold"
                >
                  <span aria-hidden="true">🏀</span>
                  Jogar Basquete
                </button>
              )}

              {selectedFurniture.type === 'arcade_cabinet' && !isBroken && (
                <button
                  type="button"
                  disabled={powerCutBlocked}
                  onClick={() => onOpenFlappyGame(selectedFurniture.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-700 text-white hover:bg-indigo-800 disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap font-semibold"
                >
                  <span aria-hidden="true">{powerCutBlocked ? '🔌' : '🕹️'}</span>
                  {powerCutBlocked ? 'Sem Luz/Água' : 'Jogar Flappy Pet'}
                </button>
              )}

              {selectedFurniture.type === 'acoustic_guitar' && (
                <button
                  type="button"
                  onClick={() => onOpenSimonGame(selectedFurniture.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-700 text-white hover:bg-amber-800 transition-colors cursor-pointer whitespace-nowrap font-semibold"
                >
                  <span aria-hidden="true">🎸</span>
                  Memória Musical
                </button>
              )}

              {isBathFurniture(selectedFurniture.type) && !isBroken && (
                <button
                  type="button"
                  disabled={powerCutBlocked}
                  onClick={() => onSendToBath(selectedFurniture.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-600 text-white hover:bg-sky-700 disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap font-semibold"
                >
                  <span aria-hidden="true">{powerCutBlocked ? '🔌' : '🛁'}</span>
                  {powerCutBlocked ? 'Sem Luz/Água' : 'Tomar Banho'}
                </button>
              )}

              {isStoveFurniture(selectedFurniture.type) && !isBroken && (
                <button
                  type="button"
                  disabled={powerCutBlocked}
                  onClick={() => onOpenCooking(selectedFurniture.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-orange-600 text-white hover:bg-orange-700 disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap font-semibold"
                >
                  <span aria-hidden="true">{powerCutBlocked ? '🔌' : '🍳'}</span>
                  {powerCutBlocked ? 'Sem Luz/Água' : 'Cozinhar Receita'}
                </button>
              )}

              {selectedFurniture.type === 'kitchen_sink' && !isBroken && (
                <>
                  <button
                    type="button"
                    onClick={() => onWashHands(selectedFurniture.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-600 text-white hover:bg-sky-700 transition-colors cursor-pointer whitespace-nowrap font-semibold"
                  >
                    <span aria-hidden="true">🧼</span>
                    Lavar as Mãos
                  </button>
                  {dirtyDishes > 0 && (
                    <button
                      type="button"
                      onClick={() => onWashDishes(selectedFurniture.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-600 text-white hover:bg-amber-700 transition-colors cursor-pointer whitespace-nowrap font-semibold tabular-nums"
                    >
                      <span aria-hidden="true">🍽️</span>
                      Lavar a Louça ({dirtyDishes})
                    </button>
                  )}
                </>
              )}

              {!isBroken && isBreakableFurniture(selectedFurniture.type) && (
                <button
                  type="button"
                  onClick={() => onMaintainFurniture(selectedFurniture.id)}
                  title="Ajusta o aparelho, reduz desgaste e dá +10 XP Mecânica (-8% Energia)"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-700 text-white hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap font-semibold"
                >
                  <Wrench className="w-3.5 h-3.5" />
                  <span>Calibrar (+10 XP)</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => onStartMoveFurniture(selectedFurniture.id)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EFE8DC] text-[#2B2520] hover:bg-[#E2D8C8] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Move className="w-3.5 h-3.5" />
                Reposicionar
              </button>

              {isNaturalYardDecor(selectedFurniture.type) ? (
                <button
                  type="button"
                  onClick={() => onSellFurniture(selectedFurniture.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-stone-100 text-stone-800 border border-stone-300 hover:bg-stone-200 transition-colors cursor-pointer whitespace-nowrap font-semibold"
                >
                  <span aria-hidden="true">🧹</span>
                  <span>Remover / Limpar</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onSellFurniture(selectedFurniture.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 text-amber-900 border border-amber-200 hover:bg-amber-100 transition-colors cursor-pointer whitespace-nowrap font-semibold tabular-nums"
                >
                  <span aria-hidden="true">💰</span>
                  <span>Vender (+{sellValue})</span>
                </button>
              )}

              <button
                type="button"
                onClick={onClearSelection}
                aria-label="Fechar seleção"
                className="p-1 text-[#7A6E61] hover:text-[#2B2520] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })()}

      {/* Contextual: Build Mode Popover (opened from 🏗️ Construir) */}
      {buildMenuOpen && (
        <div
          ref={buildWrapRef}
          role="dialog"
          aria-label="Modo Construir"
          className="pointer-events-auto max-w-[calc(100vw-16px)] bg-[#FAF7F2]/98 backdrop-blur-md border border-[#DFD5C5] rounded-2xl shadow-2xl p-2.5 space-y-2"
        >
          <div className="flex items-center justify-between gap-4 px-1">
            <span className="text-xs font-bold text-[#2B2520]">Modo Construir &amp; Mobiliar</span>
            <button
              type="button"
              onClick={() => setBuildMenuOpen(false)}
              aria-label="Fechar construir"
              className="p-0.5 rounded-lg text-[#7A6E61] hover:text-[#2B2520] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            <button
              type="button"
              onClick={() => {
                setBuildMenuOpen(false);
                onOpenShop('furniture');
              }}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#F3ECE1] hover:bg-[#E7DEC9] text-[#2B2520] text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <Sofa className="w-3.5 h-3.5 text-amber-700 shrink-0" />
              <span>Casa &amp; Móveis</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setBuildMenuOpen(false);
                onOpenShop('bathroom');
              }}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#F3ECE1] hover:bg-[#E7DEC9] text-[#2B2520] text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <Bath className="w-3.5 h-3.5 text-sky-700 shrink-0" />
              <span>Banheiro</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setBuildMenuOpen(false);
                onOpenShop('garden');
              }}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#F3ECE1] hover:bg-[#E7DEC9] text-[#2B2520] text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <Sprout className="w-3.5 h-3.5 text-lime-700 shrink-0" />
              <span>Horta &amp; Jardim</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setBuildMenuOpen(false);
                onOpenShop('minigames');
              }}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#F3ECE1] hover:bg-[#E7DEC9] text-[#2B2520] text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <Gamepad2 className="w-3.5 h-3.5 text-indigo-700 shrink-0" />
              <span>Lazer &amp; Jogos</span>
            </button>
          </div>
          <p className="text-[10.5px] text-[#6C6054] px-1">
            Dica: clique em qualquer móvel no mapa para reposicionar na grade ou vender.
          </p>
        </div>
      )}

      {/* Unified The Sims Bottom Panel: [3 Needs] [Front Portrait] [3 Needs] | [7 Icon+Label Actions] */}
      <nav
        aria-label="Painel principal do pet"
        className="pointer-events-auto w-full max-w-[820px] bg-[#FAF7F2]/95 backdrop-blur-md border border-[#DFD5C5] shadow-[0_10px_32px_rgba(32,24,16,0.20)] rounded-2xl px-2.5 py-2 sm:px-3.5 sm:py-2 flex flex-col lg:flex-row items-center justify-between gap-2 lg:gap-3"
      >
        {/* Left/Center Sims Cluster: 3 Needs + Front Portrait + 3 Needs */}
        <div className="w-full lg:w-auto flex items-center justify-between lg:justify-center gap-2 sm:gap-2.5 shrink-0">
          {/* Left 3 Needs */}
          <div className="flex-1 lg:w-[116px] flex flex-col gap-1 min-w-0">
            <CompactNeedBar
              label="Fome"
              value={hungerPct}
              Icon={Utensils}
              barColor={hungerPct < 35 ? 'bg-rose-500' : 'bg-emerald-600'}
              isWarning={hungerPct < 35}
            />
            <CompactNeedBar
              label="Energia"
              value={energyPct}
              Icon={BatteryCharging}
              barColor={energyPct < 30 ? 'bg-amber-500' : 'bg-sky-600'}
              isWarning={energyPct < 30}
            />
            <CompactNeedBar
              label="Higiene"
              value={hygienePct}
              Icon={Droplets}
              barColor={hygienePct < 25 ? 'bg-rose-500' : 'bg-cyan-600'}
              isWarning={hygienePct < 25}
            />
          </div>

          {/* Central Front-Facing Pet Portrait (Click -> Focus Camera on Pet) */}
          <button
            type="button"
            onClick={onCenterOnPet}
            title={`Focar câmera em ${petName}`}
            aria-label={`Retrato de ${petName}. Clique para focar a câmera no pet`}
            className={`group relative flex flex-col items-center justify-center w-[58px] h-[58px] sm:w-[64px] sm:h-[64px] rounded-2xl border transition-all cursor-pointer shrink-0 overflow-hidden active:scale-95 ${
              !cameraFollowsPet
                ? 'bg-amber-50 border-amber-500 ring-2 ring-amber-400/50 shadow-sm'
                : 'bg-[#EBF3E4] border-[#C9D6BE] hover:border-emerald-600 shadow-inner'
            }`}
          >
            <PetPortrait
              appearance={petAppearance}
              size={56}
              scale={0.86}
              isSleeping={isSleeping}
              isGrumpy={petAffinity < 26}
              isHappyEyes={petAffinity >= 75}
            />
            <span className="absolute inset-x-0 bottom-0 bg-[#2B2520]/80 text-[#FAF7F2] text-[9px] font-semibold px-1 py-0.5 truncate text-center leading-none">
              {isWorking ? '💼 Fora' : isSleeping ? '💤 Zzz' : petName}
            </span>
          </button>

          {/* Right 3 Needs */}
          <div className="flex-1 lg:w-[116px] flex flex-col gap-1 min-w-0">
            <CompactNeedBar
              label="Mental"
              value={mentalPct}
              Icon={Brain}
              barColor={mentalPct <= 15 ? 'bg-rose-500' : 'bg-teal-600'}
              isWarning={mentalPct <= 15}
            />
            <CompactNeedBar
              label="Saúde"
              value={healthPct}
              Icon={HeartPulse}
              barColor={healthPct < 40 ? 'bg-rose-500' : 'bg-lime-600'}
              isWarning={healthPct < 40}
            />
            <CompactNeedBar
              label="Inspiração"
              value={inspPct}
              Icon={Palette}
              barColor="bg-amber-600"
              isWarning={false}
            />
          </div>
        </div>

        {/* Hairline Divider on Desktop */}
        <div
          className="hidden lg:block w-px h-12 bg-[#DFD5C5] shrink-0"
          aria-hidden="true"
        />

        {/* Right: 7 Action Buttons with Icon + Tiny Label Underneath */}
        <div className="w-full lg:w-auto grid grid-cols-7 gap-1 sm:gap-1.5 shrink-0">
          <DockActionButton
            label="Conversar"
            Icon={MessageCircle}
            onClick={onToggleChat}
            active={chatOpen}
            badgeText={`⚡${socialBattery}`}
            badgeTone={socialBattery <= 0 ? 'danger' : 'dark'}
            title={`Conversar com ${petName} (Bateria Social: ${socialBattery}/${socialBatteryMax})`}
          />

          <DockActionButton
            label="Loja"
            Icon={ShoppingBag}
            onClick={() => onOpenShop('food')}
            tone="amber"
            title="Abrir Loja (Alimentos, Receitas, Móveis e Acessórios)"
          />

          <DockActionButton
            label="Trabalho"
            Icon={Briefcase}
            onClick={onOpenWorkGate}
            active={isWorking}
            badgeText={isWorking ? 'Ativo' : undefined}
            badgeTone="amber"
            title="Carreira, Bico Rápido e Turnos"
          />

          <DockActionButton
            label="Desejos"
            Icon={Star}
            onClick={onToggleWishes}
            active={wishesOpen}
            alertDot={canRedeemWish}
            title="Desejos do Dia & Barra de Felicidade"
          />

          <DockActionButton
            label="Perfil"
            Icon={User}
            onClick={onOpenProfile}
            active={profileOpen}
            alertDot={hasUnreadGallery}
            title="Perfil, Habilidades, Traços e Galeria"
          />

          <DockActionButton
            label="Construir"
            Icon={Hammer}
            onClick={() => setBuildMenuOpen((prev) => !prev)}
            active={isBuildActive}
            title="Mobiliar casa, banheiro, horta e lazer"
          />

          <DockActionButton
            label="Correio"
            Icon={Mail}
            onClick={onOpenMailbox}
            danger={utilitiesCut}
            alertHighlight={!utilitiesCut && hasUnpaidBill}
            badgeText={utilitiesCut ? 'Cortado' : hasUnpaidBill ? 'Conta' : undefined}
            badgeTone={utilitiesCut ? 'danger' : 'amber'}
            title="Correio & Contas de Luz/Água"
          />
        </div>
      </nav>
    </div>
  );
};

interface CompactNeedBarProps {
  label: string;
  value: number;
  Icon: React.FC<{ className?: string }>;
  barColor: string;
  isWarning: boolean;
}

const CompactNeedBar: React.FC<CompactNeedBarProps> = ({
  label,
  value,
  Icon,
  barColor,
  isWarning,
}) => {
  return (
    <div className="flex flex-col gap-0.5 min-w-0" title={`${label}: ${value}%`}>
      <div className="flex items-center justify-between gap-1 text-[9.5px] leading-none font-semibold">
        <span
          className={`inline-flex items-center gap-0.5 truncate ${
            isWarning ? 'text-rose-700' : 'text-[#5C5044]'
          }`}
        >
          <Icon className="w-2.5 h-2.5 shrink-0" />
          <span className="truncate">{label}</span>
        </span>
        <span
          className={`tabular-nums shrink-0 ${
            isWarning ? 'text-rose-700 font-bold' : 'text-[#2B2520]'
          }`}
        >
          {value}%
        </span>
      </div>
      <div className="h-1.5 w-full bg-[#E5DDD0] rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-300 ${barColor}`}
          style={{ width: `${Math.max(4, Math.min(100, value))}%` }}
        />
      </div>
    </div>
  );
};

interface DockActionButtonProps {
  label: string;
  Icon: React.FC<{ className?: string }>;
  onClick: () => void;
  title?: string;
  active?: boolean;
  tone?: 'default' | 'amber';
  danger?: boolean;
  alertHighlight?: boolean;
  alertDot?: boolean;
  badgeText?: string;
  badgeTone?: 'dark' | 'amber' | 'danger';
}

const DockActionButton: React.FC<DockActionButtonProps> = ({
  label,
  Icon,
  onClick,
  title,
  active = false,
  tone = 'default',
  danger = false,
  alertHighlight = false,
  alertDot = false,
  badgeText,
  badgeTone = 'dark',
}) => {
  let colorClasses =
    'bg-[#F3ECE1] text-[#2B2520] border-[#E4DAC8] hover:bg-[#E7DEC9]';

  if (danger) {
    colorClasses = 'bg-rose-600 text-white border-rose-700 hover:bg-rose-700';
  } else if (active) {
    colorClasses = 'bg-[#2B2520] text-[#FAF7F2] border-[#2B2520] shadow-xs';
  } else if (tone === 'amber') {
    colorClasses = 'bg-amber-600 text-white border-amber-700 hover:bg-amber-700 shadow-xs';
  } else if (alertHighlight) {
    colorClasses = 'bg-amber-100 text-amber-950 border-amber-400 hover:bg-amber-200';
  }

  return (
    <button
      type="button"
      onClick={onClick}
      title={title ?? label}
      className={`relative flex flex-col items-center justify-center gap-0.5 px-1 sm:px-2 py-1.5 min-h-[46px] rounded-xl border transition-all cursor-pointer active:scale-95 ${colorClasses}`}
    >
      <Icon className="w-4 h-4 shrink-0" />
      <span className="text-[9px] sm:text-[9.5px] font-semibold leading-none truncate max-w-full">
        {label}
      </span>

      {badgeText && (
        <span
          className={`absolute -top-1.5 right-0.5 px-1 py-px rounded text-[8.5px] font-bold leading-tight tabular-nums border ${
            badgeTone === 'danger'
              ? 'bg-rose-600 text-white border-rose-700'
              : badgeTone === 'amber'
                ? 'bg-amber-500 text-white border-amber-600'
                : 'bg-[#2B2520] text-amber-200 border-[#4A4037]'
          }`}
        >
          {badgeText}
        </span>
      )}

      {alertDot && !badgeText && (
        <span
          className="absolute top-1 right-1 w-2 h-2 rounded-full bg-amber-500 border border-white"
          aria-hidden="true"
        />
      )}
    </button>
  );
};
