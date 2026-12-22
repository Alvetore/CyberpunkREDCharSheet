import { Modal } from './Modal';
import React, { useEffect, useState } from 'react';
import { Character } from '../types/character';
import { Language, translations } from '../locales/i18n';
import { sfx } from '../utils/audio';
import { beatsDv, executeCyberpunkCheck } from '../utils/dice';
import { calculateHumanityStats } from '../utils/roleUtils';
import { getAgentSummary } from '../utils/agentApps';
import { RollResult } from '../types/character';
import { 
  X, 
  Brain, 
  Sparkles, 
  HeartHandshake, 
  Dices, 
  ShieldAlert, 
  Coins, 
  CheckCircle,
  HelpCircle,
  ArrowRight
} from 'lucide-react';

interface TherapyModalProps {
  isOpen: boolean;
  onClose: () => void;
  character: Character;
  onUpdateCharacter: (char: Character) => void;
  onAddRollResult?: (roll: RollResult) => void;
  lang: Language;
}

export const TherapyModal: React.FC<TherapyModalProps> = ({
  isOpen,
  onClose,
  character,
  onUpdateCharacter,
  onAddRollResult,
  lang
}) => {

  const stats = calculateHumanityStats(character);
  const hasEncourager = getAgentSummary(character).hasEncourager;
  const [deductCost, setDeductCost] = useState(true);
  const [lastTherapyResult, setLastTherapyResult] = useState<{
    type: 'standard' | 'extreme' | 'manual';
    recovered: number;
    diceRolls: number[];
    oldHumanity: number;
    newHumanity: number;
    cost: number;
  } | null>(null);

  const [manualInput, setManualInput] = useState(stats.currentHumanity.toString());
  const [medtechBase, setMedtechBase] = useState('');
  const [medtechCheck, setMedtechCheck] = useState('');
  const [therapyError, setTherapyError] = useState('');
  useEffect(() => {
    if (isOpen) {
      setManualInput(String(character.humanityCurrent));
      setLastTherapyResult(null);
      setMedtechBase('');
      setMedtechCheck('');
      setTherapyError('');
    }
  }, [isOpen, character.id]);

  if (!isOpen) return null;

  const checkTotal = Number.parseInt(medtechCheck, 10);
  const hasCheck = Number.isFinite(checkTotal);
  const standardReady = hasCheck && beatsDv(checkTotal, 15);
  const extremeReady = hasCheck && beatsDv(checkTotal, 17);

  const rollMedtechCheck = () => {
    const base = Number.parseInt(medtechBase, 10);
    if (!Number.isFinite(base)) return;
    sfx.playDiceRoll();
    const result = executeCyberpunkCheck({
      title: lang === 'ru' ? 'Проверка Медтеха для терапии' : 'Medtech check for therapy',
      baseVal: base,
      type: 'custom',
      lang
    });
    setMedtechCheck(String(result.total));
    onAddRollResult?.(result);
  };

  const rollDice = (count: number): number[] => {
    const rolls: number[] = [];
    for (let i = 0; i < count; i++) {
      rolls.push(Math.floor(Math.random() * 6) + 1);
    }
    return rolls;
  };

  const executeTherapy = (diceCount: number, costEb: number, therapyNameRu: string, therapyNameEn: string, checkDv: number) => {
    setTherapyError('');
    if (!hasCheck || !beatsDv(checkTotal, checkDv)) {
      setTherapyError(
        lang === 'ru'
          ? `Провал проверки Медтеха: требуется СЛ${checkDv}. Неделя и материалы потеряны, человечность не восстановлена.`
          : `Medtech check failed: DV${checkDv} required. The week and materials are lost, and Humanity is not restored.`
      );
      return;
    }
    sfx.playDiceRoll();
    const rolls = rollDice(diceCount);
    const sum = rolls.reduce((a, b) => a + b, 0);

    const oldHumanity = character.humanityCurrent;
    const targetHumanity = Math.min(stats.maxRecoverableHumanity, oldHumanity + sum);
    const actualRecovered = targetHumanity - oldHumanity;

    let updatedCash = character.cashEb;
    let updatedBank = character.bankEb;
    let costPaid = 0;

    if (deductCost && costEb > 0) {
      if (updatedCash + updatedBank < costEb) {
        setTherapyError(
          lang === 'ru'
            ? `Недостаточно средств для оплаты терапии! Требуется: ${costEb} eb, доступно: ${updatedCash + updatedBank} eb.`
            : `Insufficient funds for therapy! Required: ${costEb} eb, available: ${updatedCash + updatedBank} eb.`
        );
        return;
      }
      if (updatedCash >= costEb) {
        updatedCash -= costEb;
        costPaid = costEb;
      } else {
        const remainder = costEb - updatedCash;
        updatedCash = 0;
        updatedBank -= remainder;
        costPaid = costEb;
      }
    }

    onUpdateCharacter({
      ...character,
      humanityCurrent: targetHumanity,
      cashEb: updatedCash,
      bankEb: updatedBank
    });

    setLastTherapyResult({
      type: diceCount === 2 ? 'standard' : 'extreme',
      recovered: actualRecovered,
      diceRolls: rolls,
      oldHumanity,
      newHumanity: targetHumanity,
      cost: costPaid
    });
    // One check covers one week-long course; another course needs a new check.
    setMedtechCheck('');

    if (onAddRollResult) {
      onAddRollResult({
        id: 'therapy-' + Date.now(),
        title: lang === 'ru' 
          ? `Терапия: ${therapyNameRu} (+${actualRecovered} ЧЕЛ)` 
          : `Therapy: ${therapyNameEn} (+${actualRecovered} HL)`,
        type: 'custom',
        total: sum,
        damageDice: rolls,
        summary: `[${rolls.join(' + ')}] = +${actualRecovered} HL`,
        timestamp: Date.now()
      });
    }
  };

  const handleSetMaxHumanity = () => {
    sfx.playClick();
    const oldHumanity = character.humanityCurrent;
    const targetHumanity = stats.maxRecoverableHumanity;
    const recovered = targetHumanity - oldHumanity;

    onUpdateCharacter({
      ...character,
      humanityCurrent: targetHumanity
    });

    setLastTherapyResult({
      type: 'manual',
      recovered,
      diceRolls: [],
      oldHumanity,
      newHumanity: targetHumanity,
      cost: 0
    });
  };

  const handleManualSave = () => {
    sfx.playClick();
    const parsed = parseInt(manualInput, 10);
    if (isNaN(parsed)) return;
    const clamped = Math.min(stats.maxRecoverableHumanity, parsed);

    onUpdateCharacter({
      ...character,
      humanityCurrent: clamped
    });

    setLastTherapyResult({
      type: 'manual',
      recovered: clamped - character.humanityCurrent,
      diceRolls: [],
      oldHumanity: character.humanityCurrent,
      newHumanity: clamped,
      cost: 0
    });
  };

  const totalFunds = character.cashEb + character.bankEb;

  return (
    <Modal label={lang === 'ru' ? 'Терапия' : 'Therapy'} onClose={onClose}>
      <div className="ui-modal-shell" style={{ width: 'min(100%, 580px)' }}>
        {/* Header */}
        <div className="ui-modal-head">
          <h3>
            <Brain size={18} className="text-[var(--ui-info)]" />
            <span>{lang === 'ru' ? 'Медицинская терапия человечности' : 'Humanity Therapy & Recovery'}</span>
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

        {/* Content */}
        <div className="ui-modal-body space-y-4 text-xs">
          {/* Rules Explanation */}
          <div className="ui-alert info leading-relaxed space-y-1">
            <div className="font-semibold flex items-center gap-1.5">
              <Sparkles size={14} />
              <span>{lang === 'ru' ? 'Правила терапии (Corebook стр. 229)' : 'Therapy rules (Corebook p. 229)'}</span>
            </div>
            <p className="text-xs opacity-90">
              {lang === 'ru'
                ? 'Терапия позволяет восстановить человечность, утраченную от пережитых травм и киберимплантов. Каждый установленный киберимплант снижает максимум человечности на 2 (боргирование — на 4). Терапия восстанавливает человечность вплоть до этого предела.'
                : 'Therapy allows you to recover Humanity lost from psychological trauma and cyberware installation. Each installed cyberware lowers max Humanity by 2 (borgware by 4). Therapy restores Humanity up to this cap.'}
            </p>
          </div>

          {hasEncourager && (
            <div className="ui-alert money text-xs leading-relaxed">
              {lang === 'ru'
                ? 'На Агенте установлено приложение «Вдохновитель» (DLC «Все об агентах»): при использовании ≥1 часа за неделю до терапии бросьте 1к10 — чёт завершает терапию на 1 день раньше, нечёт добавляет +1 день.'
                : 'Agent app "Encourager" active (All About Agents DLC): if used ≥1 hour in the week before therapy, roll 1d10 — even finishes 1 day early, odd adds +1 day.'}
            </div>
          )}

          {/* Current Status Overview */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
            <div className="ui-inset p-2.5">
              <div className="text-[11px] text-[var(--ui-muted)]">{lang === 'ru' ? 'Текущая' : 'Current'}</div>
              <div className="text-lg font-orbitron font-bold text-[var(--ui-info)]">{stats.currentHumanity}</div>
            </div>
            <div className="ui-inset p-2.5">
              <div className="text-[11px] text-[var(--ui-muted)]">{lang === 'ru' ? 'Порог' : 'Max cap'}</div>
              <div className="text-lg font-orbitron font-bold text-[var(--ui-ok)]">{stats.maxRecoverableHumanity}</div>
            </div>
            <div className="ui-inset p-2.5">
              <div className="text-[11px] text-[var(--ui-muted)]">{lang === 'ru' ? 'Пост. штраф' : 'Cap loss'}</div>
              <div className="text-lg font-orbitron font-bold text-[var(--ui-danger)]">-{stats.cyberwarePermanentLoss}</div>
            </div>
            <div className="ui-inset p-2.5">
              <div className="text-[11px] text-[var(--ui-muted)]">{lang === 'ru' ? 'Текущий ЭМП' : 'Current EMP'}</div>
              <div className="text-lg font-orbitron font-bold text-[var(--ui-money)]">{stats.currentEmp} / {character.stats.EMP}</div>
            </div>
          </div>

          {/* Money & Deduct checkbox */}
          <div className="ui-inset flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5 text-[var(--ui-text)]">
              <Coins size={14} className="text-[var(--ui-money)]" />
              <span>{lang === 'ru' ? 'Средства:' : 'Funds:'}</span>
              <span className="font-mono font-bold text-[var(--ui-money)]">{totalFunds} eb</span>
              <span className="text-[11px] text-[var(--ui-muted)]">({character.cashEb} {lang === 'ru' ? 'нал.' : 'cash'} / {character.bankEb} {lang === 'ru' ? 'банк' : 'bank'})</span>
            </div>
            <label className="flex items-center gap-1.5 cursor-pointer text-xs text-[var(--ui-text)] select-none">
              <input
                type="checkbox"
                checked={deductCost}
                onChange={(e) => setDeductCost(e.target.checked)}
                className="w-4 h-4 rounded accent-[var(--ui-info)]"
              />
              <span>{lang === 'ru' ? 'Списывать стоимость' : 'Deduct cost'}</span>
            </label>
          </div>

          {/* Medtech check (Core p.229) */}
          <div className="ui-inset space-y-2.5">
            <div className="font-semibold text-sm text-[var(--ui-info)] flex items-center gap-1.5">
              <HeartHandshake size={15} />
              <span>{lang === 'ru' ? 'Проверка Медтеха (Core p.229)' : 'Medtech Check (Core p.229)'}</span>
            </div>
            <p className="text-xs text-[var(--ui-muted)] leading-relaxed">
              {lang === 'ru'
                ? 'Каждый курс длится неделю; в конце недели Медтех проходит проверку Медицинских технологий: 1к10 + ТЕХ + навык. Стандартная терапия — СЛ15, экстремальная — СЛ17. При провале неделя и материалы потеряны, человечность не восстанавливается. Медтех не может лечить самого себя.'
                : 'Each course lasts one week; at the end, a Medtech makes a Medical Tech check: 1d10 + TECH + skill. Standard therapy is DV15, extreme is DV17. On a failure the week and materials are lost and Humanity is not restored. A Medtech cannot treat themselves.'}
            </p>
            {character.role === 'Medtech' && (
              <p className="ui-alert warning text-xs">
                {lang === 'ru'
                  ? 'Этот персонаж — Медтех. Проверку должен выполнить другой Медтех.'
                  : 'This character is a Medtech. Another Medtech must make the check.'}
              </p>
            )}
            <div className="flex flex-wrap items-end gap-2">
              <label className="ui-field">
                <span>{lang === 'ru' ? 'База Медтеха (ТЕХ + навык)' : 'Medtech base (TECH + skill)'}</span>
                <input
                  type="number"
                  min={0}
                  value={medtechBase}
                  onChange={(e) => setMedtechBase(e.target.value)}
                  aria-label={lang === 'ru' ? 'База проверки Медтеха' : 'Medtech check base'}
                  className="w-32 text-center font-mono"
                />
              </label>
              <button
                type="button"
                onClick={rollMedtechCheck}
                disabled={!Number.isFinite(Number.parseInt(medtechBase, 10))}
                className="ui-btn info min-h-[38px] text-xs"
              >
                {lang === 'ru' ? 'Бросить 1к10' : 'Roll 1d10'}
              </button>
              <label className="ui-field">
                <span>{lang === 'ru' ? 'Итог проверки' : 'Check total'}</span>
                <input
                  type="number"
                  min={0}
                  value={medtechCheck}
                  onChange={(e) => { setTherapyError(''); setMedtechCheck(e.target.value); }}
                  aria-label={lang === 'ru' ? 'Итог проверки Медтеха' : 'Medtech check result'}
                  className="w-28 text-center font-orbitron font-bold"
                />
              </label>
              <div className="flex flex-wrap gap-1.5 pb-1">
                <span className={`ui-badge ${standardReady ? 'success' : ''}`}>
                  {standardReady ? (lang === 'ru' ? 'СЛ15 пройдена' : 'DV15 passed') : (lang === 'ru' ? 'СЛ15 не пройдена' : 'DV15 not passed')}
                </span>
                <span className={`ui-badge ${extremeReady ? 'success' : ''}`}>
                  {extremeReady ? (lang === 'ru' ? 'СЛ17 пройдена' : 'DV17 passed') : (lang === 'ru' ? 'СЛ17 не пройдена' : 'DV17 not passed')}
                </span>
              </div>
            </div>
          </div>

          {therapyError && <p role="alert" className="ui-alert">{therapyError}</p>}

          {/* Latest Result Banner */}
          {lastTherapyResult && (
            <div className="ui-alert success animate-fade-in space-y-1">
              <div className="flex items-center justify-between font-semibold text-sm">
                <span className="flex items-center gap-1.5">
                  <CheckCircle size={15} />
                  {lang === 'ru' ? 'Сеанс терапии завершён' : 'Therapy session completed'}
                </span>
                <span className="font-mono font-bold">
                  {lastTherapyResult.oldHumanity} <ArrowRight size={12} className="inline mx-1" /> {lastTherapyResult.newHumanity}
                </span>
              </div>
              <div className="text-xs opacity-90">
                {lang === 'ru' ? 'Восстановлено человечности:' : 'Humanity recovered:'}{' '}
                <strong>+{lastTherapyResult.recovered} HL</strong>
                {lastTherapyResult.diceRolls.length > 0 && (
                  <span className="ml-1 font-mono">
                    ([{lastTherapyResult.diceRolls.join(' + ')}])
                  </span>
                )}
                {lastTherapyResult.cost > 0 && (
                  <span className="ml-2 font-mono">
                    ({lang === 'ru' ? 'оплачено' : 'paid'} {lastTherapyResult.cost} eb)
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Therapy Options */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Standard Therapy */}
            <div className="ui-inset flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <h4 className="font-bold text-sm text-[var(--ui-info)]">
                    {lang === 'ru' ? 'Стандартная терапия' : 'Standard Therapy'}
                  </h4>
                  <span className="ui-badge money font-mono">500 eb</span>
                </div>
                <p className="text-xs text-[var(--ui-muted)] mb-2 leading-relaxed">
                  {lang === 'ru'
                    ? '1 неделя сеансов психотерапии и лёгкого нейроперепрограммирования. Восстанавливает 2к6 человечности.'
                    : '1 week of intensive therapy and mild brain reprogramming. Restores 2d6 Humanity.'}
                </p>
                <div className="text-[11px] text-[var(--ui-muted)] font-mono">
                  {lang === 'ru' ? 'Требование: Медтех СЛ15' : 'Requirement: Medtech DV15'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => executeTherapy(2, 500, 'Стандартная (2к6)', 'Standard (2d6)', 15)}
                disabled={!stats.canRestore || !standardReady}
                className="ui-btn info w-full min-h-[38px] text-xs"
              >
                <Dices size={14} />
                <span>{lang === 'ru' ? 'Пройти курс (2к6)' : 'Undergo (2d6)'}</span>
              </button>
            </div>

            {/* Extreme Therapy */}
            <div className="ui-inset flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <h4 className="font-bold text-sm text-[var(--ui-ok)]">
                    {lang === 'ru' ? 'Экстремальная терапия' : 'Extreme Therapy'}
                  </h4>
                  <span className="ui-badge money font-mono">1 000 eb</span>
                </div>
                <p className="text-xs text-[var(--ui-muted)] mb-2 leading-relaxed">
                  {lang === 'ru'
                    ? '1 неделя глубокого нейроперепрограммирования и терапевтического брейнданса. Восстанавливает 4к6 человечности.'
                    : '1 week of deep neural reprogramming and therapeutic braindance. Restores 4d6 Humanity.'}
                </p>
                <div className="text-[11px] text-[var(--ui-muted)] font-mono">
                  {lang === 'ru' ? 'Требование: Медтех СЛ17' : 'Requirement: Medtech DV17'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => executeTherapy(4, 1000, 'Экстремальная (4к6)', 'Extreme (4d6)', 17)}
                disabled={!stats.canRestore || !extremeReady}
                className="ui-btn success w-full min-h-[38px] text-xs"
              >
                <Dices size={14} />
                <span>{lang === 'ru' ? 'Пройти курс (4к6)' : 'Undergo (4d6)'}</span>
              </button>
            </div>
          </div>

          {/* Quick Manual Adjusters / Reset */}
          <div className="ui-inset space-y-2.5">
            <div className="font-semibold text-[var(--ui-text)] flex flex-wrap items-center justify-between gap-2">
              <span>{lang === 'ru' ? 'Ручная корректировка человечности' : 'Manual Humanity override'}</span>
              <button
                type="button"
                onClick={handleSetMaxHumanity}
                disabled={!stats.canRestore}
                className="ui-btn subtle min-h-[30px] text-xs px-2.5"
              >
                {lang === 'ru' ? `Восстановить до максимума (${stats.maxRecoverableHumanity})` : `Restore to cap (${stats.maxRecoverableHumanity})`}
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="number"
                min={0}
                max={stats.maxRecoverableHumanity}
                value={manualInput}
                onChange={(e) => setManualInput(e.target.value)}
                className="w-24 bg-[var(--ui-panel)] border border-[var(--ui-line)] rounded-lg px-2.5 py-1.5 text-center font-orbitron font-bold text-sm text-[var(--ui-info)]"
              />
              <button
                type="button"
                onClick={handleManualSave}
                className="ui-btn info min-h-[34px] text-xs"
              >
                {lang === 'ru' ? 'Установить значение' : 'Set value'}
              </button>
              <span className="text-xs text-[var(--ui-muted)]">
                {lang === 'ru' ? `(максимум с имплантами: ${stats.maxRecoverableHumanity})` : `(max with chrome: ${stats.maxRecoverableHumanity})`}
              </span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="ui-modal-foot">
          <button
            type="button"
            onClick={() => {
              sfx.playClick();
              onClose();
            }}
            className="ui-btn subtle"
          >
            {lang === 'ru' ? 'Закрыть' : 'Close'}
          </button>
        </div>
      </div>
    </Modal>
  );
};
