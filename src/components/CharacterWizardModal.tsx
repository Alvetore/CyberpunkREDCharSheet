import React, { useState } from 'react';
import { Character, StatKey, RoleType, Skill, Weapon, CyberwareItem, ArmorItem } from '../types/character';
import { roleName } from '../locales/roles';
import { Language, translations } from '../locales/i18n';
import { CPR_SKILLS, CPR_CRITICAL_INJURIES, PRESET_PROGRAMS, createEmptyCharacter } from '../data/initialData';
import { isCharacter } from '../utils/characterValidation';
import { CPR_ROLE_PACKAGES, RolePackage } from '../data/roleTemplates';
import { DATAPOOL_CYBERWARE } from '../data/datapoolCatalog';
import { placeStartingCyberware } from '../utils/cyberware';
import { calculateHumanityStats } from '../utils/roleUtils';
import { rollD10 } from '../utils/dice';
import { sfx } from '../utils/audio';
import { initializeCyberware } from '../utils/rules';
import { BASIC_SKILL_IDS, creationIssues } from '../utils/creation';
import { emptyLifepath, generateLifepath } from '../utils/lifepath';
import { LifepathEditor } from './LifepathEditor';
import { 
  Wand2, 
  X, 
  ChevronRight, 
  ChevronLeft, 
  Check, 
  ShieldCheck, 
  Crosshair, 
  Cpu, 
  Package, 
  Compass, 
  Heart, 
  Coins, 
  Brain,
  Sparkles,
  Dices,
  Zap,
  Sliders,
  Rat,
  UserCheck
} from 'lucide-react';

interface CharacterWizardModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCharacterCreated: (character: Character,onSaved:()=>void) => void;
  onRestart?:()=>void;
  lang: Language;
}

export type CreationMethod = 'streetrat' | 'edgerunner' | 'pointbuy';

const STAT_KEYS: StatKey[] = ['INT', 'REF', 'DEX', 'TECH', 'COOL', 'WILL', 'LUCK', 'MOVE', 'BODY', 'EMP'];
const TOTAL_STAT_POINTS = 62;
const TOTAL_SKILL_POINTS = 86;
const STARTING_BUDGET = 2550; // eb

// Shop for Point-Buy
const ROLE_DESCRIPTIONS_EN: Record<RoleType, string> = {
  Solo: 'Professional assassin, bodyguard, and combat specialist.',
  Netrunner: 'Cybernetic hacker and infiltrator of corporate networks.',
  Tech: 'Master mechanic, engineer, inventor, and hardware modifier.',
  Medtech: 'Trauma specialist, street surgeon, and field doctor.',
  Media: 'Investigative journalist, influencer, and truth seeker.',
  Exec: 'Corporate executive with company guards, money, and power.',
  Lawman: 'Badge with backup, enforcing law or syndicate order in the streets.',
  Fixer: 'Broker, dealmaker, smuggler, and underworld operator.',
  Nomad: 'Road warrior with custom combat vehicles and family clan.',
  Rockerboy: 'Charismatic rebel musician, poet, and cultural icon.'
};

const SHOP_WEAPONS: { name: string; category: Weapon['category']; damage: string; rof: number; cost: number; skillId: string; mag: number; ammo: string }[] = [
  { name: 'Medium Pistol (Militech Arms)', category: 'Medium Pistol', damage: '2d6', rof: 2, cost: 50, skillId: 'handgun', mag: 12, ammo: 'Medium Pistol' },
  { name: 'Heavy Pistol (Sternmeyer P-35)', category: 'Heavy Pistol', damage: '3d6', rof: 2, cost: 100, skillId: 'handgun', mag: 8, ammo: 'Heavy Pistol' },
  { name: 'Very Heavy Pistol (Malorian)', category: 'Very Heavy Pistol', damage: '4d6', rof: 1, cost: 100, skillId: 'handgun', mag: 8, ammo: 'Very Heavy Pistol' },
  { name: 'SMG (Federated Tech-9)', category: 'SMG', damage: '2d6', rof: 1, cost: 100, skillId: 'handgun', mag: 30, ammo: 'Medium Pistol' },
  { name: 'Shotgun (Rostovic DB-2)', category: 'Shotgun', damage: '5d6', rof: 1, cost: 500, skillId: 'shoulder_arms', mag: 4, ammo: 'Shotgun Shells' },
  { name: 'Assault Rifle (Militech Ronin)', category: 'Assault Rifle', damage: '5d6', rof: 1, cost: 500, skillId: 'shoulder_arms', mag: 25, ammo: 'Rifle Ammo' },
  { name: 'Light Melee (Combat Knife)', category: 'Light Melee', damage: '1d6', rof: 2, cost: 50, skillId: 'melee_weapon', mag: 0, ammo: 'None' },
  { name: 'Medium Melee (Baseball Bat)', category: 'Medium Melee', damage: '2d6', rof: 2, cost: 50, skillId: 'melee_weapon', mag: 0, ammo: 'None' },
  { name: 'Heavy Melee (Machete / Crowbar)', category: 'Heavy Melee', damage: '3d6', rof: 2, cost: 100, skillId: 'melee_weapon', mag: 0, ammo: 'None' },
  { name: 'Very Heavy Melee (Katana)', category: 'Very Heavy Melee', damage: '4d6', rof: 1, cost: 500, skillId: 'melee_weapon', mag: 0, ammo: 'None' }
];

const SHOP_ARMOR = [
  { nameRu: 'Light Armorjack Helmet (Голова)', nameEn: 'Light Armorjack Helmet (Head)', loc: 'head' as const, sp: 11, penalty: 0, cost: 100 },
  { nameRu: 'Light Armorjack Vest (Тело)', nameEn: 'Light Armorjack Vest (Body)', loc: 'body' as const, sp: 11, penalty: 0, cost: 100 },
  { nameRu: 'Medium Armorjack Vest (Тело)', nameEn: 'Medium Armorjack Vest (Body)', loc: 'body' as const, sp: 12, penalty: -2, cost: 100 },
  { nameRu: 'Heavy Armorjack Vest (Тело)', nameEn: 'Heavy Armorjack Vest (Body)', loc: 'body' as const, sp: 13, penalty: -2, cost: 500 },
  { nameRu: 'Bulletproof Shield (Щит)', nameEn: 'Bulletproof Shield (Shield)', loc: 'shield' as const, sp: 10, penalty: 0, cost: 100 }
];

const SHOP_CYBERWARE: { nameRu: string; nameEn: string; cat: CyberwareItem['category']; loc: string; cost: number; hl: number; descRu: string; descEn: string }[] = [
  { nameRu: 'Neural Link (Нейролинк)', nameEn: 'Neural Link', cat: 'Neuralware' as const, loc: 'Spine', cost: 500, hl: 7, descRu: 'Базовый нейроинтерфейс', descEn: 'Base neural interface' },
  { nameRu: 'Interface Plugs (Разъемы)', nameEn: 'Interface Plugs', cat: 'Neuralware' as const, loc: 'Wrists', cost: 500, hl: 7, descRu: 'Подключение к смартганам и деке', descEn: 'Smartgun & cyberdeck connection' },
  { nameRu: 'Sandevistan (Сандевистан)', nameEn: 'Sandevistan', cat: 'Neuralware' as const, loc: 'Spine', cost: 500, hl: 7, descRu: '+3 к инициативе на 1 минуту', descEn: '+3 Initiative for 1 minute' },
  { nameRu: 'Cybereye (Киберглаз)', nameEn: 'Cybereye', cat: 'Cyberoptics' as const, loc: 'Eye', cost: 100, hl: 7, descRu: 'Искусственный глаз с 3 слотами', descEn: 'Artificial eye with 3 option slots' },
  { nameRu: 'Targeting Scope (Прицел)', nameEn: 'Targeting Scope', cat: 'Cyberoptics' as const, loc: 'Eye', cost: 500, hl: 3, descRu: '+1 к прицельным выстрелам', descEn: '+1 to Aimed Shots' },
  { nameRu: 'Subdermal Armor (Подкожная броня)', nameEn: 'Subdermal Armor', cat: 'Internal' as const, loc: 'Torso', cost: 1000, hl: 14, descRu: 'SP 11 на все тело без штрафа', descEn: 'SP 11 to body with no armor penalty' },
  { nameRu: 'Cyberarm (Киберрука)', nameEn: 'Cyberarm', cat: 'Cyberlimb' as const, loc: 'Arm', cost: 500, hl: 7, descRu: 'Кибернетическая рука с 4 слотами', descEn: 'Cybernetic arm with 4 option slots' },
  ...DATAPOOL_CYBERWARE.filter(item => item.category === 'Fashionware').map(item => ({ nameRu: item.name, nameEn: item.name, cat: item.category, loc: item.installLocation, cost: item.costEb, hl: item.humanityCost, descRu: item.description, descEn: item.description }))
];

const draftKey='cpr_wizard_v1';
type Draft={
  currentStep:number; method:CreationMethod; name:string; handle:string; role:RoleType;
  clothingName:string; clothingCost:number; culturalLanguage:string;
  rolledStatIndex:number; rolledD10Value:number|null; statRolls:number[];
  stats:Character['stats']; levels:Record<string,number>; lifepathData:Character['lifepath'];
  weapons:string[]; armor:string[]; implants:string[]; locked:string[];
};
function readDraft(raw:string):Draft|null {
  try {
    const d:Draft=JSON.parse(raw);
    const range=(n:number,min:number,max:number)=>Number.isInteger(n)&&n>=min&&n<=max;
    if(!range(d.currentStep,1,6)||!['streetrat','edgerunner','pointbuy'].includes(d.method)||
      typeof d.role!=='string'||!Object.hasOwn(CPR_ROLE_PACKAGES,d.role)||
      ![d.name,d.handle,d.clothingName,d.culturalLanguage].every(s=>typeof s==='string')||
      !Number.isFinite(d.clothingCost)||!range(d.rolledStatIndex,0,9)||
      !(d.rolledD10Value===null||range(d.rolledD10Value,1,10))||
      !Array.isArray(d.statRolls)||![0,10].includes(d.statRolls.length)||!d.statRolls.every(v=>range(v,1,10))||
      Object.keys(d.stats).length!==STAT_KEYS.length||!STAT_KEYS.every(k=>range(d.stats[k],2,8))||
      !CPR_SKILLS.every(s=>range(d.levels[s.id],0,6))||
      !isCharacter({...createEmptyCharacter('Draft'),lifepath:d.lifepathData}))return null;
    const known=(names:string[],choices:string[])=>Array.isArray(names)&&new Set(names).size===names.length&&names.every(s=>choices.includes(s));
    if(!known(d.weapons,SHOP_WEAPONS.map(w=>w.name))||!known(d.armor,SHOP_ARMOR.map(a=>a.nameRu))||
      !known(d.implants,SHOP_CYBERWARE.map(i=>i.nameRu))||!known(d.locked,['role','stats','life']))return null;
    const pkg=CPR_ROLE_PACKAGES[d.role];
    if(d.method==='streetrat'&&!CPR_SKILLS.every(s=>d.levels[s.id]===(pkg.streetratSkills[s.id]??0)))return null;
    if(d.method!=='pointbuy'&&!STAT_KEYS.every((k,i)=>d.stats[k]===pkg.statTable[d.method==='edgerunner'&&d.statRolls.length?d.statRolls[i]-1:d.rolledStatIndex].stats[k]))return null;
    return d;
  } catch { return null; }
}

export const CharacterWizardModal: React.FC<CharacterWizardModalProps> = ({
  isOpen,
  onClose,
  onCharacterCreated,
  onRestart,
  lang
}) => {
  const t = translations[lang];
  const ru=lang==='ru';
  const [original]=useState(()=>{try{return localStorage.getItem(draftKey);}catch{return null;}});
  const [draft]=useState(()=>original?readDraft(original):null);
  const [draftError,setDraftError]=useState(original!==null&&!draft);
  const written=React.useRef(original);
  const [locked,setLocked]=useState<string[]>(draft?.locked??[]);
  const [currentStep, setCurrentStep] = useState<number>(draft?.currentStep??1);
  const [creationError, setCreationError] = useState('');
  const [culturalLanguage, setCulturalLanguage] = useState(draft?.culturalLanguage??'English');
  const [clothingName, setClothingName] = useState(draft?.clothingName??'');
  const [clothingCost, setClothingCost] = useState(draft?.clothingCost??0);

  // Method & Role
  const [method, setMethod] = useState<CreationMethod>(draft?.method??'streetrat');
  const [name, setName] = useState(draft?.name??(ru?'Новый бегущий':'New Edgerunner'));
  const [handle, setHandle] = useState(draft?.handle??'Street-Ghost');
  const [role, setRole] = useState<RoleType>(draft?.role??'Solo');

  // Streetrat & Edgerunner 1d10 Stat Roll state
  const [rolledStatIndex, setRolledStatIndex] = useState<number>(draft?.rolledStatIndex??0);
  const [rolledD10Value, setRolledD10Value] = useState<number | null>(draft?.rolledD10Value??null);
  const [statRolls, setStatRolls] = useState<number[]>(draft?.statRolls??[]);

  // Stats state
  const [stats, setStats] = useState<Record<StatKey, number>>(draft?.stats??{ ...CPR_ROLE_PACKAGES.Solo.statTable[0].stats });

  // Skills state
  const [skills, setSkills] = useState<Skill[]>(() => {
    const rolePkg = CPR_ROLE_PACKAGES.Solo;
    return CPR_SKILLS.map((s) => ({
      ...s,
      level: draft?.levels[s.id]??rolePkg.streetratSkills[s.id]??0
    }));
  });

  // Shop selections (for Point-Buy)
  const [selectedWeapons, setSelectedWeapons] = useState(()=>SHOP_WEAPONS.filter(w=>draft?.weapons.includes(w.name)));
  const [selectedArmor, setSelectedArmor] = useState(()=>SHOP_ARMOR.filter(a=>draft?.armor.includes(a.nameRu)));
  const [selectedCyberware, setSelectedCyberware] = useState(()=>SHOP_CYBERWARE.filter(i=>draft?.implants.includes(i.nameRu)));

  // Lifepath state
  const [lifepathData, setLifepathData] = useState(draft?.lifepathData??{
    ...emptyLifepath(),
    culturalOrigin: lang === 'ru' ? 'Северная Америка (Английский, Streetslang)' : 'North America (English, Streetslang)',
    personality: lang === 'ru' ? 'Холодный профессионал с ледяным взглядом' : 'Cold professional with an icy stare',
    clothingStyle: lang === 'ru' ? 'Милитари / Тактика (Tactical)' : 'Military / Tactical',
    valueMost: lang === 'ru' ? 'Собственная свобода и честь' : 'Personal freedom and honor',
    enemies: lang === 'ru' ? 'Корпоративная служба безопасности' : 'Corporate Security Force'
  });

  const serialized=JSON.stringify({
    name,handle,currentStep,method,role,culturalLanguage,clothingName,clothingCost,rolledStatIndex,rolledD10Value,statRolls,
    stats,lifepathData,locked,levels:Object.fromEntries(skills.map(s=>[s.id,s.level])),
    weapons:selectedWeapons.map(w=>w.name),armor:selectedArmor.map(a=>a.nameRu),implants:selectedCyberware.map(i=>i.nameRu)
  } satisfies Draft);
  React.useEffect(()=>{
    if(!isOpen||original!==null&&!draft)return;
    try {
      if(localStorage.getItem(draftKey)!==written.current){setDraftError(true);return;}
      localStorage.setItem(draftKey,serialized);
      written.current=serialized;
      setDraftError(false);
    }catch{setDraftError(true);}
  },[serialized,isOpen,draft,original]);
  function discard() {
    try {
      if(localStorage.getItem(draftKey)===written.current)localStorage.removeItem(draftKey);
    }catch{setDraftError(true);}
  }
  const content=React.useRef<HTMLDivElement>(null);
  React.useEffect(()=>{
    content.current?.scrollTo(0,0);
    content.current?.parentElement?.querySelector('[aria-current="step"]')?.scrollIntoView({block:'nearest',inline:'nearest'});
  },[currentStep]);
  React.useEffect(()=>{setCreationError('');},[selectedCyberware,role,method]);
  if (!isOpen) return null;

  const rolePackage: RolePackage = CPR_ROLE_PACKAGES[role];

  // Update presets when role changes in Streetrat/Edgerunner mode
  const handleSelectRole = (newRole: RoleType) => {
    sfx.playClick();
    setRole(newRole);
    setStatRolls([]);
    const pkg = CPR_ROLE_PACKAGES[newRole];

    if (method === 'streetrat') {
      setStats({ ...pkg.statTable[rolledStatIndex].stats });
      setSkills(CPR_SKILLS.map((s) => ({ ...s, level: pkg.streetratSkills[s.id] || 0 })));
    } else if (method === 'edgerunner') {
      setStats({ ...pkg.statTable[rolledStatIndex].stats });
      setSkills(CPR_SKILLS.map((s) => ({ ...s, level: pkg.edgerunnerCareerSkills[s.id] || 0 })));
    }
  };

  const handleSelectMethod = (newMethod: CreationMethod) => {
    sfx.playClick();
    setMethod(newMethod);
    setStatRolls([]);
    const pkg = CPR_ROLE_PACKAGES[role];

    if (newMethod === 'streetrat') {
      setStats({ ...pkg.statTable[rolledStatIndex].stats });
      setSkills(CPR_SKILLS.map((s) => ({ ...s, level: pkg.streetratSkills[s.id] || 0 })));
    } else if (newMethod === 'edgerunner') {
      setStats({ ...pkg.statTable[rolledStatIndex].stats });
      setSkills(CPR_SKILLS.map((s) => ({ ...s, level: pkg.edgerunnerCareerSkills[s.id] || 0 })));
    } else {
      // Point Buy: default 6s
      setStats({ INT: 6, REF: 7, DEX: 6, TECH: 5, COOL: 6, WILL: 6, LUCK: 6, MOVE: 6, BODY: 7, EMP: 7 });
      const mandatory: Record<string, number> = {
        athletics: 2, brawling: 2, concentration: 2, conversation: 2, education: 2,
        evasion: 2, first_aid: 2, human_perception: 2, language_streetslang: 2,
        local_expert: 2, perception: 2, persuasion: 2, stealth: 2
      };
      setSkills(CPR_SKILLS.map((s) => ({ ...s, level: mandatory[s.id] || 0 })));
    }
  };

  // Roll 1d10 on Role's Stat Table
  const handleRollRoleStat = () => {
    sfx.playDiceRoll();
    if (method === 'edgerunner') {
      const rolls = STAT_KEYS.map(() => rollD10());
      setStatRolls(rolls);
      setStats(Object.fromEntries(STAT_KEYS.map((key, index) =>
        [key, rolePackage.statTable[rolls[index] - 1].stats[key]]
      )) as Record<StatKey, number>);
      return;
    }
    const die = rollD10();
    setRolledD10Value(die);
    const index = die - 1;
    setRolledStatIndex(index);
    setStats({ ...rolePackage.statTable[index].stats });
  };

  // Calculations for Point-Buy
  const statsSpent = Object.values(stats).reduce((a, b) => a + b, 0);
  const statsRemaining = TOTAL_STAT_POINTS - statsSpent;

  const skillsSpent = skills.reduce((acc, s) => acc + (s.level * s.multiplier), 0);
  const skillsRemaining = TOTAL_SKILL_POINTS - skillsSpent;

  const weaponsCost = selectedWeapons.reduce((acc, w) => acc + w.cost, 0);
  const armorCost = selectedArmor.reduce((acc, a) => acc + a.cost, 0);
  const cyberwareCost = selectedCyberware.reduce((acc, c) => acc + c.cost, 0);
  const fashionwareCost = selectedCyberware.filter(item => item.cat === 'Fashionware').reduce((sum, item) => sum + item.cost, 0);
  const totalCost = weaponsCost + armorCost + cyberwareCost - Math.min(fashionwareCost, Math.max(0, 800 - clothingCost));
  const budgetRemaining = STARTING_BUDGET - totalCost;

  // Total HL & Humanity
  let totalHL = 0;
  if (method === 'pointbuy') {
    totalHL = selectedCyberware.reduce((acc, c) => acc + c.hl, 0);
  } else {
    totalHL = rolePackage.equipment.cyberware.reduce((acc, c) => acc + c.hl, 0);
  }

  const baseHumanity = stats.EMP * 10;
  const currentHumanity = baseHumanity - totalHL;
  const currentEmp = Math.floor(currentHumanity / 10);
  const hpMax = 10 + 5 * Math.ceil((stats.BODY + stats.WILL) / 2);

  const handleStatAdjust = (key: StatKey, delta: number) => {
    sfx.playClick();
    const current = stats[key];
    const newVal = Math.max(2, Math.min(8, current + delta));
    setStats({ ...stats, [key]: newVal });
  };

  const handleSkillLevelAdjust = (skillId: string, delta: number) => {
    sfx.playClick();
    setSkills((prev) =>
      prev.map((s) => {
        if (s.id === skillId) {
          const min = BASIC_SKILL_IDS.includes(s.id) || method === 'edgerunner' ? 2 : 0;
          const newVal = Math.max(min, Math.min(6, s.level + delta));
          return { ...s, level: newVal };
        }
        return s;
      })
    );
  };
  const randomize=()=>{
    const roles=Object.keys(CPR_ROLE_PACKAGES) as RoleType[];
    // A row of STAT values belongs to its role.
    const next=locked.includes('role')||locked.includes('stats')?role:roles[Math.floor(Math.random()*roles.length)];
    const pkg=CPR_ROLE_PACKAGES[next];
    setRole(next);
    setSkills(CPR_SKILLS.map(s=>({...s,level:pkg.streetratSkills[s.id]??0})));
    if(!locked.includes('stats')){
      const row=rollD10()-1;
      setRolledStatIndex(row);setRolledD10Value(row+1);
      setStats({...pkg.statTable[row].stats});
    }
    if(!locked.includes('life'))setLifepathData(generateLifepath(emptyLifepath(),lang));
    setCurrentStep(6);
  };
  const issues=creationIssues(method, stats, skills, rolePackage.edgerunnerCareerSkills,method==='pointbuy'?budgetRemaining:0,ru);
  if(!name.trim())issues.push({step:1,text:ru?'Укажите имя персонажа':'Character name is required'});
  if(!culturalLanguage.trim())issues.push({step:1,text:ru?'Укажите культурный язык':'Choose a cultural language'});
  if(method==='pointbuy'){
    if(!Number.isInteger(clothingCost)||clothingCost<0||clothingCost>800||(clothingCost>0&&!clothingName.trim()))
      issues.push({step:4,text:ru?'Укажите название одежды и цену от 0 до 800 eb':'Clothing: name and cost 0–800 eb'});
    const has=(name:string)=>selectedCyberware.some(item=>item.nameEn===name);
    if(!has('Neural Link')&&(has('Interface Plugs')||has('Sandevistan')))issues.push({step:4,text:ru?'Сначала добавьте Neural Link':'Add Neural Link first'});
    if(!has('Cybereye')&&has('Targeting Scope'))issues.push({step:4,text:ru?'Сначала добавьте Cybereye':'Add Cybereye first'});
  }
  const validationErrors=issues.map(issue=>issue.text);
  const handleCompleteCreation = () => {
    if(issues.length){setCurrentStep(issues[0].step);return;}

    let finalWeapons: Weapon[] = [];
    let finalArmor: Character['armor'] = {
      head: { id: 'armor-h-' + Date.now(), name: 'No Armor', location: 'head' as const, spMax: 0, spCurrent: 0, penalty: 0 },
      body: { id: 'armor-b-' + Date.now(), name: 'No Armor', location: 'body' as const, spMax: 0, spCurrent: 0, penalty: 0 }
    };
    let finalCyberware: CyberwareItem[] = [];
    let startingCash = 0;

    if (method === 'pointbuy') {
      finalWeapons = selectedWeapons.map((w, idx) => ({
        id: 'weap-wiz-' + idx + '-' + Date.now(),
        name: w.name,
        category: w.category,
        damage: w.damage,
        standardRof: w.rof,
        magCapacity: w.mag,
        currentAmmo: w.mag,
        ammoType: w.ammo,
        concealable: ['Medium Pistol','Heavy Pistol','SMG','Light Melee'].includes(w.category),
        notes: lang === 'ru' ? 'Стартовое оружие' : 'Starting weapon',
        skillId: w.skillId
      }));

      const hArmor = selectedArmor.find((a) => a.loc === 'head');
      const bArmor = selectedArmor.find((a) => a.loc === 'body');
      const shield = selectedArmor.find(item => item.loc === 'shield');
      if (shield) finalArmor.shield = { id: 'shield-wiz', name: shield.nameEn, location: 'shield', spMax: shield.sp, spCurrent: shield.sp, penalty: 0 };
      if (hArmor) finalArmor.head = { id: 'h-1', name: lang === 'ru' ? hArmor.nameRu : hArmor.nameEn, location: 'head', spMax: hArmor.sp, spCurrent: hArmor.sp, penalty: hArmor.penalty };
      if (bArmor) finalArmor.body = { id: 'b-1', name: lang === 'ru' ? bArmor.nameRu : bArmor.nameEn, location: 'body', spMax: bArmor.sp, spCurrent: bArmor.sp, penalty: bArmor.penalty };

      finalCyberware = selectedCyberware.map((c, idx) => ({
        id: 'cyb-wiz-' + idx + '-' + Date.now(),
        name: lang === 'ru' ? c.nameRu : c.nameEn,
        category: c.cat,
        installLocation: c.loc,
        humanityCost: c.hl,
        description: lang === 'ru' ? c.descRu : c.descEn
      }));

      startingCash = Math.max(0, budgetRemaining);
    } else {
      // Streetrat or Edgerunner package
      finalWeapons = rolePackage.equipment.weapons.map((w, idx) => ({
        id: 'weap-pkg-' + idx + '-' + Date.now(),
        name: w.name,
        category: w.category,
        damage: w.damage,
        standardRof: w.rof,
        magCapacity: w.mag,
        currentAmmo: w.mag,
        ammoType: w.ammo,
        concealable: ['Medium Pistol','Heavy Pistol','SMG','Light Melee'].includes(w.category),
        notes: (lang === 'ru' ? 'Классовый набор ' : 'Class package ') + role,
        skillId: w.skillId
      }));

      finalArmor = {
        head: { id: 'h-pkg', name: rolePackage.equipment.armor.head.name, location: 'head', spMax: rolePackage.equipment.armor.head.sp, spCurrent: rolePackage.equipment.armor.head.sp, penalty: rolePackage.equipment.armor.head.penalty },
        body: { id: 'b-pkg', name: rolePackage.equipment.armor.body.name, location: 'body', spMax: rolePackage.equipment.armor.body.sp, spCurrent: rolePackage.equipment.armor.body.sp, penalty: rolePackage.equipment.armor.body.penalty }
      };

      finalCyberware = rolePackage.equipment.cyberware.map((c, idx) => ({
        id: 'cyb-pkg-' + idx + '-' + Date.now(),
        catalogId: c.catalogId,
        name: c.name,
        category: c.category,
        installLocation: c.loc,
        humanityCost: c.hl,
        description: c.desc
      }));

      if (rolePackage.equipment.gear.some(item => item.category === 'Shield')) finalArmor.shield = { id: 'shield-pkg', name: 'Bulletproof Shield', location: 'shield', spMax: 10, spCurrent: 10, penalty: 0 };
      startingCash = rolePackage.equipment.pocketCashEb;
    }

    const newCharacter: Character = {
      id: 'char-' + Date.now(),
      name,
      handle,
      role,
      roleRank: 4,
      notes: `${lang === 'ru' ? 'Создан методом:' : 'Created via:'} ${
        method === 'streetrat' 
          ? (lang === 'ru' ? 'Уличная шпана (Streetrats)' : 'Streetrats') 
          : method === 'edgerunner' 
          ? (lang === 'ru' ? 'Бегущий по краю (Edgerunners)' : 'Edgerunners') 
          : (lang === 'ru' ? 'Полный конструктор (Point-Buy)' : 'Point-Buy')
      }.`,
      stats: { ...stats },
      statMods: { INT: 0, REF: 0, DEX: 0, TECH: 0, COOL: 0, WILL: 0, LUCK: 0, MOVE: 0, BODY: 0, EMP: 0 },
      hpCurrent: hpMax,
      humanityCurrent: baseHumanity,
      luckCurrent: stats.LUCK,
      deathSavePenalties: 0,
      armor: finalArmor,
      skills: [...skills, { id: 'language_cultural', nameRu: `Язык: ${culturalLanguage.trim()}`, nameEn: `Language (${culturalLanguage.trim()})`, stat: 'INT', category: 'Education', multiplier: 1, isCustom: true, level: 4 }],
      legacyMartialArtsStyle: 'Karate',
      automaticCyberwareEffects: true,
      weapons: finalWeapons,
      cyberware: finalCyberware.map(initializeCyberware),
      criticalInjuries: CPR_CRITICAL_INJURIES.map((inj) => ({
        ...inj,
        id: 'inj-' + inj.location + '-' + inj.rollNumber,
        isActive: false
      })),
      cyberdeck: {
        isOwned: method !== 'pointbuy' && role === 'Netrunner',
        slotsMax: 7,
        name: method !== 'pointbuy' && role === 'Netrunner' ? 'Novatech Cyberdeck' : '',
        hardwareSlotsMax: 3,
        hardwareSlotsUsed: 0,
        programSlotsMax: 7,
        installedHardware: []
      },
      programs: method !== 'pointbuy' && role === 'Netrunner' ? rolePackage.equipment.gear.filter(item => item.category === 'Program').flatMap((item, index) => Array.from({ length: item.quantity }, (_, copy) => {
        const preset = PRESET_PROGRAMS.find(program => program.name === item.name);
        return preset ? { ...preset, id: `program-wiz-${index}-${copy}`, isInstalled: true, isActive: false } : { id: `program-wiz-${index}-${copy}`, name: item.name, category: 'Booster' as const, atkBonus: 0, defBonus: 0, rezMax: 7, rezCurrent: 7, isInstalled: true, isActive: false, effect: 'Worm: +2 Backdoor while rezzed.' };
      })) : [],
      gear: method === 'pointbuy' ? (clothingCost > 0 ? [{ id: 'clothing-wiz', name: clothingName.trim(), category: 'Clothing', quantity: 1, costEb: clothingCost, notes: 'Creation clothing allowance (800 eb). Unspent allowance forfeited.' }] : []) : rolePackage.equipment.gear.filter(item => !['Program','Shield'].includes(item.category)).map((item, index) => ({ ...item, quantity: item.category === 'Ammo' ? Math.max(0, item.quantity - finalWeapons.filter(weapon => weapon.ammoType + ' Ammo' === item.name || weapon.ammoType === item.name).reduce((sum, weapon) => sum + weapon.currentAmmo, 0)) : item.quantity, id: `gear-wiz-${index}`, costEb: 0 })),
      lifepath: {
        ...lifepathData,
        languages: lifepathData.languages.trim() || `Streetslang, ${culturalLanguage.trim()}`,
      },
      roleAbilities: {
        solo: { threatDetection: 1, initiativeReaction: 1, precisionAttack: 1, spotWeakness: 1, damageAbsorb: 0 },
        netrunner: { interfaceRank: role === 'Netrunner' ? 4 : 0 },
        tech: { makerRank: 4, fieldExpertise: 2, upgrade: 2, fabrication: 2, invention: 2 },
        medtech: { medicineRank: 4, surgery: 2, medicalTech: 1, pharmaceuticals: 1, speedhealDoses: 2, cryopumpDoses: 1 },
        generic: { rank: 4, details: '' }
      },
      cashEb: startingCash,
      bankEb: 0,
      lifestyle: 'Good Prepak (600 eb/мес)',
      housing: 'Cargo Container (1000 eb/мес)',
      rentDueEb: 1000,
      createdAt: Date.now(),
      updatedAt: Date.now()
    };

    const placed = placeStartingCyberware(newCharacter);
    const unplaced = placed.cyberware.filter(item => !item.isInstalled);
    if (unplaced.length) {
      const names = unplaced.map(item => item.name).join(', ');
      setCreationError(lang === 'ru' ? `Не удалось разместить импланты. Проверьте комплект — ${names}` : `Check the loadout. Cannot install ${names}`);
      setCurrentStep(4);
      return;
    }
    const humanity = calculateHumanityStats(placed);
    placed.humanityCurrent = Math.min(humanity.maxRecoverableHumanity, baseHumanity - humanity.totalInstallationHL);
    sfx.playCritSuccess();
    onCharacterCreated(placed,discard);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-sm animate-fade-in no-print">
      <div className="bg-zinc-900 border-2 border-red-600 w-full max-w-4xl rounded-lg shadow-2xl shadow-red-950 flex flex-col max-h-[94dvh] sm:max-h-[92vh] overflow-hidden">
        {/* Wizard Header */}
        <div className="flex items-center justify-between px-4 py-3 bg-zinc-950 border-b border-red-800">
          <div className="flex items-center gap-2 text-red-500 font-orbitron font-bold">
            <Wand2 size={20} className="animate-pulse" />
            <span className="tracking-wider uppercase text-sm sm:text-base">
              {lang === 'ru' ? 'Конструктор персонажа Cyberpunk RED (Все 3 метода правил)' : 'Cyberpunk RED Character Wizard (All 3 Official Methods)'}
            </span>
          </div>
          <button
            aria-label={ru?'Закрыть конструктор':'Close wizard'}
            onClick={() => {
              sfx.playClick();
              onClose();
            }}
            className="text-zinc-400 hover:text-white p-1 hover:bg-zinc-800 rounded transition min-w-[32px] min-h-[32px] flex items-center justify-center"
          >
            <X size={20} />
          </button>
        </div>

        {/* Wizard Stepper Tabs */}
        <div className="flex items-center border-b border-zinc-800 bg-zinc-950/70 overflow-x-auto touch-pan-x scrollbar-none text-xs font-orbitron font-semibold uppercase">
          {[
            { step: 1, title: lang === 'ru' ? '1. Метод и Роль' : '1. Method & Role' },
            { step: 2, title: method === 'pointbuy' ? (lang === 'ru' ? '2. Характеристики (62)' : '2. Stats (62 pts)') : (lang === 'ru' ? '2. Бросок характеристик' : '2. Stat Table Roll') },
            { step: 3, title: method === 'streetrat' ? (lang === 'ru' ? '3. Готовые навыки' : '3. Preset Skills') : (lang === 'ru' ? '3. Навыки (86)' : '3. Skills (86 pts)') },
            { step: 4, title: method === 'pointbuy' ? (lang === 'ru' ? '4. Закупка (2550 eb)' : '4. Shopping (2550 eb)') : (lang === 'ru' ? '4. Экипировка роли' : '4. Role Gear Package') },
            { step: 5, title: lang === 'ru' ? '5. Жизненный путь' : '5. Lifepath' },
            { step: 6, title: lang === 'ru' ? '6. Финал' : '6. Final Review' },
          ].map((tab) => (
            <button
              key={tab.step}
              aria-current={currentStep===tab.step?'step':undefined}
              onClick={() => {
                sfx.playClick();
                setCurrentStep(tab.step);
              }}
              className={`flex-initial sm:flex-1 py-2.5 px-3 whitespace-nowrap text-center transition shrink-0 min-h-[38px] flex items-center justify-center ${
                currentStep === tab.step
                  ? 'text-red-500 border-b-2 border-red-500 bg-red-950/20'
                  : currentStep > tab.step
                  ? 'text-zinc-200 hover:text-white'
                  : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              {tab.title} {issues.some(i=>i.step===tab.step)?<span className="text-amber-500 ml-1">!</span>:tab.step<currentStep?' ✓':''}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-x-4 gap-y-1 px-4 py-2 bg-zinc-950 text-xs font-mono border-b border-zinc-800">
          <span>{ru?'Остаток':'Left'} · STAT {method==='pointbuy'?statsRemaining:'✓'}</span>
          <span>{ru?'Навыки':'Skills'} {skillsRemaining}</span>
          <span>{method==='pointbuy'?budgetRemaining:rolePackage.equipment.pocketCashEb} eb</span>
          <span className={draftError?'text-amber-500':'text-zinc-400'}>{draftError?(ru?'Черновик не сохранён. Проверьте другую вкладку или начните заново.':'Draft not saved. Check other tabs or restart.'):
            draft?(ru?'Черновик восстановлен':'Draft resumed'):(ru?'Автосохранение':'Autosave')}</span>
          {onRestart&&<button className="underline" onClick={()=>{if(confirm(ru?'Удалить черновик и начать заново?':'Discard draft and start over?')){discard();onRestart();}}}>{ru?'Заново':'Restart'}</button>}
        </div>
        {/* Wizard Content Body */}
        <div ref={content} className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1">
          {issues.length>0&&<div className="flex gap-2 flex-wrap text-sm">
            {issues.map(i=><button key={i.text} className="border border-amber-600 text-amber-500 rounded p-2" onClick={()=>{setCurrentStep(i.step);content.current?.scrollTo(0,0);}}>→ {i.step} · {i.text}</button>)}
          </div>}
          {method==='streetrat'&&(currentStep===1||currentStep===6)&&<div className="bg-zinc-950 rounded p-3 text-xs flex items-center flex-wrap gap-3">
            <button className="border border-red-500 p-2 rounded font-semibold" onClick={randomize}>{ru?'Случайный Streetrat':'Random Streetrat'}</button>
            <span>{ru?'Закрепить':'Lock'}</span>
            {[['role',ru?'Роль':'Role'],['stats','STAT + '+(ru?'роль':'role')],['life',ru?'Жизненный путь':'Lifepath']].map(([key,title])=>
              <label key={key}><input type="checkbox" checked={locked.includes(key)} onChange={e=>setLocked(e.target.checked?[...locked,key]:locked.filter(k=>k!==key))}/> {title}</label>)}
          </div>}
          {/* STEP 1: Method & Role Selection */}
          {creationError && <p role="alert" className="text-red-400 p-2">{creationError}</p>}
          <label className="block text-xs text-zinc-300 mb-3">{lang === 'ru' ? 'Культурный язык (бесплатный ранг 4)' : 'Cultural language (free rank 4)'}<input aria-label="Cultural language" value={culturalLanguage} onChange={event => setCulturalLanguage(event.target.value)} className="ml-2 bg-zinc-950 border border-zinc-700 rounded p-1" /></label>
          {currentStep === 1 && (
            <div className="space-y-4 animate-fade-in">
              {/* Method Cards */}
              <div>
                <label className="text-xs text-yellow-400 uppercase font-semibold block mb-2">
                  {lang === 'ru' ? 'Выберите официальный метод генерации персонажа:' : 'Choose official character creation method:'}
                </label>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {/* Method 1: Streetrats */}
                  <div
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleSelectMethod('streetrat'); } }}
                    onClick={() => handleSelectMethod('streetrat')}
                    className={`p-3.5 rounded-lg border cursor-pointer transition flex flex-col justify-between ${
                      method === 'streetrat'
                        ? 'bg-red-950/40 border-red-500 shadow-md shadow-red-950 ring-1 ring-red-500'
                        : 'bg-zinc-950 border-zinc-800 hover:border-zinc-700'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-1.5 font-orbitron font-bold text-sm text-white mb-1">
                        <Rat size={16} className="text-red-400" />
                        <span>{lang === 'ru' ? 'Уличная шпана (Streetrats)' : 'Streetrats'}</span>
                      </div>
                      <div className="text-[11px] text-zinc-300 leading-relaxed">
                        <strong>{lang === 'ru' ? 'Быстрый старт:' : 'Fast start:'}</strong>{' '}
                        {lang === 'ru'
                          ? 'характеристики броском 1d10 по таблице роли, полностью готовый набор навыков и экипировки. Готов за 1 минуту!'
                          : 'stats rolled via 1d10 role table, preset skill package and gear. Ready in 1 minute!'}
                      </div>
                    </div>
                    <span className="text-[10px] text-yellow-400 font-bold uppercase mt-2">
                      {lang === 'ru' ? 'Рекомендуется новичкам' : 'Recommended for beginners'}
                    </span>
                  </div>

                  {/* Method 2: Edgerunners */}
                  <div
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleSelectMethod('edgerunner'); } }}
                    onClick={() => handleSelectMethod('edgerunner')}
                    className={`p-3.5 rounded-lg border cursor-pointer transition flex flex-col justify-between ${
                      method === 'edgerunner'
                        ? 'bg-red-950/40 border-red-500 shadow-md shadow-red-950 ring-1 ring-red-500'
                        : 'bg-zinc-950 border-zinc-800 hover:border-zinc-700'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-1.5 font-orbitron font-bold text-sm text-white mb-1">
                        <Zap size={16} className="text-yellow-400" />
                        <span>{lang === 'ru' ? 'Бегущий по краю (Edgerunners)' : 'Edgerunners'}</span>
                      </div>
                      <div className="text-[11px] text-zinc-300 leading-relaxed">
                        <strong>{lang === 'ru' ? 'Полу-кастомизация:' : 'Semi-customization:'}</strong>{' '}
                        {lang === 'ru'
                          ? 'таблица характеристик + карьерные навыки роли с пулом свободных очков для тонкой настройки.'
                          : 'stat table + career role skills with customizable free skill points.'}
                      </div>
                    </div>
                    <span className="text-[10px] text-yellow-400 font-bold uppercase mt-2">
                      {lang === 'ru' ? 'Идеальный баланс' : 'Ideal balance'}
                    </span>
                  </div>

                  {/* Method 3: Point-Buy */}
                  <div
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleSelectMethod('pointbuy'); } }}
                    onClick={() => handleSelectMethod('pointbuy')}
                    className={`p-3.5 rounded-lg border cursor-pointer transition flex flex-col justify-between ${
                      method === 'pointbuy'
                        ? 'bg-red-950/40 border-red-500 shadow-md shadow-red-950 ring-1 ring-red-500'
                        : 'bg-zinc-950 border-zinc-800 hover:border-zinc-700'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-1.5 font-orbitron font-bold text-sm text-white mb-1">
                        <Sliders size={16} className="text-cyan-400" />
                        <span>{lang === 'ru' ? 'Полный конструктор (Point-Buy)' : 'Complete Packages (Point-Buy)'}</span>
                      </div>
                      <div className="text-[11px] text-zinc-300 leading-relaxed">
                        <strong>{lang === 'ru' ? 'Полная свобода:' : 'Full freedom:'}</strong>{' '}
                        {lang === 'ru'
                          ? '62 очка характеристик (2-8), 86 очков навыков, свободная закупка на 2,550 eb.'
                          : '62 stat points (2-8), 86 skill points, 2,550 eb starting gear budget.'}
                      </div>
                    </div>
                    <span className="text-[10px] text-cyan-400 font-bold uppercase mt-2">
                      {lang === 'ru' ? 'Для опытных игроков' : 'For experienced players'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Names */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <div>
                  <label className="text-xs text-zinc-400 uppercase font-semibold block mb-1">
                    {lang === 'ru' ? 'Имя персонажа' : 'Character Name'}
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded px-3 py-1.5 text-zinc-100 font-bold text-sm focus:border-red-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs text-red-400 uppercase font-semibold block mb-1">
                    {lang === 'ru' ? 'Позывной (Streetname)' : 'Handle (Streetname)'}
                  </label>
                  <input
                    type="text"
                    value={handle}
                    onChange={(e) => setHandle(e.target.value)}
                    className="w-full bg-zinc-950 border border-red-900/60 rounded px-3 py-1.5 text-red-200 font-bold text-sm focus:border-red-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Role Selection */}
              <div>
                <label className="text-xs text-zinc-400 uppercase font-semibold block mb-2">
                  {lang === 'ru' ? 'Выберите Роль (Класс) персонажа' : 'Select Character Role'}
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                  {(Object.keys(CPR_ROLE_PACKAGES) as RoleType[]).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => handleSelectRole(r)}
                      className={`p-3 rounded-lg border text-left transition flex flex-col justify-between ${
                        role === r
                          ? 'bg-red-950/40 border-red-500 shadow-md shadow-red-950'
                          : 'bg-zinc-950 border-zinc-800 hover:border-zinc-700'
                      }`}
                    >
                      <div>
                        <div className="font-orbitron font-bold text-sm text-zinc-100">{roleName(r,lang)}</div>
                        <div className="text-[11px] text-zinc-400 mt-1">
                          {lang === 'ru' ? CPR_ROLE_PACKAGES[r].descRu : ROLE_DESCRIPTIONS_EN[r]}
                        </div>
                      </div>
                      <div className="text-[9px] text-yellow-400 font-semibold mt-2">
                        {lang === 'ru' ? 'Ранг 4' : 'Rank 4'}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-3 bg-zinc-950 border border-zinc-800 rounded text-xs text-zinc-300">
                <span className="font-bold text-yellow-400 block mb-1">
                  {lang === 'ru' ? 'Выбрана роль:' : 'Selected role:'} {roleName(role,lang)}
                </span>
                {lang === 'ru' ? rolePackage.descRu : ROLE_DESCRIPTIONS_EN[role]}
              </div>
            </div>
          )}

          {/* STEP 2: Stats (Table Roll or Point-Buy) */}
          {currentStep === 2 && (
            <div className="space-y-4 animate-fade-in">
              {method !== 'pointbuy' ? (
                /* Streetrat / Edgerunner: 1d10 Role Stat Table */
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 bg-zinc-950 p-3 rounded-lg border border-zinc-800">
                    <div>
                      <span className="text-xs font-semibold text-yellow-400 uppercase block">
                        {lang === 'ru' ? `Официальная таблица характеристик роли ${roleName(role,lang)} (CPR Core Book)` : `Official stat table for ${roleName(role,lang)} (CPR Core Book)`}
                      </span>
                      <span className="text-[11px] text-zinc-500">
                        {lang === 'ru' ? (method === 'edgerunner' ? 'Отдельный бросок 1d10 на каждую характеристику.' : 'Бросьте 1d10 или выберите строку вручную.') : (method === 'edgerunner' ? 'Roll 1d10 separately for every STAT.' : 'Roll 1d10 or click a row manually.')}
                      </span>
                    </div>

                    <button
                      onClick={handleRollRoleStat}
                      className="px-4 py-2 bg-red-600 hover:bg-red-500 text-white font-orbitron font-bold text-xs uppercase tracking-wider rounded flex items-center gap-2 shadow-md shadow-red-950 transition"
                    >
                      <Dices size={16} />
                      {lang === 'ru' ? 'БРОСИТЬ 1D10' : 'ROLL 1D10'}
                      {method === 'edgerunner' ? ' × 10' : rolledD10Value ? (lang === 'ru' ? ` (Выпало: ${rolledD10Value})` : ` (Rolled: ${rolledD10Value})`) : ''}
                    </button>
                  </div>

                  {method === 'edgerunner' ? (
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center" aria-live="polite">
                      {STAT_KEYS.map((key, index) => (
                        <div key={key} className="rounded border border-zinc-800 p-2">
                          <strong>{key} {stats[key]}</strong>
                          {statRolls.length > 0 && <div className="text-xs text-yellow-400">1d10 → {statRolls[index]}</div>}
                        </div>
                      ))}
                    </div>
                  ) : <div className="space-y-2">
                    {rolePackage.statTable.map((opt, idx) => (
                      <div
                        key={idx}
                        onClick={() => {
                          sfx.playClick();
                          setRolledD10Value(null);
                          setRolledStatIndex(idx);
                          setStats({ ...opt.stats });
                        }}
                        className={`p-2.5 rounded-lg border cursor-pointer text-xs transition flex flex-wrap items-center justify-between gap-2 ${
                          rolledStatIndex === idx
                            ? 'bg-red-950/40 border-red-500 ring-1 ring-red-500'
                            : 'bg-zinc-950 border-zinc-800 hover:border-zinc-700'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-[70px]">
                          <span className="font-orbitron font-bold text-yellow-400">
                            [{opt.rollRange}]
                          </span>
                          {rolledStatIndex === idx && <Check size={14} className="text-emerald-400" />}
                        </div>

                        <div className="flex flex-wrap gap-2 font-mono">
                          {STAT_KEYS.map((k) => (
                            <span key={k} className="text-zinc-300">
                              <span className="text-zinc-500 text-[10px]">{k}:</span>{' '}
                              <strong className={opt.stats[k] >= 7 ? 'text-yellow-400' : 'text-white'}>
                                {opt.stats[k]}
                              </strong>
                            </span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>}
                </div>
              ) : (
                /* Point-Buy: 62 Points Allocation */
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 bg-zinc-950 p-3 rounded-lg border border-zinc-800">
                    <div>
                      <span className="text-xs font-semibold text-zinc-400 uppercase block">
                        {lang === 'ru' ? 'Point-Buy: 62 очка характеристик (Диапазон: 2 - 8)' : 'Point-Buy: 62 Stat Points (Range: 2 - 8)'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs uppercase font-semibold text-zinc-400">
                        {lang === 'ru' ? 'Осталось:' : 'Remaining:'}
                      </span>
                      <span
                        className={`font-orbitron font-black text-xl px-2.5 py-0.5 rounded ${
                          statsRemaining === 0
                            ? 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                            : statsRemaining < 0
                            ? 'bg-red-950 text-red-400 border border-red-800'
                            : 'bg-yellow-950 text-yellow-400 border border-yellow-800'
                        }`}
                      >
                        {statsRemaining}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                    {STAT_KEYS.map((k) => (
                      <div key={k} className="bg-zinc-950 border border-zinc-800 rounded p-2.5 text-center flex flex-col justify-between">
                        <div>
                          <span className="font-orbitron font-black text-base text-red-500 block">{k}</span>
                          <span className="text-[10px] text-zinc-400 block truncate">{t[k]}</span>
                        </div>
                        <div className="font-orbitron font-black text-2xl text-white my-1.5">{stats[k]}</div>
                        <div className="flex items-center justify-center gap-2 pt-1 border-t border-zinc-900">
                          <button
                            onClick={() => handleStatAdjust(k, -1)}
                            disabled={stats[k] <= 2}
                            className="w-7 h-7 sm:w-6 sm:h-6 bg-zinc-800 hover:bg-zinc-700 disabled:opacity-30 rounded font-bold text-sm flex items-center justify-center transition"
                          >
                            -
                          </button>
                          <button
                            onClick={() => handleStatAdjust(k, 1)}
                            disabled={stats[k] >= 8 || statsRemaining <= 0}
                            className="w-7 h-7 sm:w-6 sm:h-6 bg-zinc-800 hover:bg-zinc-700 disabled:opacity-30 rounded font-bold text-sm flex items-center justify-center transition"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Derived Preview */}
              <div className="grid grid-cols-3 gap-2 text-center text-xs bg-zinc-950 p-2.5 rounded border border-zinc-800">
                <div>
                  <span className="text-zinc-500 text-[10px] uppercase block">
                    {lang === 'ru' ? 'Пункты здоровья (ПЗ)' : 'Hit Points (HP)'}
                  </span>
                  <span className="font-orbitron font-bold text-base text-red-400">{hpMax} {lang === 'ru' ? 'ПЗ' : 'HP'}</span>
                </div>
                <div>
                  <span className="text-zinc-500 text-[10px] uppercase block">
                    {lang === 'ru' ? 'Человечность / ЭМП' : 'Humanity / EMP'}
                  </span>
                  <span className="font-orbitron font-bold text-base text-cyan-400">{baseHumanity} / {stats.EMP}</span>
                </div>
                <div>
                  <span className="text-zinc-500 text-[10px] uppercase block">
                    {lang === 'ru' ? 'Спасбросок (ТЕЛО)' : 'Death Save (BODY)'}
                  </span>
                  <span className="font-orbitron font-bold text-base text-yellow-400">{stats.BODY}</span>
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: Skills (Streetrat Fixed, Edgerunner Career + Free, or Point-Buy) */}
          {currentStep === 3 && (
            <div className="space-y-4 animate-fade-in">
              <div className="flex flex-wrap items-center justify-between gap-2 bg-zinc-950 p-3 rounded-lg border border-zinc-800">
                <div>
                  <span className="text-xs font-semibold text-zinc-400 uppercase block">
                    {method === 'streetrat'
                      ? (lang === 'ru' ? `Готовый пакет навыков роли ${roleName(role,lang)} (86 очков распределено)` : `Preset skill package for ${role} (86 pts allocated)`)
                      : method === 'edgerunner'
                      ? (lang === 'ru' ? `Карьерные навыки роли ${roleName(role,lang)} + распределение свободных очков` : `Career skills for ${role} + customizable points`)
                      : (lang === 'ru' ? 'Полное распределение 86 очков навыков' : 'Full allocation of 86 skill points')}
                  </span>
                  <span className="text-[11px] text-zinc-500">
                    {lang === 'ru' ? 'Максимальный ранг: 6. Навыки (x2) стоят 2 очка.' : 'Max starting rank: 6. Skills (x2) cost 2 points per rank.'}
                  </span>
                </div>

                {method !== 'streetrat' && (
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs uppercase font-semibold text-zinc-400">
                      {lang === 'ru' ? 'Осталось очков:' : 'Points Remaining:'}
                    </span>
                    <span
                      className={`font-orbitron font-black text-xl px-2.5 py-0.5 rounded ${
                        skillsRemaining === 0
                          ? 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                          : skillsRemaining < 0
                          ? 'bg-red-950 text-red-400 border border-red-800'
                          : 'bg-yellow-950 text-yellow-400 border border-yellow-800'
                      }`}
                    >
                      {skillsRemaining}
                    </span>
                  </div>
                )}
              </div>

              {/* Skills Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 max-h-[380px] overflow-y-auto pr-1">
                {skills.filter(skill => method === 'pointbuy' || skill.id in rolePackage.edgerunnerCareerSkills).map((s) => {
                  const statVal = stats[s.stat];
                  const totalBase = statVal + s.level;

                  return (
                    <div
                      key={s.id}
                      className="bg-zinc-950 border border-zinc-800 rounded p-2 flex items-center justify-between text-xs"
                    >
                      <div className="min-w-0 flex-1 mr-2">
                        <div className="flex items-center gap-1">
                          <span className="font-semibold text-zinc-200 truncate">
                            {lang === 'ru' ? s.nameRu : s.nameEn}
                          </span>
                          {s.multiplier === 2 && (
                            <span 
                              className="text-[9px] bg-red-950 text-red-400 border border-red-800 px-1 rounded font-bold cursor-help"
                              title={lang === 'ru' ? 'Сложный навык: стоит 2 очка за каждый ранг при генерации' : 'Difficult skill: costs 2 points per rank during creation'}
                            >
                              x2 ({lang === 'ru' ? '2 очка' : '2 pts'})
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] text-zinc-500 font-mono">
                          {s.stat} ({statVal}) • {lang === 'ru' ? 'Итог:' : 'Total:'} {totalBase}
                        </span>
                      </div>

                      {method === 'streetrat' ? (
                        <span className="font-orbitron font-bold text-xs text-yellow-400 bg-zinc-900 px-2 py-0.5 rounded">
                          {lang === 'ru' ? 'Ур.' : 'Lvl'} {s.level}
                        </span>
                      ) : (
                        <div className="flex items-center gap-1.5 bg-zinc-900 px-1.5 py-1 rounded border border-zinc-800">
                          <button
                            onClick={() => handleSkillLevelAdjust(s.id, -1)}
                            disabled={s.level <= (BASIC_SKILL_IDS.includes(s.id) || method === 'edgerunner' ? 2 : 0)}
                            className="w-7 h-7 sm:w-6 sm:h-6 text-center font-bold text-sm text-zinc-300 hover:text-white bg-zinc-800 hover:bg-zinc-700 disabled:opacity-20 rounded flex items-center justify-center transition"
                          >
                            -
                          </button>
                          <span className="font-orbitron font-bold text-xs text-white min-w-[20px] text-center">
                            {s.level}
                          </span>
                          <button
                            onClick={() => handleSkillLevelAdjust(s.id, 1)}
                            disabled={s.level >= 6 || skillsRemaining < s.multiplier}
                            className="w-7 h-7 sm:w-6 sm:h-6 text-center font-bold text-sm text-zinc-300 hover:text-white bg-zinc-800 hover:bg-zinc-700 disabled:opacity-20 rounded flex items-center justify-center transition"
                          >
                            +
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 4: Equipment & Cyberware */}
          {currentStep === 4 && (
            <div className="space-y-4 animate-fade-in">
              {method !== 'pointbuy' ? (
                /* Streetrat & Edgerunner: Preset Role Equipment Package */
                <div className="space-y-3">
                  <div className="bg-zinc-950 p-3 rounded-lg border border-zinc-800">
                    <span className="text-xs font-semibold text-yellow-400 uppercase block">
                      {lang === 'ru' ? `Классовый стартовый набор экипировки роли ${roleName(role,lang)} (CPR Core Book)` : `Class starting gear package for ${roleName(role,lang)} (CPR Core Book)`}
                    </span>
                    <span className="text-[11px] text-zinc-400">
                      {lang === 'ru'
                        ? `Включает оружие, броню, импланты и карманные деньги (${rolePackage.equipment.pocketCashEb} eb).`
                        : `Includes weapons, armor, cyberware and pocket cash (${rolePackage.equipment.pocketCashEb} eb).`}
                    </span>
                  </div>

                  {/* Weapons Package */}
                  <div className="bg-zinc-950 border border-zinc-800 rounded p-3 space-y-2">
                    <span className="text-xs font-orbitron font-bold text-red-400 uppercase block">
                      {lang === 'ru' ? 'Оружие:' : 'Weapons:'}
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      {rolePackage.equipment.weapons.map((w, i) => (
                        <div key={i} className="p-2 bg-zinc-900 rounded border border-zinc-800">
                          <div className="font-bold text-white">{w.name}</div>
                          <div className="text-[10px] text-zinc-400">{w.damage} • ROF {w.rof} • {lang === 'ru' ? 'Магазин:' : 'Mag:'} {w.mag}</div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Armor Package */}
                  <div className="bg-zinc-950 border border-zinc-800 rounded p-3 space-y-2">
                    <span className="text-xs font-orbitron font-bold text-yellow-400 uppercase block">
                      {lang === 'ru' ? 'Броня:' : 'Armor:'}
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      <div className="p-2 bg-zinc-900 rounded border border-zinc-800">
                        <div className="font-bold text-white">{rolePackage.equipment.armor.head.name}</div>
                        <div className="text-[10px] text-zinc-400">{lang === 'ru' ? 'Голова' : 'Head'} • SP {rolePackage.equipment.armor.head.sp}</div>
                      </div>
                      <div className="p-2 bg-zinc-900 rounded border border-zinc-800">
                        <div className="font-bold text-white">{rolePackage.equipment.armor.body.name}</div>
                        <div className="text-[10px] text-zinc-400">{lang === 'ru' ? 'Тело' : 'Body'} • SP {rolePackage.equipment.armor.body.sp}</div>
                      </div>
                    </div>
                  </div>

                  {/* Cyberware Package */}
                  <div className="bg-zinc-950 border border-zinc-800 rounded p-3 space-y-2">
                    <span className="text-xs font-orbitron font-bold text-cyan-400 uppercase block">
                      {lang === 'ru' ? 'Киберимпланты' : 'Cyberware'} (-{totalHL} HL):
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      {rolePackage.equipment.cyberware.map((c, i) => (
                        <div key={i} className="p-2 bg-zinc-900 rounded border border-zinc-800">
                          <div className="font-bold text-white">{c.name}</div>
                          <div className="text-[10px] text-zinc-400">{c.desc} • {c.hl} HL</div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                /* Point-Buy Shop */
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 bg-zinc-950 p-3 rounded-lg border border-zinc-800">
                    <div>
                      <span className="text-xs font-semibold text-zinc-400 uppercase block">
                        {lang === 'ru' ? 'Стартовый бюджет: 2,550 eb' : 'Starting budget: 2,550 eb'}
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <span className="text-[10px] text-zinc-400 block uppercase">
                          {lang === 'ru' ? 'Потеря Человечности:' : 'Humanity Loss:'}
                        </span>
                        <span className="font-orbitron font-bold text-sm text-red-400">-{totalHL} HL</span>
                      </div>
                      <div className="text-right">
                        <span className="text-[10px] text-zinc-400 block uppercase">
                          {lang === 'ru' ? 'Остаток бюджета:' : 'Remaining Budget:'}
                        </span>
                        <span className={`font-orbitron font-black text-xl ${budgetRemaining >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                          {budgetRemaining} eb
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="bg-zinc-950 p-3 rounded border border-zinc-800 space-y-2 text-xs">
                    <p>{lang === 'ru' ? 'Дополнительно 800 eb только на одежду / Fashionware. Введите комплект одежды и его стоимость. Неиспользованный остаток сгорает. Fashionware можно выбрать ниже; его стоимость сначала списывается из этого лимита.' : 'Extra 800 eb for clothing / Fashionware only. Enter a clothing set and its cost. Unspent allowance is lost. Fashionware below uses this allowance first.'}</p>
                    <label>{lang === 'ru' ? 'Комплект одежды' : 'Clothing set'} <input aria-label="Clothing set" value={clothingName} onChange={event => setClothingName(event.target.value)} className="bg-zinc-900 border border-zinc-700" /></label>
                    <label className="ml-2">eb <input aria-label="Clothing cost" type="number" min="0" max="800" value={clothingCost} onChange={event => setClothingCost(Number(event.target.value))} className="w-20 bg-zinc-900 border border-zinc-700" /></label>
                  </div>

                  {/* Weapons */}
                  <div>
                    <span className="text-xs font-orbitron font-bold text-red-400 uppercase block mb-1">
                      1. {lang === 'ru' ? 'Оружие' : 'Weapons'}
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                      {SHOP_WEAPONS.map((w) => {
                        const isSelected = selectedWeapons.some((sw) => sw.name === w.name);
                        return (
                          <div
                            key={w.name}
                            onClick={() => {
                              sfx.playClick();
                              setSelectedWeapons(isSelected ? selectedWeapons.filter((sw) => sw.name !== w.name) : [...selectedWeapons, w]);
                            }}
                            className={`p-2.5 rounded border cursor-pointer text-xs transition flex justify-between items-center ${
                              isSelected ? 'bg-red-950/40 border-red-500 text-white' : 'bg-zinc-950 border-zinc-800 text-zinc-300'
                            }`}
                          >
                            <div>
                              <div className="font-bold">{w.name}</div>
                              <div className="text-[10px] text-zinc-400">{w.damage} • ROF {w.rof}</div>
                            </div>
                            <span className="font-mono font-bold text-emerald-400">{w.cost} eb</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Armor */}
                  <div>
                    <span className="text-xs font-orbitron font-bold text-yellow-400 uppercase block mb-1">
                      2. {lang === 'ru' ? 'Броня' : 'Armor'}
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                      {SHOP_ARMOR.map((a) => {
                        const isSelected = selectedArmor.some((sa) => sa.nameRu === a.nameRu);
                        return (
                          <div
                            key={a.nameRu}
                            onClick={() => {
                              sfx.playClick();
                              setSelectedArmor(isSelected ? selectedArmor.filter((sa) => sa.nameRu !== a.nameRu) : [...selectedArmor.filter(sa => sa.loc !== a.loc), a]);
                            }}
                            className={`p-2.5 rounded border cursor-pointer text-xs transition flex justify-between items-center ${
                              isSelected ? 'bg-yellow-950/40 border-yellow-500 text-white' : 'bg-zinc-950 border-zinc-800 text-zinc-300'
                            }`}
                          >
                            <div>
                              <div className="font-bold">{lang === 'ru' ? a.nameRu : a.nameEn}</div>
                              <div className="text-[10px] text-zinc-400">SP {a.sp}</div>
                            </div>
                            <span className="font-mono font-bold text-emerald-400">{a.cost} eb</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Cyberware */}
                  <div>
                    <span className="text-xs font-orbitron font-bold text-cyan-400 uppercase block mb-1">
                      3. {lang === 'ru' ? 'Киберимпланты' : 'Cyberware'}
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {SHOP_CYBERWARE.map((c) => {
                        const isSelected = selectedCyberware.some((sc) => sc.nameRu === c.nameRu);
                        return (
                          <div
                            key={c.nameRu}
                            onClick={() => {
                              sfx.playClick();
                              setSelectedCyberware(isSelected ? selectedCyberware.filter((sc) => sc.nameRu !== c.nameRu) : [...selectedCyberware, c]);
                            }}
                            className={`p-2.5 rounded border cursor-pointer text-xs transition flex justify-between items-center ${
                              isSelected ? 'bg-cyan-950/40 border-cyan-500 text-white' : 'bg-zinc-950 border-zinc-800 text-zinc-300'
                            }`}
                          >
                            <div>
                              <div className="font-bold">{lang === 'ru' ? c.nameRu : c.nameEn}</div>
                              <div className="text-[10px] text-zinc-400">{lang === 'ru' ? c.descRu : c.descEn} • {c.hl} HL</div>
                            </div>
                            <span className="font-mono font-bold text-emerald-400">{c.cost} eb</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* STEP 5: Lifepath */}
          {currentStep === 5 && <LifepathEditor value={lifepathData} onChange={setLifepathData} lang={lang} idPrefix="wizard-lifepath" />}

          {/* STEP 6: Review & Finalize */}
          {currentStep === 6 && (
            <div className="space-y-4 animate-fade-in">
              <div className="text-sm space-y-2 border border-zinc-700 rounded p-3">
                <b>{STAT_KEYS.map(k=>k+' '+stats[k]).join(' · ')}</b>
                <p>{ru?'Сильные навыки':'Top skills'} · {[...skills].sort((a,b)=>b.level+stats[b.stat]-a.level-stats[a.stat]).slice(0,5).map(s=>(ru?s.nameRu:s.nameEn)+' '+(s.level+stats[s.stat])).join(' · ')}</p>
                <p>{[lifepathData.culturalOrigin,lifepathData.personality,lifepathData.lifeGoals].filter(Boolean).join(' · ')}</p>
              </div>
              <div className="bg-zinc-950 border border-zinc-800 rounded-lg p-4 space-y-3">
                <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
                  <div>
                    <h3 className="font-orbitron font-black text-lg text-white">
                      {name} <span className="text-red-500 font-bold">«{handle}»</span>
                    </h3>
                    <span className="text-xs text-yellow-400 font-bold uppercase">
                      {roleName(role,lang)} ({lang === 'ru' ? 'Ранг 4' : 'Rank 4'}) • {lang === 'ru' ? 'Метод:' : 'Method:'} {method === 'streetrat' ? (lang === 'ru' ? 'Уличная шпана (Streetrats)' : 'Streetrats') : method === 'edgerunner' ? (lang === 'ru' ? 'Бегущий по краю (Edgerunners)' : 'Edgerunners') : (lang === 'ru' ? 'Полный конструктор (Point-Buy)' : 'Point-Buy')}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="font-orbitron font-black text-xl text-emerald-400">
                      {method === 'pointbuy' ? Math.max(0, budgetRemaining) : rolePackage.equipment.pocketCashEb} eb
                    </span>
                    <span className="text-[10px] text-zinc-500 block">
                      {lang === 'ru' ? 'Наличные' : 'Cash'}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  <div className="bg-zinc-900 p-2 rounded">
                    <span className="text-zinc-500 block">{lang === 'ru' ? 'Пункты здоровья (ПЗ)' : 'Hit Points (HP)'}</span>
                    <span className="font-orbitron font-bold text-red-400">{hpMax} {lang === 'ru' ? 'ПЗ' : 'HP'}</span>
                  </div>
                  <div className="bg-zinc-900 p-2 rounded">
                    <span className="text-zinc-500 block">{lang === 'ru' ? 'Человечность / ЭМП' : 'Humanity / EMP'}</span>
                    <span className="font-orbitron font-bold text-cyan-400">{currentHumanity} / {currentEmp}</span>
                  </div>
                  <div className="bg-zinc-900 p-2 rounded">
                    <span className="text-zinc-500 block">{lang === 'ru' ? 'Оружие' : 'Weapons'}</span>
                    <span className="font-orbitron font-bold text-zinc-200">
                      {method === 'pointbuy' ? selectedWeapons.length : rolePackage.equipment.weapons.length} {lang === 'ru' ? 'шт.' : 'items'}
                    </span>
                  </div>
                  <div className="bg-zinc-900 p-2 rounded">
                    <span className="text-zinc-500 block">{lang === 'ru' ? 'Импланты' : 'Cyberware'}</span>
                    <span className="font-orbitron font-bold text-cyan-300">
                      {method === 'pointbuy' ? selectedCyberware.length : rolePackage.equipment.cyberware.length} {lang === 'ru' ? 'шт.' : 'items'}
                    </span>
                  </div>
                </div>

                <div className="text-xs text-zinc-400 italic">
                  {lang === 'ru'
                    ? 'Перед созданием проверяются очки характеристик, навыков, обязательные минимумы и бюджет. Условия установки и особые правила предметов сверяйте с книгой.'
                    : 'Creation checks STAT points, skill points, required minima and budget. Check installation requirements and item exceptions against the rulebook.'}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Wizard Footer Controls */}
        <div className="px-4 py-3 bg-zinc-950 border-t border-zinc-850 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              sfx.playClick();
              setCurrentStep(Math.max(1, currentStep - 1));
            }}
            disabled={currentStep === 1}
            className="px-4 py-2 min-h-[40px] bg-zinc-800 hover:bg-zinc-700 disabled:opacity-30 text-zinc-200 text-xs font-semibold rounded flex items-center gap-1 transition"
          >
            <ChevronLeft size={16} />
            {lang === 'ru' ? 'Назад' : 'Back'}
          </button>

          {currentStep < 6 ? (
            <button
              type="button"
              onClick={() => {
                sfx.playClick();
                setCurrentStep(Math.min(6, currentStep + 1));
              }}
              className="px-5 py-2 min-h-[40px] bg-red-600 hover:bg-red-500 text-white font-orbitron font-bold text-xs uppercase tracking-wider rounded flex items-center gap-1.5 transition shadow-md shadow-red-950"
            >
              {lang === 'ru' ? 'Далее' : 'Next'}
              <ChevronRight size={16} />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleCompleteCreation}
              disabled={validationErrors.length > 0}
              title={validationErrors.join(" · ")}
              className="px-5 py-2 min-h-[40px] bg-emerald-600 hover:bg-emerald-500 text-white font-orbitron font-black text-xs uppercase tracking-wider rounded flex items-center gap-1.5 transition shadow-lg shadow-emerald-950"
            >
              <Check size={16} />
              {lang === 'ru' ? 'СОЗДАТЬ ПЕРСОНАЖА' : 'CREATE CHARACTER'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
