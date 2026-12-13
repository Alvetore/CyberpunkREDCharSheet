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
  Dices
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
  const [newProg, setNewProg] = useState<Partial<ProgramItem>>({
    name: 'Sword',
    category: 'Attacker',
    atkBonus: 1,
    defBonus: 0,
    rezMax: 0,
    rezCurrent: 0,
    effect: '3d6 vs Black ICE; 2d6 vs other programs. Derezzes after use.',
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
      <label className="flex gap-2 text-sm text-cyan-300"><input type="checkbox" aria-label={lang === 'ru' ? 'Есть кибердека' : 'Own a cyberdeck'} checked={ownsDeck} onChange={event => onUpdateCharacter({ ...character, cyberdeck: { ...character.cyberdeck, isOwned: event.target.checked }, programs: character.programs.map(program => ({ ...program, isInstalled: false, isActive: false })) })} />{lang === 'ru' ? 'Есть кибердека' : 'Own a cyberdeck'}</label>
      {!ownsDeck && <p className="text-sm text-zinc-400">{lang === 'ru' ? 'Кибердеки нет. Отметьте наличие после приобретения; сохранённые программы остаются в инвентаре.' : 'No cyberdeck. Mark it owned after acquiring one; saved programs remain in inventory.'}</p>}
      {!interfaceRank && <p className="text-sm text-amber-300">{lang === 'ru' ? 'Нет способности «Интерфейс»: владеть декой и программами можно, но сетевые действия недоступны.' : 'No Interface ability: owning a deck and programs does not grant NET actions.'}</p>}
      {netError && <p role="alert" className="text-red-400">{netError}</p>}
      <fieldset disabled={!ownsDeck} className="space-y-4 min-w-0">
      {/* Cyberdeck Status Banner */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3 sm:p-4 shadow-md">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 pb-3 mb-3">
          <div className="flex items-center gap-2">
            <Cpu size={20} className="text-cyan-400" />
            <div>
              <h2 className="font-orbitron font-bold text-sm text-cyan-400 uppercase tracking-wider">
                {t.netrunnerTitle}
              </h2>
              <span className="text-xs text-zinc-400 font-mono">
                {character.cyberdeck.name}
              </span>
            </div>
          </div>

          {/* Interface Rank & Actions per turn */}
          <div className="flex items-center gap-3">
            <div className="bg-zinc-950 border border-cyan-800/60 px-3 py-1.5 rounded text-center">
              <span className="text-[10px] uppercase text-zinc-400 block">{t.interfaceRank}</span>
              <span className="font-orbitron font-extrabold text-lg text-cyan-300">
                {interfaceRank}
              </span>
            </div>

            <div className="bg-zinc-950 border border-zinc-800 px-3 py-1.5 rounded text-center">
              <span className="text-[10px] uppercase text-zinc-400 block">{lang === 'ru' ? 'Действий в ход' : 'Actions / Turn'}</span>
              <span className="font-orbitron font-extrabold text-lg text-yellow-400">
                {netActionsPerTurn} NET
              </span>
            </div>
          </div>
        </div>

        {/* Deck Specs */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div>
            <label htmlFor="net-model" className="text-zinc-400 block mb-1 uppercase font-semibold text-[10px]">
              {t.deckModel}
            </label>
            <input id="net-model"
              type="text"
              value={character.cyberdeck.name}
              onChange={(e) =>
                onUpdateCharacter({
                  ...character,
                  cyberdeck: { ...character.cyberdeck, name: e.target.value }
                })
              }
              className="w-full bg-zinc-950 border border-zinc-800 rounded px-2.5 py-1 text-zinc-100 font-bold focus:border-cyan-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="net-slots" className="text-zinc-400 block mb-1 uppercase font-semibold text-[10px]">
              {t.programSlots} ({lang === 'ru' ? 'Установлено' : 'Installed'}: {slotsUsed} / {slotsMax})
            </label>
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
              className="w-full bg-zinc-950 border border-zinc-800 rounded px-2.5 py-1 text-zinc-100 font-bold focus:border-cyan-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="net-hardware" className="text-zinc-400 block mb-1 uppercase font-semibold text-[10px]">
              {lang === 'ru' ? 'Занято железом (общий пул)' : 'Hardware used (shared pool)'}
            </label>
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
              className="w-full bg-zinc-950 border border-zinc-800 rounded px-2.5 py-1 text-zinc-100 font-bold focus:border-cyan-500 focus:outline-none"
            />
          </div>
        </div>
      </div>

      </fieldset>
      <fieldset disabled={!ownsDeck || !interfaceRank} className="space-y-4 min-w-0">
      {/* Quick Net Actions Matrix */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3 sm:p-4 shadow-md">
        <div className="flex items-center gap-2 mb-3 border-b border-zinc-800 pb-2">
          <Terminal size={16} className="text-cyan-400" />
          <h3 className="font-orbitron font-bold text-xs text-cyan-400 uppercase tracking-wider">
            {t.netActions} (1d10 + {lang === 'ru' ? 'Интерфейс' : 'Interface'} {interfaceRank})
          </h3>
        </div>

        <div className="net-grid">
          {/* Scanner */}
          <button
            onClick={() => onRollInterfaceAction(lang === 'ru' ? 'Сканер (Scanner) — СЛ 8' : 'Scanner Action', 8)}
            className="p-2.5 bg-zinc-950 hover:bg-cyan-950/40 border border-zinc-800 hover:border-cyan-600 rounded text-left transition group"
          >
            <div className="flex items-center justify-between text-xs font-bold text-zinc-200 group-hover:text-cyan-300">
              <span className="flex items-center gap-1.5"><Eye size={13} /> {lang === 'ru' ? 'Сканер' : 'Scanner'}</span>
              <span className="text-[10px] text-cyan-400 font-mono">{lang==='ru'?'СЛ 8':'DV 8'}</span>
            </div>
            <div className="text-[10px] text-zinc-500 mt-1">{lang === 'ru' ? 'Поиск систем и точек доступа' : 'Find nodes and access points'}</div>
          </button>

          {/* Backdoor */}
          <button
            onClick={() => onRollInterfaceAction(lang === 'ru' ? 'Бэкдор (Backdoor)' : 'Backdoor Action')}
            className="p-2.5 bg-zinc-950 hover:bg-cyan-950/40 border border-zinc-800 hover:border-cyan-600 rounded text-left transition group"
          >
            <div className="flex items-center justify-between text-xs font-bold text-zinc-200 group-hover:text-cyan-300">
              <span className="flex items-center gap-1.5"><Lock size={13} /> {lang === 'ru' ? 'Бэкдор' : 'Backdoor'}</span>
              <span className="text-[10px] text-zinc-400 font-mono">{lang === 'ru' ? 'СЛ Пароля' : 'Password DV'}</span>
            </div>
            <div className="text-[10px] text-zinc-500 mt-1">{lang === 'ru' ? 'Взлом пароля / шлюза' : 'Break through locked gate'}</div>
          </button>

          {/* Pathfinder */}
          <button
            onClick={() => onRollInterfaceAction(lang === 'ru' ? 'Следопыт (Pathfinder)' : 'Pathfinder Action')}
            className="p-2.5 bg-zinc-950 hover:bg-cyan-950/40 border border-zinc-800 hover:border-cyan-600 rounded text-left transition group"
          >
            <div className="flex items-center justify-between text-xs font-bold text-zinc-200 group-hover:text-cyan-300">
              <span className="flex items-center gap-1.5"><Compass size={13} /> {lang === 'ru' ? 'Следопыт' : 'Pathfinder'}</span>
              <span className="text-[10px] text-zinc-400 font-mono">{lang === 'ru' ? 'СЛ Архит.' : 'Floor DV'}</span>
            </div>
            <div className="text-[10px] text-zinc-500 mt-1">{lang === 'ru' ? 'Карта архитектуры и Чёрного льда' : 'Map architecture and Black ICE'}</div>
          </button>

          {/* Control Node */}
          <button
            onClick={() => onRollInterfaceAction(lang === 'ru' ? 'Контроль (Control)' : 'Control Action')}
            className="p-2.5 bg-zinc-950 hover:bg-cyan-950/40 border border-zinc-800 hover:border-cyan-600 rounded text-left transition group"
          >
            <div className="flex items-center justify-between text-xs font-bold text-zinc-200 group-hover:text-cyan-300">
              <span className="flex items-center gap-1.5"><Sliders size={13} /> {lang === 'ru' ? 'Контроль' : 'Control'}</span>
              <span className="text-[10px] text-zinc-400 font-mono">{lang === 'ru' ? 'СЛ Узла' : 'Node DV'}</span>
            </div>
            <div className="text-[10px] text-zinc-500 mt-1">{lang === 'ru' ? 'Управление турелями, камерами' : 'Control turrets, cameras, doors'}</div>
          </button>

          {/* Eye-Dee */}
          <button
            onClick={() => onRollInterfaceAction(lang === 'ru' ? 'Идентификация (Eye-Dee)' : 'Eye-Dee Action')}
            className="p-2.5 bg-zinc-950 hover:bg-cyan-950/40 border border-zinc-800 hover:border-cyan-600 rounded text-left transition group"
          >
            <div className="flex items-center justify-between text-xs font-bold text-zinc-200 group-hover:text-cyan-300">
              <span className="flex items-center gap-1.5"><Eye size={13} /> {lang === 'ru' ? 'Идентификация' : 'Eye-Dee'}</span>
              <span className="text-[10px] text-zinc-400 font-mono">{lang === 'ru' ? 'СЛ Файла' : 'File DV'}</span>
            </div>
            <div className="text-[10px] text-zinc-500 mt-1">{lang === 'ru' ? 'Анализ данных и их ценности' : 'Inspect files and contents'}</div>
          </button>

          {/* Virus */}
          <button
            onClick={() => onRollInterfaceAction(lang === 'ru' ? 'Вирус (Virus)' : 'Virus Action')}
            className="p-2.5 bg-zinc-950 hover:bg-cyan-950/40 border border-zinc-800 hover:border-cyan-600 rounded text-left transition group"
          >
            <div className="flex items-center justify-between text-xs font-bold text-zinc-200 group-hover:text-cyan-300">
              <span className="flex items-center gap-1.5"><Flame size={13} /> {lang === 'ru' ? 'Вирус' : 'Virus'}</span>
              <span className="text-[10px] text-zinc-400 font-mono">{lang === 'ru' ? 'СЛ Задачи' : 'Virus DV'}</span>
            </div>
            <div className="text-[10px] text-zinc-500 mt-1">{lang === 'ru' ? 'Внедрение вируса в ядро' : 'Create persistent effect'}</div>
          </button>

          {/* Slide */}
          <button
            onClick={() => onRollInterfaceAction(lang === 'ru' ? 'Подкат (Slide)' : 'Slide Action')}
            className="p-2.5 bg-zinc-950 hover:bg-cyan-950/40 border border-zinc-800 hover:border-cyan-600 rounded text-left transition group"
          >
            <div className="flex items-center justify-between text-xs font-bold text-zinc-200 group-hover:text-cyan-300">
              <span className="flex items-center gap-1.5"><LogOut size={13} /> {lang === 'ru' ? 'Подкат' : 'Slide'}</span>
              <span className="text-[10px] text-zinc-400 font-mono">vs ICE Percept</span>
            </div>
            <div className="text-[10px] text-zinc-500 mt-1">{lang === 'ru' ? 'Уход от чёрного льда' : 'Flee pursuing Black ICE'}</div>
          </button>

          {/* Cloak */}
          <button
            onClick={() => onRollInterfaceAction(lang === 'ru' ? 'Плащ (Cloak)' : 'Cloak Action')}
            className="p-2.5 bg-zinc-950 hover:bg-cyan-950/40 border border-zinc-800 hover:border-cyan-600 rounded text-left transition group"
          >
            <div className="flex items-center justify-between text-xs font-bold text-zinc-200 group-hover:text-cyan-300">
              <span className="flex items-center gap-1.5"><ShieldCheck size={13} /> {lang === 'ru' ? 'Плащ' : 'Cloak'}</span>
              <span className="text-[10px] text-zinc-400 font-mono">{lang === 'ru' ? 'Скрытность' : 'Stealth DV'}</span>
            </div>
            <div className="text-[10px] text-zinc-500 mt-1">{lang === 'ru' ? 'Заметание следов в сети' : 'Hide tracks before logging off'}</div>
          </button>

          {/* Zap */}
          <button
            onClick={() => onRollInterfaceAction(lang === 'ru' ? 'Разряд (Zap)' : 'Zap Action')}
            className="p-2.5 bg-zinc-950 hover:bg-cyan-950/40 border border-zinc-800 hover:border-cyan-600 rounded text-left transition group"
          >
            <div className="flex items-center justify-between text-xs font-bold text-zinc-200 group-hover:text-cyan-300">
              <span className="flex items-center gap-1.5"><Zap size={13} /> {lang === 'ru' ? 'Разряд' : 'Zap'}</span>
              <span className="text-[10px] text-yellow-400 font-mono">1d6 REZ</span>
            </div>
            <div className="text-[10px] text-zinc-500 mt-1">{lang === 'ru' ? 'Базовая атака по льду / программам' : 'Basic attack on programs / netrunners'}</div>
          </button>

          {/* Safe Jack Out */}
          <button
            onClick={() => onRollInterfaceAction(lang === 'ru' ? 'Отключение (Jack Out)' : 'Jack Out Action')}
            className="p-2.5 bg-zinc-950 hover:bg-red-950/40 border border-zinc-800 hover:border-red-600 rounded text-left transition group"
          >
            <div className="flex items-center justify-between text-xs font-bold text-red-300">
              <span className="flex items-center gap-1.5"><LogOut size={13} /> {lang === 'ru' ? 'Отключение' : 'Jack Out'}</span>
              <span className="text-[10px] text-red-400 font-mono">SAFE</span>
            </div>
            <div className="text-[10px] text-zinc-500 mt-1">{lang === 'ru' ? 'Безопасный разрыв соединения' : 'Safe disconnection from Net'}</div>
          </button>
        </div>
      </div>

      </fieldset>
      {/* Programs List */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3 sm:p-4 shadow-md">
        <div className="flex items-center justify-between mb-3 border-b border-zinc-800 pb-2">
          <div className="flex items-center gap-2">
            <ShieldCheck size={18} className="text-cyan-400" />
            <h3 className="font-orbitron font-bold text-xs text-cyan-400 uppercase tracking-wider">
              {t.programs} ({slotsUsed} / {slotsMax})
            </h3>
          </div>

          <button
            onClick={() => {
              sfx.playClick();
              setShowAddProgram(true);
              catalog.reset();
            }}
            className="flex items-center gap-1 px-2.5 py-1 bg-cyan-600 hover:bg-cyan-500 text-black font-bold text-xs uppercase rounded transition font-orbitron"
          >
            <Plus size={14} />
            <span>{t.addProgram}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {character.programs.map((prog) => {
            const isDerezzed = prog.rezMax > 0 && prog.rezCurrent <= 0;

            return (
              <div
                key={prog.id}
                className={`border rounded-lg p-3 transition flex flex-col justify-between ${
                  !prog.isInstalled
                    ? 'bg-zinc-950/40 border-zinc-900 opacity-60'
                    : isDerezzed
                    ? 'bg-red-950/20 border-red-900'
                    : 'bg-zinc-950 border-zinc-800 hover:border-zinc-700'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-1.5">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-orbitron font-bold text-xs text-white">
                          {prog.name}
                        </span>
                        <span
                          className={`text-[9px] px-1.5 py-0.5 rounded font-bold uppercase ${
                            prog.category === 'Attacker'
                              ? 'bg-red-950 text-red-400'
                              : prog.category === 'Defender'
                              ? 'bg-blue-950 text-blue-400'
                              : prog.category === 'Black ICE'
                              ? 'bg-purple-950 text-purple-400'
                              : 'bg-emerald-950 text-emerald-400'
                          }`}
                        >
                          {prog.category}
                        </span>
                      </div>
                      <div className="text-[10px] text-zinc-400 mt-0.5">{prog.effect}</div>
                    </div>

                    <button
                      onClick={() => handleDeleteProgram(prog.id)}
                      className="text-zinc-600 hover:text-red-400 p-0.5"
                      title={lang === 'ru' ? "Удалить программу" : "Delete program"}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>

                  {prog.category !== 'Attacker' && <button type="button" disabled={!ownsDeck || !interfaceRank || !prog.isInstalled} onClick={() => onUpdateCharacter({ ...character, programs: character.programs.map(item => item.id === prog.id ? { ...item, isActive: !item.isActive, rezCurrent: !item.isActive ? item.rezMax : item.rezCurrent } : item) })} className="text-cyan-300 text-xs underline disabled:opacity-40">{prog.isActive ? 'Derez' : 'Rez'} · 1 NET Action</button>}
                  {/* REZ Bar & Status */}
                  <div className="my-2 bg-zinc-900 p-2 rounded border border-zinc-850">
                    <div className="flex items-center justify-between text-[11px] mb-1">
                      <span className="text-zinc-400 font-semibold uppercase">{t.rez} (HP):</span>
                      <span className={`font-mono font-bold ${isDerezzed ? 'text-red-500' : 'text-zinc-200'}`}>
                        {prog.rezCurrent} / {prog.rezMax} {isDerezzed ? '(DEREZZED!)' : ''}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => handleAdjustRez(prog.id, -1)}
                        className="w-7 h-7 sm:w-5 sm:h-5 bg-zinc-800 hover:bg-zinc-700 rounded text-sm sm:text-xs font-bold text-zinc-300 flex items-center justify-center transition"
                      >
                        -
                      </button>
                      <div className="flex-1 bg-zinc-950 h-2.5 rounded-full overflow-hidden border border-zinc-800">
                        <div
                          className={`h-full transition-all ${
                            isDerezzed ? 'bg-red-600' : 'bg-cyan-500'
                          }`}
                          style={{
                            width: `${prog.rezMax > 0 ? Math.round((prog.rezCurrent / prog.rezMax) * 100) : 0}%`
                          }}
                        />
                      </div>
                      <button
                        onClick={() => handleAdjustRez(prog.id, 1)}
                        className="w-7 h-7 sm:w-5 sm:h-5 bg-zinc-800 hover:bg-zinc-700 rounded text-sm sm:text-xs font-bold text-zinc-300 flex items-center justify-center transition"
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>

                {/* Controls */}
                {prog.category === 'Black ICE' && <div className="flex gap-3 text-xs text-cyan-300">{(['perception','speed'] as const).map(field => <label key={field}>{field === 'perception' ? 'PER' : 'SPD'} <input aria-label={`${prog.name} ${field}`} type="number" min="0" value={prog[field] ?? 0} onChange={event => onUpdateCharacter({ ...character, programs: character.programs.map(item => item.id === prog.id ? { ...item, [field]: Math.max(0, Number(event.target.value) || 0) } : item) })} className="w-12 bg-zinc-900" /></label>)}<span>DEF {prog.defBonus}</span></div>}
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-zinc-900 text-xs">
                  <button
                    onClick={() => handleToggleInstall(prog.id)}
                    className={`px-3 py-1.5 min-h-[34px] sm:min-h-[28px] rounded font-semibold text-[11px] transition flex items-center justify-center ${
                      prog.isInstalled
                        ? 'bg-zinc-800 hover:bg-zinc-700 text-zinc-300'
                        : 'bg-cyan-950 text-cyan-400 border border-cyan-800'
                    }`}
                  >
                    {prog.isInstalled ? (lang === 'ru' ? 'Извлечь' : 'Uninstall') : (lang === 'ru' ? 'Установить в деку' : 'Install to Deck')}
                  </button>

                  {prog.category === 'Attacker' || prog.category === 'Black ICE' ? (
                    <button
                      disabled={!ownsDeck || !interfaceRank || !prog.isInstalled || (prog.category !== 'Attacker' && !prog.isActive)}
                      onClick={() => onRollProgramAttack(prog)}
                      className="px-3 py-1.5 min-h-[34px] sm:min-h-[28px] bg-red-900/60 hover:bg-red-800 border border-red-700 text-white rounded text-[11px] font-bold flex items-center justify-center gap-1 shadow-sm"
                    >
                      <Flame size={12} />
                      {lang === 'ru' ? 'Атака' : 'Attack'} (ATK +{prog.atkBonus}){prog.category === 'Attacker' ? ' · 1 NET Action' : ''}
                    </button>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Add Program Modal */}
      {showAddProgram && (
        <Modal label={lang === 'ru' ? 'Программы' : 'Programs'} onClose={() => setShowAddProgram(false)}>
          <div className="bg-zinc-900 border-2 border-cyan-500 w-full max-w-md rounded-lg shadow-2xl p-4 space-y-4 max-h-[92dvh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
              <h3 className="font-orbitron font-bold text-cyan-400 text-sm uppercase">
                {t.addProgram}
              </h3>
              <button
                onClick={() => setShowAddProgram(false)}
                className="text-zinc-400 hover:text-white"
              >
                ✕
              </button>
            </div>

            {/* Presets */}
            <div>
              <label htmlFor="net-preset" className="text-xs text-zinc-400 uppercase font-semibold block mb-1">
                {lang === 'ru' ? 'Шаблон программы' : 'Program Template'}
              </label>
              <select id="net-preset"
                onChange={(e) => {
                  const preset = PRESET_PROGRAMS.find((p) => p.name === e.target.value);
                  if (preset) {
                    setNewProg({ ...newProg, ...preset });
                  }
                }}
                className="w-full bg-zinc-950 border border-zinc-800 rounded px-2.5 py-1.5 text-zinc-100 text-xs"
              >
                <option value="">{lang === 'ru' ? 'Выберите программу...' : 'Select program...'}</option>
                {PRESET_PROGRAMS.map((p) => (
                  <option key={p.name} value={p.name}>
                    {p.name} ({p.category} - {p.effect})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="net-name" className="text-[11px] text-zinc-400 uppercase block mb-1">{lang === 'ru' ? 'Название' : 'Name'}</label>
                <input id="net-name"
                  type="text"
                  value={newProg.name}
                  onChange={(e) => setNewProg({ ...newProg, name: e.target.value })}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded px-2.5 py-1 text-xs text-zinc-100"
                />
              </div>

              <div>
                <label htmlFor="net-category" className="text-[11px] text-zinc-400 uppercase block mb-1">{lang === 'ru' ? 'Класс' : 'Class'}</label>
                <select id="net-category"
                  value={newProg.category}
                  onChange={(e) => setNewProg({ ...newProg, category: e.target.value as ProgramCategory })}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-xs text-zinc-100"
                >
                  <option value="Booster">Booster</option>
                  <option value="Defender">Defender</option>
                  <option value="Attacker">Attacker</option>
                  <option value="Black ICE">Black ICE</option>
                </select>
              </div>

              <div>
                <label htmlFor="net-atk" className="text-[11px] text-zinc-400 uppercase block mb-1">{lang === 'ru' ? 'Бонус атаки (ATK)' : 'Attack Bonus (ATK)'}</label>
                <input id="net-atk"
                  type="number"
                  value={newProg.atkBonus}
                  onChange={(e) => setNewProg({ ...newProg, atkBonus: parseInt(e.target.value, 10) || 0 })}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded px-2.5 py-1 text-xs text-zinc-100"
                />
              </div>

              <div>
                <label htmlFor="net-rez" className="text-[11px] text-zinc-400 uppercase block mb-1">{lang === 'ru' ? 'REZ (Прочность)' : 'REZ (HP)'}</label>
                <input id="net-rez"
                  type="number"
                  value={newProg.rezMax}
                  onChange={(e) => setNewProg({ ...newProg, rezMax: parseInt(e.target.value, 10) || 7 })}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded px-2.5 py-1 text-xs text-zinc-100"
                />
              </div>
            </div>

            <div>
              <label htmlFor="net-effect" className="text-[11px] text-zinc-400 uppercase block mb-1">{lang === 'ru' ? 'Эффект' : 'Effect'}</label>
              <input id="net-effect"
                type="text"
                value={newProg.effect}
                onChange={(e) => setNewProg({ ...newProg, effect: e.target.value })}
                className="w-full bg-zinc-950 border border-zinc-800 rounded px-2.5 py-1 text-xs text-zinc-100"
              />
            </div>

            {catalog.notice}
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setShowAddProgram(false)}
                className="px-3 py-1 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs rounded"
              >
                {lang === 'ru' ? 'Закрыть' : 'Close'}
              </button>
              <button
                onClick={handleAddProgram}
                className="px-4 py-1 bg-cyan-500 hover:bg-cyan-400 text-black font-bold text-xs uppercase rounded"
              >
                {lang === 'ru' ? 'Добавить' : 'Add'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
