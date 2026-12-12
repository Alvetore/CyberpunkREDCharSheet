import React, { useState, useEffect } from 'react';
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
import { SupportLink } from './components/SupportLink';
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
import { DataPoolShopModal } from './components/DataPoolShopModal';
import { VehiclesSection } from './components/VehiclesSection';
import { SectionNav, NavigationTab } from './components/SectionNav';

import { 
  Crosshair, 
  BookOpen, 
  Cpu, 
  ShieldAlert, 
  Package, 
  Compass, 
  Dice6, 
  HeartCrack,
  Sparkles,
  FileText,
  ShoppingCart,
  Car
} from 'lucide-react';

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
  const [activeTab, setActiveTab] = useState<NavigationTab>('main');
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
      requestAnimationFrame(() => window.scrollTo(0, play ? 0 : positions.get(key + tab) ?? window.scrollY));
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
  const [initialPage,setInitialPage] = useState('play');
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
  const undo = canUndo && <button className="text-sm underline px-2 py-1" onClick={()=>{
    setCharacters(prev=>prev.map(c=>{
      if(c.id!==activeChar.id)return c;
      const restored={...lastEdit.before,notes:c.notes,journal:c.journal,session:c.session};
      return recordChange(c,restored,ru,'',true);
    }));
    setLastEdit(undefined);
  }}>{ru?'Отменить последнее изменение':'Undo last change'}</button>;

  const handleUpdateNotes = (id: string, notes: string) => {
    setCharacters(prev => prev.map(c => c.id === id ? { ...c, notes, updatedAt: Date.now() } : c));
  };

  const handleSelectCharacter = (id: string) => {
    setQuickRoll(undefined);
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
    const confirmed = window.confirm(lang === 'ru' ? `Удалить персонажа "${activeChar.name}"?` : `Delete character "${activeChar.name}"?`);
    if (!confirmed) return;
    setLastEdit(undefined);
    setQuickRoll(undefined);

    const remaining = characters.filter((c) => c.id !== activeChar.id);
    setCharacters(remaining);
    setActiveId(remaining[0].id);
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
    const parsed = parseImportedJson(jsonText);
    if (!parsed) {
      alert(lang === 'ru' ? 'Ошибка: некорректный формат файла JSON.' : 'Error: Invalid JSON file format.');
      return;
    }

    if (Array.isArray(parsed)) {
      // Multiple characters backup
      const shouldReplace = window.confirm(
        lang === 'ru'
          ? `Файл содержит коллекцию из ${parsed.length} персонажей.\n\n• Нажмите «ОК», чтобы ПОЛНОСТЬЮ ЗАМЕНИТЬ текущую коллекцию персонажей.\n• Нажмите «Отмена», чтобы ОБЪЕДИНИТЬ импортированных персонажей с существующими.`
          : `The file contains a collection of ${parsed.length} characters.\n\n• Click "OK" to REPLACE the current character collection.\n• Click "Cancel" to MERGE imported characters with existing ones.`
      );
      if (shouldReplace) {
        replaceCollection(parsed);
        setActiveId(parsed[0]?.id || '');
      } else {
        const existingIds = new Set(characters.map(c => c.id));
        const imported = parsed.map(c => existingIds.has(c.id) ? { ...c, id: crypto.randomUUID() } : c);
        setCharacters(prev => [...prev, ...imported]);
        setActiveId(imported[0].id);
      }
      alert(lang === 'ru' ? `Успешно импортировано ${parsed.length} персонажей!` : `Successfully imported ${parsed.length} characters!`);
    } else {
      // Single character
      const char = parsed as Character;
      if (!char.id || !char.name || !char.stats) {
        alert(lang === 'ru' ? 'Файл не содержит корректных данных персонажа Cyberpunk RED.' : 'File does not contain valid Cyberpunk RED character data.');
        return;
      }
      char.id = 'imported-' + Date.now();
      setCharacters((prev) => [...prev, char]);
      setActiveId(char.id);
      alert(lang === 'ru' ? `Персонаж "${char.name}" успешно импортирован!` : `Character "${char.name}" successfully imported!`);
    }
  };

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
    if (weapon.bodyRequirement && effectiveStat(activeChar, 'BODY') < weapon.bodyRequirement) { alert(`BODY ${weapon.bodyRequirement}+`); return; }
    if (autofire && (weapon.currentAmmo < 10 || targetDv === undefined)) {
      alert(lang === 'ru' ? 'Автоогонь требует 10 патронов и DV дистанции.' : 'Autofire needs 10 rounds and a range DV.');
      return;
    }
    const isMelee = weapon.skillId === 'melee_weapon' || weapon.skillId === 'brawling' || weapon.skillId === 'martial_arts' || weapon.category.includes('Melee');
    const attackStat = activeChar.skills.find(skill => skill.id === weapon.skillId)?.stat ?? (isMelee ? 'DEX' : 'REF');
    const baseVal = weaponAttackBase(activeChar, autofire ? { ...weapon, skillId: 'autofire' } : weapon);

    const result = executeCyberpunkCheck({
      title: lang === 'ru' 
        ? `Атака (${attackStat}): ${weapon.name}${rangeStr ? ` (${rangeStr})` : weaponPenetration(weapon) === 'half' ? ' [50% SP]' : ''}`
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
    if (weapon.skillId === 'autofire') { alert(lang === 'ru' ? 'Используйте строку Автоогонь в таблице дистанций: урон зависит от превышения DV.' : 'Use Autofire in the range table: damage depends on the margin over DV.'); return; }
    if (weapon.bodyRequirement && effectiveStat(activeChar, 'BODY') < weapon.bodyRequirement) { alert(`BODY ${weapon.bodyRequirement}+`); return; }
    const isMelee = weaponPenetration(weapon) === 'half';
    const title = lang === 'ru' 
      ? `Урон: ${weapon.name}${isMelee ? ' (Игнорирует 50% SP)' : ''}` 
      : `Damage: ${weapon.name}${isMelee ? ' (Ignores 50% SP)' : ''}`;
    try {
      const result = executeDamageRoll(title, weapon.damage, lang);
      if (weapon.canCrit === false) { result.total -= result.bonusDamage || 0; result.bonusDamage = 0; result.isCritInjury = false; result.summary = `${result.damageDice?.join(' + ')} = ${result.total}`; }
      if (weapon.armorPenetration === 'ignore') result.title += lang === 'ru' ? ' · Напрямую по HP' : ' · Direct HP';
      const spot = activeChar.role === 'Solo' && !activeChar.soloSpotWeaknessUsed ? activeChar.roleAbilities.solo.spotWeakness : 0;
      if (spot) {
        result.total += spot;
        result.rawDamage! += spot;
        result.summary += ` + Spot Weakness ${spot} → ${result.total}`;
        handleUpdateActiveCharacter({ ...activeChar, soloSpotWeaknessUsed: true });
      }
      addRollResult(result);
    } catch (error) { alert(error instanceof Error ? error.message : String(error)); }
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
        addRollResult({ id: crypto.randomUUID(), timestamp: Date.now(), title, type: 'damage', total: Number(formula), rawDamage: Number(formula), summary: `${formula} HP · ${lang === 'ru' ? 'Напрямую, без кубов и абляции' : 'Direct, no dice or ablation'}` });
      } else addRollResult(executeDamageRoll(title, formula, lang));
    } catch (error) { alert(error instanceof Error ? error.message : String(error)); }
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
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col font-rajdhani selection:bg-red-600 selection:text-white overflow-x-hidden w-full max-w-full">
      <OfflineStatus ru={ru} enabled={offlineEnabled}
        saved={status==='saved'&&!saving&&!isShopOpen&&!isWizardOpen&&!isDiceModalOpen&&!isDamageCalcOpen}/>
      {backupError&&<p role="alert" className="p-3 text-amber-500">{ru?'Не удалось сохранить копию сессии. Выгрузите JSON.':'Session backup failed. Export a JSON copy.'}</p>}
      {/* Top Navbar */}
      {!playing && <Header
        onPlay={() => {setInitialPage('play');navigate(true);}}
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
      <main className="flex-1 max-w-7xl w-full mx-auto p-2.5 sm:p-4 md:p-5 space-y-4 pb-24 sm:pb-8 min-w-0">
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
          initialPage={initialPage} undo={undo}
          onAction={title=>append({kind:'action',title})}
          journal={<Journal c={activeChar} ru={ru} undo={undo} append={append} onSession={toggleSession}
            backupVersion={backupVersion} restore={restoreCopy}/>}
        /> : <>
        <div className="flex flex-wrap items-center justify-end text-sm gap-2">
          {undo}
          <div className="flex items-center justify-end gap-2">
            <button className="px-2.5 min-h-10 border border-zinc-700 hover:bg-zinc-800 rounded" onClick={()=>{setInitialPage('history');navigate(true);}}>
              {ru?'Журнал сессий':'Session journal'}
            </button>
            <SupportLink lang={lang} />
          </div>
        </div>
        <StatsSection
          character={activeChar}
          onUpdateCharacter={handleUpdateActiveCharacter}
          onRollStat={handleRollStat}
          onRollInitiative={handleRollInitiative}
          onRollDeathSave={handleRollDeathSave}
          onOpenDamageCalc={() => setIsDamageCalcOpen(true)}
          onAddRollResult={addRollResult}
          lang={lang}
        />

        {/* Modern Categorized Navigation Hub (Zero horizontal overflow) */}
        <SectionNav
          activeTab={activeTab}
          onChangeTab={tab => navigate(false, tab)}
          character={activeChar}
          lang={lang}
        />

        {/* Tab Contents */}
        <div className="tab-pane">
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
              key={`${documentVersion}:${activeChar.id}`}
              character={activeChar}
              onUpdateCharacter={handleUpdateActiveCharacter}
              lang={lang}
            />
          )}

          {activeTab === 'vehicles' && (
            <VehiclesSection
              character={activeChar}
              onUpdateCharacter={handleUpdateActiveCharacter}
              onRollCustomCheck={handleRollCustomCheck}
              onRollCustomDamage={handleRollCustomDamage}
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
        </div>
        </>}
      </main>

      {/* Floating Action Button for Dice Roller (bottom right) */}
      {!playing && <div className="fixed bottom-4 right-4 z-40 no-print">
        {quickRoll && <button className="quick-feedback" role="status" onClick={()=>setQuickRoll(undefined)}>
          <b>{quickRoll.title} · {quickRoll.total}</b> {quickRoll.summary}
        </button>}
        <button
          onClick={() => {
            sfx.playClick();
            setIsDiceModalOpen(true);
          }}
          className="p-3.5 bg-red-600 hover:bg-red-500 text-white rounded-full shadow-2xl shadow-red-950 border-2 border-red-400 transition transform hover:scale-110 flex items-center justify-center group"
          title={t.tabDice}
        >
          <Dice6 size={26} className="group-hover:rotate-45 transition-transform" />
        </button>
      </div>}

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
          if(!window.confirm(ru?'Удалить броски из всех сессий этого персонажа? Остальные записи останутся.':
            'Delete rolls from all sessions for this character? Other entries will be kept.'))return;
          setCharacters(prev=>prev.map(c=>c.id===activeChar.id?
            {...c,journal:c.journal?.filter(e=>!e.roll),updatedAt:Date.now()}:c));
          setQuickRoll(undefined);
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
      {!playing && <footer className="border-t border-zinc-900 bg-zinc-950 py-3 text-center text-xs text-zinc-600 font-mono no-print">
        <div className="max-w-7xl mx-auto px-4 flex flex-wrap items-center justify-between gap-2">
          <span>CYBERPUNK RED &copy; R. Talsorian Games. Client-side Interactive Character Sheet for GitHub Pages.</span>
          <span>{ru?'Локальное хранение · Автосохранение':'Local storage · Autosave'}</span>
        </div>
      </footer>}
      <PrintSheet c={activeChar} lang={lang}/>
    </div>
  );
};
export default App;
