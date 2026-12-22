import { Modal } from './Modal';
import React, { useState } from 'react';
import { useCatalogNotice } from './CatalogNotice';
import { Character, ProgramItem, ProgramCategory } from '../types/character';
import { Language, translations } from '../locales/i18n';
import { PRESET_PROGRAMS } from '../data/initialData';
import { sfx } from '../utils/audio';
import { deckCapacity, interfaceRank as getInterfaceRank, programSlots, usedDeckSlots } from '../utils/rules';
import {
  Cpu,
  Terminal,
  Plus,
  Trash2,
  ShieldCheck,
  Zap,
  Flame,
  Eye,
  Lock,
  Compass,
  Sliders,
  LogOut,
  X
} from 'lucide-react';

interface NetrunnerSectionProps {
  character: Character;
  onUpdateCharacter: (char: Character) => void;
  onRollInterfaceAction: (actionName: string, dv?: number, bonus?: number) => void;
  onRollProgramAttack: (program: ProgramItem) => void;
  lang: Language;
}

export const NetrunnerSection: React.FC<NetrunnerSectionProps> = ({
  character,
  onUpdateCharacter,
  onRollInterfaceAction,
  onRollProgramAttack,
  lang
}) => {
  const t = translations[lang];
  const interfaceRank = getInterfaceRank(character);
  const ownsDeck = character.cyberdeck.isOwned !== false;

  // Calculate CPR Net Actions per turn based on Interface Rank
  const netActionsPerTurn = !interfaceRank ? 0 : interfaceRank >= 10 ? 5 : interfaceRank >= 7 ? 4 : interfaceRank >= 4 ? 3 : 2;

  const [showAddProgram, setShowAddProgram] = useState(false);
  const catalog = useCatalogNotice(lang);
  const PROGRAM_CATEGORY_RU: Record<ProgramCategory, string> = {
    Booster: 'Усиливающие',
    Defender: 'Защитные',
    Attacker: 'Атакующие',
    'Black ICE': 'Чёрный лёд',
  };
  const [newProg, setNewProg] = useState<Partial<ProgramItem>>({
    name: lang === 'ru' ? 'Меч' : 'Sword',
    category: 'Attacker',
    atkBonus: 1,
    defBonus: 0,
    rezMax: 0,
    rezCurrent: 0,
    effect: lang === 'ru' ? '3к6 REZ против чёрного льда, 2к6 REZ против обычных программ. Деактивируется после атаки.' : '3d6 vs Black ICE; 2d6 vs other programs. Derezzes after use.',
    isInstalled: true
  });

  const installedPrograms = character.programs.filter((p) => p.isInstalled);
  const slotsUsed = usedDeckSlots(character);
  const slotsMax = deckCapacity(character);
  const [netError, setNetError] = useState('');

  const handleToggleInstall = (progId: string) => {
    sfx.playClick();
    const program = character.programs.find(item => item.id === progId);
    if (program && !program.isInstalled && slotsUsed + programSlots(program) > slotsMax) { setNetError(lang === 'ru' ? 'Недостаточно слотов кибердеки.' : 'Not enough cyberdeck slots.'); return; }
    setNetError('');
    const updated = character.programs.map((p) => {
      if (p.id === progId) {
        return { ...p, isInstalled: !p.isInstalled, isActive: false };
      }
      return p;
    });
    onUpdateCharacter({ ...character, programs: updated });
  };

  const handleAdjustRez = (progId: string, delta: number) => {
    sfx.playClick();
    const updated = character.programs.map((p) => {
      if (p.id === progId) {
        const rezCurrent = Math.max(0, Math.min(p.rezMax, p.rezCurrent + delta));
        return { ...p, rezCurrent, isActive: p.rezMax > 0 && rezCurrent === 0 ? false : p.isActive };
      }
      return p;
    });
    onUpdateCharacter({ ...character, programs: updated });
  };

  const handleDeleteProgram = (progId: string) => {
    sfx.playClick();
    const updated = character.programs.filter((p) => p.id !== progId);
    onUpdateCharacter({ ...character, programs: updated });
  };

  const handleAddProgram = () => {
    sfx.playClick();
    const prog: ProgramItem = {
      id: 'prog-' + crypto.randomUUID(),
      name: newProg.name || (lang === 'ru' ? 'Программа' : 'Program'),
      category: (newProg.category as ProgramCategory) || 'Booster',
      atkBonus: newProg.atkBonus || 0,
      defBonus: newProg.defBonus || 0,
      rezMax: newProg.rezMax ?? 0,
      rezCurrent: newProg.rezMax ?? 0,
      effect: newProg.effect || '',
      isInstalled: true,
      isActive: false
    };
    if (prog.category === 'Black ICE') { prog.perception = newProg.perception ?? 0; prog.speed = newProg.speed ?? 0; }
    if (slotsUsed + programSlots(prog) > slotsMax) { setNetError(lang === 'ru' ? 'Недостаточно слотов кибердеки.' : 'Not enough cyberdeck slots.'); return; }
    setNetError('');
    onUpdateCharacter({
      ...character,
      programs: [...character.programs, prog]
    });
    catalog.added(prog.name);
  };

  return (
    <div className="net-section space-y-4">
      <div className="ui-panel px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <label className="flex items-center gap-2.5 text-sm font-semibold text-[var(--ui-text)] cursor-pointer">
          <input type="checkbox" aria-label={lang === 'ru' ? 'Есть кибердека' : 'Own a cyberdeck'} checked={ownsDeck} onChange={event => onUpdateCharacter({ ...character, cyberdeck: { ...character.cyberdeck, isOwned: event.target.checked }, programs: character.programs.map(program => ({ ...program, isInstalled: false, isActive: false })) })} />
          <span>{lang === 'ru' ? 'Есть кибердека' : 'Own a cyberdeck'}</span>
        </label>
        <div className="flex flex-wrap gap-2">
          <span className="ui-badge info">{t.interfaceRank} {interfaceRank}</span>
          <span className="ui-badge money">{netActionsPerTurn} NET / {lang === 'ru' ? 'ход' : 'turn'}</span>
        </div>
      </div>
      {!ownsDeck && <p className="ui-alert info">{lang === 'ru' ? 'Кибердеки нет. Отметьте наличие после приобретения; сохранённые программы остаются в инвентаре.' : 'No cyberdeck. Mark it owned after acquiring one; saved programs remain in inventory.'}</p>}
      {!interfaceRank && <p className="ui-alert money">{lang === 'ru' ? 'Нет способности «Интерфейс»: владеть декой и программами можно, но сетевые действия недоступны.' : 'No Interface ability: owning a deck and programs does not grant NET actions.'}</p>}
      {netError && <p role="alert" className="ui-alert">{netError}</p>}
      <fieldset disabled={!ownsDeck} className="space-y-4 min-w-0">
      {/* Cyberdeck Status Banner */}
      <div className="ui-section">
        <div className="ui-heading border-b border-[var(--ui-line)] pb-3">
          <div>
            <h2 className="ui-section-slash">
              <Cpu size={18} />
              <span>{lang === 'ru' ? 'Кибердека и сеть' : 'Cyberdeck & Netrunning'}</span>
            </h2>
            {character.cyberdeck.name && <p className="ui-heading-sub font-mono">{character.cyberdeck.name}</p>}
          </div>
          <div className="flex items-center gap-2">
            <div className="ui-inset text-center py-1.5 px-3">
              <span className="text-[11px] text-[var(--ui-muted)] block">{t.interfaceRank}</span>
              <span className="font-orbitron font-bold text-lg text-[var(--ui-info)]">{interfaceRank}</span>
            </div>
            <div className="ui-inset text-center py-1.5 px-3">
              <span className="text-[11px] text-[var(--ui-muted)] block">{lang === 'ru' ? 'Действий' : 'Actions'}</span>
              <span className="font-orbitron font-bold text-lg text-[var(--ui-money)]">{netActionsPerTurn} NET</span>
            </div>
          </div>
        </div>

        {/* Deck Specs */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="ui-field">
            <label htmlFor="net-model">{t.deckModel}</label>
            <input id="net-model"
              type="text"
              placeholder={lang === 'ru' ? 'Например: Raven Microcyb' : 'e.g. Raven Microcyb'}
              value={character.cyberdeck.name}
              onChange={(e) =>
                onUpdateCharacter({
                  ...character,
                  cyberdeck: { ...character.cyberdeck, name: e.target.value }
                })
              }
            />
          </div>

          <div className="ui-field">
            <label htmlFor="net-slots">{t.programSlots} ({slotsUsed} / {slotsMax})</label>
            <input id="net-slots"
              type="number"
              value={slotsMax}
              onChange={(e) =>
                onUpdateCharacter({
                  ...character,
                  cyberdeck: {
                    ...character.cyberdeck,
                    slotsMax: Math.max(slotsUsed, parseInt(e.target.value, 10) || 1)
                  }
                })
              }
            />
          </div>

          <div className="ui-field">
            <label htmlFor="net-hardware">{lang === 'ru' ? 'Занято железом (общий пул)' : 'Hardware used (shared pool)'}</label>
            <input id="net-hardware"
              type="number"
              value={character.cyberdeck.hardwareSlotsUsed}
              onChange={(e) =>
                onUpdateCharacter({
                  ...character,
                  cyberdeck: {
                    ...character.cyberdeck,
                    hardwareSlotsUsed: Math.max(0, Math.min(slotsMax - installedPrograms.reduce((sum, item) => sum + programSlots(item), 0), parseInt(e.target.value, 10) || 0))
                  }
                })
              }
            />
          </div>
        </div>
      </div>

      </fieldset>
      <fieldset disabled={!ownsDeck || !interfaceRank} className="space-y-4 min-w-0">
      {/* Quick Net Actions Matrix */}
      <div className="ui-section">
        <div className="ui-heading border-b border-[var(--ui-line)] pb-2.5">
          <h3 className="text-base font-bold flex items-center gap-2 text-[var(--ui-text)]">
            <Terminal size={16} className="text-[var(--ui-info)]" />
            <span>{lang === 'ru' ? 'Сетевые действия' : 'NET Actions'}</span>
            <span className="ui-badge info">{lang === 'ru' ? '1к10' : '1d10'} + {interfaceRank}</span>
          </h3>
        </div>

        <div className="net-grid">
          {([
            { icon: Eye, title: lang === 'ru' ? 'Сканер' : 'Scanner', badge: lang === 'ru' ? 'СЛ 8' : 'DV 8', desc: lang === 'ru' ? 'Поиск систем и точек доступа' : 'Find nodes and access points', action: () => onRollInterfaceAction(lang === 'ru' ? 'Сканер — СЛ 8' : 'Scanner Action', 8), tone: 'info' },
            { icon: Lock, title: lang === 'ru' ? 'Бэкдор' : 'Backdoor', badge: lang === 'ru' ? 'СЛ пароля' : 'Pass DV', desc: lang === 'ru' ? 'Взлом пароля / шлюза' : 'Break through locked gate', action: () => onRollInterfaceAction(lang === 'ru' ? 'Бэкдор' : 'Backdoor Action'), tone: '' },
            { icon: Compass, title: lang === 'ru' ? 'Следопыт' : 'Pathfinder', badge: lang === 'ru' ? 'СЛ архит.' : 'Floor DV', desc: lang === 'ru' ? 'Карта архитектуры и чёрного льда' : 'Map architecture and Black ICE', action: () => onRollInterfaceAction(lang === 'ru' ? 'Следопыт' : 'Pathfinder Action'), tone: '' },
            { icon: Sliders, title: lang === 'ru' ? 'Контроль' : 'Control', badge: lang === 'ru' ? 'СЛ узла' : 'Node DV', desc: lang === 'ru' ? 'Управление турелями, камерами' : 'Control turrets, cameras, doors', action: () => onRollInterfaceAction(lang === 'ru' ? 'Контроль' : 'Control Action'), tone: '' },
            { icon: Eye, title: lang === 'ru' ? 'Идентификация' : 'Eye-Dee', badge: lang === 'ru' ? 'СЛ файла' : 'File DV', desc: lang === 'ru' ? 'Анализ данных и их ценности' : 'Inspect files and contents', action: () => onRollInterfaceAction(lang === 'ru' ? 'Идентификация' : 'Eye-Dee Action'), tone: '' },
            { icon: Flame, title: lang === 'ru' ? 'Вирус' : 'Virus', badge: lang === 'ru' ? 'СЛ задачи' : 'Virus DV', desc: lang === 'ru' ? 'Внедрение вируса в ядро' : 'Create persistent effect', action: () => onRollInterfaceAction(lang === 'ru' ? 'Вирус' : 'Virus Action'), tone: '' },
            { icon: LogOut, title: lang === 'ru' ? 'Подкат' : 'Slide', badge: lang === 'ru' ? 'от льда' : 'vs ICE', desc: lang === 'ru' ? 'Уход от чёрного льда' : 'Flee pursuing Black ICE', action: () => onRollInterfaceAction(lang === 'ru' ? 'Подкат' : 'Slide Action'), tone: '' },
            { icon: ShieldCheck, title: lang === 'ru' ? 'Плащ' : 'Cloak', badge: lang === 'ru' ? 'Скрытн.' : 'Stealth', desc: lang === 'ru' ? 'Заметание следов в сети' : 'Hide tracks before logging off', action: () => onRollInterfaceAction(lang === 'ru' ? 'Плащ' : 'Cloak Action'), tone: '' },
            { icon: Zap, title: lang === 'ru' ? 'Разряд' : 'Zap', badge: lang === 'ru' ? '1к6 REZ' : '1d6 REZ', desc: lang === 'ru' ? 'Базовая атака по программам' : 'Basic attack on programs / netrunners', action: () => onRollInterfaceAction(lang === 'ru' ? 'Разряд' : 'Zap Action'), tone: 'money' },
            { icon: LogOut, title: lang === 'ru' ? 'Отключение' : 'Jack Out', badge: lang === 'ru' ? 'БЕЗОП.' : 'SAFE', desc: lang === 'ru' ? 'Безопасный разрыв соединения' : 'Safe disconnection from Net', action: () => onRollInterfaceAction(lang === 'ru' ? 'Отключение' : 'Jack Out Action'), tone: 'danger' },
          ] as const).map(item => {
            const Icon = item.icon;
            return (
              <button
                type="button"
                key={item.title}
                onClick={item.action}
                className="ui-inset text-left hover:border-[var(--ui-accent)] hover:bg-[var(--ui-selected)] transition flex flex-col justify-between gap-1.5"
              >
                <div className="flex items-center justify-between gap-1.5 w-full">
                  <span className="flex items-center gap-1.5 font-semibold text-sm text-[var(--ui-text)]">
                    <Icon size={14} className={item.tone === 'danger' ? 'text-[var(--ui-danger)]' : 'text-[var(--ui-info)]'} />
                    {item.title}
                  </span>
                  <span className={`ui-badge ${item.tone}`}>{item.badge}</span>
                </div>
                <span className="text-xs text-[var(--ui-muted)] leading-snug">{item.desc}</span>
              </button>
            );
          })}
        </div>
      </div>

      </fieldset>
      {/* Programs List */}
      <div className="ui-section">
        <div className="ui-heading border-b border-[var(--ui-line)] pb-3">
          <h3 className="text-base font-bold flex items-center gap-2 text-[var(--ui-text)]">
            <ShieldCheck size={17} className="text-[var(--ui-info)]" />
            <span>{t.programs}</span>
            <span className="ui-badge">{slotsUsed} / {slotsMax}</span>
          </h3>

          <button
            type="button"
            onClick={() => {
              sfx.playClick();
              setShowAddProgram(true);
              catalog.reset();
            }}
            className="ui-btn primary"
          >
            <Plus size={15} />
            <span>{t.addProgram}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {character.programs.map((prog) => {
            const isDerezzed = prog.rezMax > 0 && prog.rezCurrent <= 0;
            const catClass =
              prog.category === 'Attacker' ? 'danger'
                : prog.category === 'Defender' ? 'info'
                : prog.category === 'Black ICE' ? 'purple'
                : 'success';

            return (
              <div
                key={prog.id}
                className="ui-inset flex flex-col justify-between gap-3"
                style={!prog.isInstalled ? { opacity: 0.65 } : isDerezzed ? { borderColor: 'var(--ui-danger)' } : undefined}
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-sm text-[var(--ui-text)]">{prog.name}</span>
                        <span className={`ui-badge ${catClass}`}>{lang === 'ru' ? PROGRAM_CATEGORY_RU[prog.category] : prog.category}</span>
                      </div>
                      <p className="text-xs text-[var(--ui-muted)] mt-1">{prog.effect}</p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDeleteProgram(prog.id)}
                      className="ui-btn icon-btn min-h-[34px] min-w-[34px] text-[var(--ui-muted)] hover:text-[var(--ui-danger)]"
                      title={lang === 'ru' ? 'Удалить программу' : 'Delete program'}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>

                  {prog.category !== 'Attacker' && (
                    <button
                      type="button"
                      disabled={!ownsDeck || !interfaceRank || !prog.isInstalled}
                      onClick={() => onUpdateCharacter({ ...character, programs: character.programs.map(item => item.id === prog.id ? { ...item, isActive: !item.isActive, rezCurrent: !item.isActive ? item.rezMax : item.rezCurrent } : item) })}
                      className="ui-btn info min-h-[34px] text-xs"
                    >
                      {prog.isActive ? 'Derez' : 'Rez'} · 1 NET Action
                    </button>
                  )}

                  {/* REZ Bar & Status */}
                  <div className="rounded-lg bg-[var(--ui-panel)] p-2.5 border border-[var(--ui-line)] space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[var(--ui-muted)] font-semibold">{t.rez} (HP)</span>
                      <span className="font-mono font-bold" style={{ color: isDerezzed ? 'var(--ui-danger)' : 'var(--ui-info)' }}>
                        {prog.rezCurrent} / {prog.rezMax} {isDerezzed ? '(DEREZZED)' : ''}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleAdjustRez(prog.id, -1)}
                        className="ui-btn subtle min-h-[30px] min-w-[30px] p-0"
                      >
                        −
                      </button>
                      <div className="flex-1 hp-track" style={{ '--hp': isDerezzed ? 'var(--ui-danger)' : 'var(--ui-info)' } as React.CSSProperties}>
                        <div style={{ width: `${prog.rezMax > 0 ? Math.round((prog.rezCurrent / prog.rezMax) * 100) : 0}%` }} />
                      </div>
                      <button
                        type="button"
                        onClick={() => handleAdjustRez(prog.id, 1)}
                        className="ui-btn subtle min-h-[30px] min-w-[30px] p-0"
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>

                {/* Controls */}
                {prog.category === 'Black ICE' && (
                  <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--ui-info)]">
                    {(['perception','speed'] as const).map(field => (
                      <label key={field} className="flex items-center gap-1.5">
                        <span className="font-mono">{field === 'perception' ? 'PER' : 'SPD'}</span>
                        <input
                          aria-label={`${prog.name} ${field}`}
                          type="number"
                          min="0"
                          value={prog[field] ?? 0}
                          onChange={event => onUpdateCharacter({ ...character, programs: character.programs.map(item => item.id === prog.id ? { ...item, [field]: Math.max(0, Number(event.target.value) || 0) } : item) })}
                          className="w-14 bg-[var(--ui-panel)] border border-[var(--ui-line)] rounded px-2 py-1 text-center text-[var(--ui-text)]"
                        />
                      </label>
                    ))}
                    <span className="ui-badge">DEF {prog.defBonus}</span>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--ui-line)] mt-auto">
                  <button
                    type="button"
                    onClick={() => handleToggleInstall(prog.id)}
                    className={prog.isInstalled ? 'ui-btn subtle min-h-[36px] text-xs' : 'ui-btn info min-h-[36px] text-xs'}
                  >
                    {prog.isInstalled ? (lang === 'ru' ? 'Извлечь' : 'Uninstall') : (lang === 'ru' ? 'Установить в деку' : 'Install to Deck')}
                  </button>

                  {(prog.category === 'Attacker' || prog.category === 'Black ICE') && (
                    <button
                      type="button"
                      disabled={!ownsDeck || !interfaceRank || !prog.isInstalled || (prog.category !== 'Attacker' && !prog.isActive)}
                      onClick={() => onRollProgramAttack(prog)}
                      className="ui-btn primary min-h-[36px] text-xs"
                    >
                      <Flame size={13} />
                      {lang === 'ru' ? 'Атака' : 'Attack'} ({lang === 'ru' ? 'АТК' : 'ATK'} +{prog.atkBonus}){prog.category === 'Attacker' ? (lang === 'ru' ? ' · 1 сет. действ.' : ' · 1 NET') : ''}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Add Program Modal */}
      {showAddProgram && (
        <Modal label={lang === 'ru' ? 'Программы' : 'Programs'} onClose={() => setShowAddProgram(false)}>
          <div className="ui-modal-shell" style={{ width: 'min(100%, 480px)' }}>
            <div className="ui-modal-head">
              <h3><Cpu size={18} />{t.addProgram}</h3>
              <button type="button" aria-label={lang === 'ru' ? 'Закрыть' : 'Close'} onClick={() => setShowAddProgram(false)} className="ui-btn icon-btn">
                <X size={18} />
              </button>
            </div>
            <div className="ui-modal-body">
              <div className="ui-field">
                <label htmlFor="net-preset">{lang === 'ru' ? 'Шаблон программы' : 'Program Template'}</label>
                <select id="net-preset"
                  onChange={(e) => {
                    const preset = PRESET_PROGRAMS.find((p) => p.name === e.target.value);
                    if (preset) setNewProg({ ...newProg, ...preset });
                  }}
                >
                  <option value="">{lang === 'ru' ? 'Выберите программу...' : 'Select program...'}</option>
                  {PRESET_PROGRAMS.map((p) => (
                    <option key={p.name} value={p.name}>
                      {p.name} ({lang === 'ru' ? PROGRAM_CATEGORY_RU[p.category] : p.category} — {p.effect})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="ui-field">
                  <label htmlFor="net-name">{lang === 'ru' ? 'Название' : 'Name'}</label>
                  <input id="net-name" type="text" value={newProg.name} onChange={(e) => setNewProg({ ...newProg, name: e.target.value })} />
                </div>

                <div className="ui-field">
                  <label htmlFor="net-category">{lang === 'ru' ? 'Класс' : 'Class'}</label>
                  <select id="net-category" value={newProg.category} onChange={(e) => setNewProg({ ...newProg, category: e.target.value as ProgramCategory })}>
                    <option value="Booster">{lang === 'ru' ? 'Усиливающие' : 'Booster'}</option>
                    <option value="Defender">{lang === 'ru' ? 'Защитные' : 'Defender'}</option>
                    <option value="Attacker">{lang === 'ru' ? 'Атакующие' : 'Attacker'}</option>
                    <option value="Black ICE">{lang === 'ru' ? 'Чёрный лёд' : 'Black ICE'}</option>
                  </select>
                </div>

                <div className="ui-field">
                  <label htmlFor="net-atk">{lang === 'ru' ? 'Бонус атаки (ATK)' : 'Attack Bonus (ATK)'}</label>
                  <input id="net-atk" type="number" value={newProg.atkBonus} onChange={(e) => setNewProg({ ...newProg, atkBonus: parseInt(e.target.value, 10) || 0 })} />
                </div>

                <div className="ui-field">
                  <label htmlFor="net-rez">{lang === 'ru' ? 'REZ (Прочность)' : 'REZ (HP)'}</label>
                  <input id="net-rez" type="number" value={newProg.rezMax} onChange={(e) => setNewProg({ ...newProg, rezMax: parseInt(e.target.value, 10) || 7 })} />
                </div>
              </div>

              <div className="ui-field">
                <label htmlFor="net-effect">{lang === 'ru' ? 'Эффект' : 'Effect'}</label>
                <input id="net-effect" type="text" value={newProg.effect} onChange={(e) => setNewProg({ ...newProg, effect: e.target.value })} />
              </div>

              {catalog.notice}
            </div>
            <div className="ui-modal-foot">
              <button type="button" onClick={() => setShowAddProgram(false)} className="ui-btn">{lang === 'ru' ? 'Закрыть' : 'Close'}</button>
              <button type="button" onClick={handleAddProgram} className="ui-btn primary">{lang === 'ru' ? 'Добавить' : 'Add'}</button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
