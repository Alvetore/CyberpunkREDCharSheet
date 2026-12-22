import { Modal } from './Modal';
import React, { useState } from 'react';
import { Character, RollResult } from '../types/character';
import { Language, translations } from '../locales/i18n';
import { executeCyberpunkCheck, executeDamageRoll, executeDeathSave } from '../utils/dice';
import { sfx } from '../utils/audio';
import { effectiveStat, injuryDeathPenalty, injuryActionPenalty, woundPenalty } from '../utils/rules';
import { X, Dices, ShieldAlert, Sparkles, Flame, History, Trash2 } from 'lucide-react';

interface DiceRollerModalProps {
  isOpen: boolean;
  onClose: () => void;
  character: Character;
  onUpdateCharacter: (char: Character) => void;
  lang: Language;
  rollHistory: RollResult[];
  onAddRollResult: (res: RollResult) => void;
  onClearHistory: () => void;
}

export const DiceRollerModal: React.FC<DiceRollerModalProps> = ({
  isOpen,
  onClose,
  character,
  onUpdateCharacter,
  lang,
  rollHistory,
  onAddRollResult,
  onClearHistory
}) => {
  const t = translations[lang];

  // Roll form states
  const [checkTitle, setCheckTitle] = useState(lang === 'ru' ? 'Проверка навыка / характеристики' : 'Skill / Stat Check');
  const [baseVal, setBaseVal] = useState<number>(10);
  const [luckSpent, setLuckSpent] = useState<number>(0);
  const [situationalMod, setSituationalMod] = useState<number>(0);
  const [targetDv, setTargetDv] = useState<string>('15');

  // Damage form states
  const [damageFormula, setDamageFormula] = useState('3d6');
  const [damageTitle, setDamageTitle] = useState(lang === 'ru' ? 'Урон оружия' : 'Weapon Damage');

  // Active tab inside roller: 'check' | 'damage' | 'history'
  const [activeTab, setActiveTab] = useState<'check' | 'damage' | 'history'>('check');
  const [diceError, setDiceError] = useState('');

  if (!isOpen) return null;

  const handleRollCheck = () => {
    setDiceError('');
    const dvNumber = targetDv.trim() === '' ? undefined : parseInt(targetDv, 10);
    const modifiers = situationalMod !== 0 ? [{ name: lang === 'ru' ? 'Модификатор' : 'Modifier', val: situationalMod }] : [];

    const penalty = woundPenalty(character) + injuryActionPenalty(character);
    if (penalty) modifiers.push({ name: lang === 'ru' ? 'Ранения и травмы' : 'Wounds and injuries', val: penalty });
    if (!Number.isInteger(luckSpent) || luckSpent < 0 || luckSpent > character.luckCurrent) {
      setDiceError(lang === 'ru' ? 'Недостаточно очков Удачи.' : 'Not enough Luck points.');
      return;
    }

    const result = executeCyberpunkCheck({
      title: checkTitle,
      baseVal: baseVal,
      luckSpent: luckSpent,
      modifiers,
      targetDv: isNaN(dvNumber as number) ? undefined : dvNumber,
      lang
    });

    // Deduct luck if spent
    if (luckSpent > 0 && character.luckCurrent >= luckSpent) {
      onUpdateCharacter({
        ...character,
        luckCurrent: character.luckCurrent - luckSpent
      });
      setLuckSpent(0);
    }

    onAddRollResult(result);
  };

  const handleRollDamage = () => {
    setDiceError('');
    try { onAddRollResult(executeDamageRoll(damageTitle, damageFormula, lang)); }
    catch (error) { setDiceError(error instanceof Error ? error.message : String(error)); }
  };

  const handleRollDeathSave = () => {
    setDiceError('');
    const result = executeDeathSave(effectiveStat(character, 'BODY'), character.deathSavePenalties + injuryDeathPenalty(character), lang);
    onUpdateCharacter({ ...character, deathSavePenalties: character.deathSavePenalties + 1 });
    onAddRollResult(result);
  };

  const latestRoll = rollHistory[0];

  const latestToneStyle = latestRoll?.isCritSuccess
    ? { background: 'var(--ui-tint-money)', borderColor: 'var(--ui-border-money)' }
    : latestRoll?.isCritFail
    ? { background: 'var(--ui-tint-danger)', borderColor: 'var(--ui-border-danger)' }
    : latestRoll?.isCritInjury
    ? { background: 'var(--ui-tint-money)', borderColor: 'var(--ui-border-money)' }
    : latestRoll?.isSuccess === true
    ? { background: 'var(--ui-tint-ok)', borderColor: 'var(--ui-border-ok)' }
    : latestRoll?.isSuccess === false
    ? { background: 'var(--ui-tint-danger)', borderColor: 'var(--ui-border-danger)' }
    : undefined;

  return (
    <Modal label={lang === 'ru' ? 'Кубики' : 'Dice'} onClose={onClose}>
      <div className="dice-panel ui-modal-shell" style={{ width: 'min(100%, 640px)' }}>
        <div className="ui-modal-head">
          <h3>
            <Dices size={18} className="text-[var(--ui-accent)]" />
            <span>{lang === 'ru' ? 'Дайсроллер' : 'Dice roller'}</span>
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

        {/* Tab buttons */}
        <div className="px-4 sm:px-5 pt-3">
          <div className="ui-tabs w-full">
            <button
              type="button"
              aria-pressed={activeTab === 'check'}
              onClick={() => {
                sfx.playClick();
                setDiceError('');
                setActiveTab('check');
              }}
              className="flex-1 justify-center whitespace-nowrap"
            >
              1d10 {t.rollSkill}
            </button>
            <button
              type="button"
              aria-pressed={activeTab === 'damage'}
              onClick={() => {
                sfx.playClick();
                setDiceError('');
                setActiveTab('damage');
              }}
              className="flex-1 justify-center whitespace-nowrap"
            >
              Nd6 {t.damage}
            </button>
            <button
              type="button"
              aria-pressed={activeTab === 'history'}
              onClick={() => {
                sfx.playClick();
                setDiceError('');
                setActiveTab('history');
              }}
              className="flex-1 justify-center whitespace-nowrap"
            >
              <History size={14} />
              <span>{t.rollHistory} ({rollHistory.length})</span>
            </button>
          </div>
        </div>

        {/* Body content */}
        <div className="ui-modal-body space-y-4">
          {diceError && <p role="alert" className="ui-alert">{diceError}</p>}

          {/* Latest Roll Banner */}
          {latestRoll && activeTab !== 'history' && (
            <div className="ui-inset space-y-1.5" style={latestToneStyle}>
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-sm text-[var(--ui-text)] truncate">{latestRoll.title}</span>
                <span className="font-orbitron font-bold text-2xl text-[var(--ui-text)] shrink-0">
                  {latestRoll.total}
                </span>
              </div>
              <div className="text-xs font-mono text-[var(--ui-muted)]">{latestRoll.summary}</div>
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                {latestRoll.isCritSuccess && (
                  <span className="ui-badge money"><Sparkles size={12} /> {t.critSuccessNotice}</span>
                )}
                {latestRoll.isCritFail && (
                  <span className="ui-badge danger"><ShieldAlert size={12} /> {t.critFailNotice}</span>
                )}
                {latestRoll.isCritInjury && (
                  <span className="ui-badge money"><Flame size={12} /> {t.critInjuryNotice}</span>
                )}
                {latestRoll.isSuccess !== undefined && (
                  <span className={`ui-badge ${latestRoll.isSuccess ? 'success' : 'danger'}`}>
                    {latestRoll.isSuccess ? t.success : t.failure}
                    {latestRoll.margin !== undefined && ` (${latestRoll.margin >= 0 ? `+${latestRoll.margin}` : latestRoll.margin})`}
                  </span>
                )}
              </div>
            </div>
          )}

          {/* TAB 1: 1d10 Check */}
          {activeTab === 'check' && (
            <div className="space-y-4">
              <div className="ui-field">
                <label htmlFor="dice-title">{lang === 'ru' ? 'Название броска' : 'Roll title'}</label>
                <input
                  id="dice-title"
                  type="text"
                  value={checkTitle}
                  onChange={(e) => setCheckTitle(e.target.value)}
                />
              </div>

              <div className="grid items-end grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="ui-field">
                  <label htmlFor="dice-base">{t.skillBase}</label>
                  <input
                    id="dice-base"
                    type="number"
                    value={baseVal}
                    onChange={(e) => setBaseVal(parseInt(e.target.value, 10) || 0)}
                    className="font-mono font-bold text-center"
                  />
                </div>

                <div className="ui-field">
                  <label htmlFor="dice-dv">{lang === 'ru' ? 'Сложность (СЛ)' : 'Target DV'}</label>
                  <input
                    id="dice-dv"
                    type="number"
                    value={targetDv}
                    placeholder="DV"
                    onChange={(e) => setTargetDv(e.target.value)}
                    className="font-mono font-bold text-center"
                  />
                </div>

                <div className="ui-field">
                  <label htmlFor="dice-luck" style={{ color: 'var(--ui-money)' }}>
                    {t.luckPoints} ({character.luckCurrent})
                  </label>
                  <input
                    id="dice-luck"
                    type="number"
                    min="0"
                    max={character.luckCurrent}
                    value={luckSpent}
                    onChange={(e) => { setDiceError(''); setLuckSpent(Math.max(0, parseInt(e.target.value, 10) || 0)); }}
                    className="font-mono font-bold text-center"
                    style={{ borderColor: 'var(--ui-border-money)', color: 'var(--ui-money)' }}
                  />
                </div>

                <div className="ui-field">
                  <label htmlFor="dice-modifier">{t.situationalMod}</label>
                  <input
                    id="dice-modifier"
                    type="number"
                    value={situationalMod}
                    onChange={(e) => setSituationalMod(parseInt(e.target.value, 10) || 0)}
                    className="font-mono font-bold text-center"
                  />
                </div>
              </div>

              {/* Quick DV Presets */}
              <div className="flex items-center gap-1.5 flex-wrap text-xs">
                <span className="font-medium text-[var(--ui-muted)]">
                  {lang === 'ru' ? 'Пресеты СЛ:' : 'DV presets:'}
                </span>
                {[9, 13, 15, 17, 21, 24, 29].map((dv) => (
                  <button
                    key={dv}
                    aria-pressed={targetDv === String(dv)}
                    type="button"
                    onClick={() => setTargetDv(dv.toString())}
                    className={`ui-btn min-h-[30px] px-2 font-mono text-xs ${targetDv === String(dv) ? 'primary' : 'subtle'}`}
                  >
                    DV {dv}
                  </button>
                ))}
              </div>

              {/* Action buttons */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleRollCheck}
                  className="ui-btn primary min-h-[42px] whitespace-nowrap"
                >
                  <Dices size={17} />
                  <span>{lang === 'ru' ? 'Бросить 1к10' : 'ROLL 1D10'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleRollDeathSave}
                  className="ui-btn danger min-h-[42px] text-xs whitespace-nowrap"
                >
                  <ShieldAlert size={15} />
                  <span>{lang === 'ru' ? 'Спасбросок' : t.rollDeathSave} ({lang === 'ru' ? 'ТЕЛО' : 'BODY'} {character.stats.BODY})</span>
                </button>
              </div>
            </div>
          )}

          {/* TAB 2: Nd6 Damage */}
          {activeTab === 'damage' && (
            <div className="space-y-4">
              <div className="ui-field">
                <label htmlFor="dice-source">{lang === 'ru' ? 'Название источника урона' : 'Damage source name'}</label>
                <input
                  id="dice-source"
                  type="text"
                  value={damageTitle}
                  onChange={(e) => setDamageTitle(e.target.value)}
                />
              </div>

              <div className="ui-field">
                <label htmlFor="dice-formula">{lang === 'ru' ? 'Формула урона' : 'Damage formula'}</label>
                <input
                  id="dice-formula"
                  type="text"
                  value={damageFormula}
                  onChange={(e) => { setDiceError(''); setDamageFormula(e.target.value); }}
                  placeholder="e.g. 3d6, 4d6, 5d6"
                  className="font-mono font-bold text-center text-lg"
                />
              </div>

              {/* Quick damage presets */}
              <div className="flex items-center gap-1.5 flex-wrap text-xs">
                <span className="font-medium text-[var(--ui-muted)]">
                  {lang === 'ru' ? 'Пресеты:' : 'Presets:'}
                </span>
                {['1d6', '2d6', '3d6', '4d6', '5d6', '6d6', '8d6'].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => { setDiceError(''); setDamageFormula(preset); }}
                    className={`ui-btn min-h-[30px] px-2.5 font-mono text-xs ${damageFormula === preset ? 'primary' : 'subtle'}`}
                  >
                    {preset}
                  </button>
                ))}
              </div>

              <div className="ui-inset text-xs text-[var(--ui-muted)] leading-relaxed">
                <strong className="text-[var(--ui-money)] block mb-1">
                  {lang === 'ru' ? 'Правило Cyberpunk RED (критическая травма)' : 'Cyberpunk RED rule (critical injury)'}
                </strong>
                {lang === 'ru'
                  ? 'Если при броске урона выпадают как минимум две шестёрки (6, 6), цель получает дополнительно +5 урона напрямую в ПЗ и критическую травму.'
                  : 'If at least two sixes (6, 6) are rolled for damage, the target takes +5 bonus damage directly to HP and suffers a Critical Injury.'}
              </div>

              <button
                type="button"
                onClick={handleRollDamage}
                className="ui-btn primary w-full min-h-[42px]"
              >
                <Flame size={17} />
                <span>{t.rollDamage} ({damageFormula})</span>
              </button>
            </div>
          )}

          {/* TAB 3: Roll History */}
          {activeTab === 'history' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs text-[var(--ui-muted)] pb-2 border-b border-[var(--ui-line)]">
                <span>{lang === 'ru' ? 'Всего бросков:' : 'Total rolls:'} {rollHistory.length}</span>
                {rollHistory.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      sfx.playClick();
                      onClearHistory();
                    }}
                    className="ui-btn danger min-h-[30px] text-xs px-2.5"
                  >
                    <Trash2 size={13} />
                    <span>{t.clearHistory}</span>
                  </button>
                )}
              </div>

              {rollHistory.length === 0 ? (
                <div className="ui-empty py-8">
                  <div className="ui-empty-icon"><Dices size={22} /></div>
                  <h3>{lang === 'ru' ? 'История бросков пуста' : 'Roll history is empty'}</h3>
                  <p>{lang === 'ru' ? 'Выполните проверку характеристики, навыка или урона — результат появится здесь.' : 'Roll any stat, skill, or damage check to see it here.'}</p>
                </div>
              ) : (
                <div className="space-y-2 max-h-[350px] overflow-y-auto pr-1">
                  {rollHistory.map((roll) => (
                    <div key={roll.id} className="ui-inset text-xs font-mono space-y-1">
                      <div className="flex items-center justify-between gap-2 font-sans">
                        <span className="font-semibold text-[var(--ui-text)] truncate">{roll.title}</span>
                        <span className="font-orbitron font-bold text-base text-[var(--ui-text)] shrink-0">{roll.total}</span>
                      </div>
                      <div className="text-[var(--ui-muted)]">{roll.summary}</div>
                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5 font-sans">
                        {roll.isCritSuccess && (
                          <span className="ui-badge money">{lang === 'ru' ? 'Крит (+10)' : 'Crit (+10)'}</span>
                        )}
                        {roll.isCritFail && (
                          <span className="ui-badge danger">{lang === 'ru' ? 'Провал (-1)' : 'Fumble (-1)'}</span>
                        )}
                        {roll.isCritInjury && (
                          <span className="ui-badge money">{lang === 'ru' ? '+5 крит. травма' : '+5 crit injury'}</span>
                        )}
                        {roll.isSuccess !== undefined && (
                          <span className={`ui-badge ${roll.isSuccess ? 'success' : 'danger'}`}>
                            {roll.isSuccess ? (lang === 'ru' ? 'Успех' : 'Success') : (lang === 'ru' ? 'Провал' : 'Failure')} ({lang === 'ru' ? 'СЛ' : 'DV'} {roll.targetDv})
                          </span>
                        )}
                        <span className="text-[var(--ui-muted)] text-[11px] font-mono ml-auto">
                          {new Date(roll.timestamp).toLocaleTimeString()}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
};
