import React, { useState } from 'react';
import { Character, StatKey, RoleType, RollResult } from '../types/character';
import { roleName } from '../locales/roles';
import { translations } from '../locales/i18n';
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
  character, compact, onJournal, onProfile, onSection, onRollSkill, rolls, undo, saved,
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
            <span className="wide-status">{ru ? 'SP головы' : 'Head SP'} <strong>{effectiveSP(character, 'head')}</strong></span>
            <span className="wide-status">{ru ? 'SP тела' : 'Body SP'} <strong>{effectiveSP(character, 'body')}</strong></span>
            <span>{cash}</span>
          </> : <strong>{ru ? 'Состояние' : 'Status'}</strong>}
          <span className="edit-toggle"><Pencil size={15}/>
            <span>{ru ? 'Изменить' : 'Edit'}</span>
            <span>{ru ? 'Готово' : 'Done'}</span>
          </span>
        </summary>
        <div className="stats-fields space-y-3">
          {/* Character Identity Bar */}
          <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3 sm:p-4 shadow-md">
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3 items-end">
              {/* Name */}
              <div>
                <label htmlFor="sheet-name" className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 block mb-1">
                  {t.name}
                </label>
                <input id="sheet-name"
                  type="text"
                  value={character.name}
                  onChange={(e) => onUpdateCharacter({ ...character, name: e.target.value })}
                  onBlur={() => {
                    if (!character.name.trim()) {
                      onUpdateCharacter({ ...character, name: character.handle.trim() || (lang === 'ru' ? 'Бегущий' : 'Edgerunner') });
                    }
                  }}
                  className="w-full bg-zinc-950 border border-zinc-800 focus:border-red-500 rounded px-3 py-1.5 text-zinc-100 font-bold text-sm focus:outline-none"
                />
              </div>

              {/* Handle */}
              <div>
                <label htmlFor="sheet-handle" className="text-[11px] font-semibold uppercase tracking-wider text-red-400 block mb-1">
                  {t.handle}
                </label>
                <input id="sheet-handle"
                  type="text"
                  value={character.handle}
                  onChange={(e) => onUpdateCharacter({ ...character, handle: e.target.value })}
                  className="w-full bg-zinc-950 border border-red-900/60 focus:border-red-500 rounded px-3 py-1.5 text-red-200 font-bold text-sm focus:outline-none"
                />
              </div>

              {/* Role */}
              <div>
                <label htmlFor="sheet-role" className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 block mb-1">
                  {t.role}
                </label>
                <select id="sheet-role"
                  value={character.role}
                  onChange={(e) => handleRoleChange(e.target.value as RoleType)}
                  className="w-full bg-zinc-950 border border-zinc-800 focus:border-red-500 rounded px-3 py-1.5 text-zinc-100 font-bold text-sm focus:outline-none"
                >
                  {ROLES.map((r) => (
                    <option key={r} value={r}>
                      {roleName(r,lang)}
                    </option>
                  ))}
                </select>
              </div>

              <label className="text-[11px] font-semibold uppercase tracking-wider text-cyan-400 block">
                {lang === 'ru' ? 'Репутация' : 'Reputation'}
                <input
                  aria-label={lang === 'ru' ? 'Репутация' : 'Reputation'}
                  title={lang === 'ru' ? 'Репутация 0–10, назначается мастером за события игры.' : 'Reputation 0–10, assigned by the GM for events in play.'}
                  type="number" min="0" max="10" step="1" value={character.reputation ?? 0}
                  onChange={event => onUpdateCharacter({ ...character, reputation: Math.max(0, Math.min(10, parseInt(event.target.value, 10) || 0)) })}
                  className="block w-full mt-1 bg-zinc-950 border border-cyan-900 focus:border-cyan-500 rounded px-2.5 py-1.5 text-cyan-200 font-bold text-sm text-center focus:outline-none"
                />
              </label>

              {/* Role Rank & Initiative */}
              <div className="flex gap-2">
                <div className="flex-1">
                  <label htmlFor="sheet-roleRank" className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 block mb-1">
                    {t.roleRank}
                  </label>
                  <input id="sheet-roleRank"
                    type="number"
                    min="1"
                    max="10"
                    value={character.roleRank}
                    onChange={(e) => onUpdateCharacter(setRoleRank(character,Number(e.target.value)||1))}
                    className="w-full bg-zinc-950 border border-zinc-800 focus:border-red-500 rounded px-2.5 py-1.5 text-zinc-100 font-bold text-sm text-center focus:outline-none"
                  />
                </div>

                <div className="flex-1">
                  <label htmlFor="sheet-initiative" className="text-[11px] font-semibold uppercase tracking-wider text-yellow-400 block mb-1">
                    {t.initiative}
                  </label>
                  <button id="sheet-initiative"
                    type="button"
                    onClick={onRollInitiative}
                    className="w-full bg-zinc-950 hover:bg-yellow-950/40 border border-yellow-700/60 text-yellow-300 font-bold text-sm py-1.5 rounded flex items-center justify-center gap-1 transition"
                    title={`${t.rollInitiative}: REF (${initiative}) + 1d10`}
                  >
                    <Zap size={13} />
                    <span>{initiative}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          <label className="flex gap-2 items-center text-xs text-zinc-400">
            <input type="checkbox" checked={character.automaticCyberwareEffects ?? false} onChange={event => onUpdateCharacter({ ...character, automaticCyberwareEffects: event.target.checked })} />
            {lang === 'ru' ? 'Автоматически учитывать эффекты поддержанных имплантов (отключите, если уже внесли бонусы вручную)' : 'Apply supported cyberware effects (disable if bonuses were already entered manually)'}
          </label>
          {/* Vital Stats Cards: HP, Humanity, Luck, Death Save */}
          <div className="vital-edit">
            {/* HP CARD */}
            <div
              className={`bg-zinc-900 border rounded-lg p-3 sm:p-3.5 relative overflow-hidden transition-all ${
                isMortallyWounded
                  ? 'border-red-600 bg-red-950/30 ring-1 ring-red-500'
                  : isSeriouslyWounded
                  ? 'border-amber-500 bg-amber-950/20'
                  : 'border-zinc-800'
              }`}
            >
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-1.5 font-orbitron font-bold text-xs uppercase text-red-400">
                  <Heart size={15} />
                  <span>{t.hp}</span>
                </div>
                <span className="font-mono text-xs text-zinc-400">
                  {lang === 'ru' ? 'Порог:' : 'Threshold:'} {seriouslyWoundedThreshold}
                </span>
              </div>

              <div className="flex items-baseline justify-between mb-2">
                <span className="font-orbitron font-black text-2xl text-white">
                  {character.hpCurrent}
                  <span className="text-zinc-500 text-sm font-semibold"> / {hpMax}</span>
                </span>

                {/* Status indicator */}
                {isMortallyWounded ? (
                  <span className="px-2 py-0.5 bg-red-600 text-white font-black text-[10px] tracking-wider uppercase rounded flex items-center gap-1 animate-pulse">
                    <Skull size={12} /> {t.mortallyWounded}
                  </span>
                ) : isSeriouslyWounded ? (
                  <span className="px-2 py-0.5 bg-amber-600 text-black font-black text-[10px] tracking-wider uppercase rounded flex items-center gap-1">
                    <ShieldAlert size={12} /> {t.seriouslyWounded}
                  </span>
                ) : (
                  <span className="px-2 py-0.5 bg-emerald-950 text-emerald-400 border border-emerald-800 font-bold text-[10px] uppercase rounded">
                    {lang === 'ru' ? 'Норма' : 'Normal'}
                  </span>
                )}
              </div>

              {/* HP Bar */}
              <div className="w-full bg-zinc-950 h-2.5 rounded-full overflow-hidden border border-zinc-800 mb-2">
                <div
                  className={`h-full transition-all ${
                    isMortallyWounded
                      ? 'bg-red-600'
                      : isSeriouslyWounded
                      ? 'bg-amber-500'
                      : 'bg-emerald-500'
                  }`}
                  style={{ width: `${hpPercent}%` }}
                />
              </div>

              <div className="hp-actions">{hpButtons}</div>

              {isSeriouslyWounded && (
                <div className="mt-2 text-[10px] text-amber-400 font-semibold text-center">
                  {t.seriouslyWoundedEffect}
                </div>
              )}
              {isMortallyWounded && (
                <div className="mt-2 text-[10px] text-red-400 font-bold text-center">
                  {t.mortallyWoundedEffect}
                </div>
              )}

              {/* Damage Calculator button */}
              <div className="pt-2 mt-2 border-t border-zinc-800">
                <button
                  onClick={() => {
                    sfx.playClick();
                    onOpenDamageCalc();
                  }}
                  className="w-full py-1.5 sm:py-1 min-h-[34px] bg-red-950/60 hover:bg-red-800 border border-red-700/80 text-red-300 hover:text-white rounded text-[11px] font-bold font-orbitron uppercase tracking-wider flex items-center justify-center gap-1.5 transition shadow-sm"
                >
                  <HeartCrack size={13} />
                  <span>{lang === 'ru' ? 'Расчет урона и абляции' : 'Damage & Ablation Calc'}</span>
                </button>
              </div>
            </div>

            {/* HUMANITY CARD */}
            <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3 sm:p-3.5">
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-1.5 font-orbitron font-bold text-xs uppercase text-cyan-400">
                  <Brain size={15} />
                  <span>{t.humanity}</span>
                </div>
                <span className="font-orbitron font-black text-xs text-cyan-300">
                  EMP: {currentEmp} <span className="text-zinc-500 font-normal">/ {character.stats.EMP}</span>
                </span>
              </div>

              <div className="flex items-baseline justify-between mb-1">
                <span className="font-orbitron font-black text-2xl text-white">
                  {effectiveHumanity}
                  <span className="text-zinc-500 text-sm font-semibold"> / {baseHumanityMax}</span>
                </span>
                <span className="text-xs text-zinc-400 font-mono">
                  {humanityPercent}%
                </span>
              </div>

              {/* Cyberware Humanity Loss breakdown */}
              {cyberwarePermanentLoss > 0 || totalInstallationHL > 0 ? (
                <div className="flex items-center justify-between text-[11px] mb-2 font-mono">
                  <span className="text-red-400 font-semibold flex items-center gap-1" title={lang === 'ru' ? `Установка: -${totalInstallationHL} HL. Необратимое снижение порога: -${cyberwarePermanentLoss} HL (-2 за обычный имплант, -4 за боргирование)` : `Total Install: -${totalInstallationHL} HL. Permanent Cap Loss: -${cyberwarePermanentLoss} HL (-2 standard, -4 borgware)`}>
                    <span className="w-1.5 h-1.5 rounded-full bg-red-500 shrink-0" />
                    {lang === 'ru' ? 'Штраф к порогу:' : 'Cap Loss:'} -{cyberwarePermanentLoss} HL
                  </span>
                  <span className="text-emerald-400 font-semibold" title={lang === 'ru' ? `Максимальный предел восстановления человечности: ${maxRecoverableHumanity}` : `Max Recoverable Humanity: ${maxRecoverableHumanity}`}>
                    {lang === 'ru' ? 'Порог:' : 'Cap:'} {maxRecoverableHumanity}
                  </span>
                </div>
              ) : (
                <div className="text-[11px] text-zinc-500 mb-2 font-mono">
                  {lang === 'ru' ? 'Имплантов нет (0 HL)' : 'No chrome loss (0 HL)'}
                </div>
              )}

              {/* Humanity Bar with Permanent Cyberware Loss segment */}
              <div className="w-full bg-zinc-950 h-2.5 rounded-full overflow-hidden border border-zinc-800 mb-2 flex">
                {/* Current Humanity (Cyan) */}
                <div
                  className="h-full bg-cyan-500 transition-all shrink-0"
                  style={{ width: `${humanityPercent}%` }}
                  title={`${lang === 'ru' ? 'Текущая человечность' : 'Current Humanity'}: ${effectiveHumanity}`}
                />
                {/* Gap for recoverable psychological trauma */}
                <div className="flex-1 bg-transparent" />
                {/* Permanent Cyberware Loss (Red) */}
                {cyberwarePermanentLoss > 0 && (
                  <div
                    className="h-full bg-red-600/80 transition-all shrink-0 border-l border-red-500/80"
                    style={{ width: `${cyberwarePermLossPercent}%` }}
                    title={`${lang === 'ru' ? 'Необратимое снижение от имплантов' : 'Permanent Cyberware Loss'}: -${cyberwarePermanentLoss} HL`}
                  />
                )}
              </div>

              <div className="flex items-center justify-between gap-1 text-xs">
                <button
                  aria-label={(ru ? 'Человечность' : 'Humanity') + ' -5'}
                  onClick={() => handleHumanityChange(-5)}
                  className="flex-1 py-1.5 sm:py-0.5 min-h-[32px] sm:min-h-[26px] bg-zinc-800 hover:bg-cyan-900 border border-zinc-700 text-cyan-300 rounded font-mono font-bold text-center active:scale-95 transition"
                >
                  -5
                </button>
                <button
                  aria-label={(ru ? 'Человечность' : 'Humanity') + ' -1'}
                  onClick={() => handleHumanityChange(-1)}
                  className="flex-1 py-1.5 sm:py-0.5 min-h-[32px] sm:min-h-[26px] bg-zinc-800 hover:bg-cyan-900 border border-zinc-700 text-cyan-300 rounded font-mono font-bold text-center active:scale-95 transition"
                >
                  -1
                </button>
                <button
                  aria-label={(ru ? 'Человечность' : 'Humanity') + ' +1'}
                  onClick={() => handleHumanityChange(1)}
                  disabled={effectiveHumanity >= maxRecoverableHumanity}
                  className="flex-1 py-1.5 sm:py-0.5 min-h-[32px] sm:min-h-[26px] bg-zinc-800 hover:bg-cyan-900 disabled:opacity-30 disabled:hover:bg-zinc-800 border border-zinc-700 text-cyan-300 rounded font-mono font-bold text-center active:scale-95 transition"
                  title={effectiveHumanity >= maxRecoverableHumanity ? (lang === 'ru' ? 'Достигнут максимум с учетом установленных имплантов' : 'Maximum capacity reached with cyberware') : ''}
                >
                  +1
                </button>
                <button
                  aria-label={(ru ? 'Человечность' : 'Humanity') + ' +5'}
                  onClick={() => handleHumanityChange(5)}
                  disabled={effectiveHumanity >= maxRecoverableHumanity}
                  className="flex-1 py-1.5 sm:py-0.5 min-h-[32px] sm:min-h-[26px] bg-zinc-800 hover:bg-cyan-900 disabled:opacity-30 disabled:hover:bg-zinc-800 border border-zinc-700 text-cyan-300 rounded font-mono font-bold text-center active:scale-95 transition"
                  title={effectiveHumanity >= maxRecoverableHumanity ? (lang === 'ru' ? 'Достигнут максимум с учетом установленных имплантов' : 'Maximum capacity reached with cyberware') : ''}
                >
                  +5
                </button>
              </div>

              {/* Humanity Therapy Trigger */}
              <div className="pt-2 mt-2 border-t border-zinc-800">
                <button
                  onClick={() => {
                    sfx.playClick();
                    setIsTherapyOpen(true);
                  }}
                  className="w-full py-1.5 sm:py-1 min-h-[34px] bg-cyan-950/60 hover:bg-cyan-800 border border-cyan-700/80 text-cyan-300 hover:text-white rounded text-[11px] font-bold font-orbitron uppercase tracking-wider flex items-center justify-center gap-1.5 transition shadow-xs"
                >
                  <Brain size={13} className="text-cyan-400" />
                  <span>{lang === 'ru' ? 'Терапия человечности' : 'Humanity Therapy'}</span>
                </button>
              </div>
            </div>

            {/* LUCK POINTS CARD */}
            <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3 sm:p-3.5">
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-1.5 font-orbitron font-bold text-xs uppercase text-yellow-400">
                  <Sparkles size={15} />
                  <span>{t.luckPoints}</span>
                </div>
                <button
                  onClick={() => {
                    sfx.playClick();
                    onUpdateCharacter({ ...character, luckCurrent: character.stats.LUCK });
                  }}
                  className="text-xs text-zinc-400 hover:text-yellow-400 flex items-center gap-1 transition min-h-[24px]"
                  title={t.resetLuck}
                >
                  <RotateCcw size={12} />
                  <span>{lang === 'ru' ? 'Сброс' : 'Reset'}</span>
                </button>
              </div>

              <div className="flex items-baseline justify-between mb-2">
                <span className="font-orbitron font-black text-2xl text-yellow-300">
                  {character.luckCurrent}
                  <span className="text-zinc-500 text-sm font-semibold"> / {character.stats.LUCK}</span>
                </span>
              </div>

              <div className="w-full bg-zinc-950 h-2.5 rounded-full overflow-hidden border border-zinc-800 mb-2">
                <div
                  className="h-full bg-yellow-400 transition-all"
                  style={{
                    width: `${Math.round((character.luckCurrent / Math.max(1, character.stats.LUCK)) * 100)}%`
                  }}
                />
              </div>

              <div className="flex items-center justify-between gap-1 text-xs">
                <button
                  disabled={character.luckCurrent <= 0}
                  onClick={() => handleLuckChange(-1)}
                  className="flex-1 py-1.5 sm:py-0.5 min-h-[34px] bg-zinc-800 hover:bg-yellow-900 border border-zinc-700 text-yellow-300 rounded font-bold transition disabled:opacity-40"
                >
                  {lang === 'ru' ? '-1 Потратить' : '-1 Spend'}
                </button>
                <button
                  disabled={character.luckCurrent >= character.stats.LUCK}
                  onClick={() => handleLuckChange(1)}
                  className="flex-1 py-1.5 sm:py-0.5 min-h-[34px] bg-zinc-800 hover:bg-yellow-900 border border-zinc-700 text-yellow-300 rounded font-bold transition disabled:opacity-40"
                >
                  {lang === 'ru' ? '+1 Добавить' : '+1 Add'}
                </button>
              </div>
            </div>

            {/* DEATH SAVE CARD */}
            <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3 sm:p-3.5">
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-1.5 font-orbitron font-bold text-xs uppercase text-red-500">
                  <Skull size={15} />
                  <span>{t.deathSave}</span>
                </div>
                <div className="flex items-center gap-2 font-mono text-xs text-zinc-400">
                  <span>{lang === 'ru' ? 'Штраф: +' : 'Penalty: +'}{character.deathSavePenalties + injuryDeathPenalty(character)}</span>
                  {character.deathSavePenalties > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        sfx.playClick();
                        onUpdateCharacter({ ...character, deathSavePenalties: 0 });
                      }}
                      title={lang === 'ru' ? 'Сбросить штрафы (стабилизирован)' : 'Reset penalties (stabilized)'}
                      className="text-[10px] text-zinc-400 hover:text-emerald-400 underline"
                    >
                      {lang === 'ru' ? 'Сброс' : 'Reset'}
                    </button>
                  )}
                </div>
              </div>

              <div className="flex items-baseline justify-between mb-2">
                <span className="font-orbitron font-black text-2xl text-white">
                  {effectiveStat(character, 'BODY')}
                  <span className="text-red-400 text-sm font-semibold">
                    {character.deathSavePenalties + injuryDeathPenalty(character) > 0 ? ` (+${character.deathSavePenalties + injuryDeathPenalty(character)})` : ''}
                  </span>
                </span>
                <div className="flex items-center gap-1.5">
                  <button aria-label={(ru?'Штраф спасброска':'Death save penalty')+' -1'}
                    onClick={() => {
                      sfx.playClick();
                      onUpdateCharacter({
                        ...character,
                        deathSavePenalties: Math.max(0, character.deathSavePenalties - 1)
                      });
                    }}
                    className="w-7 h-7 sm:w-6 sm:h-6 bg-zinc-800 hover:bg-zinc-700 rounded text-zinc-300 flex items-center justify-center font-bold text-sm"
                  >
                    -
                  </button>
                  <button aria-label={(ru?'Штраф спасброска':'Death save penalty')+' +1'}
                    onClick={() => {
                      sfx.playClick();
                      onUpdateCharacter({
                        ...character,
                        deathSavePenalties: character.deathSavePenalties + 1
                      });
                    }}
                    className="w-7 h-7 sm:w-6 sm:h-6 bg-zinc-800 hover:bg-red-900 rounded text-red-300 flex items-center justify-center font-bold text-sm"
                  >
                    +
                  </button>
                </div>
              </div>

              <button
                onClick={onRollDeathSave}
                className="w-full py-2 sm:py-1.5 min-h-[36px] bg-red-900/60 hover:bg-red-800 border border-red-700 text-white font-orbitron font-bold text-xs uppercase tracking-wider rounded transition flex items-center justify-center gap-1.5 shadow-sm"
              >
                <Dices size={14} />
                {t.rollDeathSave}
              </button>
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
              <small>{ru ? 'Порог' : 'Threshold'} {seriouslyWoundedThreshold}</small>
              <span>{hp}</span>
            </div>
            <div className="hp-track"><div style={{width:hpPercent+'%'}} /></div>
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
            <span><Dices size={15}/> {ru ? 'Бросок' : 'Roll'} 1d10</span>
          </div>
          {penalty < 0 && <p className="low">{t.armorPenaltyNotice} {penalty}</p>}
          <div className="stat-grid">
            {STAT_ORDER.map(key => {
              const Icon = STAT_ICONS[key];
              const value = effectiveStat(character, key);
              const original = character.stats[key];
              const title = (ru ? 'Бросок' : 'Roll') + ' ' + key + ' · ' + t[key] + ' (1d10 + ' + value + ')';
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
          onProfile={onProfile} onSection={onSection} onRollSkill={onRollSkill} onJournal={onJournal} />}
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
