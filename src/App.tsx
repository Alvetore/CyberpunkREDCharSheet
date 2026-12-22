import { ImportDialog } from './components/ImportDialog';
import { ConfirmModal } from './components/ConfirmModal';
import React, { useState, useEffect } from 'react';
import { Undo2, X } from 'lucide-react';
import { Character, RollResult, Skill, Weapon, ProgramItem, StatKey } from './types/character';
import { Language, translations } from './locales/i18n';
import { useCharacterCollection } from './useCharacterCollection';
import {
  getActiveCharacterId, 
  setActiveCharacterId,
  getStoredTheme,
  saveStoredTheme,
  getStoredSoundEnabled,
  saveStoredSoundEnabled,
  AppTheme,
  getStoredLayoutMode,
  saveStoredLayoutMode,
  UILayoutMode,
  exportSingleCharacter,
  exportAllCharacters,
  parseImportedJson,
  exportStorageRecovery,
  restorePreviousCharacters
} from './utils/storage';
import { createEmptyCharacter } from './data/initialData';
import { executeCyberpunkCheck, executeDamageRoll, executeDeathSave } from './utils/dice';
import { sfx } from './utils/audio';
import { effectiveStat, initiativeBase, injuryDeathPenalty, maxHP, netActionBase, selectedWeaponProfile, updateWeaponAmmo, weaponAttackBase, weaponPenetration } from './utils/rules';
import { syncCyberwareWeapons } from './utils/cyberware';

import { Header } from './components/Header';
import { GameView } from './components/GameView';
import { Journal } from './components/Journal';
import { OfflineStatus } from './components/OfflineStatus';
import { PrintSheet } from './components/PrintSheet';
import { sessionBackups, type Backup } from './utils/backups';
import { record, recordChange } from './utils/journal';
import type { JournalEntry } from './types/character';
import { StatsSection } from './components/StatsSection';
import { SkillsSection } from './components/SkillsSection';
import { WeaponsSection } from './components/WeaponsSection';
import { NetrunnerSection } from './components/NetrunnerSection';
import { RoleSection } from './components/RoleSection';
import { CyberwareSection } from './components/CyberwareSection';
import { InjuriesSection } from './components/InjuriesSection';
import { LifepathSection } from './components/LifepathSection';
import { GearSection } from './components/GearSection';
import { DiceRollerModal } from './components/DiceRollerModal';
import { DamageCalculatorModal } from './components/DamageCalculatorModal';
import { CharacterWizardModal } from './components/CharacterWizardModal';
import { NotesPanel } from './components/NotesPanel';
import { Profile } from './components/Profile';
import { DataPoolShopModal } from './components/DataPoolShopModal';
import { VehiclesSection } from './components/VehiclesSection';
import { SectionNav, NavigationTab } from './components/SectionNav';
import { BugReportLink } from './components/BugReportLink';

export const App: React.FC<{offlineEnabled?:boolean}> = ({offlineEnabled=false}={}) => {
  const { characters, setCharacters, replaceCollection, status, saving, recovery, documentVersion } = useCharacterCollection();
  const [backupError,setBackupError]=useState(false);
  const [backupVersion,setBackupVersion]=useState(0);
  const [activeCharId, setActiveId] = useState<string>(() => {
    const saved = getActiveCharacterId();
    if (saved && characters.some((c) => c.id === saved)) return saved;
    return characters[0]?.id || '';
  });

  const [lang, setLang] = useState<Language>('ru');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => getStoredSoundEnabled());
  const [dualTerms, setDualTerms] = useState<boolean>(true);
  const [theme, setTheme] = useState<AppTheme>(() => getStoredTheme());
  const [layoutMode, setLayoutMode] = useState<UILayoutMode>(() => getStoredLayoutMode());

  // Apply layout mode to document element
  useEffect(() => {
    saveStoredLayoutMode(layoutMode);
    const root = document.documentElement;
    root.classList.remove('layout-mobile', 'layout-desktop');
    if (layoutMode === 'mobile') {
      root.classList.add('layout-mobile');
    } else if (layoutMode === 'desktop') {
      root.classList.add('layout-desktop');
    }
  }, [layoutMode]);

  const handleToggleLayoutMode = () => {
    sfx.playClick();
    setLayoutMode((prev) => {
      if (prev === 'auto') return 'mobile';
      if (prev === 'mobile') return 'desktop';
      return 'auto';
    });
  };

  // Apply theme to document element
  useEffect(() => {
    saveStoredTheme(theme);
    const root = document.documentElement;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content',theme === 'light' ? '#ffffff' : '#0e111b');
    if (theme === 'light') {
      root.classList.remove('dark');
      root.classList.add('light');
    } else {
      root.classList.remove('light');
      root.classList.add('dark');
    }
  }, [theme]);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
    }
  }, [lang]);

  const handleToggleTheme = () => {
    sfx.playClick();
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  // Active navigation tab
  const [activeTab, setActiveTab] = useState<NavigationTab>('overview');
  const [playing, setPlaying] = useState(() => {
    try { return localStorage.getItem('cpr_play') === 'true'; } catch { return false; }
  });
  const [positions] = useState(() => new Map<string, number>());
  const [quickRoll, setQuickRoll] = useState<RollResult>();
  useEffect(() => {
    if (!quickRoll) return;
    const timer = setTimeout(() => setQuickRoll(undefined), 5000);
    return () => clearTimeout(timer);
  }, [quickRoll]);
  function navigate(play: boolean, tab = activeTab) {
    if (typeof window !== 'undefined' && typeof requestAnimationFrame === 'function') {
      const key = activeChar.id + ':';
      if (!playing) positions.set(key + activeTab, window.scrollY);
      requestAnimationFrame(() => window.scrollTo(0, play ? 0 : positions.get(key + tab) ?? 0));
    }
    if (playing !== play) {
      try { localStorage.setItem('cpr_play', String(play)); } catch { /* session only */ }
    }
    setQuickRoll(undefined);
    setPlaying(play);
    setActiveTab(tab);
  }

  // Dice Roller Modal state
  const [isDiceModalOpen, setIsDiceModalOpen] = useState(false);
  const [gamePage, setGamePage] = useState('play');
  const [pendingImport, setPendingImport] = useState<Character | Character[]>();
  const [importNotice, setImportNotice] = useState('');
  const [appAlert, setAppAlert] = useState('');
  const [confirmState, setConfirmState] = useState<{ title: string; message: string; confirmLabel: string; danger?: boolean; onConfirm: () => void } | null>(null);
  useEffect(() => {
    if (!importNotice) return;
    const timer = setTimeout(() => setImportNotice(''), 4000);
    return () => clearTimeout(timer);
  }, [importNotice]);
  useEffect(() => {
    if (!appAlert) return;
    const timer = setTimeout(() => setAppAlert(''), 5500);
    return () => clearTimeout(timer);
  }, [appAlert]);
  useEffect(() => setPendingImport(undefined), [documentVersion]);
  const [lastEdit,setLastEdit] = useState<{before:Character; version:number}>();

  // Damage Calculator & Character Wizard Modals
  const [isDamageCalcOpen, setIsDamageCalcOpen] = useState(false);
  const [isWizardOpen, setIsWizardOpen] = useState(false);
  const [draftVersion,setDraftVersion] = useState(0);

  // DataPool Shop Modal state
  const [isShopOpen, setIsShopOpen] = useState(false);
  const [shopCategory, setShopCategory] = useState<'all' | 'weapons' | 'armor' | 'cyberware' | 'gear' | 'vehicles'>('all');

  const handleOpenShop = (cat: 'all' | 'weapons' | 'armor' | 'cyberware' | 'gear' | 'vehicles' = 'all') => {
    setShopCategory(cat);
    setIsShopOpen(true);
  };

  const t = translations[lang];

  // Current active character
  const activeChar = characters.find((c) => c.id === activeCharId) || characters[0];
  const rollHistory = (activeChar?.journal??[]).flatMap(e=>e.roll?[e.roll]:[]).slice(0,50);
  const ru=lang==='ru';
  const openProfile = () => navigate(false, 'profile');

  // Update active character ID in storage
  useEffect(() => {
    if (activeCharId) {
      setActiveCharacterId(activeCharId);
    }
  }, [activeCharId]);

  // Sync SFX state
  useEffect(() => {
    sfx.enabled = soundEnabled;
    saveStoredSoundEnabled(soundEnabled);
  }, [soundEnabled]);

  const handleUpdateActiveCharacter = (updated: Character,reason='') => {
    // A single click can both roll and edit resources. Merge only the fields
    // changed by this editor so neither callback overwrites the other.
    const patch=Object.fromEntries((Object.keys({...activeChar,...updated}) as (keyof Character)[])
      .filter(k=>k!=='journal'&&k!=='session'&&updated[k]!==activeChar[k]).map(k=>[k,updated[k]]));
    if(!Object.keys(patch).length)return;
    setCharacters(prev=>prev.map(c=>{
      if(c.id!==updated.id)return c;
      const after={...syncCyberwareWeapons({...c,...patch}),updatedAt:Date.now()};
      after.hpCurrent=Math.min(after.hpCurrent,maxHP(after));
      setLastEdit({before:c,version:documentVersion});
      return recordChange(c,after,ru,reason);
    }));
  };

  const append = (event:Omit<JournalEntry,'at'|'session'>) =>
    setCharacters(prev=>prev.map(c=>c.id===activeChar.id?record(c,event):c));
  const toggleSession = (name?:string) => {
    const snapshot:Backup={id:crypto.randomUUID(),at:Date.now(),boundary:name?'start':'end',character:activeChar};
    setCharacters(prev=>prev.map(c=>{
      if (c.id!==activeChar.id)return c;
      snapshot.character=name?record({...c,session:name},{kind:'start',title:ru?'Начало сессии':'Session started'}):
        {...record(c,{kind:'end',title:ru?'Конец сессии':'Session ended'}),session:undefined};
      return snapshot.character;
    }),()=>{
      void sessionBackups(activeChar.id,snapshot).then(()=>{
        setBackupError(false);setBackupVersion(v=>v+1);
      }).catch(()=>setBackupError(true));
    });
    setLastEdit(undefined);
  };
  const restoreCopy=(snapshot:Character)=>{
    const copy={...snapshot,id:crypto.randomUUID(),session:undefined,name:snapshot.name+(ru?' (Восстановлен)':' (Restored)')};
    setCharacters(prev=>[...prev,copy]);
    setActiveId(copy.id);
  };
  const canUndo = lastEdit && lastEdit.version===documentVersion && lastEdit.before.id===activeChar?.id;
  const undoLabel = ru ? 'Отменить последнее изменение' : 'Undo last change';
  const undo = canUndo && <button className="text-sm underline px-2 py-1" title={undoLabel} aria-label={undoLabel} onClick={()=>{
    setCharacters(prev=>prev.map(c=>{
      if(c.id!==activeChar.id)return c;
      const restored={...lastEdit.before,notes:c.notes,journal:c.journal,session:c.session};
      return recordChange(c,restored,ru,'',true);
    }));
    setLastEdit(undefined);
  }}>{!playing && <Undo2 size={17}/>}<span>{undoLabel}</span></button>;

  const handleUpdateNotes = (id: string, notes: string) => {
    setCharacters(prev => prev.map(c => c.id === id ? { ...c, notes, updatedAt: Date.now() } : c));
  };

  const handleSelectCharacter = (id: string) => {
    setQuickRoll(undefined);
    if (!playing && typeof requestAnimationFrame === 'function') {
      positions.set(activeChar.id + ':' + activeTab, window.scrollY);
      requestAnimationFrame(() => window.scrollTo(0, positions.get(id + ':' + activeTab) ?? 0));
    }
    setActiveId(id);
  };

  const handleNewCharacter = () => {
    const newChar = createEmptyCharacter(lang === 'ru' ? `Новый бегущий #${characters.length + 1}` : `New Edgerunner #${characters.length + 1}`, 'Solo');
    setCharacters((prev) => [...prev, newChar]);
    setActiveId(newChar.id);
  };

  const handleDuplicateCharacter = () => {
    if (!activeChar) return;
    const duplicated: Character = {
      ...JSON.parse(JSON.stringify(activeChar)),
      session:undefined, journal:[],
      id: 'char-' + Date.now(),
      name: `${activeChar.name} (${lang === 'ru' ? 'Копия' : 'Copy'})`,
      handle: `${activeChar.handle || 'Ghost'} Copy`,
      createdAt: Date.now(),
      updatedAt: Date.now()
    };
    setCharacters((prev) => [...prev, duplicated]);
    setActiveId(duplicated.id);
  };

  const handleDeleteCharacter = () => {
    if (characters.length <= 1) return;
    setConfirmState({
      title: lang === 'ru' ? 'Удалить персонажа' : 'Delete character',
      message: lang === 'ru' ? `Удалить персонажа «${activeChar.name}»? Это действие нельзя отменить.` : `Delete character "${activeChar.name}"? This cannot be undone.`,
      confirmLabel: lang === 'ru' ? 'Удалить' : 'Delete',
      danger: true,
      onConfirm: () => {
        setLastEdit(undefined);
        setQuickRoll(undefined);
        const remaining = characters.filter((c) => c.id !== activeChar.id);
        setCharacters(remaining);
        setActiveId(remaining[0].id);
      },
    });
  };

  const handleExportCharacter = () => {
    if (activeChar) exportSingleCharacter(activeChar);
  };

  const handleExportAll = () => {
    exportAllCharacters(characters);
  };

  const handleRestorePrevious = () => {
    const restored = restorePreviousCharacters();
    if (!restored?.length) return;
    const confirmed = window.confirm(
      lang === 'ru'
        ? 'Восстановить предыдущую коллекцию персонажей? Текущая коллекция будет заменена.'
        : 'Restore the previous character collection? The current collection will be replaced.'
    );
    if (!confirmed) return;
    replaceCollection(restored, true);
    setActiveId(restored[0]?.id || '');
  };

  const handleImportCharacter = (jsonText: string) => {
    setImportNotice('');
    const parsed = parseImportedJson(jsonText);
    if (!parsed) {
      setAppAlert(lang === 'ru' ? 'Ошибка: некорректный формат файла JSON.' : 'Error: Invalid JSON file format.');
      return;
    }

    setPendingImport(parsed);
  };

  function importCharacters(rows: Character[], replace: boolean) {
    const saved = () => setImportNotice((ru ? 'Импортировано и сохранено' : 'Imported and saved') + ' · ' + rows.length);
    setPendingImport(undefined);
    setLastEdit(undefined);
    setQuickRoll(undefined);
    if (typeof window !== 'undefined') window.scrollTo?.(0,0);
    if (replace) {
      replaceCollection(rows, false, saved);
      setActiveId(rows[0].id);
    } else {
      const existing = new Set(characters.map(c => c.id));
      const added = rows.map(c => !Array.isArray(pendingImport) || existing.has(c.id) ? { ...c, id: crypto.randomUUID() } : c);
      setCharacters(prev => [...prev, ...added], saved);
      setActiveId(added[0].id);
    }
  }

  const addRollResult = (res: RollResult) => {
    append({kind:'roll',title:res.title,roll:res});
    if (!playing) setQuickRoll(res);
  };

  // Roll Handlers
  const handleRollStat = (statKey: StatKey, statVal: number) => {
    const result = executeCyberpunkCheck({
      title: lang === 'ru' ? `Проверка ${statKey} (${t[statKey]})` : `${statKey} Check (${t[statKey]})`,
      type: 'stat',
      baseVal: statVal,
      lang
    });
    addRollResult(result);
  };

  const handleRollInitiative = () => {
    const base = initiativeBase(activeChar);

    const result = executeCyberpunkCheck({
      title: lang === 'ru' ? `Инициатива (${activeChar.name})` : `Initiative (${activeChar.name})`,
      type: 'initiative',
      baseVal: base,
      lang
    });
    addRollResult(result);
  };

  const handleRollDeathSave = () => {
    const result = executeDeathSave(effectiveStat(activeChar, 'BODY'), activeChar.deathSavePenalties + injuryDeathPenalty(activeChar), lang);
    handleUpdateActiveCharacter({ ...activeChar, deathSavePenalties: activeChar.deathSavePenalties + 1 });
    addRollResult(result);
  };

  const handleRollSkill = (skill: Skill, effectiveBase: number) => {
    const skillName = lang === 'ru' ? skill.nameRu : skill.nameEn;
    const result = executeCyberpunkCheck({
      title: lang === 'ru' ? `Навык: ${skillName}` : `Skill: ${skillName}`,
      type: 'skill',
      baseVal: effectiveBase,
      lang
    });
    addRollResult(result);
  };

  const handleRollWeaponAttack = (weapon: Weapon, targetDv?: number, rangeStr?: string, autofire = false) => {
    const owned = activeChar.weapons.find(item => item.id === weapon.id);
    if (!owned || owned.isEquipped === false) return;
    weapon = selectedWeaponProfile(owned);
    if (weapon.attackRequiresRoll === false) return;
    if (weapon.consumable && weapon.currentAmmo < 1) return;
    autofire = autofire || weapon.skillId === 'autofire';
    if (weapon.bodyRequirement && effectiveStat(activeChar, 'BODY') < weapon.bodyRequirement) { setAppAlert(`BODY ${weapon.bodyRequirement}+`); return; }
    if (autofire && (weapon.currentAmmo < 10 || targetDv === undefined)) {
      setAppAlert(lang === 'ru' ? 'Автоогонь требует 10 патронов и СЛ дистанции.' : 'Autofire needs 10 rounds and a range DV.');
      return;
    }
    const isMelee = weapon.skillId === 'melee_weapon' || weapon.skillId === 'brawling' || weapon.skillId === 'martial_arts' || weapon.category.includes('Melee');
    const attackStat = activeChar.skills.find(skill => skill.id === weapon.skillId)?.stat ?? (isMelee ? 'DEX' : 'REF');
    const baseVal = weaponAttackBase(activeChar, autofire ? { ...weapon, skillId: 'autofire' } : weapon);

    const result = executeCyberpunkCheck({
      title: lang === 'ru' 
        ? `Атака (${attackStat}): ${weapon.name}${rangeStr ? ` (${rangeStr})` : weaponPenetration(weapon) === 'half' ? ' [50% ОС]' : ''}`
        : `Attack (${attackStat}): ${weapon.name}${rangeStr ? ` (${rangeStr})` : weaponPenetration(weapon) === 'half' ? ' [Half SP]' : ''}`,
      type: 'attack',
      ignoreCriticalFailure: activeChar.role === 'Solo' && (activeChar.roleAbilities.solo.fumbleRecovery ?? 0) >= 4,
      baseVal,
      targetDv,
      lang
    });
    addRollResult(result);
    if (weapon.consumable) handleUpdateActiveCharacter({ ...activeChar, weapons: activeChar.weapons.map(item => item.id === weapon.id ? updateWeaponAmmo(item, -1) : item) });
    if (autofire) {
      handleUpdateActiveCharacter({ ...activeChar, weapons: activeChar.weapons.map(item => item.id === weapon.id ? updateWeaponAmmo(item, -10) : item) });
      if (result.isSuccess) {
        const damage = executeDamageRoll(`${weapon.name} · Autofire`, '2d6', lang);
        const multiplier = Math.min(result.margin!, weapon.autofireLimit ?? (weapon.category === 'Assault Rifle' ? 4 : 3));
        const spot = activeChar.role === 'Solo' && !activeChar.soloSpotWeaknessUsed ? activeChar.roleAbilities.solo.spotWeakness : 0;
        damage.rawDamage = damage.rawDamage! * multiplier + spot;
        damage.total = damage.rawDamage + (damage.bonusDamage || 0);
        damage.summary += ` · ×${multiplier}${spot ? ` + Spot Weakness ${spot}` : ''} → ${damage.total}`;
        addRollResult(damage);
        if (spot) handleUpdateActiveCharacter({ ...activeChar, soloSpotWeaknessUsed: true, weapons: activeChar.weapons.map(item => item.id === weapon.id ? updateWeaponAmmo(item, -10) : item) });
      }
    }
  };

  const handleRollWeaponDamage = (weapon: Weapon) => {
    const owned = activeChar.weapons.find(item => item.id === weapon.id);
    if (!owned || owned.isEquipped === false) return;
    weapon = selectedWeaponProfile(owned);
    if (weapon.skillId === 'autofire') { setAppAlert(lang === 'ru' ? 'Используйте строку Автоогонь в таблице дистанций: урон зависит от превышения СЛ.' : 'Use Autofire in the range table: damage depends on the margin over DV.'); return; }
    if (weapon.bodyRequirement && effectiveStat(activeChar, 'BODY') < weapon.bodyRequirement) { setAppAlert(`BODY ${weapon.bodyRequirement}+`); return; }
    const isMelee = weaponPenetration(weapon) === 'half';
    const title = lang === 'ru' 
      ? `Урон: ${weapon.name}${isMelee ? ' (Игнорирует 50% ОС)' : ''}` 
      : `Damage: ${weapon.name}${isMelee ? ' (Ignores 50% SP)' : ''}`;
    try {
      const result = executeDamageRoll(title, weapon.damage, lang);
      if (weapon.canCrit === false) { result.total -= result.bonusDamage || 0; result.bonusDamage = 0; result.isCritInjury = false; result.summary = `${result.damageDice?.join(' + ')} = ${result.total}`; }
      if (weapon.armorPenetration === 'ignore') result.title += lang === 'ru' ? ' · Напрямую по ПЗ' : ' · Direct HP';
      const spot = activeChar.role === 'Solo' && !activeChar.soloSpotWeaknessUsed ? activeChar.roleAbilities.solo.spotWeakness : 0;
      if (spot) {
        result.total += spot;
        result.rawDamage! += spot;
        result.summary += ` + Spot Weakness ${spot} → ${result.total}`;
        handleUpdateActiveCharacter({ ...activeChar, soloSpotWeaknessUsed: true });
      }
      addRollResult(result);
    } catch (error) { setAppAlert(error instanceof Error ? error.message : String(error)); }
  };

  const handleRollCustomCheck = (title: string, baseVal: number, targetDv?: number, modifiers?: { name: string; val: number }[], isAttack=false) => {
    const result = executeCyberpunkCheck({
      title,
      type: isAttack ? 'attack' : 'custom',
      ignoreCriticalFailure: isAttack && activeChar.role === 'Solo' && (activeChar.roleAbilities.solo.fumbleRecovery ?? 0) >= 4,
      baseVal,
      targetDv,
      modifiers,
      lang
    });
    addRollResult(result);
    return result;
  };

  const handleRollCustomDamage = (title: string, formula: string) => {
    try {
      if (/^\d+$/.test(formula)) {
        addRollResult({ id: crypto.randomUUID(), timestamp: Date.now(), title, type: 'damage', total: Number(formula), rawDamage: Number(formula), summary: `${formula} ${lang === 'ru' ? 'ПЗ' : 'HP'} · ${lang === 'ru' ? 'Напрямую, без кубов и абляции' : 'Direct, no dice or ablation'}` });
      } else addRollResult(executeDamageRoll(title, formula, lang));
    } catch (error) { setAppAlert(error instanceof Error ? error.message : String(error)); }
  };

  const handleRollInterfaceAction = (actionName: string, dv?: number, bonus = 0) => {
    if (activeChar.role !== 'Netrunner' || activeChar.cyberdeck.isOwned === false) return;
    const baseVal = netActionBase(activeChar, actionName, bonus);

    const result = executeCyberpunkCheck({
      title: `NET: ${actionName}`,
      type: 'net',
      baseVal,
      targetDv: dv,
      lang
    });
    addRollResult(result);
  };

  const handleRollProgramAttack = (prog: ProgramItem) => {
    if (activeChar.role !== 'Netrunner' || activeChar.cyberdeck.isOwned === false) return;
    if (!prog.isInstalled || (prog.category !== 'Attacker' && !prog.isActive)) return;
    const baseVal = prog.category === 'Black ICE' ? prog.atkBonus : netActionBase(activeChar, prog.name, prog.atkBonus);

    const result = executeCyberpunkCheck({
      title: lang === 'ru' ? `NET Атака: ${prog.name} (ATK +${prog.atkBonus})` : `NET Attack: ${prog.name} (ATK +${prog.atkBonus})`,
      type: 'net',
      baseVal,
      lang
    });
    addRollResult(result);
    if (prog.category === 'Attacker') handleUpdateActiveCharacter({ ...activeChar, programs: activeChar.programs.map(item => item.id === prog.id ? { ...item, isActive: false } : item) });
  };

  if (!activeChar) return null;

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col font-rajdhani selection:bg-red-600 selection:text-white overflow-x-clip w-full max-w-full">
      <OfflineStatus ru={ru} enabled={offlineEnabled}
        saved={status==='saved'&&!saving&&!pendingImport&&!isShopOpen&&!isWizardOpen&&!isDiceModalOpen&&!isDamageCalcOpen}/>
      {backupError&&<p role="alert" className="p-3 text-amber-500">{ru?'Не удалось сохранить копию сессии. Выгрузите JSON.':'Session backup failed. Export a JSON copy.'}</p>}
      {pendingImport && <ImportDialog key={documentVersion} data={pendingImport} current={characters} ru={ru}
        canReplace={status === 'saved' && !saving} onClose={() => setPendingImport(undefined)} onImport={importCharacters} />}
      {importNotice && <p role="status" className="text-center p-2 text-sm text-[var(--ui-success)]">{importNotice}</p>}
      {appAlert && (
        <div role="alert" className="max-w-7xl w-full mx-auto px-3 pt-2">
          <div className="ui-alert">
            <span>{appAlert}</span>
            <button type="button" className="ui-btn icon-btn min-h-[32px] min-w-[32px]" aria-label={ru ? 'Скрыть' : 'Dismiss'} onClick={() => setAppAlert('')}>
              <X size={16} />
            </button>
          </div>
        </div>
      )}
      {/* Top Navbar */}
      {!playing && <Header
        onPlay={() => {setGamePage('play');navigate(true);}}
        characters={characters}
        activeChar={activeChar}
        onSelectCharacter={handleSelectCharacter}
        onNewCharacter={handleNewCharacter}
        onDuplicateCharacter={handleDuplicateCharacter}
        onDeleteCharacter={handleDeleteCharacter}
        onExportCharacter={handleExportCharacter}
        onExportAll={handleExportAll}
        onImportCharacter={handleImportCharacter}
        onOpenDiceRoller={() => setIsDiceModalOpen(true)}
        onOpenWizard={() => setIsWizardOpen(true)}
        onOpenShop={() => handleOpenShop('all')}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        lang={lang}
        onToggleLang={() => setLang(lang === 'ru' ? 'en' : 'ru')}
        soundEnabled={soundEnabled}
        onToggleSound={() => setSoundEnabled(!soundEnabled)}
        dualTerms={dualTerms}
        onToggleDualTerms={() => setDualTerms(!dualTerms)}
        layoutMode={layoutMode}
        onToggleLayoutMode={handleToggleLayoutMode}
      />}

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-2.5 sm:p-4 md:p-5 space-y-4 min-w-0">
        {(status !== 'saved' || recovery) && (
          <div role="alert" className="p-3 border border-red-500 bg-red-950/40 text-red-300 rounded text-sm flex items-center justify-between flex-wrap gap-2">
            <div>
              {status === 'conflict'
                ? (lang === 'ru' ? 'Другая вкладка изменила коллекцию. Сохранение остановлено. Экспортируйте свои правки и перезагрузите страницу.' : 'Another tab changed the collection. Saving paused. Export your edits and reload the page.')
                : status === 'failed'
                ? (lang === 'ru' ? 'Не удалось сохранить лист в браузере. Экспортируйте данные перед закрытием страницы.' : 'Saving failed. Export your data before closing this page.')
                : (lang === 'ru' ? 'Повреждённое сохранение сохранено отдельно для восстановления.' : 'The damaged save was preserved separately for recovery.')}
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                className="underline hover:text-red-200 font-semibold"
                onClick={() => exportAllCharacters(characters)}
              >
                {lang === 'ru' ? 'Экспортировать всех' : 'Export all'}
              </button>
              {recovery && (
                <>
                  <button type="button" className="underline hover:text-red-200" onClick={exportStorageRecovery}>
                    {lang === 'ru' ? 'Выгрузить резервную копию' : 'Download recovery copy'}
                  </button>
                  {restorePreviousCharacters() && (
                    <button type="button" className="underline hover:text-red-200 font-semibold" onClick={handleRestorePrevious}>
                      {lang === 'ru' ? 'Восстановить предыдущую коллекцию' : 'Restore previous collection'}
                    </button>
                  )}
                  {status === 'saved' && (
                    <button type="button" className="underline hover:text-red-200" onClick={() => {
                      if (window.confirm(lang === 'ru'
                        ? 'Оставить текущую коллекцию и удалить повреждённую копию? Предыдущая коллекция будет заменяться при следующих сохранениях.'
                        : 'Keep this collection and remove the damaged copy? Future saves will rotate the previous backup.')) {
                        replaceCollection(characters, true);
                      }
                    }}>
                      {lang === 'ru' ? 'Оставить текущую коллекцию' : 'Keep current collection'}
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        )}
        {playing ? <GameView
          key={`${documentVersion}:${activeChar.id}`}
          c={activeChar} characters={characters} lang={lang} saved={status==='saved'}
          onSelect={handleSelectCharacter} onSheet={() => navigate(false)}
          onShop={() => handleOpenShop()} onDice={() => setIsDiceModalOpen(true)}
          update={handleUpdateActiveCharacter} onRoll={addRollResult} onNotes={handleUpdateNotes}
          rolls={rollHistory}
          page={gamePage} onPage={setGamePage} undo={undo}
          onAction={title=>append({kind:'action',title})}
          journal={<Journal c={activeChar} ru={ru} undo={undo} append={append} onSession={toggleSession}
            backupVersion={backupVersion} restore={restoreCopy}/>}
        /> : <div className="sheet-layout">
          <SectionNav
            activeTab={activeTab}
            onChangeTab={tab => navigate(false, tab)}
            character={activeChar}
            lang={lang}
          />
          <div className="sheet-content">
            <StatsSection
              key={`${documentVersion}:${activeChar.id}:${activeTab}`}
              compact={activeTab !== 'overview'}
              onJournal={() => {setGamePage('history'); navigate(true);}}
              onProfile={openProfile}
              onSection={tab => navigate(false, tab)}
              onRollSkill={handleRollSkill}
              onRollWeaponAttack={handleRollWeaponAttack}
              onRollWeaponDamage={handleRollWeaponDamage}
              rolls={rollHistory}
              undo={undo}
              saved={status==='saved' && !saving}
              character={activeChar}
              onUpdateCharacter={handleUpdateActiveCharacter}
              onRollStat={handleRollStat}
              onRollInitiative={handleRollInitiative}
              onRollDeathSave={handleRollDeathSave}
              onOpenDamageCalc={() => setIsDamageCalcOpen(true)}
              onAddRollResult={addRollResult}
              lang={lang}
            />

            <div className="tab-pane" key={`${documentVersion}:${activeChar.id}`}>
              {activeTab === 'main' && (
                <div className="space-y-4">
                  <RoleSection
                    character={activeChar}
                    onUpdateCharacter={handleUpdateActiveCharacter}
                    onRollResult={addRollResult}
                    lang={lang}
                  />
                  <WeaponsSection
                    character={activeChar}
                    onUpdateCharacter={handleUpdateActiveCharacter}
                    onRollWeaponAttack={handleRollWeaponAttack}
                    onRollWeaponDamage={handleRollWeaponDamage}
                    onRollCustomCheck={handleRollCustomCheck}
                    onRollCustomDamage={handleRollCustomDamage}
                    onOpenShop={handleOpenShop}
                    lang={lang}
                  />
                </div>
              )}

              {activeTab === 'skills' && (
                <SkillsSection
                  key={activeChar.id}
                  character={activeChar}
                  onUpdateCharacter={handleUpdateActiveCharacter}
                  onRollSkill={handleRollSkill}
                  lang={lang}
                  dualTerms={dualTerms}
                />
              )}

              {activeTab === 'netrunner' && (
                <NetrunnerSection
                  character={activeChar}
                  onUpdateCharacter={handleUpdateActiveCharacter}
                  onRollInterfaceAction={handleRollInterfaceAction}
                  onRollProgramAttack={handleRollProgramAttack}
                  lang={lang}
                />
              )}

              {activeTab === 'injuries' && (
                <InjuriesSection
                  character={activeChar}
                  onUpdateCharacter={handleUpdateActiveCharacter}
                  onOpenDamageCalc={() => setIsDamageCalcOpen(true)}
                  lang={lang}
                />
              )}

              {activeTab === 'cyberware' && (
                <CyberwareSection
                  character={activeChar}
                  onUpdateCharacter={handleUpdateActiveCharacter}
                  onOpenShop={handleOpenShop}
                  onAddRollResult={addRollResult}
                  lang={lang}
                />
              )}

              {activeTab === 'gear' && (
                <GearSection
                  onShop={() => handleOpenShop('gear')}
                  key={`${documentVersion}:${activeChar.id}`}
                  character={activeChar}
                  onUpdateCharacter={handleUpdateActiveCharacter}
                  onAddRollResult={addRollResult}
                  lang={lang}
                />
              )}

              {activeTab === 'vehicles' && (
                <VehiclesSection
                  character={activeChar}
                  onUpdateCharacter={handleUpdateActiveCharacter}
                  onRollCustomCheck={handleRollCustomCheck}
                  onRollCustomDamage={handleRollCustomDamage}
                  onOpenShop={handleOpenShop}
                  lang={lang}
                />
              )}

              {activeTab === 'lifepath' && (
                <LifepathSection
                  character={activeChar}
                  onUpdateCharacter={handleUpdateActiveCharacter}
                  lang={lang}
                />
              )}

              {activeTab === 'notes' && (
                <NotesPanel
                  key={`${documentVersion}:${activeChar.id}`}
                  character={activeChar}
                  onUpdateNotes={handleUpdateNotes}
                  saved={status === 'saved'}
                  lang={lang}
                />
              )}

              {activeTab === 'profile' && (
                <Profile
                  c={activeChar}
                  lang={lang}
                  update={handleUpdateActiveCharacter}
                  undo={null}
                  toNotes={text => {
                    handleUpdateNotes(activeChar.id, [activeChar.notes, text].filter(Boolean).join('\n\n'));
                    navigate(false, 'notes');
                  }}
                />
              )}
            </div>
          </div>
        </div>}
      </main>

      {!playing && quickRoll && (() => {
        const variant = quickRoll.isCritSuccess
          ? 'crit-win'
          : quickRoll.isCritFail
          ? 'crit-fail'
          : quickRoll.type === 'damage'
          ? 'damage'
          : quickRoll.isSuccess === true
          ? 'won'
          : quickRoll.isSuccess === false
          ? 'lost'
          : '';
        const badge = quickRoll.isCritSuccess
          ? (ru ? 'Крит 10!' : 'Crit 10!')
          : quickRoll.isCritFail
          ? (ru ? 'Провал 1!' : 'Fumble 1!')
          : quickRoll.isCritInjury
          ? (ru ? 'Крит-травма +5' : 'Crit Injury +5')
          : quickRoll.isSuccess === true
          ? (ru ? 'Успех' : 'Success')
          : quickRoll.isSuccess === false
          ? (ru ? 'Провал' : 'Fail')
          : '';
        return (
          <button className={`quick-feedback ${variant}`} role="status" onClick={() => setQuickRoll(undefined)}>
            <span className="quick-feedback-total">{quickRoll.total}</span>
            <span className="quick-feedback-body">
              <b>
                {quickRoll.title}
                {badge && <span className="quick-feedback-badge">{badge}</span>}
              </b>
              <small>{quickRoll.summary}</small>
            </span>
          </button>
        );
      })()}

      {confirmState && (
        <ConfirmModal
          title={confirmState.title}
          message={confirmState.message}
          confirmLabel={confirmState.confirmLabel}
          cancelLabel={ru ? 'Отмена' : 'Cancel'}
          danger={confirmState.danger}
          onClose={() => setConfirmState(null)}
          onConfirm={confirmState.onConfirm}
        />
      )}

      {/* Dice Roller Modal */}
      <DiceRollerModal
        isOpen={isDiceModalOpen}
        onClose={() => setIsDiceModalOpen(false)}
        character={activeChar}
        onUpdateCharacter={handleUpdateActiveCharacter}
        lang={lang}
        rollHistory={rollHistory}
        onAddRollResult={roll=>append({kind:'roll',title:roll.title,roll})}
        onClearHistory={()=>{
          setConfirmState({
            title: ru ? 'Очистить историю бросков' : 'Clear roll history',
            message: ru ? 'Удалить броски из всех сессий этого персонажа? Остальные записи останутся.' : 'Delete rolls from all sessions for this character? Other entries will be kept.',
            confirmLabel: ru ? 'Удалить броски' : 'Clear rolls',
            danger: true,
            onConfirm: () => {
              setCharacters(prev=>prev.map(c=>c.id===activeChar.id?
                {...c,journal:c.journal?.filter(e=>!e.roll),updatedAt:Date.now()}:c));
              setQuickRoll(undefined);
            },
          });
        }}
      />

      {/* Damage Calculator & Armor Ablation Modal */}
      <DamageCalculatorModal
        key={`${activeChar.id}:${isDamageCalcOpen}`}
        isOpen={isDamageCalcOpen}
        onClose={() => setIsDamageCalcOpen(false)}
        character={activeChar}
        onUpdateCharacter={handleUpdateActiveCharacter}
        lang={lang}
      />

      {/* Character Creation Wizard Modal */}
      {isWizardOpen && (
        <CharacterWizardModal
          key={draftVersion}
          onRestart={()=>setDraftVersion(v=>v+1)}
          isOpen={isWizardOpen}
          onClose={() => setIsWizardOpen(false)}
          onCharacterCreated={(newChar,onSaved) => {
            setCharacters((prev) => [...prev, newChar],onSaved);
            setActiveId(newChar.id);
          }}
          lang={lang}
        />
      )}

      {/* DataPool Market & Store Modal */}
      {isShopOpen && (
        <DataPoolShopModal
          key={`${documentVersion}:${activeChar.id}`}
          isOpen={isShopOpen}
          onClose={() => setIsShopOpen(false)}
          character={activeChar}
          onUpdateCharacter={handleUpdateActiveCharacter}
          lang={lang}
          initialCategory={shopCategory}
        />
      )}

      {/* Footer */}
      <footer className="app-footer py-3 text-center text-xs font-mono no-print">
        <div className="max-w-7xl mx-auto px-4 flex flex-wrap items-center justify-between gap-3">
          <span>CYBERPUNK RED &copy; R. Talsorian Games.</span>
          <BugReportLink lang={lang} />
          <span className="hidden md:inline">{ru ? 'Локальное хранение · Автосохранение' : 'Local storage · Autosave'}</span>
        </div>
      </footer>
      <PrintSheet c={activeChar} lang={lang}/>
    </div>
  );
};
export default App;
