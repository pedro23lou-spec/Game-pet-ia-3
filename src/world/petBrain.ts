import type {
  ComputerActivity,
  FurnitureType,
  GardenPlot,
  LeisureActivityKey,
  PetState,
  PlacedFurniture,
  SeedType,
  TimeOfDay,
  TraitKey,
  Vec2,
  WeatherType,
  WorkGig,
} from '../types/game';
import { getEvolutionStage, getGenderMeta, getLocalPetLine } from '../services/petPersonality';
import { getScaledWorkReward, isBlockedByUtilityCut } from '../services/lifeSystems';
import {
  findPath,
  getRandomIndoorWalkablePoint,
  getRandomWalkablePoint,
  getZoneNameAt,
  INDOOR_WINDOW_SPOTS,
  isBathFurniture,
  isPointBlocked,
  WORK_GATE,
} from './mapData';

const WANDER_THOUGHTS_DAY = [
  'Que dia gostoso para passear!',
  'Adoro explorar cada cantinho.',
  'O que será que tem para fazer?',
];

const WANDER_THOUGHTS_NIGHT = [
  'Os vaga-lumes no quintal são lindos...',
  'A casa fica tão calma à noite.',
  'Será que já é hora de dormir?',
];

const WANDER_THOUGHTS_RAIN = [
  'Adoro o barulhinho da chuva lá fora...',
  'Olhando as gotinhas na janela!',
  'Dia de chuva combina com ficar quentinho em casa.',
];

export const SEEK_PLAYER_TARGET_ID = '__SEEK_PLAYER__';

export function startPetAffectionWalk(
  pet: PetState,
  reason: 'welcome_back' | 'low_mental'
): void {
  if (pet.state === 'WORKING') return;
  pet.targetFurnitureId = SEEK_PLAYER_TARGET_ID;
  pet.targetPlotId = null;
  pet.activeComputerActivity = null;
  pet.affectionSeekCooldown = 85;

  const frontY = Math.min(885, pet.y + 52);
  const goal: Vec2 = !isPointBlocked(pet.x, frontY, 18)
    ? { x: pet.x, y: frontY }
    : { x: 430, y: 710 };

  pet.path = findPath(pet, goal);
  pet.state = 'WALKING_TO_OBJECT';
  pet.isLookingAtScreen = true;
  const gm = getGenderMeta(pet.gender);
  pet.bubbleText =
    reason === 'welcome_back'
      ? getLocalPetLine(pet, 'welcome_back')
      : `Ei humano... tô meio carente, vem me dar atenção?`;
  if (reason === 'low_mental' && pet.initialTemperament === 'rabugento') {
    pet.bubbleText =
      getEvolutionStage(pet.affinity) === 'parceirao'
        ? `Ei parceir${gm.suffixAO}, tô precisando trocar uma ideia...`
        : 'Ei... não tô pedindo carinho nem nada, mas aparece aí.';
  }
  pet.bubbleKind = 'speech';
  pet.bubbleTimer = 4.8;
}

export interface PetTickCallbacks {
  onConsumeFood: (furnitureId: string) => void;
  onExtremeFridgeRaid?: (furnitureId: string | null) => void;
  onHarvestPlot: (plotId: string, seed: SeedType) => void;
  onFinishWork: (rewardCoins: number, gigTitle: string, xpReward: number) => void;
  onFinishBath?: (bathType: FurnitureType) => void;
  onPlayBathWater?: (mode: 'shower' | 'tub') => void;
  onFurnitureUsed?: (furnitureId: string) => void;
  onStartPainting: (petSnapshot: PetState) => void;
  onStartDiscovery: (petSnapshot: PetState) => void;
  onStartDiary: (petSnapshot: PetState) => void;
  onPlayEatSound: () => void;
  onPlayKickSound: () => void;
  onFinishEating?: () => void;
  onIdleAffinityDecay?: (loss: number) => void;
}

function addTraitWithBonus(pet: PetState, key: TraitKey, baseDelta: number): void {
  const mult = pet.unlockedHappinessRewards?.includes('fast_observer') ? 1.3 : 1;
  pet.traits[key] = Math.min(100, pet.traits[key] + baseDelta * mult);
}

function addAffinityWithBonus(pet: PetState, baseDelta: number): void {
  const mult = pet.unlockedHappinessRewards?.includes('fast_observer') ? 1.3 : 1;
  pet.affinity = Math.min(100, pet.affinity + baseDelta * mult);
}

export function pushPetMemory(pet: PetState, eventText: string): void {
  const cleaned = eventText.trim().slice(0, 120);
  if (!cleaned) return;
  if (pet.recentEvents[0] === cleaned) return;
  pet.recentEvents = [cleaned, ...pet.recentEvents].slice(0, 8);
}

export function describePetMood(pet: PetState): string {
  const gm = getGenderMeta(pet.gender);
  const stage = getEvolutionStage(pet.affinity);
  if ((pet.hygiene ?? 100) < 25) {
    return `${gm.dirtyAdj} e ${gm.grumpyAdj} precisando de banho`;
  }
  if (pet.grumpyTimer > 0) {
    return `${gm.grumpyAdj} e ressentid${gm.suffixAO}`;
  }
  if (stage === 'baixa') {
    if (pet.initialTemperament === 'rabugento') return `rabugent${gm.suffixAO} e desconfiad${gm.suffixAO}`;
    if (pet.initialTemperament === 'fofinho') return `${gm.shyAdj} e carente`;
    if (pet.initialTemperament === 'descolado') return `fechad${gm.suffixAO} e zueiro`;
    return `reservad${gm.suffixAO} e analítico`;
  }
  if (pet.hunger < 35) return `${gm.hungryAdj} e dramático`;
  if (pet.health < 40) return `meio sedentário e abatid${gm.suffixAO}`;
  if (pet.energy < 30) return `sonolent${gm.suffixAO} e aconchegad${gm.suffixAO}`;
  if (pet.mentalEnergy < 20) return `mentalmente cansad${gm.suffixAO}`;
  if (pet.inspiration > 75) return `super inspirad${gm.suffixAO} e criativo`;
  if (pet.boredom > 50) return `entediad${gm.suffixAO} procurando algo novo`;
  if (stage === 'parceirao') {
    return pet.initialTemperament === 'rabugento'
      ? `rabugentinho de fachada, mas ${gm.partnerTitle.toLowerCase()}`
      : `${gm.happyAdj}, leal e super à vontade`;
  }
  return `${gm.happyAdj}, curios${gm.suffixAO} e tranquil${gm.suffixAO}`;
}

export function sendPetToWork(
  pet: PetState,
  gig: WorkGig,
  survivalContext?: { coins: number; hasFoodInFridge: boolean }
): { accepted: boolean; exploitedPenalty: number; reason?: 'grumpy'; survivalMode?: boolean } {
  const gm = getGenderMeta(pet.gender);
  const isSurvivalNeed = Boolean(
    survivalContext &&
      pet.hunger < 30 &&
      (survivalContext.coins < 25 || !survivalContext.hasFoodInFridge)
  );

  if ((pet.affinity < 26 || pet.grumpyTimer > 0) && !isSurvivalNeed) {
    pet.grumpyTimer = Math.max(pet.grumpyTimer, 16);
    pet.isLookingAtScreen = true;
    pet.bubbleText = getLocalPetLine(pet, 'work_refuse');
    pet.bubbleKind = 'speech';
    pet.bubbleTimer = 4.2;
    pet.pendingDiaryEntry = true;
    pushPetMemory(pet, 'Recusei trabalhar porque estou emburrado e sem confiança no humano.');
    return { accepted: false, exploitedPenalty: 0, reason: 'grumpy' };
  }

  pet.targetFurnitureId = null;
  pet.targetPlotId = null;
  pet.activeComputerActivity = null;
  pet.interactionPauseTimer = 0;
  pet.secondsWithoutAttention = 0;
  const startedAt = Date.now();
  const durationMs = gig.durationSec * 1000;
  pet.activeWorkReward = getScaledWorkReward(gig.rewardCoins, pet.careerXp ?? 0);
  pet.activeWorkLabel = gig.title;
  pet.activeWorkXp = gig.xpReward;
  pet.stateTimer = gig.durationSec;
  pet.workStartTime = startedAt;
  pet.workDurationMs = durationMs;
  pet.workEndTime = startedAt + durationMs;
  pet.path = findPath(pet, { x: WORK_GATE.approachX, y: WORK_GATE.approachY });
  pet.state = 'WALKING_TO_OBJECT';

  let exploitedPenalty = 0;
  const survivalMode = pet.affinity < 26 && isSurvivalNeed;

  if (survivalMode) {
    pet.grumpyTimer = Math.max(pet.grumpyTimer, 12);
    pet.bubbleText =
      `Ainda estou chatead${gm.suffixAO} com você, mas minha barriga tá roncando e preciso comer...`;
    pushPetMemory(
      pet,
      `Fui trabalhar como ${gig.title} por necessidade porque estava com fome e sem recursos.`
    );
  } else if (pet.hunger < 30 || pet.energy < 30) {
    exploitedPenalty = pet.hunger < 30 && pet.energy < 30 ? 8 : 6;
    pet.affinity = Math.max(0, pet.affinity - exploitedPenalty);
    pet.grumpyTimer = Math.max(pet.grumpyTimer, 22);
    pet.bubbleText =
      pet.hunger < 30
        ? 'Isso é exploração! Tô morrendo de fome e ainda tenho que trabalhar?!'
        : `Isso é exploração! Tô exaust${gm.suffixAO} e você me manda trabalhar?!`;
    pushPetMemory(
      pet,
      `Fui mandado trabalhar como ${gig.title} mesmo com fome/exausto. Me senti explorado!`
    );
  } else if (pet.traits.preguicoso >= 45 && pet.traits.trabalhador < 45) {
    pet.bubbleText = 'Aff... trabalhar de novo?! Que preguiça...';
    pushPetMemory(pet, `Fui trabalhar como ${gig.title} mesmo com preguiça.`);
  } else {
    pet.bubbleText =
      pet.initialTemperament === 'rabugento'
        ? `Tá bom, indo fazer ${gig.title}...`
        : `Partiu ${gig.title}!`;
    pushPetMemory(pet, `Fui trabalhar na cidade como ${gig.title}.`);
  }
  pet.bubbleKind = 'speech';
  pet.bubbleTimer = 4.2;

  pet.energy = Math.max(5, pet.energy - gig.energyCost);
  pet.mentalEnergy = Math.max(5, pet.mentalEnergy - gig.mentalCost);
  pet.health = Math.max(10, Math.min(100, pet.health + gig.healthDelta));
  pet.workCount += 1;
  addTraitWithBonus(pet, 'trabalhador', 8);
  pet.traits.preguicoso = Math.max(0, pet.traits.preguicoso - 6);
  addTraitWithBonus(pet, gig.traitBoost, 2);
  pet.pendingDiaryEntry = true;

  return { accepted: true, exploitedPenalty, survivalMode };
}

function findClosestFurniture(
  pet: Vec2,
  furniture: PlacedFurniture[],
  predicate: (item: PlacedFurniture) => boolean
): PlacedFurniture | null {
  let best: PlacedFurniture | null = null;
  let bestDist = Infinity;
  for (const item of furniture) {
    if (!predicate(item)) continue;
    const d = Math.hypot(item.x - pet.x, item.y - pet.y);
    if (d < bestDist) {
      bestDist = d;
      best = item;
    }
  }
  return best;
}

function getApproachPoint(item: PlacedFurniture): Vec2 {
  const candidates: Vec2[] =
    item.type === 'bed' ||
    item.type === 'bed_comfy' ||
    item.type === 'mat' ||
    isBathFurniture(item.type)
      ? [{ x: item.x, y: item.y + 2 }]
      : item.type === 'fridge'
        ? [
            { x: item.x - 22, y: item.y + 38 },
            { x: item.x + 36, y: item.y + 18 },
            { x: item.x, y: item.y + 42 },
          ]
        : [
            { x: item.x, y: item.y + 34 },
            { x: item.x - 34, y: item.y + 12 },
            { x: item.x + 34, y: item.y + 12 },
            { x: item.x, y: item.y - 34 },
          ];

  for (const c of candidates) {
    if (!isPointBlocked(c.x, c.y, 16)) {
      return c;
    }
  }
  return { x: item.x, y: item.y + 34 };
}

export function sendPetToBath(pet: PetState, bathItem: PlacedFurniture): void {
  if (pet.state === 'WORKING') return;
  pet.targetFurnitureId = bathItem.id;
  pet.targetPlotId = null;
  pet.activeComputerActivity = null;
  pet.interactionPauseTimer = 0;
  pet.path = findPath(pet, getApproachPoint(bathItem));
  pet.state = 'WALKING_TO_OBJECT';
  setBubble(pet, 'Indo tomar um banho no banheiro!', 'thought', 2.8);
}

function chooseComputerActivity(pet: PetState, allowResearch = true): ComputerActivity {
  const highGamerNerd = pet.traits.nerd >= 65;
  const weights: Array<{ act: ComputerActivity; w: number }> = [
    {
      act: 'gaming',
      w: 20 + pet.traits.nerd * 0.48 + pet.traits.preguicoso * 0.3 + (highGamerNerd ? 25 : 0),
    },
    { act: 'videos', w: 22 + pet.traits.preguicoso * 0.4 },
    { act: 'research', w: 24 + pet.traits.curioso * 0.5 + pet.traits.filosofo * 0.3 },
    { act: 'sus', w: 14 + pet.traits.curioso * 0.2 },
  ];
  if (!allowResearch || pet.mentalEnergy <= 15) {
    weights[2].w = 0;
  }
  const total = weights.reduce((s, item) => s + item.w, 0);
  let r = Math.random() * total;
  for (const item of weights) {
    r -= item.w;
    if (r <= 0) return item.act;
  }
  return 'videos';
}

function recordActivityUse(
  pet: PetState,
  activity: LeisureActivityKey,
  usedItem?: PlacedFurniture | null
): void {
  if (pet.lastUsedActivityType === activity) {
    pet.consecutiveUseCount = (pet.consecutiveUseCount || 0) + 1;
  } else {
    pet.lastUsedActivityType = activity;
    pet.consecutiveUseCount = 1;
  }

  const prevSat = pet.satiationMap?.[activity] ?? 0;
  const step =
    activity === 'computer' && pet.traits.nerd >= 65
      ? 0.1
      : 0.32 + Math.min(0.18, (pet.consecutiveUseCount - 1) * 0.08);

  pet.satiationMap = {
    ...(pet.satiationMap ?? {}),
    [activity]: Math.min(1, prevSat + step),
  };

  if (usedItem && typeof usedItem.noveltyBoost === 'number' && usedItem.noveltyBoost > 0) {
    usedItem.noveltyBoost = Math.max(0, usedItem.noveltyBoost - 0.28);
  }
}

function setBubble(
  pet: PetState,
  text: string,
  kind: 'speech' | 'thought' | 'icon' = 'speech',
  duration = 3.6
): void {
  pet.bubbleText = text;
  pet.bubbleKind = kind;
  pet.bubbleTimer = duration;
}

export function stepPetSimulation(
  pet: PetState,
  furniture: PlacedFurniture[],
  gardenPlots: GardenPlot[],
  coins: number,
  dtReal: number,
  timeScale: number,
  timeOfDay: TimeOfDay,
  weather: WeatherType,
  isPaintingApiBusy: boolean,
  isDiscoveryApiBusy: boolean,
  isDiaryApiBusy: boolean,
  callbacks: PetTickCallbacks,
  isRadialMenuOpen = false,
  utilitiesCut = false
): void {
  const dt = Math.min(dtReal * timeScale, 0.12);
  const nowMs = Date.now();
  const gm = getGenderMeta(pet.gender);

  // Blinking
  pet.blinkTimer -= dtReal;
  if (pet.blinkTimer <= 0) {
    if (pet.isBlinking) {
      pet.isBlinking = false;
      pet.blinkTimer = 2.4 + Math.random() * 2.8;
    } else {
      pet.isBlinking = true;
      pet.blinkTimer = 0.13;
    }
  }

  // Cooldowns (AI API cooldowns tick in real seconds so 5x speed does not spam API quota)
  if (pet.paintCooldown > 0) pet.paintCooldown = Math.max(0, pet.paintCooldown - dtReal);
  if (pet.computerCooldown > 0) pet.computerCooldown = Math.max(0, pet.computerCooldown - dtReal);
  if (pet.diaryCooldown > 0) pet.diaryCooldown = Math.max(0, pet.diaryCooldown - dtReal);
  if (pet.ballCooldown > 0) pet.ballCooldown = Math.max(0, pet.ballCooldown - dt);
  if (pet.workCooldown > 0) pet.workCooldown = Math.max(0, pet.workCooldown - dt);
  if (pet.grumpyTimer > 0) pet.grumpyTimer = Math.max(0, pet.grumpyTimer - dtReal);
  if (pet.happyEyesTimer > 0) pet.happyEyesTimer = Math.max(0, pet.happyEyesTimer - dtReal);
  if (pet.interactionPauseTimer > 0) {
    pet.interactionPauseTimer = Math.max(0, pet.interactionPauseTimer - dtReal);
  }
  if (pet.affectionSeekCooldown > 0) {
    pet.affectionSeekCooldown = Math.max(0, pet.affectionSeekCooldown - dtReal);
  }

  // Natural recovery of satiation & slow decay of furniture novelty
  if (pet.satiationMap) {
    const keys: LeisureActivityKey[] = ['easel', 'computer', 'ball', 'diary', 'garden'];
    for (const k of keys) {
      const val = pet.satiationMap[k];
      if (typeof val === 'number' && val > 0) {
        pet.satiationMap[k] = Math.max(0, val - 0.015 * dt);
      }
    }
  }
  for (const item of furniture) {
    if (typeof item.noveltyBoost === 'number' && item.noveltyBoost > 0) {
      item.noveltyBoost = Math.max(0, item.noveltyBoost - 0.006 * dtReal);
    }
  }

  if (pet.bubbleTimer > 0) {
    pet.bubbleTimer -= dtReal;
    if (pet.bubbleTimer <= 0) {
      pet.bubbleText = null;
    }
  }

  const stainlessFactor = pet.unlockedHappinessRewards?.includes('stainless_steel') ? 0.75 : 1;

  // Work state uses real-time workEndTime timestamp (also accelerated proportionally when timeScale > 1)
  if (pet.state === 'WORKING') {
    pet.vx = 0;
    pet.vy = 0;
    // Gentle drain during multi-hour real shifts so 2h/4h/8h shifts don't zero needs while online
    pet.hunger = Math.max(12, pet.hunger - 0.004 * stainlessFactor * dt);
    pet.energy = Math.max(12, pet.energy - 0.0035 * dt);
    pet.hygiene = Math.max(15, (pet.hygiene ?? 100) - 0.0025 * stainlessFactor * dt);

    if (!pet.workEndTime) {
      pet.workEndTime = nowMs + Math.max(1, pet.stateTimer) * 1000;
    } else if (timeScale > 1) {
      const accelMs = (dt - dtReal) * 1000;
      pet.workEndTime -= accelMs;
      if (pet.workStartTime) {
        pet.workStartTime -= accelMs;
      }
    }

    const remainingMs = Math.max(0, pet.workEndTime - nowMs);
    pet.stateTimer = remainingMs / 1000;

    if (remainingMs <= 0) {
      const reward = pet.activeWorkReward || 65;
      const label = pet.activeWorkLabel || 'Turno na cidade';
      const xpReward = pet.activeWorkXp ?? 40;
      pet.x = WORK_GATE.approachX;
      pet.y = WORK_GATE.approachY;
      pet.state = 'WANDERING';
      pet.activeWorkReward = 0;
      pet.activeWorkLabel = null;
      pet.activeWorkXp = undefined;
      pet.workStartTime = undefined;
      pet.workDurationMs = undefined;
      pet.workEndTime = undefined;
      pet.workCooldown = 25;
      pet.stateTimer = 1.5;
      setBubble(pet, `Voltei! Ganhei +${reward} moedas!`, 'speech', 3.8);
      callbacks.onFinishWork(reward, label, xpReward);
    }
    return;
  }

  // Need rates (Aço Inoxidável reduces hunger and hygiene decay by 25%)
  if (pet.state !== 'EATING') {
    pet.hunger = Math.max(0, pet.hunger - 0.6 * stainlessFactor * dt);
  }
  if (pet.state !== 'SLEEPING') {
    pet.energy = Math.max(0, pet.energy - 0.48 * dt);
  }
  const hygieneDrain =
    pet.state === 'BATHING'
      ? 0
      : pet.state === 'PLAYING_BALL'
        ? 0.42
        : pet.state === 'SLEEPING'
          ? 0.08
          : 0.22;
  pet.hygiene = Math.max(0, (pet.hygiene ?? 100) - hygieneDrain * stainlessFactor * dt);

  // Neglect check: hunger === 0 or filthy hygiene (< 25) causes temporary resentment even for sweet pets
  if (pet.hunger <= 0 || pet.hygiene < 25) {
    const wasResentful = pet.grumpyTimer > 0.5;
    pet.grumpyTimer = Math.max(pet.grumpyTimer, 18);
    if (!wasResentful) {
      pet.neglectCount = (pet.neglectCount ?? 0) + 1;
      pet.pendingDiaryEntry = true;
      pushPetMemory(
        pet,
        pet.hunger <= 0
          ? 'Fiquei com a barriga zerada de fome e fiquei ressentido.'
          : 'Fiquei sujo e fedendo precisando de banho no banheiro.'
      );
      if (pet.hygiene < 25 && !pet.bubbleText) {
        setBubble(pet, getLocalPetLine(pet, 'dirty'), 'speech', 3.6);
      }
    }
  }

  if (
    pet.state !== 'PAINTING' &&
    pet.state !== 'INSPIRING' &&
    pet.state !== 'BROWSING' &&
    pet.state !== 'WRITING_DIARY' &&
    pet.state !== 'PLAYING_BALL'
  ) {
    pet.boredom = Math.min(100, pet.boredom + 1.1 * dt);
  }

  // Realistic affinity decay: -1 every 3 minutes (180s) ONLY after 10 minutes (600s) of complete inactivity
  const INACTIVITY_GRACE_SECONDS = 600;
  const INACTIVITY_DECAY_INTERVAL_SECONDS = 180;
  pet.secondsWithoutAttention = (pet.secondsWithoutAttention ?? 0) + dtReal;
  if (
    pet.secondsWithoutAttention >=
    INACTIVITY_GRACE_SECONDS + INACTIVITY_DECAY_INTERVAL_SECONDS
  ) {
    const overtime = pet.secondsWithoutAttention - INACTIVITY_GRACE_SECONDS;
    const ticks = Math.floor(overtime / INACTIVITY_DECAY_INTERVAL_SECONDS);
    pet.secondsWithoutAttention -= ticks * INACTIVITY_DECAY_INTERVAL_SECONDS;
    const prevAff = pet.affinity;
    pet.affinity = Math.max(0, pet.affinity - ticks);
    const actualLoss = Math.max(0, Math.round(prevAff - pet.affinity));
    if (actualLoss > 0) {
      setBubble(
        pet,
        `Ei... tô me sentindo meio esquecid${gm.suffixAO} aqui...`,
        'thought',
        3.4
      );
      pushPetMemory(pet, 'Fiquei esperando você interagir comigo por um bom tempo.');
      callbacks.onIdleAffinityDecay?.(actualLoss);
    }
  }
  if (pet.secondsWithoutAttention >= INACTIVITY_GRACE_SECONDS) {
    if (pet.hunger < 20 && pet.state !== 'EATING') {
      pet.affinity = Math.max(0, pet.affinity - 0.45 * dtReal);
    }
    if (pet.energy < 15 && pet.state !== 'SLEEPING') {
      pet.affinity = Math.max(0, pet.affinity - 0.35 * dtReal);
    }
  }

  // Sedentary health effect vs outdoor walking
  if (pet.state === 'BROWSING' && pet.activeComputerActivity === 'gaming') {
    pet.health = Math.max(10, pet.health - 0.8 * dt);
  } else if (pet.state === 'SLEEPING') {
    if (pet.workCount === 0 && pet.traits.preguicoso < 65) {
      pet.traits.preguicoso = Math.min(65, pet.traits.preguicoso + 0.14 * dt);
    }
  } else if (pet.state === 'WANDERING') {
    const lamps = furniture.filter((f) => f.type === 'nightstand_lamp');
    const nearLamp = lamps.some((l) => Math.hypot(l.x - pet.x, l.y - pet.y) <= 185);
    const hasLamp = lamps.length > 0;
    const lampMentalBonus = nearLamp ? 0.85 : hasLamp ? 0.28 : 0;
    const lampInspBonus = nearLamp ? 0.65 : hasLamp ? 0.22 : 0;
    pet.inspiration = Math.min(hasLamp ? 95 : 85, pet.inspiration + (0.4 + lampInspBonus) * dt);
    pet.mentalEnergy = Math.min(100, pet.mentalEnergy + (0.45 + lampMentalBonus) * dt);
    const zone = getZoneNameAt(pet.x, pet.y);
    if (zone === 'Quintal') {
      pet.health = Math.min(100, pet.health + 0.2 * dt);
    } else {
      pet.health = Math.max(15, pet.health - 0.08 * dt);
    }
    if (pet.workCount === 0 && pet.traits.preguicoso < 55) {
      pet.traits.preguicoso = Math.min(55, pet.traits.preguicoso + 0.06 * dt);
    }
  } else if (pet.state === 'INSPIRING' || pet.state === 'PAINTING') {
    pet.inspiration = Math.min(100, pet.inspiration + 12 * dt);
  }

  // Validate target furniture still exists
  if (pet.targetFurnitureId && pet.targetFurnitureId !== SEEK_PLAYER_TARGET_ID) {
    const stillExists = furniture.some((f) => f.id === pet.targetFurnitureId);
    if (
      !stillExists &&
      pet.state !== 'PAINTING' &&
      pet.state !== 'BROWSING' &&
      pet.state !== 'WRITING_DIARY'
    ) {
      pet.targetFurnitureId = null;
      pet.path = [];
      pet.state = 'WANDERING';
      pet.stateTimer = 0.5;
      pet.isLookingAtScreen = false;
    }
  }

  // Pause pet movement smoothly while the radial menu is open or shortly after interaction
  if (
    isRadialMenuOpen ||
    (pet.interactionPauseTimer > 0 &&
      (pet.state === 'WANDERING' ||
        pet.state === 'WALKING_TO_OBJECT' ||
        pet.state === 'CALLING_PLAYER'))
  ) {
    pet.vx = 0;
    pet.vy = 0;
    pet.isLookingAtScreen = true;
    return;
  }

  switch (pet.state) {
    case 'CALLING_PLAYER': {
      pet.vx = 0;
      pet.vy = 0;
      pet.isLookingAtScreen = true;
      pet.stateTimer -= dtReal;
      if (pet.stateTimer <= 0) {
        pet.isLookingAtScreen = false;
        pet.state = 'WANDERING';
        pet.stateTimer = 1.5;
      }
      return;
    }

    case 'EATING': {
      pet.vx = 0;
      pet.vy = 0;
      pet.isLookingAtScreen = false;
      pet.hunger = Math.min(100, pet.hunger + 22 * dt);
      pet.stateTimer -= dt;
      if (pet.stateTimer <= 0 || pet.hunger >= 96) {
        pet.state = 'WANDERING';
        pet.targetFurnitureId = null;
        pet.stateTimer = 2.0;
        setBubble(pet, 'Barriguinha cheia, que delícia!', 'speech', 3.0);
        callbacks.onFinishEating?.();
      }
      return;
    }

    case 'SLEEPING': {
      pet.vx = 0;
      pet.vy = 0;
      pet.isLookingAtScreen = false;
      const bedItem = furniture.find((f) => f.id === pet.targetFurnitureId);
      const isUltraBed = bedItem?.type === 'bed_comfy';
      const isComfyBed = bedItem?.type === 'bed';
      const isMat = bedItem?.type === 'mat';
      const sleepRate = isUltraBed ? 28 : isComfyBed ? 14 : isMat ? 9.5 : 5.5;
      const hasLamp = furniture.some((f) => f.type === 'nightstand_lamp');
      if (!pet.sleepEndTime) {
        const targetEnergy = bedItem ? 98 : 48;
        const needed = Math.max(8, targetEnergy - pet.energy);
        pet.sleepEndTime = nowMs + (needed / sleepRate) * 1000;
      } else if (timeScale > 1) {
        pet.sleepEndTime -= (dt - dtReal) * 1000;
      }

      pet.energy = Math.min(100, pet.energy + sleepRate * dt);
      pet.mentalEnergy = Math.min(
        100,
        pet.mentalEnergy + ((isUltraBed ? 24 : isComfyBed ? 17 : isMat ? 10 : 5) + (hasLamp ? 2.5 : 0)) * dt
      );
      if (hasLamp) {
        pet.inspiration = Math.min(100, pet.inspiration + 0.8 * dt);
      }
      pet.boredom = Math.max(0, pet.boredom - 1.5 * dt);
      if (
        pet.energy >= 96 ||
        (!bedItem && pet.energy >= 45) ||
        (pet.sleepEndTime && nowMs >= pet.sleepEndTime)
      ) {
        pet.energy = Math.max(pet.energy, bedItem ? 96 : 48);
        pet.state = 'WANDERING';
        pet.targetFurnitureId = null;
        pet.sleepEndTime = undefined;
        pet.stateTimer = 1.5;
        setBubble(pet, 'Dormi bem! Cabeça renovada!', 'speech', 2.8);
      }
      return;
    }

    case 'INSPIRING': {
      pet.vx = 0;
      pet.vy = 0;
      pet.isLookingAtScreen = false;
      pet.stateTimer -= dt;
      if (pet.stateTimer <= 0) {
        pet.state = 'PAINTING';
        pet.stateTimer = 3.5;
        pet.boredom = 0;
        pet.mentalEnergy = Math.max(0, pet.mentalEnergy - 18);
        pet.pendingDiaryEntry = true;
        setBubble(pet, 'Pintando minha nova obra...', 'thought', 5.0);
        callbacks.onStartPainting({ ...pet });
      }
      return;
    }

    case 'PAINTING': {
      pet.vx = 0;
      pet.vy = 0;
      pet.isLookingAtScreen = false;
      pet.stateTimer -= dtReal;
      if (pet.stateTimer <= 0 && !isPaintingApiBusy) {
        pet.state = 'WANDERING';
        pet.targetFurnitureId = null;
        pet.paintCooldown = Math.max(pet.paintCooldown, 60);
        pet.stateTimer = 2.0;
      }
      return;
    }

    case 'BROWSING': {
      pet.vx = 0;
      pet.vy = 0;
      pet.isLookingAtScreen = false;
      pet.boredom = Math.max(0, pet.boredom - 14 * dt);

      if (pet.activeComputerActivity === 'videos') {
        pet.mentalEnergy = Math.min(100, pet.mentalEnergy + 3.4 * dt);
      } else if (pet.activeComputerActivity === 'gaming') {
        pet.inspiration = Math.min(100, pet.inspiration + 4 * dt);
      }

      pet.stateTimer -= dtReal;
      if (
        pet.stateTimer <= 0 &&
        (pet.activeComputerActivity !== 'research' || !isDiscoveryApiBusy)
      ) {
        const finishedAct = pet.activeComputerActivity;
        pet.activeComputerActivity = null;
        pet.state = 'WANDERING';
        pet.targetFurnitureId = null;
        pet.computerCooldown = Math.max(pet.computerCooldown, 50);
        pet.stateTimer = 1.5;
        if (finishedAct === 'videos') {
          setBubble(pet, 'Que vídeo relaxante!', 'speech', 2.8);
        } else if (finishedAct === 'gaming') {
          addTraitWithBonus(pet, 'nerd', 1.5);
          setBubble(pet, 'Uhuul, bati meu recorde!', 'speech', 2.8);
        } else if (finishedAct === 'sus') {
          setBubble(pet, 'Ninguém viu nada... hehehe', 'thought', 2.6);
        }
      }
      return;
    }

    case 'WRITING_DIARY': {
      pet.vx = 0;
      pet.vy = 0;
      pet.isLookingAtScreen = false;
      pet.stateTimer -= dtReal;
      if (pet.stateTimer <= 0 && !isDiaryApiBusy) {
        pet.state = 'WANDERING';
        pet.targetFurnitureId = null;
        pet.diaryCooldown = Math.max(pet.diaryCooldown, 75);
        pet.pendingDiaryEntry = false;
        pet.stateTimer = 1.8;
        setBubble(pet, 'Pronto... segredinho guardado.', 'thought', 2.8);
      }
      return;
    }

    case 'PLAYING_BALL': {
      pet.vx = 0;
      pet.vy = 0;
      pet.isLookingAtScreen = false;
      pet.health = Math.min(100, pet.health + 4 * dt);
      pet.inspiration = Math.min(100, pet.inspiration + 5 * dt);
      pet.boredom = Math.max(0, pet.boredom - 12 * dt);
      pet.stateTimer -= dt;
      if (pet.stateTimer <= 0) {
        pet.state = 'WANDERING';
        pet.targetFurnitureId = null;
        pet.ballCooldown = 22;
        pet.stateTimer = 1.5;
        setBubble(pet, `Que partida boa! Tô cheio de saúde!`, 'speech', 2.8);
      }
      return;
    }

    case 'HARVESTING_GARDEN': {
      pet.vx = 0;
      pet.vy = 0;
      pet.stateTimer -= dt;
      if (pet.stateTimer <= 0) {
        const plot = gardenPlots.find((p) => p.id === pet.targetPlotId);
        if (plot && plot.seed && plot.stage === 3) {
          callbacks.onHarvestPlot(plot.id, plot.seed);
          if (plot.seed === 'golden') {
            pet.inspiration = Math.min(100, pet.inspiration + 12);
            setBubble(pet, 'Uau!! Colhi um fruto dourado (+140 moedas)!', 'speech', 3.4);
          } else if (plot.seed === 'sunflower') {
            pet.inspiration = Math.min(100, pet.inspiration + 20);
            pet.mentalEnergy = Math.min(100, pet.mentalEnergy + 14);
            setBubble(pet, 'Que girassol radiante!', 'speech', 3.0);
          } else {
            const hungerGain = plot.seed === 'tomato' ? 35 : 30;
            const healthGain = plot.seed === 'tomato' ? 18 : 15;
            pet.hunger = Math.min(100, pet.hunger + hungerGain);
            pet.health = Math.min(100, pet.health + healthGain);
            callbacks.onPlayEatSound();
            callbacks.onFinishEating?.();
            setBubble(pet, 'Fresquinho da horta! Delícia!', 'speech', 3.0);
          }
        }
        pet.targetPlotId = null;
        pet.state = 'WANDERING';
        pet.stateTimer = 1.5;
      }
      return;
    }

    case 'BATHING': {
      pet.vx = 0;
      pet.vy = 0;
      pet.isLookingAtScreen = false;
      const bathItem = furniture.find((f) => f.id === pet.targetFurnitureId);
      const bathType = bathItem?.type ?? 'shower_basic';
      const prevTimer = pet.stateTimer;
      pet.stateTimer -= dt;

      // Trigger periodic soothing water/bubble SFX roughly once per second
      if (Math.floor(prevTimer * 0.8) !== Math.floor(pet.stateTimer * 0.8)) {
        callbacks.onPlayBathWater?.(
          bathType === 'bathtub' || bathType === 'ofuro' ? 'tub' : 'shower'
        );
      }

      if (pet.stateTimer <= 0) {
        if (bathType === 'shower_basic') {
          pet.hygiene = Math.min(100, (pet.hygiene ?? 0) + 40);
        } else if (bathType === 'shower_electric') {
          pet.hygiene = Math.min(100, (pet.hygiene ?? 0) + 70);
          pet.mentalEnergy = Math.min(100, pet.mentalEnergy + 10);
        } else if (bathType === 'bathtub') {
          pet.hygiene = 100;
          pet.mentalEnergy = Math.min(100, pet.mentalEnergy + 20);
          addAffinityWithBonus(pet, 2);
        } else if (bathType === 'ofuro') {
          pet.hygiene = 100;
          pet.mentalEnergy = Math.min(100, pet.mentalEnergy + 35);
          pet.energy = Math.min(100, pet.energy + 15);
          addAffinityWithBonus(pet, 3);
        } else {
          pet.hygiene = Math.min(100, (pet.hygiene ?? 0) + 40);
        }

        if (pet.hunger > 0 && pet.grumpyTimer > 0 && pet.hygiene >= 25) {
          pet.grumpyTimer = Math.max(0, pet.grumpyTimer - 14);
        }
        pet.happyEyesTimer = Math.max(pet.happyEyesTimer, 1.8);
        pet.state = 'WANDERING';
        pet.targetFurnitureId = null;
        pet.stateTimer = 1.8;
        pushPetMemory(
          pet,
          bathItem
            ? `Tomei um banho delicioso no ${
                bathType === 'ofuro'
                  ? 'ofurô'
                  : bathType === 'bathtub'
                    ? 'banheira'
                    : bathType === 'shower_electric'
                      ? 'chuveiro elétrico'
                      : 'chuveiro'
              }!`
            : 'Tomei um banho caprichado no banheiro!'
        );
        setBubble(
          pet,
          bathType === 'ofuro'
            ? `Ofurô perfeito! Super relaxad${gm.suffixAO}!`
            : bathType === 'bathtub'
              ? `Banheira de espuma incrível!`
              : `Banho delicioso! Tô cheiros${gm.suffixAO}!`,
          'speech',
          3.4
        );
        if (bathItem) {
          callbacks.onFurnitureUsed?.(bathItem.id);
        }
        callbacks.onFinishBath?.(bathType);
      }
      return;
    }

    case 'HUNGRY_COMPLAINT': {
      pet.vx = 0;
      pet.vy = 0;
      pet.isLookingAtScreen = true;
      pet.stateTimer -= dt;

      // Only extreme survival (hunger === 0) triggers autonomous fridge raid
      if (pet.hunger <= 0) {
        const anyFridge = findClosestFurniture(pet, furniture, (f) => f.type === 'fridge');
        if (anyFridge) {
          pet.isLookingAtScreen = false;
          pet.targetFurnitureId = anyFridge.id;
          pet.path = findPath(pet, getApproachPoint(anyFridge));
          pet.state = 'WALKING_TO_OBJECT';
          setBubble(pet, 'Não aguento mais... vou assaltar a geladeira!!', 'speech', 3.2);
          return;
        }
      }

      if (pet.hunger >= 35) {
        pet.state = 'WANDERING';
        pet.stateTimer = 1.5;
        return;
      }

      if (pet.stateTimer <= 0) {
        pet.state = 'WANDERING';
        pet.stateTimer = 2.0;
        setBubble(pet, getLocalPetLine(pet, 'hungry'), 'speech', 3.6);
      }
      return;
    }

    case 'WALKING_TO_OBJECT': {
      pet.isLookingAtScreen = pet.targetFurnitureId === SEEK_PLAYER_TARGET_ID;
      const arrived = followPath(pet, dt, 128);
      if (arrived) {
        if (pet.targetFurnitureId === SEEK_PLAYER_TARGET_ID) {
          pet.targetFurnitureId = null;
          pet.state = 'CALLING_PLAYER';
          pet.stateTimer = 4.2;
          pet.isLookingAtScreen = true;
          pet.happyEyesTimer = Math.max(pet.happyEyesTimer, 2.2);
          return;
        }
        if (pet.activeWorkReward > 0) {
          pet.state = 'WORKING';
          return;
        }

        if (pet.targetPlotId) {
          const plot = gardenPlots.find((p) => p.id === pet.targetPlotId);
          if (plot && plot.seed && plot.stage === 3) {
            pet.state = 'HARVESTING_GARDEN';
            pet.stateTimer = 2.0;
            setBubble(
              pet,
              plot.seed === 'sunflower' ? 'Admirando o girassol...' : 'Colhendo da horta!',
              'thought',
              2.0
            );
            return;
          }
          pet.targetPlotId = null;
          pet.state = 'WANDERING';
          return;
        }

        const target = furniture.find((f) => f.id === pet.targetFurnitureId);
        if (!target) {
          pet.state = 'WANDERING';
          pet.targetFurnitureId = null;
          pet.stateTimer = 1.0;
          return;
        }

        if (target.type === 'fridge') {
          // Extreme survival fridge raid when hunger hits 0%
          if (pet.hunger <= 0) {
            callbacks.onExtremeFridgeRaid?.(target.id);
            callbacks.onPlayEatSound();
            pet.hunger = 38;
            pet.affinity = Math.max(0, pet.affinity - 10);
            pet.grumpyTimer = Math.max(pet.grumpyTimer, 24);
            pet.pendingDiaryEntry = true;
            pet.state = 'EATING';
            pet.stateTimer = 2.6;
            pushPetMemory(
              pet,
              'Minha fome chegou a 0% e tive que assaltar a geladeira sozinho! Fiquei muito chateado (-10 Afinidade).'
            );
            setBubble(pet, 'Assaltei a geladeira de tanta fome! (-10 Afinidade)', 'speech', 4.2);
          } else {
            pet.state = 'WANDERING';
            pet.targetFurnitureId = null;
            pet.stateTimer = 1.5;
            setBubble(pet, getLocalPetLine(pet, 'hungry'), 'speech', 3.4);
          }
        } else if (target.type === 'bed_comfy' || target.type === 'bed' || target.type === 'mat') {
          if (typeof target.noveltyBoost === 'number' && target.noveltyBoost > 0) {
            target.noveltyBoost = Math.max(0, target.noveltyBoost - 0.55);
          }
          const rate = target.type === 'bed_comfy' ? 28 : target.type === 'bed' ? 14 : 9.5;
          const needed = Math.max(10, 98 - pet.energy);
          pet.state = 'SLEEPING';
          pet.stateTimer = 6.0;
          pet.sleepEndTime = nowMs + (needed / rate) * 1000;
          setBubble(pet, 'Zzz...', 'thought', 3.2);
        } else if (target.type === 'easel') {
          recordActivityUse(pet, 'easel', target);
          pet.state = 'INSPIRING';
          pet.stateTimer = 1.6;
          setBubble(pet, 'Tive uma ideia brilhante!', 'thought', 2.4);
        } else if (target.type === 'ball') {
          recordActivityUse(pet, 'ball', target);
          callbacks.onPlayKickSound();
          pet.state = 'PLAYING_BALL';
          pet.stateTimer = 3.8;
          setBubble(pet, 'Chuta pro gol!', 'speech', 3.2);
        } else if (target.type === 'computer') {
          if (target.isBroken || utilitiesCut) {
            pet.state = 'WANDERING';
            pet.targetFurnitureId = null;
            pet.stateTimer = 1.5;
            setBubble(
              pet,
              target.isBroken ? 'O computador quebrou!' : 'Sem energia para usar o PC!',
              'speech',
              3.2
            );
            return;
          }
          recordActivityUse(pet, 'computer', target);
          callbacks.onFurnitureUsed?.(target.id);
          const activity = chooseComputerActivity(pet, !isDiscoveryApiBusy);
          pet.activeComputerActivity = activity;
          pet.state = 'BROWSING';
          pet.stateTimer = 5.2;
          pet.boredom = Math.max(0, pet.boredom - 30);

          if (activity === 'gaming') {
            setBubble(pet, '🎮', 'icon', 5.2);
          } else if (activity === 'videos') {
            setBubble(pet, '▶️', 'icon', 5.2);
          } else if (activity === 'sus') {
            setBubble(pet, '👀', 'icon', 5.4);
          } else {
            pet.mentalEnergy = Math.max(0, pet.mentalEnergy - 12);
            setBubble(pet, '🔍', 'icon', 5.2);
            callbacks.onStartDiscovery({ ...pet });
          }
        } else if (target.type === 'diary') {
          recordActivityUse(pet, 'diary', target);
          pet.state = 'WRITING_DIARY';
          pet.stateTimer = 3.4;
          pet.mentalEnergy = Math.max(0, pet.mentalEnergy - 10);
          pet.pendingDiaryEntry = false;
          setBubble(pet, 'Escrevendo no meu diário secreto...', 'thought', 3.4);
          callbacks.onStartDiary({ ...pet });
        } else if (isBathFurniture(target.type)) {
          if (target.isBroken || (utilitiesCut && isBlockedByUtilityCut(target.type))) {
            pet.state = 'WANDERING';
            pet.targetFurnitureId = null;
            pet.stateTimer = 1.5;
            setBubble(
              pet,
              target.isBroken
                ? 'Esse banho está quebrado!'
                : 'Água/luz cortada! Pague a conta no Correio!',
              'speech',
              3.4
            );
            return;
          }
          if (typeof target.noveltyBoost === 'number' && target.noveltyBoost > 0) {
            target.noveltyBoost = Math.max(0, target.noveltyBoost - 0.65);
          }
          callbacks.onPlayBathWater?.(
            target.type === 'bathtub' || target.type === 'ofuro' ? 'tub' : 'shower'
          );
          pet.state = 'BATHING';
          pet.stateTimer = target.type === 'ofuro' || target.type === 'bathtub' ? 4.2 : 3.4;
          setBubble(
            pet,
            target.type === 'ofuro'
              ? 'Que ofurô quentinho e relaxante...'
              : target.type === 'bathtub'
                ? 'Banho de espuma!!'
                : 'Tomando um banho caprichado!',
            'thought',
            3.6
          );
        }
      }
      return;
    }

    case 'WANDERING':
    default: {
      pet.isLookingAtScreen = false;

      // Priority 1: EXTREME SURVIVAL ONLY — if hunger reaches 0%, pet raids the fridge alone (-10 Affinity)
      if (pet.hunger <= 0) {
        const anyFridge = findClosestFurniture(pet, furniture, (f) => f.type === 'fridge');
        if (anyFridge) {
          pet.targetFurnitureId = anyFridge.id;
          pet.path = findPath(pet, getApproachPoint(anyFridge));
          pet.state = 'WALKING_TO_OBJECT';
          setBubble(pet, 'Fome 0%!! Vou assaltar a geladeira!', 'speech', 3.4);
          return;
        }
        // Fallback if player sold all fridges
        callbacks.onExtremeFridgeRaid?.(null);
        callbacks.onPlayEatSound();
        pet.hunger = 30;
        pet.affinity = Math.max(0, pet.affinity - 10);
        pet.grumpyTimer = Math.max(pet.grumpyTimer, 24);
        pet.pendingDiaryEntry = true;
        pushPetMemory(pet, 'Passei tanta fome (0%) que revirei a cozinha sozinho (-10 Afinidade).');
        setBubble(pet, 'Morrendo de fome! (-10 Afinidade)', 'speech', 3.8);
        return;
      }

      // Hungry (< 35%): never eats on its own — just asks player verbally
      if (pet.hunger < 35 && !pet.bubbleText && Math.random() < 0.025) {
        setBubble(pet, getLocalPetLine(pet, 'hungry'), 'speech', 3.6);
      }

      // Priority 3: Energy < 30% (prefers Cama Confortável > Cama Macia > Cama Simples)
      if (
        pet.energy < 30 ||
        (pet.mentalEnergy < 12 &&
          furniture.some((f) => f.type === 'bed_comfy' || f.type === 'bed' || f.type === 'mat'))
      ) {
        const ultraBed = findClosestFurniture(pet, furniture, (f) => f.type === 'bed_comfy');
        const comfyBed = findClosestFurniture(pet, furniture, (f) => f.type === 'bed');
        const mat = findClosestFurniture(pet, furniture, (f) => f.type === 'mat');
        const sleepSpot = ultraBed ?? comfyBed ?? mat;
        if (sleepSpot) {
          pet.targetFurnitureId = sleepSpot.id;
          pet.path = findPath(pet, getApproachPoint(sleepSpot));
          pet.state = 'WALKING_TO_OBJECT';
          setBubble(
            pet,
            pet.mentalEnergy < 12 ? 'Cabecinha cansada... indo descansar.' : 'Que soninho... indo deitar.',
            'thought',
            2.8
          );
          return;
        } else if (pet.energy < 16) {
          pet.state = 'SLEEPING';
          pet.targetFurnitureId = null;
          pet.path = [];
          pet.sleepEndTime = nowMs + ((48 - pet.energy) / 5.5) * 1000;
          setBubble(pet, 'Queria uma cama macia... Zzz', 'thought', 3.4);
          return;
        }
      }

      // Priority 3.2: Hygiene < 40% -> seek working bath fixture inside Banheiro
      if ((pet.hygiene ?? 100) < 40) {
        const isUsableBath = (f: PlacedFurniture) =>
          !f.isBroken && !(utilitiesCut && isBlockedByUtilityCut(f.type));
        const bestBath =
          findClosestFurniture(pet, furniture, (f) => f.type === 'ofuro' && isUsableBath(f)) ??
          findClosestFurniture(pet, furniture, (f) => f.type === 'bathtub' && isUsableBath(f)) ??
          findClosestFurniture(pet, furniture, (f) => f.type === 'shower_electric' && isUsableBath(f)) ??
          findClosestFurniture(pet, furniture, (f) => f.type === 'shower_basic' && isUsableBath(f));
        if (bestBath) {
          pet.targetFurnitureId = bestBath.id;
          pet.path = findPath(pet, getApproachPoint(bestBath));
          pet.state = 'WALKING_TO_OBJECT';
          setBubble(pet, 'Hora de tomar banho no banheiro!', 'thought', 2.8);
          return;
        }
      }

      // Priority 3.5: Proactive affectionate walk-up when Mental < 40%
      if (
        pet.mentalEnergy < 40 &&
        pet.affectionSeekCooldown <= 0 &&
        pet.affinity >= 26 &&
        pet.hunger >= 35 &&
        pet.energy >= 30
      ) {
        startPetAffectionWalk(pet, 'low_mental');
        return;
      }

      // Priority 4: Autonomous Hardworking Habit (quick side-gig if Trabalhador >= 45 & low coins)
      if (
        pet.traits.trabalhador >= 45 &&
        pet.affinity >= 26 &&
        coins < 25 &&
        pet.hunger > 35 &&
        pet.energy > 42 &&
        pet.workCooldown <= 0
      ) {
        pet.activeWorkReward = getScaledWorkReward(18, pet.careerXp ?? 0);
        pet.activeWorkLabel = 'Entregador Autônomo';
        pet.activeWorkXp = 12;
        pet.stateTimer = 60;
        pet.workStartTime = nowMs;
        pet.workDurationMs = 60 * 1000;
        pet.workEndTime = nowMs + 60 * 1000;
        pet.workCount += 1;
        pet.energy = Math.max(15, pet.energy - 12);
        pet.path = findPath(pet, { x: WORK_GATE.approachX, y: WORK_GATE.approachY });
        pet.state = 'WALKING_TO_OBJECT';
        pushPetMemory(pet, 'Fui trabalhar sozinho porque as moedas estavam acabando!');
        setBubble(pet, 'Moedas acabando! Indo fazer um bico rápido!', 'speech', 3.2);
        return;
      }

      // Novelty attraction for a newly placed cozy bed or bathroom fixture
      const novelBath = findClosestFurniture(
        pet,
        furniture,
        (f) =>
          isBathFurniture(f.type) &&
          !f.isBroken &&
          !(utilitiesCut && isBlockedByUtilityCut(f.type)) &&
          (f.noveltyBoost ?? 0) > 0.55
      );
      if (novelBath && (pet.hygiene ?? 100) < 92) {
        pet.targetFurnitureId = novelBath.id;
        pet.path = findPath(pet, getApproachPoint(novelBath));
        pet.state = 'WALKING_TO_OBJECT';
        setBubble(pet, 'Novo item no banheiro! Vou testar!', 'speech', 2.8);
        return;
      }

      const novelBed = findClosestFurniture(
        pet,
        furniture,
        (f) =>
          (f.type === 'bed_comfy' || f.type === 'bed' || f.type === 'mat') &&
          (f.noveltyBoost ?? 0) > 0.55
      );
      if (novelBed && pet.energy < 94) {
        pet.targetFurnitureId = novelBed.id;
        pet.path = findPath(pet, getApproachPoint(novelBed));
        pet.state = 'WALKING_TO_OBJECT';
        setBubble(pet, 'Cama nova! Deixa eu testar!', 'speech', 2.8);
        return;
      }

      // Priority 5: Organic Personality + Novelty + Natural Saturation Free Will + Rain Awareness
      const isRaining = weather === 'rainy';
      const candidates: Array<{
        key: LeisureActivityKey;
        score: number;
        item?: PlacedFurniture;
        plot?: GardenPlot;
        thought: string;
        isNovel: boolean;
      }> = [];

      const ripeSunflower = gardenPlots.find((p) => p.stage === 3 && p.seed === 'sunflower');
      if (ripeSunflower && !isRaining && pet.boredom > 18) {
        candidates.push({
          key: 'garden',
          plot: ripeSunflower,
          score:
            18 + pet.traits.carinhoso * 0.55 + pet.traits.artistico * 0.4 + pet.boredom * 0.25,
          thought: 'Olha que girassol lindo!',
          isNovel: false,
        });
      }

      const diary = findClosestFurniture(pet, furniture, (f) => f.type === 'diary');
      if (
        diary &&
        pet.mentalEnergy > 10 &&
        pet.diaryCooldown <= 0 &&
        !isDiaryApiBusy &&
        (pet.pendingDiaryEntry || pet.boredom > 36 || (diary.noveltyBoost ?? 0) > 0.45)
      ) {
        const novelty = diary.noveltyBoost ?? 0;
        candidates.push({
          key: 'diary',
          item: diary,
          score:
            16 +
            (pet.pendingDiaryEntry ? 36 : 0) +
            (isRaining ? 12 : 0) +
            pet.traits.filosofo * 0.75 +
            pet.traits.carinhoso * 0.4 +
            pet.boredom * 0.2 +
            novelty * 135,
          thought: novelty > 0.45 ? 'Diário novo! Vou estrear!' : 'Vou anotar meus pensamentos...',
          isNovel: novelty > 0.45,
        });
      }

      const ball = findClosestFurniture(pet, furniture, (f) => f.type === 'ball');
      if (
        ball &&
        !isRaining &&
        pet.ballCooldown <= 0 &&
        (pet.health < 84 || pet.boredom > 32 || (ball.noveltyBoost ?? 0) > 0.45)
      ) {
        const novelty = ball.noveltyBoost ?? 0;
        candidates.push({
          key: 'ball',
          item: ball,
          score:
            20 +
            (100 - pet.health) * 0.9 +
            (100 - pet.traits.preguicoso) * 0.35 +
            pet.traits.trabalhador * 0.25 +
            pet.boredom * 0.35 +
            novelty * 145,
          thought: novelty > 0.45 ? 'Bola nova! Bora chutar!' : 'Vou bater uma bolinha!',
          isNovel: novelty > 0.45,
        });
      }

      const computer = findClosestFurniture(
        pet,
        furniture,
        (f) => f.type === 'computer' && !f.isBroken && !utilitiesCut
      );
      if (
        computer &&
        pet.computerCooldown <= 0 &&
        !isDiscoveryApiBusy &&
        (pet.boredom > 24 || pet.traits.nerd >= 65 || (computer.noveltyBoost ?? 0) > 0.45)
      ) {
        const novelty = computer.noveltyBoost ?? 0;
        const gamerBonus = pet.traits.nerd >= 65 ? (pet.traits.nerd - 60) * 1.45 : 0;
        candidates.push({
          key: 'computer',
          item: computer,
          score:
            22 +
            (isRaining ? 18 : 0) +
            pet.traits.nerd * 1.15 +
            pet.traits.curioso * 0.55 +
            pet.traits.preguicoso * 0.35 +
            pet.boredom * 0.3 +
            gamerBonus +
            novelty * 145,
          thought: novelty > 0.45 ? 'PC novo!! Quero testar tudo!' : 'Vou dar uma olhada no PC!',
          isNovel: novelty > 0.45,
        });
      }

      const easel = findClosestFurniture(pet, furniture, (f) => f.type === 'easel');
      if (
        easel &&
        pet.mentalEnergy > 10 &&
        pet.paintCooldown <= 0 &&
        !isPaintingApiBusy &&
        (pet.boredom > 34 || (easel.noveltyBoost ?? 0) > 0.45)
      ) {
        const novelty = easel.noveltyBoost ?? 0;
        candidates.push({
          key: 'easel',
          item: easel,
          score:
            20 +
            (isRaining ? 18 : 0) +
            pet.traits.artistico * 1.1 +
            pet.inspiration * 0.4 +
            pet.boredom * 0.35 +
            novelty * 145,
          thought: novelty > 0.45 ? 'Cavalete novo! Vou pintar já!' : 'Deu vontade de desenhar!',
          isNovel: novelty > 0.45,
        });
      }

      const hasUrgentNovelty = candidates.some((c) => c.isNovel);
      const readyToDecide =
        candidates.length > 0 &&
        (hasUrgentNovelty || pet.path.length === 0 || pet.boredom > 46);

      if (readyToDecide) {
        const weighted = candidates.map((cand) => {
          const sat = pet.satiationMap?.[cand.key] ?? 0;
          const isConsecutive = pet.lastUsedActivityType === cand.key;
          const consecPenalty = isConsecutive
            ? Math.min(0.62, (pet.consecutiveUseCount || 1) * 0.22)
            : 0;
          let totalPenalty = Math.min(0.88, sat * 0.65 + consecPenalty);

          // Exception: high Gamer/Nerd pets can stay hooked on the PC naturally
          if (cand.key === 'computer' && pet.traits.nerd >= 65) {
            totalPenalty *= 0.22;
          }

          const adjusted = Math.max(1.5, cand.score * Math.max(0.12, 1 - totalPenalty));
          return {
            cand,
            weight: Math.pow(adjusted, 1.3),
          };
        });

        const totalWeight = weighted.reduce((acc, w) => acc + w.weight, 0);
        let roll = Math.random() * totalWeight;
        let chosen = weighted[0].cand;
        for (const entry of weighted) {
          roll -= entry.weight;
          if (roll <= 0) {
            chosen = entry.cand;
            break;
          }
        }

        if (chosen.plot) {
          recordActivityUse(pet, 'garden');
          pet.targetPlotId = chosen.plot.id;
          pet.path = findPath(pet, { x: chosen.plot.x, y: chosen.plot.y + 38 });
          pet.state = 'WALKING_TO_OBJECT';
          setBubble(pet, chosen.thought, 'thought', 2.6);
          return;
        }
        if (chosen.item) {
          pet.targetFurnitureId = chosen.item.id;
          pet.path = findPath(pet, getApproachPoint(chosen.item));
          pet.state = 'WALKING_TO_OBJECT';
          setBubble(pet, chosen.thought, chosen.isNovel ? 'speech' : 'thought', 2.8);
          return;
        }
      }

      // If raining and pet is outside in the yard, head back inside cozy house!
      if (isRaining && getZoneNameAt(pet.x, pet.y) === 'Quintal' && pet.path.length === 0) {
        const indoorTarget =
          Math.random() < 0.45
            ? INDOOR_WINDOW_SPOTS[Math.floor(Math.random() * INDOOR_WINDOW_SPOTS.length)]
            : getRandomIndoorWalkablePoint();
        pet.path = findPath(pet, indoorTarget);
        setBubble(pet, 'Chuva lá fora! Melhor ficar dentro de casa.', 'thought', 3.0);
        return;
      }

      // Default Wander
      if (pet.path.length > 0) {
        const reached = followPath(pet, dt, 98);
        if (reached) {
          pet.stateTimer = 1.6 + Math.random() * 2.4;
          if (!pet.bubbleText && Math.random() < 0.45) {
            if ((pet.hygiene ?? 100) < 25) {
              setBubble(pet, getLocalPetLine(pet, 'dirty'), 'speech', 3.2);
            } else if (pet.grumpyTimer > 0 || pet.affinity < 26) {
              setBubble(pet, getLocalPetLine(pet, 'grumpy_wander'), 'speech', 3.0);
            } else if (isRaining) {
              const rainThought =
                WANDER_THOUGHTS_RAIN[Math.floor(Math.random() * WANDER_THOUGHTS_RAIN.length)];
              setBubble(pet, rainThought, 'thought', 3.2);
            } else {
              const zone = getZoneNameAt(pet.x, pet.y);
              const pool =
                timeOfDay === 'night'
                  ? [...WANDER_THOUGHTS_NIGHT, `Adoro ficar aqui no ${zone}.`]
                  : [...WANDER_THOUGHTS_DAY, `Dando uma voltinha por: ${zone}.`];
              setBubble(
                pet,
                pool[Math.floor(Math.random() * pool.length)],
                'thought',
                3.2
              );
            }
          }
        }
      } else {
        pet.vx = 0;
        pet.vy = 0;
        pet.stateTimer -= dt;
        if (pet.stateTimer <= 0) {
          const dest = isRaining
            ? Math.random() < 0.4
              ? INDOOR_WINDOW_SPOTS[Math.floor(Math.random() * INDOOR_WINDOW_SPOTS.length)]
              : getRandomIndoorWalkablePoint()
            : getRandomWalkablePoint();
          pet.path = findPath(pet, dest);
          pet.stateTimer = 2.0 + Math.random() * 2.5;
        }
      }
    }
  }
}

function followPath(pet: PetState, dt: number, speed: number): boolean {
  if (pet.path.length === 0) {
    pet.vx = 0;
    pet.vy = 0;
    return true;
  }

  const target = pet.path[0];
  const dx = target.x - pet.x;
  const dy = target.y - pet.y;
  const dist = Math.hypot(dx, dy);

  if (dist < 6) {
    pet.x = target.x;
    pet.y = target.y;
    pet.path.shift();
    if (pet.path.length === 0) {
      pet.vx = 0;
      pet.vy = 0;
      return true;
    }
    return false;
  }

  const step = Math.min(dist, speed * dt);
  const nx = dx / dist;
  const ny = dy / dist;

  pet.vx = nx * speed;
  pet.vy = ny * speed;
  pet.x += nx * step;
  pet.y += ny * step;
  pet.walkCycle += dt * (speed / 24);

  pet.lookX += (nx - pet.lookX) * Math.min(1, dt * 10);
  pet.lookY += (ny - pet.lookY) * Math.min(1, dt * 10);

  return false;
}
