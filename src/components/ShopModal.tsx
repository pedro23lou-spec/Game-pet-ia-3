import React, { useEffect, useState } from 'react';
import {
  Armchair,
  Bath,
  Bed,
  BedDouble,
  BookLock,
  BookOpen,
  Brush,
  CheckCircle2,
  CircleDot,
  Coffee,
  Coins,
  Cookie,
  Droplets,
  Fish,
  Flame,
  Flower2,
  Gamepad2,
  Glasses,
  HardHat,
  Headphones,
  LampDesk,
  Layers,
  Leaf,
  Monitor,
  Mountain,
  Music,
  Refrigerator,
  ShowerHead,
  Sparkles,
  Sprout,
  Square,
  Star,
  Trees,
  Trophy,
  Waves,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import type {
  AccessoryStyle,
  FoodItemId,
  FridgeInventory,
  FurnitureType,
  HappinessRewardId,
  IngredientId,
  PantryInventory,
  RecipeId,
  SeedType,
} from '../types/game';
import {
  ACCESSORY_SHOP_ITEMS,
  FURNITURE_CATALOG,
  getFurnitureSellPrice,
  SEED_CATALOG,
} from '../world/mapData';
import {
  FOOD_ITEMS,
  getCurrentMealPeriod,
  getMealPeriodLabel,
  HAPPINESS_REWARDS,
  TOOLKIT_SHOP_PRICE,
} from '../services/lifeSystems';
import {
  INGREDIENT_ITEMS,
  RECIPE_ITEMS,
} from '../services/skillsAndCrafting';

export type ShopTab =
  | 'food'
  | 'recipes'
  | 'minigames'
  | 'furniture'
  | 'bathroom'
  | 'garden'
  | 'accessories'
  | 'special'
  | 'happiness';

interface ShopModalProps {
  isOpen: boolean;
  initialTab?: ShopTab;
  onClose: () => void;
  coins: number;
  hasFridge: boolean;
  fridgeInventory: FridgeInventory;
  toolkits: number;
  pantry: PantryInventory;
  knownRecipes: RecipeId[];
  cookingLevel: 1 | 2 | 3 | 4 | 5;
  happinessPoints: number;
  unlockedHappinessRewards: HappinessRewardId[];
  unlockedAccessories: AccessoryStyle[];
  equippedAccessory: AccessoryStyle;
  socialBattery: number;
  socialBatteryMax: number;
  espressoCooldownEndTime: number;
  onBuyFurniture: (type: FurnitureType) => void;
  onBuyFoodItem: (foodId: FoodItemId) => void;
  onBuyIngredient: (ingredientId: IngredientId) => void;
  onBuyRecipeBook: (recipeId: RecipeId) => void;
  onBuyTreat: () => void;
  onBuySeed: (seed: SeedType) => void;
  onBuyAccessory: (acc: Exclude<AccessoryStyle, 'none'>) => void;
  onEquipAccessory: (acc: AccessoryStyle) => void;
  onBuyEspresso: () => void;
  onBuyToolkit: () => void;
  onRedeemHappinessReward: (id: HappinessRewardId) => void;
}

const MINIGAMES_FOR_SALE: Array<{
  type: FurnitureType;
  Icon: React.FC<{ className?: string }>;
}> = [
  { type: 'ball', Icon: CircleDot },
  { type: 'fishing_rod', Icon: Fish },
  { type: 'basketball_hoop', Icon: Trophy },
  { type: 'arcade_cabinet', Icon: Gamepad2 },
  { type: 'acoustic_guitar', Icon: Music },
];

const HOUSE_FURNITURE_FOR_SALE: Array<{
  type: FurnitureType;
  Icon: React.FC<{ className?: string }>;
}> = [
  { type: 'mat', Icon: Bed },
  { type: 'fridge', Icon: Refrigerator },
  { type: 'kitchen_sink', Icon: Droplets },
  { type: 'kitchen_counter', Icon: Square },
  { type: 'kitchen_stove', Icon: Flame },
  { type: 'kitchen_stove_inox', Icon: Flame },
  { type: 'computer', Icon: Monitor },
  { type: 'diary', Icon: BookLock },
  { type: 'sofa', Icon: Armchair },
  { type: 'table', Icon: Coffee },
  { type: 'rug_living', Icon: Layers },
  { type: 'bookshelf', Icon: BookOpen },
  { type: 'bed', Icon: BedDouble },
  { type: 'bed_comfy', Icon: BedDouble },
  { type: 'nightstand_lamp', Icon: LampDesk },
  { type: 'easel', Icon: Brush },
];

const BATHROOM_FURNITURE_FOR_SALE: Array<{
  type: FurnitureType;
  Icon: React.FC<{ className?: string }>;
}> = [
  { type: 'shower_basic', Icon: Droplets },
  { type: 'shower_electric', Icon: ShowerHead },
  { type: 'bathtub', Icon: Bath },
  { type: 'ofuro', Icon: Waves },
  { type: 'rug_bathroom', Icon: Layers },
];

const YARD_DECOR_FOR_SALE: Array<{
  type: FurnitureType;
  Icon: React.FC<{ className?: string }>;
}> = [
  { type: 'grass_tuft', Icon: Leaf },
  { type: 'pebble_stone', Icon: Mountain },
  { type: 'wildflower', Icon: Flower2 },
  { type: 'bush', Icon: Trees },
];

function format24hCooldown(remainingMs: number): string {
  const totalMin = Math.max(1, Math.ceil(remainingMs / 60000));
  const hours = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  if (hours <= 0) return `${mins}min`;
  return `${hours}h ${mins.toString().padStart(2, '0')}min`;
}

export const ShopModal: React.FC<ShopModalProps> = ({
  isOpen,
  initialTab,
  onClose,
  coins,
  hasFridge,
  fridgeInventory,
  toolkits,
  pantry,
  knownRecipes,
  cookingLevel,
  happinessPoints,
  unlockedHappinessRewards,
  unlockedAccessories,
  equippedAccessory,
  socialBattery,
  socialBatteryMax,
  espressoCooldownEndTime,
  onBuyFurniture,
  onBuyFoodItem,
  onBuyIngredient,
  onBuyRecipeBook,
  onBuyTreat,
  onBuySeed,
  onBuyAccessory,
  onEquipAccessory,
  onBuyEspresso,
  onBuyToolkit,
  onRedeemHappinessReward,
}) => {
  const [tab, setTab] = useState<ShopTab>('food');
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (isOpen && initialTab) {
      setTab(initialTab);
    }
  }, [isOpen, initialTab]);

  useEffect(() => {
    if (!isOpen) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [isOpen]);

  if (!isOpen) return null;

  const espressoRemainingMs = Math.max(0, espressoCooldownEndTime - nowMs);
  const espressoOnCooldown = espressoRemainingMs > 0;
  const batteryFull = socialBattery >= socialBatteryMax;
  const currentPeriod = getCurrentMealPeriod(new Date(nowMs));
  const periodLabel = getMealPeriodLabel(currentPeriod);

  const renderFurnitureGrid = (
    items: Array<{ type: FurnitureType; Icon: React.FC<{ className?: string }> }>
  ) => (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      {items.map(({ type, Icon }) => {
        const info = FURNITURE_CATALOG[type];
        const canAfford = coins >= info.price;
        const sellValue = getFurnitureSellPrice(type);
        return (
          <div
            key={type}
            className="bg-white border border-[#E5DDD0] rounded-2xl p-4 flex flex-col justify-between gap-3"
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#F3ECE1] text-[#2B2520] flex items-center justify-center shrink-0">
                <Icon className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-display font-bold text-sm text-[#2B2520]">{info.name}</h3>
                <p className="text-xs text-[#6C6054] mt-1 leading-relaxed">{info.description}</p>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-[#F0E9DE]">
              <div className="flex flex-col">
                <span className="text-xs font-bold text-amber-800 tabular-nums">
                  {info.price} moedas
                </span>
                <span className="text-[10px] text-[#8A7C6E] tabular-nums">
                  Revenda: +{sellValue}
                </span>
              </div>
              <button
                type="button"
                disabled={!canAfford}
                onClick={() => onBuyFurniture(type)}
                className="px-3.5 py-1.5 rounded-xl bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700 disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                Comprar
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-6 bg-[#1B1612]/65 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Loja da Casa"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl max-h-[88vh] bg-[#FAF7F2] border border-[#DFD5C5] rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#E5DDD0] flex flex-wrap items-center justify-between gap-3 bg-[#F5EFE6]">
          <div>
            <h2 className="font-display font-bold text-lg sm:text-xl text-[#2B2520]">
              Loja da Vizinhança
            </h2>
            <p className="text-xs text-[#6C6054] flex items-center gap-2 mt-0.5 flex-wrap">
              <span className="inline-flex items-center gap-1">
                <Coins className="w-3.5 h-3.5 text-amber-600" />
                Saldo: <strong className="tabular-nums text-[#2B2520]">{coins} moedas</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-400" />
                Felicidade: <strong className="tabular-nums text-[#2B2520]">{happinessPoints} pts</strong>
              </span>
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar loja"
            className="p-2 rounded-xl text-[#6C6054] hover:text-[#2B2520] hover:bg-[#E5DDD0]/60 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-5 pt-3 pb-2 border-b border-[#E5DDD0] flex items-center gap-1.5 overflow-x-auto">
          {(
            [
              { id: 'food', label: 'Comidas' },
              { id: 'recipes', label: '📖 Receitas & Ingredientes' },
              { id: 'minigames', label: 'Minigames & Lazer' },
              { id: 'furniture', label: 'Casa & Móveis' },
              { id: 'bathroom', label: 'Banheiro' },
              { id: 'garden', label: 'Jardim' },
              { id: 'accessories', label: 'Acessórios' },
              { id: 'special', label: 'Especiais' },
              { id: 'happiness', label: '⭐ Felicidade' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                tab === item.id
                  ? 'bg-[#2B2520] text-[#FAF7F2]'
                  : 'bg-[#EFE8DC] text-[#5C5044] hover:text-[#2B2520]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Store Items */}
        <div className="flex-1 overflow-y-auto p-5">
          {tab === 'minigames' && renderFurnitureGrid(MINIGAMES_FOR_SALE)}
          {tab === 'furniture' && renderFurnitureGrid(HOUSE_FURNITURE_FOR_SALE)}
          {tab === 'bathroom' && renderFurnitureGrid(BATHROOM_FURNITURE_FOR_SALE)}

          {tab === 'recipes' && (
            <div className="space-y-5">
              <div className="bg-[#F3ECE1] border border-[#E5DDD0] rounded-xl px-3.5 py-2.5 text-xs text-[#4A4036] flex items-center justify-between gap-2 flex-wrap">
                <span>
                  Compre ingredientes para a despensa e livros de receitas para preparar no <strong>Fogão</strong>!
                </span>
                <span className="px-2 py-0.5 rounded-md bg-orange-100 text-orange-900 font-bold tabular-nums">
                  Culinária Nv. {cookingLevel}
                </span>
              </div>

              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#6C6054] mb-2.5">
                  Ingredientes Básicos (Despensa)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {INGREDIENT_ITEMS.filter((ing) => ing.shopBuyable).map((ing) => {
                    const count = pantry[ing.id] || 0;
                    const canAfford = coins >= ing.price;
                    return (
                      <div
                        key={ing.id}
                        className="bg-white border border-[#E5DDD0] rounded-2xl p-4 flex flex-col justify-between gap-3"
                      >
                        <div className="flex items-start gap-3">
                          <span className="text-2xl leading-none shrink-0" aria-hidden="true">
                            {ing.emoji}
                          </span>
                          <div>
                            <h4 className="font-display font-bold text-sm text-[#2B2520]">
                              {ing.name}
                            </h4>
                            <p className="text-xs text-[#6C6054] mt-1 leading-relaxed">
                              {ing.description}
                            </p>
                            <p className="text-[11px] text-[#7A6E61] mt-1 tabular-nums">
                              Na despensa: <strong className="text-[#2B2520]">x{count}</strong>
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center justify-between pt-2 border-t border-[#F0E9DE]">
                          <span className="text-xs font-bold text-amber-800 tabular-nums">
                            {ing.price} moedas
                          </span>
                          <button
                            type="button"
                            disabled={!canAfford}
                            onClick={() => onBuyIngredient(ing.id)}
                            className="px-3.5 py-1.5 rounded-xl bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer"
                          >
                            Comprar (+1)
                          </button>
                        </div>
                      </div>
                    );
                  })}
                  <div className="bg-[#FAF5EB] border border-dashed border-[#D6CBB8] rounded-2xl p-4 flex flex-col justify-center gap-1.5 text-xs text-[#5C5044]">
                    <p className="font-display font-bold text-[#2B2520]">
                      🥕 Legumes & 🐟 Peixes Frescos
                    </p>
                    <p className="leading-relaxed">
                      <strong>Legumes da Horta (x{pantry.garden_veggie})</strong> vêm ao colher Cenoura ou Tomate no quintal.{' '}
                      <strong>Porções de Peixe</strong> vêm da pesca no lago!
                    </p>
                  </div>
                </div>
              </div>

              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#6C6054] mb-2.5">
                  📖 Livros de Receitas (Compra Única)
                </h3>
                <div className="grid grid-cols-1 gap-3">
                  {RECIPE_ITEMS.filter((r) => !r.knownByDefault).map((recipe) => {
                    const owned = knownRecipes.includes(recipe.id);
                    const canAfford = coins >= recipe.bookPrice;
                    const levelMet = cookingLevel >= recipe.requiredCookingLevel;
                    return (
                      <div
                        key={recipe.id}
                        className={`rounded-2xl p-4 border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                          owned
                            ? 'bg-emerald-50/50 border-emerald-200'
                            : 'bg-white border-[#E5DDD0]'
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <span className="text-2xl leading-none shrink-0" aria-hidden="true">
                            {recipe.emoji}
                          </span>
                          <div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <h4 className="font-display font-bold text-sm text-[#2B2520]">
                                {recipe.bookTitle}
                              </h4>
                              <span
                                className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold ${
                                  levelMet
                                    ? 'bg-emerald-100 text-emerald-900'
                                    : 'bg-amber-100 text-amber-900'
                                }`}
                              >
                                Culinária Nv. {recipe.requiredCookingLevel}
                              </span>
                            </div>
                            <p className="text-xs text-[#2B2520] mt-0.5 font-medium">
                              {recipe.rewardSummary}{' '}
                              <span className="text-[#6C6054] font-normal">
                                (-{recipe.energyCost}% Energia)
                              </span>
                            </p>
                            <p className="text-[11px] text-[#6C6054] mt-0.5">
                              Usa: <strong>{recipe.ingredientsSummary}</strong>
                            </p>
                          </div>
                        </div>

                        {owned ? (
                          <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-700 text-white text-xs font-bold shrink-0">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Aprendida
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={!canAfford}
                            onClick={() => onBuyRecipeBook(recipe.id)}
                            className="px-3.5 py-2 rounded-xl bg-amber-600 text-white text-xs font-bold hover:bg-amber-700 disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer shrink-0 tabular-nums"
                          >
                            Comprar ({recipe.bookPrice}🪙)
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {tab === 'food' && (
            <div className="space-y-4">
              <div className="bg-[#F3ECE1] border border-[#E5DDD0] rounded-xl px-3.5 py-2.5 text-xs text-[#4A4036] flex items-center justify-between gap-2 flex-wrap">
                <span>
                  Horário atual: <strong>{periodLabel}</strong> — comidas do horário dão bônus extras ao servir na Geladeira!
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setTab('recipes')}
                    className="px-2.5 py-1 rounded-lg bg-[#2B2520] text-[#FAF7F2] font-semibold hover:bg-[#3E352D] cursor-pointer"
                  >
                    📖 Livros & Ingredientes
                  </button>
                  {!hasFridge && (
                    <span className="text-rose-700 font-semibold">
                      Compre uma Geladeira!
                    </span>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {FOOD_ITEMS.filter((item) => !item.isFishingDrop).map((item) => {
                  const canAfford = coins >= item.price;
                  const isIdeal = item.period === currentPeriod;
                  const owned = fridgeInventory[item.id] || 0;
                  return (
                    <div
                      key={item.id}
                      className={`rounded-2xl p-4 border flex flex-col justify-between gap-3 ${
                        isIdeal ? 'bg-amber-50/50 border-amber-300' : 'bg-white border-[#E5DDD0]'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <span className="text-2xl leading-none shrink-0" aria-hidden="true">
                          {item.emoji}
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <h3 className="font-display font-bold text-sm text-[#2B2520]">
                              {item.name}
                            </h3>
                            {isIdeal && (
                              <span className="px-1.5 py-0.5 rounded-md bg-amber-500 text-white text-[10px] font-bold">
                                Horário Ideal
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[#6C6054] mt-1 leading-relaxed">
                            +{item.baseHunger} Fome · {item.bonusLabel}
                          </p>
                          <p className="text-[11px] text-[#7A6E61] mt-1 tabular-nums">
                            Na geladeira: <strong className="text-[#2B2520]">x{owned}</strong>
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center justify-between pt-2 border-t border-[#F0E9DE]">
                        <span className="text-xs font-bold text-amber-800 tabular-nums">
                          {item.price} moedas
                        </span>
                        <button
                          type="button"
                          disabled={!canAfford || !hasFridge}
                          onClick={() => onBuyFoodItem(item.id)}
                          className="px-3.5 py-1.5 rounded-xl bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer"
                        >
                          {hasFridge ? 'Guardar na Geladeira' : 'Sem geladeira'}
                        </button>
                      </div>
                    </div>
                  );
                })}

                <div className="bg-white border border-[#E5DDD0] rounded-2xl p-4 flex flex-col justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
                      <Cookie className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-display font-bold text-sm text-[#2B2520]">
                        Petisco Natural Saudável
                      </h3>
                      <p className="text-xs text-[#6C6054] mt-1 leading-relaxed">
                        Dá direto na boca: +25 Fome, +10 Saúde e +4 Afinidade na hora!
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-[#F0E9DE]">
                    <span className="text-xs font-bold text-amber-800 tabular-nums">10 moedas</span>
                    <button
                      type="button"
                      disabled={coins < 10}
                      onClick={onBuyTreat}
                      className="px-3.5 py-1.5 rounded-xl bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700 disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer"
                    >
                      Dar Petisco
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === 'garden' && (
            <div className="space-y-5">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#6C6054] mb-2.5">
                  Sementes para Horta
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {(['carrot', 'tomato', 'sunflower', 'golden'] as const).map((seedKey) => {
                    const info = SEED_CATALOG[seedKey];
                    const canAfford = coins >= info.price;
                    const isGolden = seedKey === 'golden';
                    return (
                      <div
                        key={seedKey}
                        className={`bg-white border rounded-2xl p-4 flex flex-col justify-between gap-3 ${
                          isGolden ? 'border-amber-300 bg-amber-50/35' : 'border-[#E5DDD0]'
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <div
                            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                              isGolden
                                ? 'bg-amber-100 text-amber-700'
                                : 'bg-lime-50 text-lime-700'
                            }`}
                          >
                            {isGolden ? (
                              <Sparkles className="w-5 h-5" />
                            ) : (
                              <Sprout className="w-5 h-5" />
                            )}
                          </div>
                          <div>
                            <h3 className="font-display font-bold text-sm text-[#2B2520]">
                              {info.name}
                            </h3>
                            <p className="text-xs text-[#6C6054] mt-1 leading-relaxed">
                              {info.description}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center justify-between pt-2 border-t border-[#F0E9DE]">
                          <span className="text-xs font-bold text-amber-800 tabular-nums">
                            {info.price} moedas
                          </span>
                          <button
                            type="button"
                            disabled={!canAfford}
                            onClick={() => onBuySeed(seedKey)}
                            className={`px-3.5 py-1.5 rounded-xl text-white text-xs font-semibold disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer ${
                              isGolden
                                ? 'bg-amber-600 hover:bg-amber-700'
                                : 'bg-lime-700 hover:bg-lime-800'
                            }`}
                          >
                            Comprar e Plantar
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#6C6054] mb-2.5">
                  Decoração do Quintal
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {YARD_DECOR_FOR_SALE.map(({ type, Icon }) => {
                    const info = FURNITURE_CATALOG[type];
                    const canAfford = coins >= info.price;
                    return (
                      <div
                        key={type}
                        className="bg-white border border-[#E5DDD0] rounded-2xl p-4 flex flex-col justify-between gap-3"
                      >
                        <div className="flex items-start gap-3">
                          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                            <Icon className="w-5 h-5" />
                          </div>
                          <div>
                            <h3 className="font-display font-bold text-sm text-[#2B2520]">
                              {info.name}
                            </h3>
                            <p className="text-xs text-[#6C6054] mt-1 leading-relaxed">
                              {info.description}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center justify-between pt-2 border-t border-[#F0E9DE]">
                          <span className="text-xs font-bold text-amber-800 tabular-nums">
                            {info.price} moedas
                          </span>
                          <button
                            type="button"
                            disabled={!canAfford}
                            onClick={() => onBuyFurniture(type)}
                            className="px-3.5 py-1.5 rounded-xl bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer"
                          >
                            Comprar
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {tab === 'accessories' && (
            <div className="space-y-3">
              <p className="text-xs text-[#6C6054]">
                Compre acessórios visuais para o seu pet! Depois de comprar, você também pode
                trocar a qualquer momento na aba <strong>Perfil</strong> do chat.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {ACCESSORY_SHOP_ITEMS.map((item) => {
                  const isOwned = unlockedAccessories.includes(item.id);
                  const isEquipped = equippedAccessory === item.id;
                  const price = item.price ?? 120;
                  const canAfford = coins >= price;
                  const Icon =
                    item.id === 'cap'
                      ? HardHat
                      : item.id === 'sunglasses'
                        ? Glasses
                        : Headphones;

                  return (
                    <div
                      key={item.id}
                      className="bg-white border border-[#E5DDD0] rounded-2xl p-4 flex flex-col justify-between gap-3"
                    >
                      <div className="flex items-start gap-3">
                        <div className="w-10 h-10 rounded-xl bg-[#F3ECE1] text-[#2B2520] flex items-center justify-center shrink-0">
                          <Icon className="w-5 h-5" />
                        </div>
                        <div>
                          <h3 className="font-display font-bold text-sm text-[#2B2520]">
                            {item.name}
                          </h3>
                          <p className="text-xs text-[#6C6054] mt-1 leading-relaxed">
                            {item.description}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center justify-between pt-2 border-t border-[#F0E9DE]">
                        <span className="text-xs font-bold text-amber-800 tabular-nums">
                          {isOwned ? 'Já adquirido' : `${price} moedas`}
                        </span>
                        {isOwned ? (
                          <button
                            type="button"
                            disabled={isEquipped}
                            onClick={() => onEquipAccessory(item.id)}
                            className="px-3.5 py-1.5 rounded-xl bg-[#2B2520] text-[#FAF7F2] text-xs font-semibold hover:bg-[#3E362F] disabled:opacity-55 disabled:cursor-default transition-colors cursor-pointer"
                          >
                            {isEquipped ? 'Equipado ✓' : 'Equipar'}
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={!canAfford}
                            onClick={() => onBuyAccessory(item.id)}
                            className="px-3.5 py-1.5 rounded-xl bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700 disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer"
                          >
                            Comprar
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'special' && (
            <div className="grid grid-cols-1 gap-3">
              {/* Toolkit for repairing broken objects */}
              <div className="bg-white border border-[#E5DDD0] rounded-2xl p-5 flex flex-col justify-between gap-4 shadow-xs">
                <div className="flex items-start gap-3.5">
                  <div className="w-11 h-11 rounded-2xl bg-[#F3ECE1] text-[#2B2520] flex items-center justify-center shrink-0">
                    <Wrench className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display font-bold text-base text-[#2B2520]">
                        🧰 Kit de Ferramentas
                      </h3>
                      <span className="px-2 py-0.5 rounded-lg bg-[#EFE8DC] text-[#2B2520] text-[10px] font-bold tabular-nums">
                        Em estoque: {toolkits}
                      </span>
                    </div>
                    <p className="text-xs text-[#6C6054] mt-1 leading-relaxed">
                      Permite que o pet tente consertar eletrônicos e hidráulicos quebrados (PC,
                      Geladeira, Pia, Chuveiro e Fliperama) sem pagar 80 moedas de Técnico, com
                      bônus de XP pelos traços <strong>Nerd</strong> e <strong>Trabalhador</strong>.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#F0E9DE]">
                  <span className="text-xs font-bold text-amber-800 tabular-nums">
                    {TOOLKIT_SHOP_PRICE} moedas
                  </span>
                  <button
                    type="button"
                    disabled={coins < TOOLKIT_SHOP_PRICE}
                    onClick={onBuyToolkit}
                    className="px-4 py-2 rounded-xl bg-[#2B2520] text-white text-xs font-bold hover:bg-[#3E352D] disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer"
                  >
                    Comprar Kit (+1)
                  </button>
                </div>
              </div>

              <div className="bg-white border border-amber-300 rounded-2xl p-5 flex flex-col justify-between gap-4 shadow-xs">
                <div className="flex items-start gap-3.5">
                  <div className="w-11 h-11 rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
                    <Zap className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display font-bold text-base text-[#2B2520]">
                        ☕ Café Expresso Social
                      </h3>
                      <span className="px-2 py-0.5 rounded-lg bg-amber-100 text-amber-900 text-[10px] font-bold">
                        Máx. 1 a cada 24h
                      </span>
                    </div>
                    <p className="text-xs text-[#6C6054] mt-1 leading-relaxed">
                      Um expresso quentinho que restaura na hora <strong>+2 ⚡</strong> na sua
                      Bateria Social ({socialBattery}/{socialBatteryMax} agora).
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#F0E9DE]">
                  <div className="text-xs">
                    <span className="font-bold text-amber-800 tabular-nums">350 moedas</span>
                    {espressoOnCooldown && (
                      <span className="ml-2 text-[#6C6054] tabular-nums">
                        · Disponível em {format24hCooldown(espressoRemainingMs)}
                      </span>
                    )}
                    {!espressoOnCooldown && batteryFull && (
                      <span className="ml-2 text-emerald-700 font-medium">
                        · Bateria já está cheia (10/10)
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={coins < 350 || espressoOnCooldown || batteryFull}
                    onClick={onBuyEspresso}
                    className="px-4 py-2 rounded-xl bg-amber-600 text-white text-xs font-bold hover:bg-amber-700 disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer"
                  >
                    {espressoOnCooldown
                      ? 'Em Recarga (24h)'
                      : batteryFull
                        ? 'Bateria Cheia'
                        : 'Comprar (+2 ⚡)'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {tab === 'happiness' && (
            <div className="space-y-4">
              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-center justify-between gap-3">
                <div>
                  <h3 className="font-display font-bold text-sm text-amber-950">
                    Recompensas de Felicidade Duradoura
                  </h3>
                  <p className="text-xs text-amber-900/90 mt-0.5">
                    Realize Desejos do Dia para ganhar Pontos de Felicidade e desbloquear bônus permanentes.
                  </p>
                </div>
                <span className="px-3 py-1.5 rounded-xl bg-amber-600 text-white text-xs font-bold tabular-nums shrink-0">
                  ⭐ {happinessPoints} pts
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3">
                {HAPPINESS_REWARDS.map((reward) => {
                  const unlocked = unlockedHappinessRewards.includes(reward.id);
                  const canRedeem = !unlocked && happinessPoints >= reward.cost;
                  return (
                    <div
                      key={reward.id}
                      className={`rounded-2xl p-4 border flex items-center justify-between gap-3 ${
                        unlocked
                          ? 'bg-emerald-50/60 border-emerald-200'
                          : 'bg-white border-[#E5DDD0]'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <span className="text-2xl leading-none shrink-0" aria-hidden="true">
                          {reward.emoji}
                        </span>
                        <div>
                          <h4 className="font-display font-bold text-sm text-[#2B2520]">
                            {reward.name}
                          </h4>
                          <p className="text-xs text-[#6C6054] mt-0.5 leading-relaxed">
                            {reward.description}
                          </p>
                        </div>
                      </div>
                      {unlocked ? (
                        <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-700 text-white text-xs font-bold shrink-0">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Ativo
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={!canRedeem}
                          onClick={() => onRedeemHappinessReward(reward.id)}
                          className="px-3.5 py-2 rounded-xl bg-amber-600 text-white text-xs font-bold hover:bg-amber-700 disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer shrink-0 tabular-nums"
                        >
                          Resgatar ({reward.cost} pts)
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

