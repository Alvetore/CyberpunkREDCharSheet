import React, { useState } from 'react';
import { Character, ArmorItem } from '../types/character';
import { Language, translations } from '../locales/i18n';
import { PRESET_ARMOR_OPTIONS } from '../data/initialData';
import { rollNewInjury } from '../utils/rules';
import { rollD6 } from '../utils/dice';
import { sfx } from '../utils/audio';
import { stowArmor } from '../utils/backpack';
import { 
  ShieldAlert, 
  ShieldCheck, 
  HeartCrack, 
  RotateCcw, 
  Dices, 
  Flame, 
  Activity,
  CheckSquare,
  Square
} from 'lucide-react';

interface InjuriesSectionProps {
  character: Character;
  onUpdateCharacter: (char: Character) => void;
  onOpenDamageCalc: () => void;
  lang: Language;
}

export const InjuriesSection: React.FC<InjuriesSectionProps> = ({
  character,
  onUpdateCharacter,
  onOpenDamageCalc,
  lang
}) => {
  const t = translations[lang];
  const [injuryTab, setInjuryTab] = useState<'head' | 'body'>('head');

  const stowArmorButton = (loc: 'head' | 'body' | 'shield') => (
    <button
      type="button"
      aria-label={lang === 'ru' ? `Убрать в рюкзак: ${character.armor[loc]?.name}` : `Stow ${loc} armor in backpack`}
      disabled={(character.armor[loc]?.spMax ?? 0) <= 0}
      onClick={() => { sfx.playClick(); onUpdateCharacter(stowArmor(character, loc, lang)); }}
      className="ui-btn subtle min-h-[38px] text-xs shrink-0"
    >
      {lang === 'ru' ? 'В рюкзак' : 'Stow'}
    </button>
  );

  // Armor ablation / restore
  const handleAblateArmor = (loc: 'head' | 'body' | 'shield', amount: number) => {
    sfx.playClick();
    const current = character.armor[loc];
    if (!current) return;
    const updated = {
      ...current,
      spCurrent: Math.max(0, current.spCurrent - amount)
    };
    onUpdateCharacter({
      ...character,
      armor: { ...character.armor, [loc]: updated }
    });
  };

  const handleRestoreArmor = (loc: 'head' | 'body' | 'shield') => {
    sfx.playClick();
    const current = character.armor[loc];
    if (!current) return;
    const updated = {
      ...current,
      spCurrent: current.spMax
    };
    onUpdateCharacter({
      ...character,
      armor: { ...character.armor, [loc]: updated }
    });
  };

  const handleRepairArmor = (loc: 'head' | 'body' | 'shield', amount = 1) => {
    sfx.playClick();
    const current = character.armor[loc];
    if (!current) return;
    const updated = {
      ...current,
      spCurrent: Math.min(current.spMax, current.spCurrent + amount)
    };
    onUpdateCharacter({
      ...character,
      armor: { ...character.armor, [loc]: updated }
    });
  };

  const getSelectedPresetName = (armorItem?: ArmorItem) => {
    if (!armorItem) return '';
    // 1. Exact match
    const exact = PRESET_ARMOR_OPTIONS.find((p) => p.name === armorItem.name);
    if (exact) return exact.name;

    // 2. Partial match
    const nameLower = armorItem.name.toLowerCase();
    const partial = PRESET_ARMOR_OPTIONS.find(
      (p) =>
        nameLower.includes(p.name.toLowerCase()) ||
        p.name.toLowerCase().includes(nameLower)
    );
    if (partial) return partial.name;

    // 3. Keyword + SP match
    const spMatch = PRESET_ARMOR_OPTIONS.find((p) => {
      if (p.sp !== armorItem.spMax) return false;
      if (nameLower.includes('leather') || nameLower.includes('кож')) return p.name.includes('Leather') || p.name.includes('Кожа');
      if (nameLower.includes('kevlar') || nameLower.includes('кевлар')) return p.name.includes('Kevlar') || p.name.includes('Кевлар');
      if (nameLower.includes('light') || nameLower.includes('легк') || nameLower.includes('лёгк')) return p.name.includes('Light');
      if (nameLower.includes('medium') || nameLower.includes('средн')) return p.name.includes('Medium');
      if (nameLower.includes('heavy') || nameLower.includes('тяж')) return p.name.includes('Heavy');
      if (nameLower.includes('flak') || nameLower.includes('осколоч')) return p.name.includes('Flak');
      if (nameLower.includes('metalgear') || nameLower.includes('металгир')) return p.name.includes('Metalgear');
      return true;
    });
    if (spMatch) return spMatch.name;

    // 4. Fallback match by SP
    const pureSp = PRESET_ARMOR_OPTIONS.find((p) => p.sp === armorItem.spMax && !p.name.includes('щит') && !p.name.includes('Shield'));
    if (pureSp) return pureSp.name;

    return armorItem.name;
  };

  const handleApplyArmorPreset = (loc: 'head' | 'body', presetName: string) => {
    const preset = PRESET_ARMOR_OPTIONS.find((p) => p.name === presetName);
    if (!preset) return;
    sfx.playClick();
    const stowed = stowArmor(character, loc, lang);
    const updated: ArmorItem = {
      id: 'armor-' + crypto.randomUUID(),
      location: loc,
      name: preset.name,
      spMax: preset.sp,
      spCurrent: preset.sp,
      penalty: preset.penalty
    };
    onUpdateCharacter({
      ...stowed,
      armor: { ...stowed.armor, [loc]: updated }
    });
  };

  // Toggle Critical Injury
  const handleToggleInjury = (injuryId: string) => {
    sfx.playClick();
    const updated = character.criticalInjuries.map((inj) => {
      if (inj.id === injuryId) {
        return { ...inj, isActive: !inj.isActive };
      }
      return inj;
    });
    onUpdateCharacter({ ...character, criticalInjuries: updated });
  };

  // Roll Random 2d6 Injury
  const handleRollRandomInjury = (loc: 'head' | 'body') => {
    sfx.playDiceRoll();
    const matched = rollNewInjury(character.criticalInjuries, loc, rollD6);

    if (matched) {
      setTimeout(() => sfx.playCritFailure(), 200);
      const updated = character.criticalInjuries.map((inj) => {
        if (inj.id === matched.id) {
          return { ...inj, isActive: true };
        }
        return inj;
      });
      onUpdateCharacter({ ...character, criticalInjuries: updated });
    }
  };

  const headInjuries = character.criticalInjuries.filter((i) => i.location === 'head');
  const bodyInjuries = character.criticalInjuries.filter((i) => i.location === 'body');
  const activeInjuries = character.criticalInjuries.filter((i) => i.isActive);

  return (
    <div className="space-y-4">
      {/* Armor Section */}
      <div className="ui-section">
        <div className="ui-heading border-b border-[var(--ui-line)] pb-3">
          <h2 className="ui-section-slash">
            <ShieldCheck size={18} />
            <span>{lang === 'ru' ? 'Броня и защита' : 'Armor & Protection'}</span>
          </h2>

          <div className="ui-actions">
            {(character.armor.head.penalty < 0 || character.armor.body.penalty < 0) && (
              <span className="ui-badge money">
                {lang === 'ru' ? 'Штраф брони:' : 'Armor penalty:'} {Math.min(character.armor.head.penalty, character.armor.body.penalty)}
              </span>
            )}

            <button
              type="button"
              onClick={() => {
                sfx.playClick();
                onOpenDamageCalc();
              }}
              className="ui-btn primary"
            >
              <HeartCrack size={15} />
              <span>{lang === 'ru' ? 'Расчёт урона и абляции' : 'Damage & Ablation Calc'}</span>
            </button>
          </div>
        </div>

        <div className={`grid grid-cols-1 ${character.armor.shield ? 'lg:grid-cols-3 md:grid-cols-2' : 'md:grid-cols-2'} gap-3`}>
          {(['head', 'body'] as const).map(loc => {
            const armor = character.armor[loc];
            const presetSelected = getSelectedPresetName(armor);
            const pct = Math.round((armor.spCurrent / Math.max(1, armor.spMax)) * 100);
            return (
              <div key={loc} className="ui-inset space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="font-semibold text-sm text-[var(--ui-text)] block">
                      {loc === 'head' ? (lang === 'ru' ? 'Броня головы' : 'Head armor') : (lang === 'ru' ? 'Броня тела' : 'Body armor')}
                    </span>
                    <span className="text-xs text-[var(--ui-muted)] truncate block">{armor.name}</span>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="font-orbitron font-bold text-2xl text-[var(--ui-info)]">
                      {armor.spCurrent}
                      <span className="text-[var(--ui-muted)] text-sm font-medium"> / {armor.spMax} SP</span>
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 items-center">
                  <select
                    aria-label={loc === 'head' ? t.headArmor : t.bodyArmor}
                    value={presetSelected}
                    onChange={(e) => handleApplyArmorPreset(loc, e.target.value)}
                    className="w-full min-w-0 bg-[var(--ui-panel)] border border-[var(--ui-line)] text-sm rounded-lg px-2.5 py-2 text-[var(--ui-text)] min-h-[40px]"
                  >
                    {!PRESET_ARMOR_OPTIONS.some((p) => p.name === presetSelected) && (
                      <option value={presetSelected}>
                        {armor.name} (SP {armor.spMax})
                      </option>
                    )}
                    {PRESET_ARMOR_OPTIONS.filter((p) => !p.name.includes('щит') && !p.name.includes('Shield')).map((p) => (
                      <option key={p.name} value={p.name}>
                        {p.name} ({lang === 'ru' ? 'ОС' : 'SP'} {p.sp}{p.penalty < 0 ? (lang === 'ru' ? `, штраф ${p.penalty}` : `, penalty ${p.penalty}`) : ''})
                      </option>
                    ))}
                  </select>
                  {stowArmorButton(loc)}
                </div>

                <div className="hp-track" style={{ '--hp': 'var(--ui-info)' } as React.CSSProperties}>
                  <div style={{ width: `${pct}%` }} />
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleAblateArmor(loc, 1)}
                    disabled={armor.spCurrent <= 0}
                    className="ui-btn danger flex-1 min-h-[38px] text-xs"
                    title={lang === 'ru' ? 'Снизить ОС на 1 при пробитии уроном' : 'Ablate SP by 1'}
                  >
                    −1 SP
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRepairArmor(loc, 1)}
                    disabled={armor.spCurrent >= armor.spMax}
                    className="ui-btn success flex-1 min-h-[38px] text-xs"
                    title={lang === 'ru' ? 'Починить 1 пункт ОС' : 'Repair 1 SP point'}
                  >
                    +1 SP
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRestoreArmor(loc)}
                    disabled={armor.spCurrent >= armor.spMax}
                    className="ui-btn subtle min-h-[38px] text-xs"
                    title={t.armorRestore}
                  >
                    <RotateCcw size={13} />
                    <span>{lang === 'ru' ? 'Макс.' : 'Max'}</span>
                  </button>
                </div>
              </div>
            );
          })}

          {/* Shield Card (if equipped) */}
          {character.armor.shield && (
            <div className="ui-inset space-y-3" style={{ borderColor: 'var(--ui-border-money)' }}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className="font-semibold text-sm text-[var(--ui-money)] block">
                    {lang === 'ru' ? 'Щит (ПЗ)' : 'Shield (HP)'}
                  </span>
                  <span className="text-xs text-[var(--ui-muted)] truncate block">{character.armor.shield.name}</span>
                </div>
                <div className="text-right shrink-0">
                  <span className="font-orbitron font-bold text-2xl text-[var(--ui-money)]">
                    {character.armor.shield.spCurrent}
                    <span className="text-[var(--ui-muted)] text-sm font-medium"> / {character.armor.shield.spMax}</span>
                  </span>
                </div>
              </div>

              <div className="flex justify-end">{stowArmorButton('shield')}</div>

              <div className="hp-track" style={{ '--hp': 'var(--ui-money)' } as React.CSSProperties}>
                <div
                  style={{
                    width: `${Math.round((character.armor.shield.spCurrent / Math.max(1, character.armor.shield.spMax)) * 100)}%`
                  }}
                />
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleAblateArmor('shield', 1)}
                  disabled={character.armor.shield.spCurrent <= 0}
                  className="ui-btn danger flex-1 min-h-[38px] text-xs"
                >
                  −1 HP
                </button>
                <button
                  type="button"
                  onClick={() => handleRepairArmor('shield', 1)}
                  disabled={character.armor.shield.spCurrent >= character.armor.shield.spMax}
                  className="ui-btn success flex-1 min-h-[38px] text-xs"
                >
                  +1 HP
                </button>
                <button
                  type="button"
                  onClick={() => handleRestoreArmor('shield')}
                  disabled={character.armor.shield.spCurrent >= character.armor.shield.spMax}
                  className="ui-btn subtle min-h-[38px] text-xs"
                >
                  <RotateCcw size={13} />
                  <span>{lang === 'ru' ? 'Макс.' : 'Max'}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Critical Injuries Section */}
      <div className="ui-section">
        <div className="ui-heading border-b border-[var(--ui-line)] pb-3">
          <h2 className="ui-section-slash">
            <HeartCrack size={18} />
            <span>{lang === 'ru' ? 'Критические травмы' : 'Critical injuries'}</span>
            {activeInjuries.length > 0 && (
              <span className="ui-badge danger">
                {lang === 'ru' ? 'Активных:' : 'Active:'} {activeInjuries.length}
              </span>
            )}
          </h2>

          <div className="ui-actions">
            <button
              type="button"
              onClick={() => handleRollRandomInjury('head')}
              className="ui-btn danger"
            >
              <Dices size={15} />
              <span>{lang === 'ru' ? 'В голову (2к6)' : 'Head (2d6)'}</span>
            </button>
            <button
              type="button"
              onClick={() => handleRollRandomInjury('body')}
              className="ui-btn danger"
            >
              <Dices size={15} />
              <span>{lang === 'ru' ? 'В тело (2к6)' : 'Body (2d6)'}</span>
            </button>
          </div>
        </div>

        {/* Tab switcher: Head vs Body */}
        <div className="ui-tabs">
          <button
            type="button"
            aria-pressed={injuryTab === 'head'}
            onClick={() => {
              sfx.playClick();
              setInjuryTab('head');
            }}
          >
            {lang === 'ru' ? 'Травмы головы' : 'Head injuries'}
            <small className="ui-badge">{headInjuries.filter((i) => i.isActive).length}</small>
          </button>
          <button
            type="button"
            aria-pressed={injuryTab === 'body'}
            onClick={() => {
              sfx.playClick();
              setInjuryTab('body');
            }}
          >
            {lang === 'ru' ? 'Травмы тела' : 'Body injuries'}
            <small className="ui-badge">{bodyInjuries.filter((i) => i.isActive).length}</small>
          </button>
        </div>

        {/* Injuries List */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {(injuryTab === 'head' ? headInjuries : bodyInjuries).map((inj) => (
            <button
              type="button"
              key={inj.id}
              aria-pressed={inj.isActive}
              onClick={() => handleToggleInjury(inj.id)}
              className="ui-inset text-left transition flex items-start gap-2.5"
              style={inj.isActive ? { borderColor: 'var(--ui-danger)', background: 'var(--ui-tint-danger)' } : undefined}
            >
              <div className="pt-0.5 shrink-0">
                {inj.isActive ? (
                  <CheckSquare size={17} className="text-[var(--ui-danger)]" />
                ) : (
                  <Square size={17} className="text-[var(--ui-muted)]" />
                )}
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-sm" style={{ color: inj.isActive ? 'var(--ui-danger)' : 'var(--ui-text)' }}>
                    {lang === 'ru' ? inj.nameRu : inj.nameEn}
                  </span>
                  <span className="ui-badge shrink-0">
                    2d6: {inj.rollNumber}
                  </span>
                </div>

                <div className="text-xs text-[var(--ui-muted)] mt-1 leading-relaxed">
                  {lang === 'ru' ? inj.effectRu : inj.effectEn}
                </div>

                {/* Medical treatment DVs */}
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs mt-2 pt-2 border-t border-[var(--ui-line)]">
                  {inj.quickFixDv > 0 && (
                    <span className="text-[var(--ui-muted)]">
                      {lang === 'ru' ? 'Помощь:' : 'Quick Fix:'}{' '}
                      <b className="font-mono text-[var(--ui-money)]">
                        {lang === 'ru'
                          ? (inj.quickFixTextRu || `СЛ ${inj.quickFixDv}`)
                          : (inj.quickFixTextEn || `DV ${inj.quickFixDv}`)}
                      </b>
                    </span>
                  )}
                  <span className="text-[var(--ui-muted)]">
                    {lang === 'ru' ? 'Лечение:' : 'Treatment:'}{' '}
                    <b className="font-mono text-[var(--ui-info)]">
                      {lang === 'ru'
                        ? (inj.treatmentTextRu || `СЛ ${inj.treatmentDv}`)
                        : (inj.treatmentTextEn || `DV ${inj.treatmentDv}`)}
                    </b>
                  </span>
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
