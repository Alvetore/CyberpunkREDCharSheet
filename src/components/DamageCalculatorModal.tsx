import { Modal } from './Modal';
import React, { useState } from 'react';
import { Character, CriticalInjury } from '../types/character';
import { Language, translations } from '../locales/i18n';
import { parseDamageFormula, rollD6 } from '../utils/dice';
import { applyDamage, resolveDamage } from '../utils/damage';
import { effectiveSP } from '../utils/rules';
import { sfx } from '../utils/audio';
import { 
  ShieldAlert, 
  ShieldCheck, 
  HeartCrack, 
  Crosshair, 
  Flame, 
  RotateCcw, 
  CheckCircle2, 
  X, 
  Dices,
  Layers
} from 'lucide-react';

interface DamageCalculatorModalProps {
  isOpen: boolean;
  onClose: () => void;
  character: Character;
  onUpdateCharacter: (char: Character) => void;
  lang: Language;
}

export type HitLocation = 'body' | 'head';
export type AttackType = 'ranged' | 'melee' | 'ap' | 'brawling' | 'direct'; // ranged: normal; melee: half SP; ap: ablate 2 SP

export const DamageCalculatorModal: React.FC<DamageCalculatorModalProps> = ({
  isOpen,
  onClose,
  character,
  onUpdateCharacter,
  lang
}) => {
  const t = translations[lang];

  // Options
  const [hitLocation, setHitLocation] = useState<HitLocation>('body');
  const [attackType, setAttackType] = useState<AttackType>('ranged');
  const [hasShield, setHasShield] = useState<boolean>(false);
  const [shieldHp, setShieldHp] = useState<number>(character.armor.shield?.spCurrent ?? 10);

  // Damage input
  const [damageInputMode, setDamageInputMode] = useState<'dice' | 'manual'>('dice');
  const [diceFormula, setDiceFormula] = useState<string>('3d6');
  const [rolledDice, setRolledDice] = useState<number[]>([]);
  const [manualDamage, setManualDamage] = useState<number>(12);

  // Calculation Results
  const [isCalculated, setIsCalculated] = useState<boolean>(false);
  const [calcResult, setCalcResult] = useState<ReturnType<typeof resolveDamage> | null>(null);
  const [calculationError, setCalculationError] = useState('');

  if (!isOpen) return null;

  const currentArmor = hitLocation === 'head' ? character.armor.head : character.armor.body;
  const currentSp = effectiveSP(character, hitLocation);

  const handleRollAndCalculate = () => {
    sfx.playDiceRoll();

    let rawDamage = 0;
    let isCritInjury = false;
    let diceList: number[] = [];

    if (damageInputMode === 'dice') {
      let parsed;
      try { parsed = parseDamageFormula(diceFormula); } catch (error) { setCalculationError(error instanceof Error ? error.message : String(error)); setIsCalculated(false); return; }
      const { numDice, flatBonus } = parsed;
      let sixCount = 0;
      let sum = 0;
      for (let i = 0; i < numDice; i++) {
        const d = rollD6();
        diceList.push(d);
        sum += d;
        if (d === 6) sixCount++;
      }
      setRolledDice(diceList);
      rawDamage = sum + flatBonus;
      isCritInjury = sixCount >= 2;
    } else {
      rawDamage = Math.max(0, manualDamage);
      isCritInjury = false;
      setRolledDice([]);
    }

    setCalculationError('');
    setCalcResult(resolveDamage(character, { location: hitLocation, attackType, rawDamage, critical: isCritInjury, hasShield, shieldHp }, rollD6));

    setIsCalculated(true);

    if (isCritInjury) {
      setTimeout(() => sfx.playCritSuccess(), 100);
    }
  };

  const handleApplyDamageToCharacter = () => {
    if (!calcResult) return;
    const updated = applyDamage(character, calcResult);
    if (!updated) { setIsCalculated(false); setCalculationError(lang === 'ru' ? 'Лист изменился. Рассчитайте урон заново.' : 'The sheet changed. Recalculate damage.'); return; }
    onUpdateCharacter(updated);
    setIsCalculated(false);
    setCalcResult(null);
    onClose();
  };

  return (
    <Modal label={lang === 'ru' ? 'Расчёт урона' : 'Damage calculator'} onClose={onClose}>
      <div className="ui-modal-shell" style={{ width: 'min(100%, 640px)' }}>
        {/* Header */}
        <div className="ui-modal-head">
          <h3>
            <HeartCrack size={18} className="text-[var(--ui-danger)]" />
            <span>{lang === 'ru' ? 'Калькулятор урона и абляции брони' : 'Damage & Armor Ablation Calculator'}</span>
          </h3>
          <button
            type="button"
            aria-label={lang === 'ru' ? 'Закрыть' : 'Close'}
            onClick={() => {
              sfx.playClick();
              onClose();
            }}
            className="ui-btn icon-btn"
          >
            <X size={18} />
          </button>
        </div>

        {/* Form Body */}
        <div className="ui-modal-body space-y-4">
          {/* Location & Attack type selectors */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Hit Location */}
            <div className="ui-field">
              <label>{lang === 'ru' ? 'Локация попадания' : 'Hit location'}</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    sfx.playClick();
                    setHitLocation('body');
                    setIsCalculated(false);
                  }}
                  className={`ui-btn min-h-[38px] text-xs px-2 whitespace-nowrap ${hitLocation === 'body' ? 'primary' : 'subtle'}`}
                >
                  <ShieldCheck size={14} />
                  <span>{lang === 'ru' ? 'Тело' : 'Body'} · {lang === 'ru' ? 'ОС' : 'SP'} {effectiveSP(character, 'body')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    sfx.playClick();
                    setHitLocation('head');
                    setIsCalculated(false);
                  }}
                  className={`ui-btn min-h-[38px] text-xs px-2 whitespace-nowrap ${hitLocation === 'head' ? 'primary' : 'subtle'}`}
                >
                  <Crosshair size={14} />
                  <span>{lang === 'ru' ? 'Голова ×2' : 'Head ×2'} · {lang === 'ru' ? 'ОС' : 'SP'} {effectiveSP(character, 'head')}</span>
                </button>
              </div>
            </div>

            {/* Attack Type */}
            <div className="ui-field">
              <label>{lang === 'ru' ? 'Тип атаки и боеприпасов' : 'Attack & ammo type'}</label>
              <select
                value={attackType}
                onChange={(e) => {
                  setAttackType(e.target.value as AttackType);
                  setIsCalculated(false);
                }}
              >
                <option value="ranged">
                  {lang === 'ru' ? 'Стандартная / Огнестрел (износ −1 ОС)' : 'Standard / Ranged (ablation -1 SP)'}
                </option>
                <option value="melee">
                  {lang === 'ru' ? 'Холодное / БИ (игнор 50% ОС)' : 'Melee / Martial Arts (halves SP)'}
                </option>
                <option value="brawling">{lang === 'ru' ? 'Драка (полная броня)' : 'Brawling (full SP)'}</option>
                <option value="direct">{lang === 'ru' ? 'Прямой урон (без брони и абляции)' : 'Direct HP (no armor or ablation)'}</option>
                <option value="ap">
                  {lang === 'ru' ? 'Бронебойные (износ −2 ОС)' : 'Armor-Piercing AP (ablation -2 SP)'}
                </option>
              </select>
            </div>
          </div>

          {/* Shield option */}
          <div className="ui-inset flex items-center justify-between gap-2 text-xs">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={hasShield}
                onChange={(e) => {
                  setHasShield(e.target.checked);
                  setIsCalculated(false);
                }}
                className="w-4 h-4 rounded accent-[var(--ui-accent)]"
              />
              <span className="font-semibold text-[var(--ui-text)]">
                {lang === 'ru' ? 'Защитный щит (Bulletproof Shield)' : 'Bulletproof Shield'}
              </span>
            </label>

            {hasShield && (
              <div className="flex items-center gap-1.5">
                <span className="text-[var(--ui-muted)] text-xs">{lang === 'ru' ? 'ПЗ щита:' : 'Shield HP:'}</span>
                <input
                  type="number"
                  min="0"
                  max="50"
                  value={shieldHp}
                  onChange={(e) => { setShieldHp(parseInt(e.target.value, 10) || 0); setIsCalculated(false); }}
                  className="w-16 bg-[var(--ui-panel)] border border-[var(--ui-line)] rounded px-2 py-1 text-center font-mono font-bold text-[var(--ui-money)]"
                />
              </div>
            )}
          </div>

          {/* Damage Input Options */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-semibold text-[var(--ui-muted)]">
                {lang === 'ru' ? 'Входящий урон' : 'Incoming damage'}
              </label>
              <div className="ui-tabs">
                <button
                  type="button"
                  aria-pressed={damageInputMode === 'dice'}
                  onClick={() => { setDamageInputMode('dice'); setIsCalculated(false); }}
                >
                  {lang === 'ru' ? 'Бросить Nd6' : 'Roll Nd6'}
                </button>
                <button
                  type="button"
                  aria-pressed={damageInputMode === 'manual'}
                  onClick={() => { setDamageInputMode('manual'); setIsCalculated(false); }}
                >
                  {lang === 'ru' ? 'Число урона' : 'Manual flat'}
                </button>
              </div>
            </div>

            {damageInputMode === 'dice' ? (
              <div className="space-y-2">
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <input
                    type="text"
                    value={diceFormula}
                    onChange={(e) => {
                      setDiceFormula(e.target.value);
                      setIsCalculated(false);
                    }}
                    placeholder="e.g. 3d6, 4d6, 5d6"
                    className="flex-1 bg-[var(--ui-canvas)] border border-[var(--ui-line)] rounded-lg px-3 py-2 text-[var(--ui-text)] font-bold text-center text-sm font-mono min-h-[38px]"
                  />
                  <div className="flex flex-wrap gap-1.5 justify-center sm:justify-start">
                    {['2d6', '3d6', '4d6', '5d6'].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => {
                          setDiceFormula(preset);
                          setIsCalculated(false);
                        }}
                        className={`ui-btn min-h-[36px] px-2.5 font-mono text-xs ${diceFormula === preset ? 'primary' : 'subtle'}`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>

                {rolledDice.length > 0 && (
                  <div className="ui-inset flex items-center gap-2 text-xs text-[var(--ui-muted)] overflow-x-auto">
                    <span className="shrink-0">{lang === 'ru' ? 'Выпало на кубиках:' : 'Rolled dice:'}</span>
                    <div className="flex gap-1.5">
                      {rolledDice.map((d, i) => (
                        <span
                          key={i}
                          className="w-6 h-6 rounded flex items-center justify-center font-bold font-mono text-xs"
                          style={d === 6
                            ? { background: 'var(--ui-tint-money)', border: '1px solid var(--ui-border-money)', color: 'var(--ui-money)' }
                            : { background: 'var(--ui-panel)', border: '1px solid var(--ui-line)', color: 'var(--ui-text)' }}
                        >
                          {d}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <input
                type="number"
                min="0"
                value={manualDamage}
                onChange={(e) => {
                  setManualDamage(parseInt(e.target.value, 10) || 0);
                  setIsCalculated(false);
                }}
                className="w-full bg-[var(--ui-canvas)] border border-[var(--ui-line)] rounded-lg px-3 py-2 text-[var(--ui-text)] font-mono font-bold text-center text-lg min-h-[42px]"
              />
            )}
          </div>

          {calculationError && <p role="alert" className="ui-alert">{calculationError}</p>}

          {/* Calculate button */}
          <button
            type="button"
            onClick={handleRollAndCalculate}
            className="ui-btn primary w-full min-h-[42px]"
          >
            <Dices size={16} />
            <span>{lang === 'ru' ? 'Рассчитать урон и абляцию' : 'Calculate damage & ablation'}</span>
          </button>

          {/* RESULTS CARD */}
          {isCalculated && calcResult && (
            <div className="ui-inset space-y-3 animate-fade-in" style={{ borderColor: calcResult.isPenetrated ? 'var(--ui-border-danger)' : 'var(--ui-border-ok)' }}>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ui-line)] pb-2">
                <span className="font-semibold text-sm text-[var(--ui-text)]">
                  {lang === 'ru' ? 'Результат попадания' : 'Hit result'} ({hitLocation === 'head' ? (lang === 'ru' ? 'Голова' : 'Head') : (lang === 'ru' ? 'Тело' : 'Body')})
                </span>
                <span className={`ui-badge ${calcResult.isPenetrated ? 'danger' : 'success'}`}>
                  {calcResult.shieldDamageTaken > 0
                    ? (lang === 'ru' ? 'Щит принял попадание' : 'Shield blocked hit')
                    : calcResult.isPenetrated
                    ? (lang === 'ru' ? 'Броня пробита' : 'Armor penetrated')
                    : (lang === 'ru' ? 'Броня выдержала' : 'Armor defended')}
                </span>
              </div>

              {/* Step-by-step breakdown */}
              <div className="space-y-1.5 text-xs text-[var(--ui-text)] font-mono">
                <div className="flex justify-between gap-2">
                  <span className="text-[var(--ui-muted)]">{lang === 'ru' ? 'Входящий урон:' : 'Incoming damage:'}</span>
                  <span className="font-bold">{calcResult.totalDamageBeforeArmor}</span>
                </div>

                {hasShield && (
                  <div className="flex justify-between gap-2 text-[var(--ui-money)]">
                    <span>{lang === 'ru' ? 'Потеря ПЗ щита:' : 'Shield HP lost:'}</span>
                    <span>−{calcResult.shieldDamageTaken} {lang === 'ru' ? 'ПЗ' : 'HP'} ({calcResult.shieldDestroyed ? (lang === 'ru' ? 'Щит разрушен' : 'Shield destroyed') : (lang === 'ru' ? `осталось ${calcResult.remainingShieldHp} HP` : `${calcResult.remainingShieldHp} HP left`)})</span>
                  </div>
                )}

                <div className="flex justify-between gap-2">
                  <span className="text-[var(--ui-muted)]">
                    {lang === 'ru' ? 'ОС брони' : 'Armor SP'} ({currentArmor.name}):
                  </span>
                  <span className="font-bold">
                    {currentSp} {attackType === 'melee' ? (lang === 'ru' ? `→ ${calcResult.effectiveSp} (игнор 50%)` : `→ ${calcResult.effectiveSp} (50% ignored)`) : ''}
                  </span>
                </div>

                {calcResult.isPenetrated ? (
                  <>
                    <div className="flex justify-between gap-2 text-[var(--ui-danger)]">
                      <span>{lang === 'ru' ? 'Пробивающий урон:' : 'Penetrating damage:'}</span>
                      <span className="font-bold">{calcResult.penetratingDamage}</span>
                    </div>

                    {calcResult.headshotMultiplier > 1 && (
                      <div className="flex justify-between gap-2 text-[var(--ui-money)] font-bold">
                        <span>{lang === 'ru' ? 'Множитель в голову:' : 'Headshot multiplier:'}</span>
                        <span>×{calcResult.headshotMultiplier}</span>
                      </div>
                    )}

                    {calcResult.isCritInjury && (
                      <div className="flex justify-between gap-2 text-[var(--ui-money)] font-bold">
                        <span>{lang === 'ru' ? 'Критическая травма (две 6):' : 'Critical injury (two 6s):'}</span>
                        <span>{lang === 'ru' ? '+5 урона напрямую в ПЗ' : '+5 direct HP damage'}</span>
                      </div>
                    )}

                    <div className="flex justify-between gap-2 text-[var(--ui-danger)]">
                      <span>{lang === 'ru' ? 'Абляция брони' : 'Armor ablation'} ({attackType === 'ap' ? (lang === 'ru' ? 'AP' : 'AP') : (lang === 'ru' ? 'стандарт' : 'standard')}):</span>
                      <span className="font-bold">-{calcResult.ablationAmount} SP ({currentSp} → {Math.max(0, currentSp - calcResult.ablationAmount)})</span>
                    </div>
                  </>
                ) : (
                  <div className="text-[var(--ui-ok)] text-xs pt-1 font-sans">
                    {calcResult.shieldDamageTaken > 0
                      ? (lang === 'ru' ? 'Щит поглотил всё попадание. Персонаж и броня не повреждены.' : 'Shield absorbed the entire hit. Character and armor are unharmed.')
                      : (lang === 'ru' ? 'Броня полностью поглотила урон. Броня не повреждена (износ 0 ОС).' : 'Armor absorbed all damage. Armor takes no damage (0 SP ablation).')}
                  </div>
                )}
              </div>

              {/* Critical Injury Alert */}
              {calcResult.rolledInjury && (
                <div className="ui-alert text-xs space-y-1">
                  <div className="flex items-center gap-1.5 font-semibold">
                    <Flame size={14} />
                    <span>{lang === 'ru' ? 'Получена критическая травма:' : 'Suffered critical injury:'} {lang === 'ru' ? calcResult.rolledInjury.nameRu : calcResult.rolledInjury.nameEn}</span>
                  </div>
                  <div className="text-xs opacity-90">
                    {lang === 'ru' ? calcResult.rolledInjury.effectRu : calcResult.rolledInjury.effectEn}
                  </div>
                </div>
              )}

              {/* Final Summary Banner */}
              <div className="pt-2.5 border-t border-[var(--ui-line)] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <div>
                  <span className="text-xs text-[var(--ui-muted)] block">
                    {lang === 'ru' ? 'Итоговый урон по ПЗ' : 'Final HP damage'}
                  </span>
                  <div className="flex items-baseline gap-2">
                    <span className="font-orbitron font-bold text-2xl text-[var(--ui-danger)]">
                      -{calcResult.finalHpDamage} HP
                    </span>
                    <span className="text-[var(--ui-muted)] font-mono text-xs">
                      ({character.hpCurrent} → {calcResult.newHp})
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleApplyDamageToCharacter}
                  className="ui-btn primary min-h-[42px]"
                >
                  <CheckCircle2 size={16} />
                  <span>{lang === 'ru' ? 'Применить к персонажу' : 'Apply to character'}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
};
