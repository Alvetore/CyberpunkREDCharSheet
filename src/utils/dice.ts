import { RollResult } from '../types/character';
import { sfx } from './audio';
import confetti from 'canvas-confetti';

export function rollD10(): number {
  return Math.floor(Math.random() * 10) + 1;
}

export function rollD6(): number {
  return Math.floor(Math.random() * 6) + 1;
}

// A tie goes to the defender.
export function beatsDv(total: number, dv: number): boolean {
  return total > dv;
}

export interface RollCheckOptions {
  ignoreCriticalFailure?: boolean;
  title: string;
  type?: RollResult['type'];
  baseVal: number; // Stat + Skill
  luckSpent?: number;
  modifiers?: { name: string; val: number }[];
  targetDv?: number;
  lang?: 'ru' | 'en';
}

export function executeCyberpunkCheck(options: RollCheckOptions): RollResult {
  sfx.playDiceRoll();

  const isRu = options.lang !== 'en';
  const firstDie = rollD10();
  let d10Total = firstDie;
  let isCritSuccess = false;
  let isCritFail = false;
  const explodedD10s: number[] = [];
  let critFailD10: number | undefined;

  if (firstDie === 10) {
    isCritSuccess = true;
    const secondDie = rollD10();
    explodedD10s.push(secondDie);
    d10Total += secondDie;
    setTimeout(() => {
      sfx.playCritSuccess();
      try {
        confetti({
          particleCount: 50,
          spread: 60,
          origin: { y: 0.7 },
          colors: ['#e11d48', '#facc15', '#06b6d4']
        });
      } catch {
        // ignore if confetti unavailable
      }
    }, 150);
  } else if (firstDie === 1 && !options.ignoreCriticalFailure) {
    isCritFail = true;
    const penaltyDie = rollD10();
    critFailD10 = penaltyDie;
    d10Total -= penaltyDie;
    setTimeout(() => {
      sfx.playCritFailure();
    }, 150);
  }

  const luck = options.luckSpent || 0;
  const modSum = (options.modifiers || []).reduce((acc, m) => acc + m.val, 0);

  const total = d10Total + options.baseVal + luck + modSum;

  let isSuccess: boolean | undefined = undefined;
  let margin: number | undefined = undefined;

  if (options.targetDv !== undefined && options.targetDv !== null) {
    isSuccess = beatsDv(total, options.targetDv);
    margin = total - options.targetDv;
  }

  let summary = `1d10(${firstDie})`;
  if (isCritSuccess) {
    summary += isRu ? ` + Крит(+${explodedD10s[0]})` : ` + Crit(+${explodedD10s[0]})`;
  } else if (isCritFail && critFailD10) {
    summary += isRu ? ` - Провал(-${critFailD10})` : ` - Fumble(-${critFailD10})`;
  }
  summary += isRu ? ` + База(${options.baseVal})` : ` + Base(${options.baseVal})`;
  if (luck > 0) summary += isRu ? ` + Удача(${luck})` : ` + Luck(${luck})`;
  if (modSum !== 0) {
    summary += ` ${modSum > 0 ? '+' : ''}${modSum}${isRu ? '(мод.)' : '(mod)'}`;
  }
  summary += ` = ${total}`;

  return {
    id: 'roll-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6),
    timestamp: Date.now(),
    title: options.title,
    type: options.type || 'skill',
    d10Result: firstDie,
    explodedD10s,
    critFailD10,
    diceTotal: d10Total,
    baseVal: options.baseVal,
    modifiers: options.modifiers,
    luckSpent: luck,
    total,
    targetDv: options.targetDv,
    isSuccess,
    margin,
    isCritSuccess,
    isCritFail,
    summary
  };
}

export function parseDamageFormula(formula: string): { numDice: number; flatBonus: number } {
  const match = formula.trim().match(/^(\d+)d6(?:\+(\d+))?$/i);
  if (!match) throw new Error('Invalid damage formula. Use Nd6 or Nd6+N.');
  const numDice = Number(match[1]);
  const flatBonus = Number(match[2] || 0);
  if (!Number.isSafeInteger(numDice) || numDice < 1 || numDice > 100 || !Number.isSafeInteger(flatBonus) || flatBonus > 10000) throw new Error('Damage formula is out of range (1–100 dice).');
  return { numDice, flatBonus };
}

export function executeDamageRoll(title: string, formula: string, lang: 'ru' | 'en' = 'ru'): RollResult {
  sfx.playDiceRoll();

  const isRu = lang !== 'en';
  // Parse formula like "3d6", "4d6+2", "5d6"
  const { numDice, flatBonus } = parseDamageFormula(formula);

  const diceResults: number[] = [];
  let sixCount = 0;
  let sum = 0;

  for (let i = 0; i < numDice; i++) {
    const val = rollD6();
    diceResults.push(val);
    sum += val;
    if (val === 6) sixCount++;
  }

  // CPR Rule: If two or more sixes are rolled on damage, deals Critical Injury (+5 bonus dmg)
  const isCritInjury = sixCount >= 2;
  const bonusDamage = isCritInjury ? 5 : 0;
  const total = sum + flatBonus + bonusDamage;

  if (isCritInjury) {
    setTimeout(() => {
      sfx.playCritSuccess();
    }, 120);
  }

  let summary = `[${diceResults.join(', ')}] = ${sum}`;
  if (flatBonus > 0) summary += ` + ${flatBonus}`;
  if (isCritInjury) summary += isRu ? ` + 5 (КРИТ. ТРАВМА!)` : ` + 5 (CRIT INJURY!)`;
  summary += ` = ${total}`;

  return {
    id: 'roll-dmg-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6),
    timestamp: Date.now(),
    title: `${title} (${formula})`,
    type: 'damage',
    damageDice: diceResults,
    isCritInjury,
    bonusDamage,
    rawDamage: sum + flatBonus,
    total,
    summary
  };
}

export function executeDeathSave(bodyStat: number, penalty: number, lang: 'ru' | 'en' = 'ru'): RollResult {
  sfx.playDiceRoll();

  const isRu = lang !== 'en';
  const die = rollD10();
  const effectiveRoll = die + penalty;
  // CPR Rule: Roll 1d10 + penalties. If roll >= BODY, character fails. Must roll < BODY!
  const isSuccess = die !== 10 && effectiveRoll < bodyStat;

  if (isSuccess) {
    setTimeout(() => sfx.playCritSuccess(), 100);
  } else {
    setTimeout(() => sfx.playCritFailure(), 100);
  }

  const summary = isRu
    ? `1d10(${die}) + Штраф(${penalty}) = ${effectiveRoll} vs BODY(${bodyStat})`
    : `1d10(${die}) + Penalty(${penalty}) = ${effectiveRoll} vs BODY(${bodyStat})`;

  return {
    id: 'roll-ds-' + Date.now(),
    timestamp: Date.now(),
    title: isRu ? 'Спасбросок от смерти (Death Save)' : 'Death Save',
    type: 'death_save',
    d10Result: die,
    total: effectiveRoll,
    targetDv: bodyStat,
    isSuccess,
    summary
  };
}
