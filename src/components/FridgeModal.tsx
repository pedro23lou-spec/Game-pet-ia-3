import React from 'react';
import { Clock, Refrigerator, ShoppingBag, Sparkles, Wrench, X } from 'lucide-react';
import type {
  FoodItemId,
  FridgeInventory,
  PantryInventory,
  PlacedFurniture,
} from '../types/game';
import {
  FOOD_ITEMS,
  getCurrentMealPeriod,
  getMealPeriodLabel,
  getTotalFridgeItems,
  TECHNICIAN_REPAIR_COST,
} from '../services/lifeSystems';

interface FridgeModalProps {
  isOpen: boolean;
  fridge: PlacedFurniture | null;
  inventory: FridgeInventory;
  pantry: PantryInventory;
  coins: number;
  toolkits: number;
  petName: string;
  hunger: number;
  onClose: () => void;
  onServeFood: (foodId: FoodItemId, fridgeId: string) => void;
  onOpenFoodShop: () => void;
  onCallTechnician: (furnitureId: string) => void;
  onRepairWithToolkit: (furnitureId: string) => void;
}

export const FridgeModal: React.FC<FridgeModalProps> = ({
  isOpen,
  fridge,
  inventory,
  pantry,
  coins,
  toolkits,
  petName,
  hunger,
  onClose,
  onServeFood,
  onOpenFoodShop,
  onCallTechnician,
  onRepairWithToolkit,
}) => {
  if (!isOpen || !fridge) return null;

  const now = new Date();
  const currentHour = now.getHours().toString().padStart(2, '0');
  const currentPeriod = getCurrentMealPeriod(now);
  const periodLabel = getMealPeriodLabel(currentPeriod);
  const totalItems = getTotalFridgeItems(inventory);

  const visibleFoods = FOOD_ITEMS.filter(
    (item) => !item.isFishingDrop || (inventory[item.id] || 0) > 0
  );

  const sortedFoods = [...visibleFoods].sort((a, b) => {
    const aFish = a.isFishingDrop ? 0 : 1;
    const bFish = b.isFishingDrop ? 0 : 1;
    if (aFish !== bFish && (inventory[a.id] || 0) > 0 && (inventory[b.id] || 0) > 0) {
      return aFish - bFish;
    }
    const aRec = !a.isFishingDrop && a.period === currentPeriod ? 0 : 1;
    const bRec = !b.isFishingDrop && b.period === currentPeriod ? 0 : 1;
    if (aRec !== bRec) return aRec - bRec;
    return (inventory[b.id] || 0) - (inventory[a.id] || 0);
  });

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-6 bg-[#1B1612]/65 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Estoque da Geladeira"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl max-h-[88vh] bg-[#FAF7F2] border border-[#DFD5C5] rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E5DDD0] bg-[#F5EFE6] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0">
              <Refrigerator className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display font-bold text-lg text-[#2B2520] truncate">
                Geladeira da Casa
              </h2>
              <p className="text-xs text-[#6C6054] flex items-center gap-1.5 flex-wrap">
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  {currentHour}h · {periodLabel}
                </span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums font-semibold text-[#2B2520]">
                  {totalItems} porções no estoque
                </span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar geladeira"
            className="p-2 rounded-xl text-[#6C6054] hover:text-[#2B2520] hover:bg-[#E5DDD0]/60 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {fridge.isBroken && (
            <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="font-display font-bold text-sm text-rose-900">
                  ⚡ A geladeira quebrou e está soltando faíscas!
                </p>
                <p className="text-xs text-rose-800 mt-0.5">
                  Conserte para voltar a servir as refeições de {petName}.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                <button
                  type="button"
                  disabled={coins < TECHNICIAN_REPAIR_COST}
                  onClick={() => onCallTechnician(fridge.id)}
                  className="px-3 py-1.5 rounded-xl bg-rose-700 text-white text-xs font-semibold hover:bg-rose-800 disabled:opacity-45 cursor-pointer"
                >
                  Técnico ({TECHNICIAN_REPAIR_COST}🪙)
                </button>
                <button
                  type="button"
                  disabled={toolkits <= 0}
                  onClick={() => onRepairWithToolkit(fridge.id)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#2B2520] text-white text-xs font-semibold hover:bg-[#3E352D] disabled:opacity-45 cursor-pointer"
                >
                  <Wrench className="w-3.5 h-3.5" />
                  Kit ({toolkits})
                </button>
              </div>
            </div>
          )}

          <div className="bg-[#F3ECE1] border border-[#E5DDD0] rounded-xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#4A4036]">
            <span>
              Fome atual de <strong>{petName}</strong>:{' '}
              <strong className="tabular-nums">{Math.round(hunger)}%</strong>{' '}
              {hunger >= 75
                ? '(acima de 75%: pode recusar pelo Livre-Arbítrio!)'
                : '(aceita comer sempre · +1 louça suja na Pia)'}
            </span>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenFoodShop();
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-600 text-white font-semibold hover:bg-amber-700 cursor-pointer"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              Comprar Comidas
            </button>
          </div>

          <div className="bg-[#FAF5EB] border border-[#E5DDD0] rounded-xl px-3.5 py-2 text-[11px] text-[#5C5044] flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <span className="font-bold text-[#2B2520]">Ingredientes p/ Fogão:</span>
            <span>🥖 Ovos & Pão: <strong>x{pantry.eggs_bread}</strong></span>
            <span>·</span>
            <span>🥕 Legumes Horta: <strong>x{pantry.garden_veggie}</strong></span>
            <span>·</span>
            <span>🍜 Macarrão: <strong>x{pantry.seasoning_noodles}</strong></span>
            <span>·</span>
            <span>🧂 Kit Gourmet: <strong>x{pantry.gourmet_kit}</strong></span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {sortedFoods.map((item) => {
              const count = inventory[item.id] || 0;
              const isRec = !item.isFishingDrop && item.period === currentPeriod;
              const disabled = Boolean(fridge.isBroken) || count <= 0;
              return (
                <div
                  key={item.id}
                  className={`rounded-2xl p-3.5 border flex flex-col justify-between gap-2.5 ${
                    item.isFishingDrop
                      ? 'bg-sky-50/70 border-sky-300'
                      : isRec
                        ? 'bg-amber-50/60 border-amber-300'
                        : 'bg-white border-[#E5DDD0]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span className="text-2xl leading-none shrink-0" aria-hidden="true">
                        {item.emoji}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h3 className="font-display font-bold text-sm text-[#2B2520]">
                            {item.name}
                          </h3>
                          {item.isFishingDrop && (
                            <span className="px-1.5 py-0.5 rounded-md bg-sky-600 text-white text-[10px] font-bold">
                              Peixe do Lago
                            </span>
                          )}
                          {isRec && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-amber-500 text-white text-[10px] font-bold">
                              <Sparkles className="w-2.5 h-2.5" />
                              Horário Ideal
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[#6C6054] mt-0.5 leading-snug">
                          +{item.baseHunger} Fome · {item.bonusLabel}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-lg text-[11px] font-bold tabular-nums shrink-0 ${
                        count > 0
                          ? 'bg-emerald-100 text-emerald-900'
                          : 'bg-stone-100 text-stone-500'
                      }`}
                    >
                      x{count}
                    </span>
                  </div>

                  <div className="flex items-center justify-end pt-2 border-t border-[#E5DDD0]/70">
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => onServeFood(item.id, fridge.id)}
                      className="px-3.5 py-1.5 rounded-xl bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700 disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer"
                    >
                      {count <= 0 ? 'Sem estoque' : 'Servir ao Pet'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
