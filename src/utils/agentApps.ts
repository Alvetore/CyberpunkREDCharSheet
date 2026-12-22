import { Character, GearItem, RollResult } from '../types/character';
import { Language } from '../locales/i18n';
import {
  AGENT_APP_IDS,
  AGENT_APPS_BY_ID,
  AGENT_HACKING_DVS,
  AgentAppCatalogEntry,
  PREINSTALLED_AGENT_APPS,
} from '../data/agentAppsCatalog';
import { GEAR_CATALOG } from '../data/gearCatalog';

export type AgentQuality = 'Poor' | 'Standard' | 'Excellent';

export interface DetectedAgent {
  id: string;
  name: string;
  source: 'gear' | 'cyberware';
  isInternal: boolean;
  quality: AgentQuality;
  hackDvRemote: number | null;
  hackDvPhysical: number | null;
  hasMerlynBonus: boolean;
  storage?: GearItem['storage'];
}

export interface AgentSummary {
  agents: DetectedAgent[];
  hasAgent: boolean;
  hasExternalAgent: boolean;
  hasOnlyInternalAgent: boolean;
  apps: GearItem[];
  activeApps: GearItem[];
  hasMoarSaai: boolean;
  hasCityDatabase: boolean;
  hasEncourager: boolean;
  hasGuardBox: boolean;
  guardBoxBlocked: boolean;
  librarySearchBonus: number;
  wardrobeMerlynBonus: number;
  localExpertBonus: number;
  monthlySubscriptionEb: number;
}

const SOFTWARE_CATALOG_IDS = new Set([
  ...AGENT_APP_IDS,
  ...GEAR_CATALOG.filter((item) => item.section === 'software').map((item) => item.id),
]);

const AGENT_APP_CATEGORIES = new Set([
  'софт для агента',
  'приложения для агента',
  'приложение для агента',
  'agent software',
  'agent app',
  'agent apps',
]);

const MOAR_SAAI_ID = 'gear-catalog-d30465e55c49a42a';
const ENCOURAGER_ID = 'gear-catalog-d7f1d6d13f8335d5';
const GUARD_BOX_ID = 'gear-catalog-e63886a96570c4a7';
const CITY_DB_ID = 'gear-catalog-c394c225030fb29f';
const HUSTOOL_ID = 'gear-catalog-2d5e979575b2a8e8';

const KNOWN_AGENT_GEAR: Record<string, { quality: AgentQuality; isInternal: boolean; merlyn?: boolean }> = {
  'gear-catalog-f6397c948a243197': { quality: 'Poor', isInternal: false },
  'cat-gear-1': { quality: 'Standard', isInternal: false },
  'gear-catalog-2f0990db1931c1d3': { quality: 'Excellent', isInternal: false },
  'gear-catalog-c89e8322882a71f2': { quality: 'Poor', isInternal: false }, // Segotari Double Agent
  'gear-catalog-4dfeb9a6e9e7a735': { quality: 'Standard', isInternal: false }, // Zetatech Grade A
  'gear-catalog-b8fc54e06ebe7a86': { quality: 'Excellent', isInternal: false }, // Zetatech Grade A-Plus
  'gear-catalog-0a8f1623a3eba1d2': { quality: 'Excellent', isInternal: false, merlyn: true }, // Wyzard Technologies Merlyn
  'gear-catalog-d191294d79bc062d': { quality: 'Poor', isInternal: true }, // MediaWare BrainGen
  'gear-catalog-4818f79601b06d04': { quality: 'Standard', isInternal: true }, // Raven Microcybernetics Drake
  'gear-catalog-3eee587afa224476': { quality: 'Excellent', isInternal: true }, // EBM PiR2
  'gear-catalog-ac7bed89adcc9d02': { quality: 'Excellent', isInternal: true }, // Rocklin Augmentics Neuron
};

const NON_AGENT_DEVICE_IDS = new Set([
  'gear-catalog-e13a5883fdc887d2', // Взломщик (Agent Cracker — explicitly does NOT function as an Agent)
  'gear-catalog-b6a83e5d20de5e99', // Свисток для Обработки (Cyberdeck hardware)
]);

export function isAgentApp(item: Pick<GearItem, 'catalogId' | 'category'>): boolean {
  if (item.catalogId && SOFTWARE_CATALOG_IDS.has(item.catalogId)) return true;
  return AGENT_APP_CATEGORIES.has((item.category || '').trim().toLowerCase());
}

export function getAgentAppDefinition(item: Pick<GearItem, 'catalogId' | 'name'>): AgentAppCatalogEntry | undefined {
  if (item.catalogId && AGENT_APPS_BY_ID.has(item.catalogId)) {
    return AGENT_APPS_BY_ID.get(item.catalogId);
  }
  const normalized = item.name.trim().toLowerCase();
  return [...AGENT_APPS_BY_ID.values()].find(
    (entry) => entry.nameRu.toLowerCase() === normalized || entry.nameEn.toLowerCase() === normalized
  );
}

export function displayAgentAppName(item: GearItem, lang: Language): string {
  const def = getAgentAppDefinition(item);
  if (def) return lang === 'ru' ? def.nameRu : def.nameEn;
  return item.name;
}

export function displayAgentAppDescription(item: GearItem, lang: Language): string {
  const def = getAgentAppDefinition(item);
  if (def && !item.notes.trim()) return lang === 'ru' ? def.descriptionRu : def.descriptionEn;
  // When item comes directly from catalog unchanged, prefer the book translation
  if (def && item.catalogId === def.id) {
    return lang === 'ru' ? def.descriptionRu : def.descriptionEn;
  }
  return item.notes;
}

function inferAgentQuality(name: string, costEb?: number): AgentQuality {
  const lower = name.toLowerCase();
  if (/плох|poor|double agent|braingen/i.test(lower)) return 'Poor';
  if (/отличн|excellent|merlyn|a-plus|pir2|neuron/i.test(lower)) return 'Excellent';
  if (/стандарт|обычн|standard|grade a\b|drake|watch-man/i.test(lower)) return 'Standard';
  if (typeof costEb === 'number') {
    if (costEb <= 50) return 'Poor';
    if (costEb >= 500) return 'Excellent';
  }
  return 'Standard';
}

export function detectCharacterAgents(character: Character): DetectedAgent[] {
  const agents: DetectedAgent[] = [];

  for (const item of character.gear) {
    if (item.quantity <= 0 || isAgentApp(item)) continue;
    if (item.catalogId && NON_AGENT_DEVICE_IDS.has(item.catalogId)) continue;
    if (/взломщик|cracker|свисток|whistle|одноразов|disposable/i.test(item.name)) continue;

    const known = item.catalogId ? KNOWN_AGENT_GEAR[item.catalogId] : undefined;
    const looksLikeAgent =
      !!known ||
      /(^|[\s«"(])агент([а-яё]|$|[\s»"),.:;!?])|(^|[\s"(])agent\b|double agent|zetatech grade a|wyzard.*merlyn|braingen|ebm pir2|rocklin.*neuron|raven.*drake/i.test(
        item.name
      );

    if (!looksLikeAgent) continue;

    const quality = known?.quality ?? inferAgentQuality(item.name, item.costEb);
    const isInternal = known?.isInternal ?? /внутренн|internal|braingen|pir2|neuron|drake/i.test(item.name);
    const dvs = AGENT_HACKING_DVS[quality];
    agents.push({
      id: item.id,
      name: item.name,
      source: 'gear',
      isInternal,
      quality,
      hackDvRemote: isInternal ? null : dvs.remote,
      hackDvPhysical: isInternal ? null : dvs.physical,
      hasMerlynBonus: known?.merlyn ?? /merlyn/i.test(item.name),
      storage: item.storage,
    });
  }

  for (const cw of character.cyberware) {
    if (cw.isInstalled === false) continue;
    const text = `${cw.name} ${cw.description || ''}`;
    const isInternalCyberAgent =
      /внутренн[а-яё]*\s+агент|internal\s+agent|psiberstuff\s+watch-man|mediaware\s+braingen|raven\s+microcybernetics\s+drake|ebm\s+pir2|rocklin\s+augmentics\s+neuron/i.test(
        cw.name
      ) || /полнофункциональный агент|встроенный агент/i.test(text);

    if (!isInternalCyberAgent) continue;

    const quality = inferAgentQuality(cw.name, cw.costEb);
    agents.push({
      id: cw.id,
      name: cw.name,
      source: 'cyberware',
      isInternal: true,
      quality,
      hackDvRemote: null,
      hackDvPhysical: null,
      hasMerlynBonus: false,
    });
  }

  return agents;
}

function matchesApp(item: GearItem, id: string, pattern: RegExp): boolean {
  return item.catalogId === id || pattern.test(item.name);
}

export function getAgentSummary(character: Character): AgentSummary {
  const agents = detectCharacterAgents(character);
  const apps = character.gear.filter(isAgentApp);
  const activeApps = apps.filter((app) => app.isActive !== false && app.quantity > 0);
  const hasAgent = agents.length > 0;
  const hasExternalAgent = agents.some((agent) => !agent.isInternal);
  const hasOnlyInternalAgent = hasAgent && !hasExternalAgent;

  const hasMoarSaai = activeApps.some((app) => matchesApp(app, MOAR_SAAI_ID, /больше\s+саии|moarsaai/i));
  const hasCityDatabase = activeApps.some((app) => matchesApp(app, CITY_DB_ID, /городская\s+база\s+данных|city\s+database/i));
  const hasEncourager = activeApps.some((app) => matchesApp(app, ENCOURAGER_ID, /вдохновитель|encourager/i));
  const hasGuardBox = activeApps.some((app) => matchesApp(app, GUARD_BOX_ID, /охранн[а-яё]*\s+бокс|guardbox/i));

  const librarySearchBonus = hasAgent ? (hasMoarSaai ? 3 : 2) : 0;
  const wardrobeMerlynBonus = agents.some((agent) => agent.hasMerlynBonus && !agent.storage) ? 1 : 0;
  const localExpertBonus = hasAgent && hasCityDatabase ? 1 : 0;
  const monthlySubscriptionEb = activeApps
    .filter((app) => app.billingPeriod === 'monthly')
    .reduce((sum, app) => sum + (app.costEb || 0), 0);

  return {
    agents,
    hasAgent,
    hasExternalAgent,
    hasOnlyInternalAgent,
    apps,
    activeApps,
    hasMoarSaai,
    hasCityDatabase,
    hasEncourager,
    hasGuardBox,
    guardBoxBlocked: hasGuardBox && hasOnlyInternalAgent,
    librarySearchBonus,
    wardrobeMerlynBonus,
    localExpertBonus,
    monthlySubscriptionEb,
  };
}

export type AgentAppError = 'name' | 'price' | 'funds' | 'duplicate';

export function agentAppErrorMessage(error: AgentAppError, lang: Language): string {
  const ru = lang === 'ru';
  switch (error) {
    case 'name':
      return ru ? 'Укажите название приложения.' : 'Enter an app name.';
    case 'price':
      return ru ? 'Укажите корректную неотрицательную цену.' : 'Enter a valid nonnegative price.';
    case 'funds':
      return ru ? 'Недостаточно евродолларов!' : 'Not enough Eurodollars!';
    case 'duplicate':
      return ru ? 'Это приложение уже есть на вашем Агенте.' : 'This app is already on your Agent.';
  }
}

export function catalogAppToGearItem(entry: AgentAppCatalogEntry, lang: Language): GearItem {
  return {
    id: 'gear-' + crypto.randomUUID(),
    catalogId: entry.id,
    name: lang === 'ru' ? entry.nameRu : entry.nameEn,
    category: 'Софт для агента',
    quantity: 1,
    costEb: entry.costEb,
    billingPeriod: entry.billingPeriod,
    priceLabel: `${entry.costEb} eb (${lang === 'ru' ? entry.priceCategoryRu : entry.priceCategoryEn})`,
    notes: lang === 'ru' ? entry.descriptionRu : entry.descriptionEn,
    sourceUrl: entry.sourceUrl,
    isActive: true,
  };
}

export function addAgentApp(
  character: Character,
  draft: {
    catalogId?: string;
    name: string;
    costEb: number;
    billingPeriod?: 'monthly';
    notes: string;
    sourceUrl?: string;
    priceLabel?: string;
  },
  purchase: boolean
): { character?: Character; error?: AgentAppError } {
  const trimmedName = draft.name.trim();
  if (!trimmedName) return { error: 'name' };
  if (!Number.isFinite(draft.costEb) || draft.costEb < 0) return { error: 'price' };

  const alreadyOwned = character.gear.some(
    (item) =>
      isAgentApp(item) &&
      ((draft.catalogId && item.catalogId === draft.catalogId) ||
        item.name.trim().toLowerCase() === trimmedName.toLowerCase())
  );
  if (alreadyOwned) return { error: 'duplicate' };

  if (purchase && character.cashEb < draft.costEb) return { error: 'funds' };

  const newApp: GearItem = {
    id: 'gear-' + crypto.randomUUID(),
    name: trimmedName,
    category: 'Софт для агента',
    quantity: 1,
    costEb: draft.costEb,
    notes: draft.notes.trim(),
    isActive: true,
    ...(draft.catalogId ? { catalogId: draft.catalogId } : {}),
    ...(draft.billingPeriod ? { billingPeriod: draft.billingPeriod } : {}),
    ...(draft.sourceUrl ? { sourceUrl: draft.sourceUrl } : {}),
    ...(draft.priceLabel ? { priceLabel: draft.priceLabel } : {}),
  };

  return {
    character: {
      ...character,
      cashEb: character.cashEb - (purchase ? draft.costEb : 0),
      gear: [...character.gear, newApp],
    },
  };
}

export function installPreinstalledAgentApps(
  character: Character,
  lang: Language
): { character: Character; addedCount: number } {
  const existingIds = new Set(character.gear.filter(isAgentApp).map((item) => item.catalogId).filter(Boolean));
  const missing = PREINSTALLED_AGENT_APPS.filter((entry) => !existingIds.has(entry.id));
  if (!missing.length) return { character, addedCount: 0 };

  const added = missing.map((entry) => catalogAppToGearItem(entry, lang));
  return {
    character: {
      ...character,
      gear: [...character.gear, ...added],
    },
    addedCount: added.length,
  };
}

export function toggleAgentAppActive(character: Character, itemId: string): Character {
  return {
    ...character,
    gear: character.gear.map((item) =>
      item.id === itemId ? { ...item, isActive: item.isActive === false ? true : false } : item
    ),
  };
}

export function removeAgentApp(character: Character, itemId: string): Character {
  return {
    ...character,
    gear: character.gear.filter((item) => item.id !== itemId),
  };
}

export function payMonthlyAppSubscriptions(
  character: Character
): { character?: Character; error?: 'funds' | 'none'; paidEb: number } {
  const { monthlySubscriptionEb } = getAgentSummary(character);
  if (monthlySubscriptionEb <= 0) return { error: 'none', paidEb: 0 };
  if (character.cashEb < monthlySubscriptionEb) return { error: 'funds', paidEb: 0 };
  return {
    character: {
      ...character,
      cashEb: character.cashEb - monthlySubscriptionEb,
    },
    paidEb: monthlySubscriptionEb,
  };
}

export interface HusToolRollOutcome {
  roll: RollResult;
  die: number;
  earnedEb: number;
  failed: boolean;
  trouble: boolean;
  message: string;
}

/** DLC "Все об агентах" (стр. 136): HusTool 1d10 gig check. */
export function rollHusToolGig(lang: Language): HusToolRollOutcome {
  const die = Math.floor(Math.random() * 10) + 1;
  const failed = die === 1;
  const trouble = die === 10;
  const earnedEb = failed ? 0 : 10;
  const ru = lang === 'ru';
  const message = failed
    ? ru
      ? '1: Задание провалено (клиента нет на месте или место закрыто). Время потрачено, 0 eb.'
      : '1: Gig failed (client missing or venue closed). Time spent, 0 eb.'
    : trouble
    ? ru
      ? '10: Поручение выполнено (+10 eb), но вы столкнулись с неприятностями! См. таблицу «Встречи в Найт-Сити» (CP:R стр. 417).'
      : '10: Gig completed (+10 eb), but you ran into trouble! Roll on Night City Encounters (CP:R p. 417).'
    : ru
    ? `${die}: Поручение выполнено! Оплата +10 eb (30 мин + дорога).`
    : `${die}: Gig completed! Paid +10 eb (30 min + travel).`;

  const roll: RollResult = {
    id: 'hustool-' + crypto.randomUUID(),
    timestamp: Date.now(),
    title: ru ? 'HusTool · Поручение (1d10)' : 'HusTool · Gig (1d10)',
    type: 'custom',
    d10Result: die,
    diceTotal: die,
    total: die,
    isSuccess: !failed,
    isCritSuccess: trouble,
    isCritFail: failed,
    summary: message,
  };

  return { roll, die, earnedEb, failed, trouble, message };
}

export interface EncouragerRollOutcome {
  roll: RollResult;
  die: number;
  dayDelta: -1 | 1;
  message: string;
}

/** DLC "Все об агентах" (стр. 136): Вдохновитель (Encourager) pre-therapy 1d10 check. */
export function rollEncouragerTherapy(lang: Language): EncouragerRollOutcome {
  const die = Math.floor(Math.random() * 10) + 1;
  const even = die % 2 === 0;
  const dayDelta: -1 | 1 = even ? -1 : 1;
  const ru = lang === 'ru';
  const message = even
    ? ru
      ? `${die} (чёт): Терапия завершается на 1 день раньше (более ясное понимание психического здоровья).`
      : `${die} (even): Therapy finishes 1 day early.`
    : ru
    ? `${die} (нечёт): Терапия требует +1 дополнительный день («понимание» мешает прогрессу).`
    : `${die} (odd): Therapy takes 1 extra day.`;

  const roll: RollResult = {
    id: 'encourager-' + crypto.randomUUID(),
    timestamp: Date.now(),
    title: ru ? 'Вдохновитель · Эффект терапии (1d10)' : 'Encourager · Therapy effect (1d10)',
    type: 'custom',
    d10Result: die,
    diceTotal: die,
    total: die,
    isSuccess: even,
    summary: message,
  };

  return { roll, die, dayDelta, message };
}

export function isHusToolApp(item: GearItem): boolean {
  return matchesApp(item, HUSTOOL_ID, /hustool/i);
}

export function isEncouragerApp(item: GearItem): boolean {
  return matchesApp(item, ENCOURAGER_ID, /вдохновитель|encourager/i);
}

export function isGuardBoxApp(item: GearItem): boolean {
  return matchesApp(item, GUARD_BOX_ID, /охранн[а-яё]*\s+бокс|guardbox/i);
}
