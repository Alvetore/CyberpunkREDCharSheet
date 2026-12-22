import React, { useState } from 'react';
import { Character, StatKey, RoleType, RollResult } from '../types/character';
import { roleName } from '../locales/roles';
import { translations } from '../locales/i18n';
import { STAT_DISPLAY_RU } from '../utils/skillCategories';
import { sfx } from '../utils/audio';
import { calculateHumanityStats, setRoleRank } from '../utils/roleUtils';
import { TherapyModal } from './TherapyModal';
import { armorPenalty, effectiveSP, effectiveStat, initiativeBase, injuryDeathPenalty, maxHP, woundPenalty } from '../utils/rules';
import { OverviewDetails, type OverviewProps } from './OverviewDetails';
import {
  Heart,
  Brain,
  ShieldAlert,
  Sparkles,
  RotateCcw,
  Dices,
  Pencil, History, HardDrive, HeartPulse, Clover, ChevronRight,
  Skull,
  Zap,
  HeartCrack, Activity, BicepsFlexed, Cpu, Footprints, Flame, Glasses, HeartHandshake, PersonStanding, type LucideIcon
} from 'lucide-react';

interface StatsSectionProps extends OverviewProps {
  compact?: boolean;
  undo?: React.ReactNode;
  saved?: boolean;
  onUpdateCharacter: (char: Character) => void;
  onRollStat: (statKey: StatKey, statVal: number) => void;
  onRollInitiative: () => void;
  onRollDeathSave: () => void;
  onOpenDamageCalc: () => void;
  onAddRollResult?: (roll: RollResult) => void;
}

const STAT_ORDER: StatKey[] = ['INT', 'REF', 'DEX', 'TECH', 'COOL', 'WILL', 'LUCK', 'MOVE', 'BODY', 'EMP'];
const STAT_ICONS: Record<StatKey, LucideIcon> = {
  INT: Brain, REF: Zap, DEX: PersonStanding, TECH: Cpu, COOL: Glasses,
  WILL: Flame, LUCK: Clover, MOVE: Footprints, BODY: BicepsFlexed, EMP: HeartHandshake
};

const ROLES: RoleType[] = [
  'Solo',
  'Netrunner',
  'Tech',
  'Medtech',
  'Rockerboy',
  'Media',
  'Lawman',
  'Exec',
  'Fixer',
  'Nomad'
];

export const StatsSection: React.FC<StatsSectionProps> = ({
  character, compact, onJournal, onProfile, onSection, onRollSkill, onRollWeaponAttack, onRollWeaponDamage, rolls, undo, saved,
  onUpdateCharacter,
  onRollStat,
  onRollInitiative,
  onRollDeathSave,
  onOpenDamageCalc,
  onAddRollResult,
  lang
}) => {
  const t = translations[lang];
  const [isTherapyOpen, setIsTherapyOpen] = useState(false);

  // Derived formulas
  const hpMax = maxHP(character);
  const seriouslyWoundedThreshold = Math.ceil(hpMax / 2);

  // Humanity & Cyberware Loss calculations (Cyberpunk RED Corebook p. 229)
  const humanityStats = calculateHumanityStats(character);
  const {
    baseHumanityMax,
    totalInstallationHL,
    cyberwarePermanentLoss,
    maxRecoverableHumanity,
    currentHumanity: effectiveHumanity,
    currentEmp
  } = humanityStats;

  // Auto-sync humanity if currently above max recoverable threshold allowed with cyberware
  React.useEffect(() => {
    if (character.humanityCurrent > maxRecoverableHumanity) {
      onUpdateCharacter({
        ...character,
        humanityCurrent: maxRecoverableHumanity
      });
    }
  }, [character.humanityCurrent, maxRecoverableHumanity]);

  const penalty = armorPenalty(character);
  const initiative = initiativeBase(character);
  const wound = woundPenalty(character);
  const isMortallyWounded = character.hpCurrent <= 0;
  const isSeriouslyWounded = !isMortallyWounded && wound < 0;

  const handleStatChange = (key: StatKey, delta: number) => {
    sfx.playClick();
    const current = character.stats[key];
    const newVal = Math.max(0, Math.min(key === 'BODY' ? 20 : 10, current + delta));
    const updatedStats = { ...character.stats, [key]: newVal };

    // Auto update luck max if luck changed
    const luckCurrent = key === 'LUCK' ? Math.min(character.luckCurrent, newVal) : character.luckCurrent;

    let humanityCurrent = character.humanityCurrent;
    if (key === 'EMP') {
      const empDelta = newVal - current;
      const newBaseMax = character.humanityMaxManual || (newVal * 10);
      const newMaxRecoverable = Math.max(0, newBaseMax - cyberwarePermanentLoss);
      humanityCurrent = Math.min(newMaxRecoverable, character.humanityCurrent + empDelta * 10);
    }

    const updatedChar = { ...character, stats: updatedStats };
    const newMaxHp = maxHP(updatedChar);
    const hpCurrent = Math.min(newMaxHp, character.hpCurrent);

    onUpdateCharacter({
      ...character,
      stats: updatedStats,
      luckCurrent,
      humanityCurrent,
      hpCurrent
    });
  };

  const handleHpChange = (delta: number) => {
    sfx.playClick();
    const newHp = Math.max(0, Math.min(hpMax, character.hpCurrent + delta));
    // Core p.188: a character stabilized and returned to at least 1 HP resets
    // the accumulated Death Save penalty; injury-derived penalties remain.
    const stabilized = character.hpCurrent <= 0 && newHp > 0;
    onUpdateCharacter({
      ...character,
      hpCurrent: newHp,
      ...(stabilized ? { deathSavePenalties: 0 } : {})
    });
  };

  const handleHumanityChange = (delta: number) => {
    sfx.playClick();
    const newHumanity = Math.min(maxRecoverableHumanity, character.humanityCurrent + delta);
    onUpdateCharacter({
      ...character,
      humanityCurrent: newHumanity
    });
  };

  const handleLuckChange = (delta: number) => {
    sfx.playClick();
    const luckCurrent = Math.max(0, Math.min(character.stats.LUCK, character.luckCurrent + delta));
    onUpdateCharacter({ ...character, luckCurrent });
  };

  const handleRoleChange = (newRole: RoleType) => {
    sfx.playClick();
    if (newRole === character.role) return;

    onUpdateCharacter(setRoleRank({ ...character, role: newRole },character.roleRank));
  };

  const hpPercent = Math.max(0, Math.min(100, Math.round((character.hpCurrent / hpMax) * 100)));
  const humanityPercent = Math.max(0, Math.min(100, Math.round((effectiveHumanity / baseHumanityMax) * 100)));
  const cyberwarePermLossPercent = Math.min(100, Math.round((cyberwarePermanentLoss / baseHumanityMax) * 100));

  const ru = lang === 'ru';
  const low = isSeriouslyWounded || isMortallyWounded;
  const hp = <><strong>{character.hpCurrent}</strong> / {hpMax}</>;
  const luck = <><strong>{character.luckCurrent}</strong> / {character.stats.LUCK}</>;
  const cash = <><strong>{character.cashEb.toLocaleString(lang)}</strong> eb</>;
  const healthLabel = ru ? 'Здоровье' : 'Health';
  const hpButtons = [-5, -1, 1, 5].map(delta => {
    const text = delta > 0 ? '+' + delta : String(delta);
    return <button key={delta} aria-label={healthLabel + ' ' + text}
      disabled={delta > 0 ? character.hpCurrent >= hpMax : character.hpCurrent <= 0}
      onClick={() => handleHpChange(delta)}>{text}</button>;
  });
  const luckLabel = ru ? 'Удача' : 'Luck';
  const humanityLabel = ru ? 'Человечность' : 'Humanity';

  return (
    <section className={compact ? 'sheet-stats compact' : 'sheet-stats'}>
      <details className="stats-editor">
        <summary aria-label={ru ? 'Состояние и редактирование' : 'Status and editing'}>
          {compact ? <>
            <span className={low ? 'low' : ''}>HP {hp}</span>
            <span>{luckLabel} {luck}</span>
            <span className="wide-status">{humanityLabel} <strong>{effectiveHumanity}</strong> / {maxRecoverableHumanity}</span>
            <span className="wide-status">{ru ? 'ОС головы' : 'Head SP'} <strong>{effectiveSP(character, 'head')}</strong></span>
            <span className="wide-status">{ru ? 'ОС тела' : 'Body SP'} <strong>{effectiveSP(character, 'body')}</strong></span>
            <span>{cash}</span>
          </> : <strong>{ru ? 'Состояние' : 'Status'}</strong>}
          <span className="edit-toggle"><Pencil size={15}/>
            <span>{ru ? 'Изменить' : 'Edit'}</span>
            <span>{ru ? 'Готово' : 'Done'}</span>
          </span>
        </summary>
        <div className="stats-fields space-y-3">
          {/* Character Identity Bar */}
          <div className="ui-panel p-3.5 sm:p-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3 items-end">
              {/* Name */}
              <div className="ui-field">
                <label htmlFor="sheet-name">{t.name}</label>
                <input id="sheet-name"
                  type="text"
                  value={character.name}
                  onChange={(e) => onUpdateCharacter({ ...character, name: e.target.value })}
                  onBlur={() => {
                    if (!character.name.trim()) {
                      onUpdateCharacter({ ...character, name: character.handle.trim() || (lang === 'ru' ? 'Бегущий' : 'Edgerunner') });
                    }
                  }}
                  className="font-semibold"
                />
              </div>

              {/* Handle */}
              <div className="ui-field">
                <label htmlFor="sheet-handle">{t.handle}</label>
                <input id="sheet-handle"
                  type="text"
                  value={character.handle}
                  onChange={(e) => onUpdateCharacter({ ...character, handle: e.target.value })}
                  className="font-semibold"
                />
              </div>

              {/* Role */}
              <div className="ui-field">
                <label htmlFor="sheet-role">{t.role}</label>
                <select id="sheet-role"
                  value={character.role}
                  onChange={(e) => handleRoleChange(e.target.value as RoleType)}
                  className="font-semibold"
                >
                  {ROLES.map((r) => (
                    <option key={r} value={r}>
                      {roleName(r,lang)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="ui-field">
                <label htmlFor="sheet-reputation">{lang === 'ru' ? 'Репутация' : 'Reputation'}</label>
                <input
                  id="sheet-reputation"
                  aria-label={lang === 'ru' ? 'Репутация' : 'Reputation'}
                  title={lang === 'ru' ? 'Репутация 0–10, назначается мастером за события игры.' : 'Reputation 0–10, assigned by the GM for events in play.'}
                  type="number" min="0" max="10" step="1" value={character.reputation ?? 0}
                  onChange={event => onUpdateCharacter({ ...character, reputation: Math.max(0, Math.min(10, parseInt(event.target.value, 10) || 0)) })}
                  className="font-semibold text-center"
                />
              </div>

              {/* Role Rank & Initiative */}
              <div className="flex gap-2">
                <div className="ui-field flex-1">
                  <label htmlFor="sheet-roleRank">{t.roleRank}</label>
                  <input id="sheet-roleRank"
                    type="number"
                    min="1"
                    max="10"
                    value={character.roleRank}
                    onChange={(e) => onUpdateCharacter(setRoleRank(character,Number(e.target.value)||1))}
                    className="font-semibold text-center"
                  />
                </div>

                <div className="ui-field flex-1">
                  <label htmlFor="sheet-initiative">{t.initiative}</label>
                  <button id="sheet-initiative"
                    type="button"
                    onClick={onRollInitiative}
                    className="ui-btn money w-full"
                    title={`${t.rollInitiative}: REF (${initiative}) + 1d10`}
                  >
                    <Zap size={14} />
                    <span>{initiative >= 0 ? `+${initiative}` : initiative}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          <label className="ui-panel px-3.5 py-2.5 flex gap-2.5 items-center text-sm text-[var(--ui-muted)]">
            <input type="checkbox" checked={character.automaticCyberwareEffects ?? false} onChange={event => onUpdateCharacter({ ...character, automaticCyberwareEffects: event.target.checked })} />
            <span>{lang === 'ru' ? 'Автоматически учитывать эффекты поддержанных имплантов (отключите, если уже внесли бонусы вручную)' : 'Apply supported cyberware effects (disable if bonuses were already entered manually)'}</span>
          </label>
          {/* Vital Stats Cards: HP, Humanity, Luck, Death Save */}
          <div className="vital-edit">
            {/* HP CARD */}
            <div
              className="ui-panel p-3.5 flex flex-col justify-between gap-2.5"
              style={isMortallyWounded ? { borderColor: 'var(--ui-danger)' } : isSeriouslyWounded ? { borderColor: 'var(--ui-money)' } : undefined}
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-1.5 font-semibold text-sm text-[var(--ui-text)]">
                    <Heart size={16} className={low ? 'text-[var(--ui-danger)]' : 'text-[var(--ui-success)]'} />
                    <span>{healthLabel}</span>
                  </div>
                  <span className="overview-hp-threshold">
                    {lang === 'ru' ? 'Порог' : 'Threshold'} {seriouslyWoundedThreshold}
                  </span>
                </div>

                <div className="flex items-baseline justify-between gap-2 mb-1">
                  <span className="font-orbitron font-bold text-2xl" style={{ color: low ? 'var(--ui-danger)' : 'var(--ui-success)' }}>
                    {character.hpCurrent}
                    <span className="text-[var(--ui-muted)] text-sm font-medium"> / {hpMax}</span>
                  </span>

                  {isMortallyWounded ? (
                    <span className="ui-badge danger"><Skull size={12} /> {t.mortallyWounded}</span>
                  ) : isSeriouslyWounded ? (
                    <span className="ui-badge money"><ShieldAlert size={12} /> {t.seriouslyWounded}</span>
                  ) : (
                    <span className="ui-badge success">{lang === 'ru' ? 'Норма' : 'Normal'}</span>
                  )}
                </div>

                <div className="hp-track-wrap">
                  <div className="hp-track" style={{ '--hp': low ? 'var(--ui-danger)' : 'var(--ui-success)' } as React.CSSProperties}>
                    <div style={{ width: `${hpPercent}%` }} />
                  </div>
                  <span className="hp-threshold" style={{ left: `${Math.min(98, Math.round((seriouslyWoundedThreshold / Math.max(1, hpMax)) * 100))}%` }} />
                </div>

                <div className="hp-actions">{hpButtons}</div>

                {isSeriouslyWounded && (
                  <p className="mt-2 text-xs text-[var(--ui-money)] text-center font-medium">{t.seriouslyWoundedEffect}</p>
                )}
                {isMortallyWounded && (
                  <p className="mt-2 text-xs text-[var(--ui-danger)] text-center font-semibold">{t.mortallyWoundedEffect}</p>
                )}
              </div>

              <div className="pt-2 border-t border-[var(--ui-line)]">
                <button
                  type="button"
                  onClick={() => {
                    sfx.playClick();
                    onOpenDamageCalc();
                  }}
                  className="ui-btn danger w-full"
                >
                  <HeartCrack size={15} />
                  <span>{lang === 'ru' ? 'Расчёт урона и абляции' : 'Damage & Ablation Calc'}</span>
                </button>
              </div>
            </div>

            {/* HUMANITY CARD */}
            <div className="ui-panel p-3.5 flex flex-col justify-between gap-2.5">
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-1.5 font-semibold text-sm text-[var(--ui-text)]">
                    <Brain size={16} className="text-[var(--ui-info)]" />
                    <span>{humanityLabel}</span>
                  </div>
                  <span className="ui-badge info">
                    EMP {currentEmp} / {character.stats.EMP}
                  </span>
                </div>

                <div className="flex items-baseline justify-between mb-1">
                  <span className="font-orbitron font-bold text-2xl text-[var(--ui-info)]">
                    {effectiveHumanity}
                    <span className="text-[var(--ui-muted)] text-sm font-medium"> / {baseHumanityMax}</span>
                  </span>
                  <span className="text-xs text-[var(--ui-muted)] font-mono">{humanityPercent}%</span>
                </div>

                {cyberwarePermanentLoss > 0 || totalInstallationHL > 0 ? (
                  <div className="flex items-center justify-between text-xs mb-2 font-mono">
                    <span className="text-[var(--ui-danger)]" title={lang === 'ru' ? `Установка: −${totalInstallationHL} ПЧ. Необратимое снижение порога: −${cyberwarePermanentLoss} ПЧ` : `Install: -${totalInstallationHL} HL. Permanent Cap Loss: -${cyberwarePermanentLoss} HL`}>
                      {lang === 'ru' ? 'Порог:' : 'Cap:'} −{cyberwarePermanentLoss} {lang === 'ru' ? 'ПЧ' : 'HL'}
                    </span>
                    <span className="text-[var(--ui-success)]">
                      {lang === 'ru' ? 'Макс.:' : 'Max:'} {maxRecoverableHumanity}
                    </span>
                  </div>
                ) : (
                  <div className="text-xs text-[var(--ui-muted)] mb-2 font-mono">
                    {lang === 'ru' ? 'Имплантов нет (0 ПЧ)' : 'No chrome loss (0 HL)'}
                  </div>
                )}

                <div className="w-full bg-[var(--ui-canvas)] h-2.5 rounded-full overflow-hidden border border-[var(--ui-line)] mb-2.5 flex">
                  <div
                    className="h-full transition-all shrink-0"
                    style={{ width: `${humanityPercent}%`, background: 'var(--ui-info)' }}
                    title={`${lang === 'ru' ? 'Текущая человечность' : 'Current Humanity'}: ${effectiveHumanity}`}
                  />
                  <div className="flex-1 bg-transparent" />
                  {cyberwarePermanentLoss > 0 && (
                    <div
                      className="h-full transition-all shrink-0"
                      style={{ width: `${cyberwarePermLossPercent}%`, background: 'var(--ui-danger)' }}
                      title={`${lang === 'ru' ? 'Необратимое снижение от имплантов' : 'Permanent Cyberware Loss'}: −${cyberwarePermanentLoss} ${lang === 'ru' ? 'ПЧ' : 'HL'}`}
                    />
                  )}
                </div>

                <div className="hp-actions">
                  {[-5, -1, 1, 5].map(delta => (
                    <button
                      key={delta}
                      type="button"
                      aria-label={`${ru ? 'Человечность' : 'Humanity'} ${delta > 0 ? `+${delta}` : delta}`}
                      disabled={delta > 0 && effectiveHumanity >= maxRecoverableHumanity}
                      onClick={() => handleHumanityChange(delta)}
                    >
                      {delta > 0 ? `+${delta}` : delta}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-2 border-t border-[var(--ui-line)]">
                <button
                  type="button"
                  onClick={() => {
                    sfx.playClick();
                    setIsTherapyOpen(true);
                  }}
                  className="ui-btn info w-full"
                >
                  <Brain size={15} />
                  <span>{lang === 'ru' ? 'Терапия человечности' : 'Humanity Therapy'}</span>
                </button>
              </div>
            </div>

            {/* LUCK POINTS CARD */}
            <div className="ui-panel p-3.5 flex flex-col justify-between gap-2.5">
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-1.5 font-semibold text-sm text-[var(--ui-text)]">
                    <Sparkles size={16} className="text-[var(--ui-money)]" />
                    <span>{luckLabel}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      sfx.playClick();
                      onUpdateCharacter({ ...character, luckCurrent: character.stats.LUCK });
                    }}
                    className="text-xs text-[var(--ui-muted)] hover:text-[var(--ui-money)] flex items-center gap-1 font-medium"
                    title={t.resetLuck}
                  >
                    <RotateCcw size={12} />
                    <span>{lang === 'ru' ? 'Сброс' : 'Reset'}</span>
                  </button>
                </div>

                <div className="flex items-baseline justify-between mb-2">
                  <span className="font-orbitron font-bold text-2xl text-[var(--ui-money)]">
                    {character.luckCurrent}
                    <span className="text-[var(--ui-muted)] text-sm font-medium"> / {character.stats.LUCK}</span>
                  </span>
                </div>

                <div className="w-full bg-[var(--ui-canvas)] h-2.5 rounded-full overflow-hidden border border-[var(--ui-line)] mb-2.5">
                  <div
                    className="h-full transition-all"
                    style={{
                      width: `${Math.round((character.luckCurrent / Math.max(1, character.stats.LUCK)) * 100)}%`,
                      background: 'var(--ui-money)'
                    }}
                  />
                </div>
              </div>

              <div className="hp-actions">
                <button
                  type="button"
                  disabled={character.luckCurrent <= 0}
                  onClick={() => handleLuckChange(-1)}
                >
                  {lang === 'ru' ? '−1 Потратить' : '−1 Spend'}
                </button>
                <button
                  type="button"
                  disabled={character.luckCurrent >= character.stats.LUCK}
                  onClick={() => handleLuckChange(1)}
                >
                  {lang === 'ru' ? '+1 Добавить' : '+1 Add'}
                </button>
              </div>
            </div>

            {/* DEATH SAVE CARD */}
            <div className="ui-panel p-3.5 flex flex-col justify-between gap-2.5">
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-1.5 font-semibold text-sm text-[var(--ui-text)]">
                    <Skull size={16} className="text-[var(--ui-danger)]" />
                    <span>{ru ? 'Спасбросок от смерти' : 'Death Save'}</span>
                  </div>
                  <div className="flex items-center gap-2 font-mono text-xs text-[var(--ui-muted)]">
                    <span>+{character.deathSavePenalties + injuryDeathPenalty(character)}</span>
                    {character.deathSavePenalties > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          sfx.playClick();
                          onUpdateCharacter({ ...character, deathSavePenalties: 0 });
                        }}
                        title={lang === 'ru' ? 'Сбросить штрафы (стабилизирован)' : 'Reset penalties (stabilized)'}
                        className="text-xs text-[var(--ui-success)] underline"
                      >
                        {lang === 'ru' ? 'Сброс' : 'Reset'}
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between mb-2">
                  <span className="font-orbitron font-bold text-2xl text-[var(--ui-text)]">
                    {effectiveStat(character, 'BODY')}
                    <span className="text-[var(--ui-danger)] text-sm font-semibold">
                      {character.deathSavePenalties + injuryDeathPenalty(character) > 0 ? ` (+${character.deathSavePenalties + injuryDeathPenalty(character)})` : ''}
                    </span>
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button type="button" aria-label={(ru?'Штраф спасброска':'Death save penalty')+' -1'}
                      onClick={() => {
                        sfx.playClick();
                        onUpdateCharacter({
                          ...character,
                          deathSavePenalties: Math.max(0, character.deathSavePenalties - 1)
                        });
                      }}
                      className="ui-btn subtle px-2.5 min-h-[36px]"
                    >
                      −
                    </button>
                    <button type="button" aria-label={(ru?'Штраф спасброска':'Death save penalty')+' +1'}
                      onClick={() => {
                        sfx.playClick();
                        onUpdateCharacter({
                          ...character,
                          deathSavePenalties: character.deathSavePenalties + 1
                        });
                      }}
                      className="ui-btn danger px-2.5 min-h-[36px]"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>

              <div className="pt-2 border-t border-[var(--ui-line)]">
                <button
                  type="button"
                  onClick={onRollDeathSave}
                  className="ui-btn primary w-full"
                >
                  <Dices size={15} />
                  <span>{t.rollDeathSave}</span>
                </button>
              </div>
            </div>
          </div>

        </div>
      </details>

      {(!compact || undo) && <div className="overview-tools">
        {undo}
        {!compact && <button className="journal-link" onClick={onJournal}>
          <History size={17}/>{ru ? 'Журнал сессий' : 'Session journal'}
        </button>}
      </div>}
      <div className="overview">
        {!compact && <div className="ui-panel overview-vitals">
          <div className={low ? 'overview-hp low' : 'overview-hp'}>
            <div className="ui-heading">
              <b><HeartPulse size={18}/>{healthLabel}</b>
              <div className="overview-hp-right">
                <span className="overview-hp-threshold" title={ru ? `Порог тяжёлого ранения: ${seriouslyWoundedThreshold} ПЗ` : `Seriously wounded threshold: ${seriouslyWoundedThreshold} HP`}>
                  {ru ? 'Порог' : 'Threshold'} {seriouslyWoundedThreshold}
                </span>
                <span>{hp}</span>
              </div>
            </div>
            <div className="hp-track-wrap">
              <div className="hp-track"><div style={{width:hpPercent+'%'}} /></div>
              <span className="hp-threshold" style={{ left: `${Math.min(98, Math.round((seriouslyWoundedThreshold / Math.max(1, hpMax)) * 100))}%` }} />
            </div>
            <div className="hp-actions">
              {hpButtons}
              <button className="damage-link" onClick={onOpenDamageCalc}>
                <HeartCrack size={15}/>{ru ? 'Урон' : 'Damage'}
              </button>
            </div>
            {low && <b>{isMortallyWounded ? t.mortallyWounded : t.seriouslyWounded} · {wound}</b>}
            {isMortallyWounded && <button className="ui-btn primary death-roll" onClick={onRollDeathSave}>
              <Dices size={16}/>{t.rollDeathSave}
            </button>}
          </div>
          <div className="resource-pair">
            <div className="resource-step">
              <small><Clover size={15}/>{luckLabel}</small>
              <button aria-label={luckLabel+' -1'} disabled={character.luckCurrent <= 0} onClick={() => handleLuckChange(-1)}>−</button>
              <span>{luck}</span>
              <button aria-label={luckLabel+' +1'} disabled={character.luckCurrent >= character.stats.LUCK} onClick={() => handleLuckChange(1)}>+</button>
            </div>
            <div className="resource-step">
              <small><Brain size={15}/>{humanityLabel}</small>
              <button aria-label={humanityLabel+' -1'} onClick={() => handleHumanityChange(-1)}>−</button>
              <span><strong>{effectiveHumanity}</strong> / {maxRecoverableHumanity}</span>
              <button aria-label={humanityLabel+' +1'} disabled={effectiveHumanity >= maxRecoverableHumanity} onClick={() => handleHumanityChange(1)}>+</button>
            </div>
          </div>
          <div className="resource-links">
            <button onClick={() => onSection('gear')}>
              <span><small>{ru ? 'Наличные' : 'Cash'}</small>{cash}</span>
              <span><small>{ru ? 'В банке' : 'Bank'}</small><strong>{character.bankEb.toLocaleString(lang)}</strong> eb</span>
              <ChevronRight size={15}/>
            </button>
            <button onClick={onRollInitiative} title={t.rollInitiative}>
              <span><small>{t.initiative}</small><strong>{initiative >= 0 ? '+' : ''}{initiative}</strong></span>
              <Dices size={17}/>
            </button>
          </div>
        </div>}
        <div className="stat-block">
          <div className="ui-heading">
            <h2><Activity size={18}/>{ru ? 'Характеристики' : 'Stats'}</h2>
            <span><Dices size={15}/> {ru ? 'Бросок 1к10' : 'Roll 1d10'}</span>
          </div>
          {penalty < 0 && <p className="low">{t.armorPenaltyNotice} {penalty}</p>}
          <div className="stat-grid">
            {STAT_ORDER.map(key => {
              const Icon = STAT_ICONS[key];
              const value = effectiveStat(character, key);
              const original = character.stats[key];
              const title = (ru ? 'Бросок' : 'Roll') + ' ' + (ru ? STAT_DISPLAY_RU[key] : key) + ' · ' + t[key] + (ru ? ' (1к10 + ' : ' (1d10 + ') + value + ')';
              return <div key={key} className="stat-card">
                <button title={title} aria-label={title} onClick={() => onRollStat(key,value)}>
                  <span><Icon size={16}/>{key}</span>
                  <strong className={value !== original ? 'modified' : ''}>{value}</strong>
                  <small>{t[key]}</small>
                </button>
                <div className="stat-delta">
                  <button aria-label={key + ' −1'} onClick={() => handleStatChange(key,-1)}>−</button>
                  <b>{original}</b>
                  <button aria-label={key + ' +1'} onClick={() => handleStatChange(key,1)}>+</button>
                </div>
              </div>;
            })}
          </div>
        </div>
        {!compact && <OverviewDetails character={character} lang={lang} rolls={rolls}
          onProfile={onProfile} onSection={onSection} onRollSkill={onRollSkill}
          onRollWeaponAttack={onRollWeaponAttack} onRollWeaponDamage={onRollWeaponDamage}
          onJournal={onJournal} />}
      </div>
      {!compact && saved && <span className="save-label"><HardDrive size={15}/>{ru ? 'Данные на этом устройстве' : 'Saved on this device'}</span>}

      {/* Humanity Therapy Modal */}
      <TherapyModal
        isOpen={isTherapyOpen}
        onClose={() => setIsTherapyOpen(false)}
        character={character}
        onUpdateCharacter={onUpdateCharacter}
        onAddRollResult={onAddRollResult}
        lang={lang}
      />
    </section>
  );
};
