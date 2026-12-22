import React, { useState } from 'react';
import { Modal } from './Modal';
import { Character, Weapon, WeaponCategory, MartialArtsStyle, RollResult } from '../types/character';
import { Language, translations } from '../locales/i18n';
import { CPR_RANGE_DISTANCES, CPR_RANGE_DV_TABLE } from '../data/initialData';
import { 
  getUnarmedDamage, 
  CPR_BODY_DAMAGE_SCALE, 
  CPR_MELEE_WEAPON_TIERS, 
  CPR_BRAWLING_MANEUVERS, 
  CPR_MARTIAL_ARTS_STYLES,
  CPR_UNIVERSAL_MARTIAL_ARTS_MOVES,
  MartialArtsMove
} from '../data/meleeRules';
import { sfx } from '../utils/audio';
import { effectiveStat, martialArtsLevel, selectedWeaponProfile, skillBase, soloPrecisionBonus, updateWeaponAmmo, weaponPenetration } from '../utils/rules';
import { cyberwareDefinition, functionalCyberware } from '../utils/cyberware';
import { useCatalogNotice } from './CatalogNotice';
import { setWeaponEquipped, isGrenadeWeapon, isSameGrenadeType, mergeGrenadeStack } from '../utils/backpack';
import { 
  Crosshair, 
  Plus, 
  Trash2, 
  Flame, 
  RotateCcw, 
  Table, 
  ShieldAlert,
  ChevronDown,
  ChevronUp,
  ShoppingCart,
  Swords,
  Hand,
  ShieldCheck,
  Zap,
  Info,
  BookOpen,
  CheckCircle2,
  AlertTriangle,
  X
} from 'lucide-react';

interface WeaponsSectionProps {
  character: Character;
  onUpdateCharacter: (char: Character) => void;
  onRollWeaponAttack: (weapon: Weapon, targetDv?: number, rangeStr?: string, autofire?: boolean) => void;
  onRollWeaponDamage: (weapon: Weapon) => void;
  onRollCustomCheck?: (title: string, baseVal: number, targetDv?: number, modifiers?: { name: string; val: number }[], isAttack?:boolean) => RollResult;
  onRollCustomDamage?: (title: string, formula: string) => void;
  onOpenShop?: (category?: 'all' | 'weapons' | 'armor' | 'cyberware' | 'gear' | 'vehicles') => void;
  lang: Language;
}

type CombatSubTab = 'all' | 'ranged' | 'melee' | 'brawling' | 'martial_arts' | 'rules';

const WEAPON_PRESETS: Partial<Weapon>[] = [
  { name: 'Medium Pistol (Militech Arms)', category: 'Medium Pistol', damage: '2d6', standardRof: 2, magCapacity: 12, ammoType: 'Medium Pistol', concealable: true, skillId: 'handgun' },
  { name: 'Heavy Pistol (Sternmeyer P-35)', category: 'Heavy Pistol', damage: '3d6', standardRof: 2, magCapacity: 8, ammoType: 'Heavy Pistol', concealable: true, skillId: 'handgun' },
  { name: 'Very Heavy Pistol (Malorian Arms)', category: 'Very Heavy Pistol', damage: '4d6', standardRof: 1, magCapacity: 8, ammoType: 'Very Heavy Pistol', concealable: false, skillId: 'handgun' },
  { name: 'SMG (Federated Arms Tech-9)', category: 'SMG', damage: '2d6', standardRof: 1, magCapacity: 30, ammoType: 'Medium Pistol', concealable: true, skillId: 'handgun' },
  { name: 'Heavy SMG (Chadron Arasaka)', category: 'Heavy SMG', damage: '3d6', standardRof: 1, magCapacity: 40, ammoType: 'Heavy Pistol', concealable: false, skillId: 'handgun' },
  { name: 'Shotgun (Rostovic DB-2)', category: 'Shotgun', damage: '5d6', standardRof: 1, magCapacity: 4, ammoType: 'Shotgun Shells / Slugs', concealable: false, skillId: 'shoulder_arms' },
  { name: 'Assault Rifle (Militech Ronin)', category: 'Assault Rifle', damage: '5d6', standardRof: 1, magCapacity: 25, ammoType: 'Rifle Ammo', concealable: false, skillId: 'shoulder_arms' },
  { name: 'Sniper Rifle (Nomad Nomad-X)', category: 'Sniper Rifle', damage: '5d6', standardRof: 1, magCapacity: 4, ammoType: 'Rifle Ammo', concealable: false, skillId: 'shoulder_arms' },
  // Official Melee Tiers
  { name: 'Light Melee (Combat Knife / Brass Knuckles)', category: 'Light Melee', damage: '1d6', standardRof: 2, magCapacity: 0, ammoType: 'None', concealable: true, skillId: 'melee_weapon' },
  { name: 'Medium Melee (Baseball Bat / Machete)', category: 'Medium Melee', damage: '2d6', standardRof: 2, magCapacity: 0, ammoType: 'None', concealable: false, skillId: 'melee_weapon' },
  { name: 'Heavy Melee (Lead Pipe / Crowbar)', category: 'Heavy Melee', damage: '3d6', standardRof: 2, magCapacity: 0, ammoType: 'None', concealable: false, skillId: 'melee_weapon' },
  { name: 'Very Heavy Melee (Katana / Monokatana)', category: 'Very Heavy Melee', damage: '4d6', standardRof: 1, magCapacity: 0, ammoType: 'None', concealable: false, skillId: 'melee_weapon' }
];

export const WeaponsSection: React.FC<WeaponsSectionProps> = ({
  character,
  onUpdateCharacter,
  onRollWeaponAttack,
  onRollWeaponDamage,
  onRollCustomCheck,
  onRollCustomDamage,
  onOpenShop,
  lang
}) => {
  const t = translations[lang];
  const [combatSubTab, setCombatSubTab] = useState<CombatSubTab>('all');
  const [showAddModal, setShowAddModal] = useState(false);
  const catalog = useCatalogNotice(lang);
  const equippedWeapons = character.weapons.filter(weapon => weapon.isEquipped !== false);
  const [showRangeMatrix, setShowRangeMatrix] = useState(false);
  const [isGrapplingTarget, setIsGrapplingTarget] = useState(false);
  const [combatAlert, setCombatAlert] = useState('');

  // New weapon state
  const [newWeapon, setNewWeapon] = useState<Partial<Weapon>>({
    name: 'Heavy Pistol',
    category: 'Heavy Pistol',
    damage: '3d6',
    standardRof: 2,
    magCapacity: 8,
    currentAmmo: 8,
    ammoType: 'Heavy Pistol Ammo',
    concealable: true,
    notes: lang === 'ru' ? 'Стандартный пистолет' : 'Standard pistol',
    skillId: 'handgun'
  });

  const body = effectiveStat(character, 'BODY');
  const unarmedDamage = getUnarmedDamage(body, functionalCyberware(character).some(item => /cyberarm|киберрука/i.test(item.name)));
  const brawlingLvl = character.skills.find(skill => skill.id === 'brawling')?.level || 0;
  const brawlingBase = skillBase(character, 'brawling');
  const maLvl = martialArtsLevel(character);
  const maBase = skillBase(character, 'martial_arts');
  const currentMaStyle: MartialArtsStyle = character.martialArtsStyle || 'Karate';
  const styleData = CPR_MARTIAL_ARTS_STYLES[currentMaStyle] || CPR_MARTIAL_ARTS_STYLES.Karate;

  // Counts
  const rangedWeapons = equippedWeapons.filter((w) => w.magCapacity > 0 && !w.category.includes('Melee'));
  const meleeWeapons = equippedWeapons.filter((w) => w.magCapacity === 0 || w.category.includes('Melee'));

  const handleFireSingle = (weaponId: string) => {
    sfx.playGunshot();
    const updated = character.weapons.map((w) => {
      if (w.id === weaponId) return updateWeaponAmmo(w, -1);
      return w;
    });
    onUpdateCharacter({ ...character, weapons: updated });
  };

  const handleFireAutofire = (weaponId: string) => {
    sfx.playGunshot();
    const updated = character.weapons.map((w) => {
      if (w.id === weaponId) return updateWeaponAmmo(w, -10);
      return w;
    });
    onUpdateCharacter({ ...character, weapons: updated });
  };

  const handleReload = (weaponId: string) => {
    sfx.playReload();
    const updated = character.weapons.map((w) => {
      if (w.id === weaponId) {
        return updateWeaponAmmo(w, 'reload');
      }
      return w;
    });
    onUpdateCharacter({ ...character, weapons: updated });
  };

  const handleDeleteWeapon = (weaponId: string) => {
    const sourceId = character.weapons.find(item => item.id === weaponId)?.sourceCyberwareId;
    if (sourceId && character.cyberware.some(item => item.id === sourceId && cyberwareDefinition(item).weapon)) return;
    sfx.playClick();
    const updated = character.weapons.filter((w) => w.id !== weaponId);
    onUpdateCharacter({ ...character, weapons: updated });
  };

  const handleAddWeapon = () => {
    sfx.playClick();
    const isMelee = (newWeapon.category || '').includes('Melee');
    const weapon: Weapon = {
      id: 'weap-' + crypto.randomUUID(),
      name: newWeapon.name || (lang === 'ru' ? 'Оружие' : 'Weapon'),
      category: (newWeapon.category as WeaponCategory) || 'Heavy Pistol',
      damage: newWeapon.damage || (isMelee ? '2d6' : '3d6'),
      standardRof: newWeapon.standardRof || (newWeapon.category === 'Very Heavy Melee' ? 1 : 2),
      magCapacity: isMelee ? 0 : (newWeapon.magCapacity || 8),
      currentAmmo: isMelee ? 0 : (newWeapon.currentAmmo ?? newWeapon.magCapacity ?? 8),
      ammoType: isMelee ? 'None' : (newWeapon.ammoType || 'Standard'),
      concealable: newWeapon.concealable ?? false,
      notes: newWeapon.notes || '',
      skillId: newWeapon.skillId || (isMelee ? 'melee_weapon' : 'handgun')
    };

    const isGrenade = isGrenadeWeapon(weapon);
    // One manually added grenade is one item, regardless of the firearm form's
    // default magazine value. Additional quantities are purchased explicitly.
    if (isGrenade) {
      weapon.magCapacity = 1;
      weapon.currentAmmo = 1;
      weapon.ammoType = 'Grenade';
      weapon.consumable = true;
    }
    const existing = isGrenade && character.weapons.find(
      w => w.isEquipped !== false && !w.sourceCyberwareId && isSameGrenadeType(w, weapon)
    );
    if (existing) {
      onUpdateCharacter({
        ...character,
        weapons: character.weapons.map(w => w.id === existing.id ? { ...w, ...mergeGrenadeStack(existing, 1, 1) } : w)
      });
      catalog.added(weapon.name);
      return;
    }

    onUpdateCharacter({
      ...character,
      weapons: [...character.weapons, weapon]
    });
    catalog.added(weapon.name);
  };

  const handleApplyPreset = (preset: Partial<Weapon>) => {
    setNewWeapon({
      ...newWeapon,
      ...preset,
      currentAmmo: preset.magCapacity || 0
    });
  };

  const handleSelectMaStyle = (style: MartialArtsStyle) => {
    sfx.playClick();
    onUpdateCharacter({
      ...character,
      legacyMartialArtsStyle: character.legacyMartialArtsStyle || character.martialArtsStyle || 'Karate',
      martialArtsStyle: style
    });
  };

  const handleRollBrawlingStrikeAttack = () => {
    onRollCustomCheck?.(
      lang === 'ru' ? 'Рукопашная атака: Удар (Драка) [Полная броня]' : 'Melee Attack: Brawling Strike [Full SP]',
      brawlingBase + soloPrecisionBonus(character), undefined, undefined, true
    );
  };

  const handleRollBrawlingStrikeDamage = () => {
    onRollCustomDamage?.(
      lang === 'ru' ? `Урон безоружного удара (ТЕЛО ${body}) [Полная броня]` : `Unarmed Strike Damage (BODY ${body}) [Full SP]`,
      unarmedDamage
    );
  };

  const handleRollGrab = () => {
    onRollCustomCheck?.(
      lang === 'ru' ? 'Захват [ЛВК + Драка против Драки]' : 'Grapple Check (Grab) [DEX + Brawling vs Brawling]',
      brawlingBase + soloPrecisionBonus(character), undefined, undefined, true
    );
  };

  const handleRollChoke = () => {
    sfx.playCritSuccess();
    const title = lang === 'ru' 
      ? `Удушение: −${character.stats.BODY} урона прямо в ПЗ [без учёта ОС]` 
      : `Choke: -${character.stats.BODY} damage directly to HP [IGNORES ALL SP!]`;
    onRollCustomDamage?.(title, String(body));
  };

  const handleRollThrow = () => {
    // Core p.177-179: a thrown grappled target takes damage equal to the
    // attacker's BODY directly to HP, ignoring armor and SP ablation.
    onRollCustomDamage?.(lang === 'ru' ? `Бросок: ТЕЛО (${body}) напрямую по ПЗ, цель сбита с ног` : `Throw: BODY (${body}) directly to HP, target Prone`, String(body));
    setIsGrapplingTarget(false);
  };

  const handleRollMartialArtsStrike = () => {
    if (maLvl < 1) return;
    onRollCustomCheck?.(
      lang === 'ru' ? `Атака Боевых Искусств: ${styleData.nameRu} [Игнор 50% ОС]` : `Martial Arts Strike: ${styleData.nameEn} [Half SP]`,
      maBase + soloPrecisionBonus(character), undefined, undefined, true
    );
  };

  const handleRollMartialArtsDamage = () => {
    if (maLvl < 1) return;
    onRollCustomDamage?.(
      lang === 'ru' ? `Урон удара ${styleData.nameRu} (ТЕЛО ${character.stats.BODY}) [Игнор 50% ОС]` : `Martial Arts Damage (${styleData.nameEn}) [Half SP]`,
      unarmedDamage
    );
  };

  const handleExecuteMaSpecialMove = (move: MartialArtsMove) => {
    if (maLvl < 1) return;
    sfx.playCritSuccess();

    if (move.id === 'kip_up') {
      onRollCustomCheck?.(
        lang === 'ru' ? 'Общий приём: Восстановление [СЛ13]' : 'Universal Move: Kip Up [DV 13]',
        maBase,
        13
      );
      return;
    }

    if (maLvl < 1) return;
    if (['karate_bone_break', 'taekwondo_pressure_point'].includes(move.id) && effectiveStat(character, 'WILL') < 8) { setCombatAlert(lang === 'ru' ? 'Требуется ВОЛЯ 8.' : 'Requires WILL 8.'); return; }
    if (move.id === 'judo_counter_throw') {
      const check = onRollCustomCheck?.(`${styleData.nameEn}: ${move.nameEn}`, maBase, 15);
      if (check?.isSuccess) onRollCustomDamage?.('Counter Throw · BODY directly to HP · Prone', String(body));
      return;
    }
    if (['karate_bone_break', 'taekwondo_pressure_point', 'taekwondo_flying_kick'].includes(move.id)) {
      onRollCustomCheck?.(`${styleData.nameEn}: ${move.nameEn} · vs Evasion`, maBase + soloPrecisionBonus(character), undefined, undefined, true);
      return;
    }

    if (move.id === 'boxing_knockout') {
      onRollCustomCheck?.(
        lang === 'ru' ? 'Бокс: Нокаутирующий удар (-5 штраф в голову, Травма Челюсти)' : 'Boxing: Knockout Punch (-5 aimed head penalty)',
        maBase + soloPrecisionBonus(character),
        undefined,
        [{ name: 'Aimed Penalty', val: -5 }], true
      );
      return;
    }

    if (move.id === 'borg_fist') {
      const dmg = character.humanityCurrent < 0 ? '6d6' : '5d6';
      onRollCustomDamage?.(
        lang === 'ru' ? `Панцерфауст: Кулак борга (${dmg} урона)` : `Panzerfaust: Borg Fist (${dmg} damage)`,
        dmg
      );
      return;
    }

    if (move.id === 'militech_knife_training') {
      onRollCustomDamage?.(
        lang === 'ru' ? 'Боевая подготовка Militech: Обучение боевому ножу (4к6)' : 'Militech: Enhanced Combat Knife (4d6)',
        '4d6'
      );
      return;
    }

    if (move.id === 'wrestling_choke') {
      onRollCustomDamage?.(
        lang === 'ru' ? `Реслинг: Удушающий захват (−${body} ПЗ напрямую, без учёта ОС)` : `Wrestling: Instant Choke (-${body} direct HP [Ignores SP!])`,
        String(body)
      );
      return;
    }

    if (move.id === 'yukon_crack_skulls') {
      onRollCustomDamage?.(
        lang === 'ru' ? `Многорукий ближний бой: Стукни друг о друга (−${body} ПЗ целям в захвате)` : `Yukon: Crack Skulls (-${body} direct HP)`,
        String(body)
      );
      return;
    }

    // Default handler for all checks (using targetDv when specified)
    const moveTitle = `${lang === 'ru' ? styleData.nameRu : styleData.nameEn}: ${lang === 'ru' ? move.nameRu : move.nameEn}${move.targetDv ? ` [СЛ${move.targetDv}]` : ''}`;
    onRollCustomCheck?.(moveTitle, maBase, move.targetDv);
  };

  // Filter weapons based on sub-tab
  const displayedWeapons = equippedWeapons.map(selectedWeaponProfile).filter((w) => {
    if (combatSubTab === 'ranged') return w.magCapacity > 0 && !w.category.includes('Melee');
    if (combatSubTab === 'melee') return w.magCapacity === 0 || w.category.includes('Melee');
    return true;
  });

  return (
    <div className="space-y-4">
      {combatAlert && (
        <div role="alert" className="ui-alert">
          <span>{combatAlert}</span>
          <button type="button" className="ui-btn icon-btn min-h-[32px] min-w-[32px]" aria-label={lang === 'ru' ? 'Закрыть' : 'Dismiss'} onClick={() => setCombatAlert('')}>
            <X size={16} />
          </button>
        </div>
      )}
      {/* Top Main Combat Header */}
      <div className="ui-section">
        <div className="ui-heading">
          <div>
            <h2 className="ui-section-slash">
              <Crosshair size={18} />
              <span>{lang === 'ru' ? 'Оружие и ближний бой' : 'Weapons & melee combat'}</span>
              <small className="ui-badge">{equippedWeapons.length}</small>
            </h2>
            <p className="ui-heading-sub">
              {lang === 'ru' ? 'Огнестрел, холодное оружие, рукопашные приёмы и боевые искусства' : 'Firearms, melee weapons, brawling & martial arts'}
            </p>
          </div>

          <div className="ui-actions">
            {onOpenShop && (
              <button
                type="button"
                onClick={() => {
                  sfx.playClick();
                  onOpenShop('weapons');
                }}
                className="ui-btn money"
                title={lang === 'ru' ? 'Купить оружие из каталога DataPool' : 'Buy weapons from DataPool catalog'}
              >
                <ShoppingCart size={15} />
                <span>{lang === 'ru' ? 'Магазин' : 'Shop'}</span>
              </button>
            )}

            <button
              type="button"
              aria-expanded={showRangeMatrix}
              onClick={() => {
                sfx.playClick();
                setShowRangeMatrix(!showRangeMatrix);
              }}
              className="ui-btn subtle"
            >
              <Table size={15} />
              <span>{t.rangeDvMatrix}</span>
              {showRangeMatrix ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
            </button>

            <button
              type="button"
              onClick={() => {
                sfx.playClick();
                setShowAddModal(true);
                catalog.reset();
              }}
              className="ui-btn primary"
            >
              <Plus size={15} />
              <span>{t.addWeapon}</span>
            </button>
          </div>
        </div>

        {/* Sub-Tabs */}
        <div className="ui-tabs pt-2 border-t border-[var(--ui-line)]">
          <button type="button" aria-pressed={combatSubTab === 'all'} onClick={() => { sfx.playClick(); setCombatSubTab('all'); }}>
            <Crosshair size={14} />
            <span>{lang === 'ru' ? 'Всё оружие' : 'All weapons'}</span>
            <small className="ui-badge">{equippedWeapons.length}</small>
          </button>

          <button type="button" aria-pressed={combatSubTab === 'ranged'} onClick={() => { sfx.playClick(); setCombatSubTab('ranged'); }}>
            <span>{lang === 'ru' ? 'Огнестрел' : 'Ranged'}</span>
            <small className="ui-badge">{rangedWeapons.length}</small>
          </button>

          <button type="button" aria-pressed={combatSubTab === 'melee'} onClick={() => { sfx.playClick(); setCombatSubTab('melee'); }}>
            <Swords size={14} />
            <span>{lang === 'ru' ? 'Холодное' : 'Melee'}</span>
            <small className="ui-badge">{meleeWeapons.length}</small>
          </button>

          <button type="button" aria-pressed={combatSubTab === 'brawling'} onClick={() => { sfx.playClick(); setCombatSubTab('brawling'); }}>
            <Hand size={14} />
            <span>{lang === 'ru' ? 'Драка' : 'Brawling'}</span>
            <small className="ui-badge">{unarmedDamage}</small>
          </button>

          <button type="button" aria-pressed={combatSubTab === 'martial_arts'} onClick={() => { sfx.playClick(); setCombatSubTab('martial_arts'); }}>
            <Zap size={14} />
            <span>{lang === 'ru' ? 'Боевые искусства' : 'Martial arts'}</span>
            <small className="ui-badge">{currentMaStyle}</small>
          </button>

          <button type="button" aria-pressed={combatSubTab === 'rules'} onClick={() => { sfx.playClick(); setCombatSubTab('rules'); }}>
            <BookOpen size={14} />
            <span>{lang === 'ru' ? 'Справочник правил' : 'Melee rules'}</span>
          </button>
        </div>
      </div>

      {/* Range DV Interactive Table Collapsible */}
      {showRangeMatrix && (
        <div className="ui-section animate-fade-in">
          <div className="ui-heading">
            <h3 className="text-base font-bold text-[var(--ui-text)]">
              {lang === 'ru' ? 'Таблица сложностей стрельбы (СЛ дистанций)' : 'Cyberpunk RED Range DV Table'}
            </h3>
            <span className="text-xs text-[var(--ui-muted)]">
              {lang === 'ru' ? 'Нажмите СЛ для броска атаки' : 'Click DV to roll attack'}
            </span>
          </div>

          <div className="overflow-x-auto touch-pan-x -mx-2 px-2 sm:mx-0 sm:px-0">
            <table className="w-full text-xs text-left border-collapse min-w-[680px]">
              <thead>
                <tr className="border-b border-[var(--ui-line)] text-[var(--ui-muted)] font-mono">
                  <th className="py-2 px-2">{lang === 'ru' ? 'Категория оружия' : 'Weapon Category'}</th>
                  {CPR_RANGE_DISTANCES.map((dist) => (
                    <th key={dist} className="py-2 px-1 text-center font-semibold text-[var(--ui-text)]">
                      {dist}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {CPR_RANGE_DV_TABLE.map((row) => (
                  <tr key={row.category} className="border-b border-[var(--ui-line)]/50 hover:bg-[var(--ui-raised)]/40">
                    <td className="py-2 px-2 font-semibold text-[var(--ui-text)]">{lang === 'ru' ? row.nameRu : row.category}</td>
                    {row.dvs.map((dv, idx) => (
                      <td key={idx} className="py-1 px-1 text-center">
                        {dv !== null ? (
                          <button
                            type="button"
                            onClick={() => {
                              const autofire = row.category.startsWith('Autofire');
                              const category = row.category === 'Autofire (Rifle)' ? 'Assault Rifle' : row.category === 'Autofire (SMG)' ? 'SMG' : row.category.startsWith('Shotgun') ? 'Shotgun' : row.category;
                              const matchedWeapon = equippedWeapons.map(selectedWeaponProfile).find(w => w.attackRequiresRoll !== false && (!w.consumable || w.currentAmmo > 0) && (autofire || w.skillId !== 'autofire') && (w.category === category || (category === 'SMG' && w.category === 'Heavy SMG') || (category === 'Bow' && w.category === 'Crossbow')));
                              if (!matchedWeapon) { setCombatAlert(lang === 'ru' ? 'Добавьте подходящее оружие в лист.' : 'Add a matching weapon to the sheet.'); return; }
                              setCombatAlert('');
                              onRollWeaponAttack(matchedWeapon, dv, CPR_RANGE_DISTANCES[idx], autofire);
                            }}
                            title={lang === 'ru' ? `Бросить атаку против СЛ ${dv} на дистанции ${CPR_RANGE_DISTANCES[idx]}` : `Roll attack vs DV ${dv} at range ${CPR_RANGE_DISTANCES[idx]}`}
                            className="ui-btn subtle min-h-[32px] min-w-[34px] px-2 py-1 font-mono text-xs"
                          >
                            {dv}
                          </button>
                        ) : (
                          <span className="text-[var(--ui-muted)] font-mono">—</span>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SECTION 1: BRAWLING (Мордобой / Драка) */}
      {combatSubTab === 'brawling' && (
        <div className="space-y-4 animate-fade-in">
          {/* Main Unarmed Strike Banner */}
          <div className="ui-section space-y-3" style={{ borderColor: 'var(--ui-border-money)' }}>
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--ui-line)] pb-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-md" style={{ background: 'var(--ui-tint-money)', border: '1px solid var(--ui-border-money)', color: 'var(--ui-money)' }}>
                  <Hand size={18} />
                </div>
                <div>
                  <h3 className="font-bold text-base text-[var(--ui-text)]">
                    {lang === 'ru' ? 'Безоружная атака (Драка / Brawling)' : 'Unarmed Strike (Brawling)'}
                  </h3>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--ui-muted)] mt-0.5">
                    <span>{lang === 'ru' ? 'Навык:' : 'Skill:'} <strong className="text-[var(--ui-text)]">{lang === 'ru' ? 'ЛВК' : 'DEX'} ({character.stats.DEX}) + {lang === 'ru' ? 'Драка' : 'Brawling'} ({brawlingLvl})</strong> = {lang === 'ru' ? 'База' : 'Base'} <strong className="text-[var(--ui-text)] font-mono">{brawlingBase}</strong></span>
                    <span>·</span>
                    <span className="text-[var(--ui-money)] font-medium">{lang === 'ru' ? 'Броня применяется полностью' : 'Full armor applies'}</span>
                  </div>
                </div>
              </div>

              {/* Stats badges */}
              <div className="flex items-center gap-2">
                <div className="ui-inset px-3 py-1.5 text-center">
                  <span className="text-[11px] text-[var(--ui-muted)] block">{lang === 'ru' ? 'Урон (ТЕЛО ' + character.stats.BODY + ')' : 'Damage (BODY ' + character.stats.BODY + ')'}</span>
                  <span className="font-orbitron font-bold text-base text-[var(--ui-money)]">{unarmedDamage}</span>
                </div>
                <div className="ui-inset px-3 py-1.5 text-center">
                  <span className="text-[11px] text-[var(--ui-muted)] block">ROF</span>
                  <span className="font-orbitron font-bold text-base text-[var(--ui-text)]">2</span>
                </div>
              </div>
            </div>

            {/* Quick Action buttons for Strike */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleRollBrawlingStrikeAttack}
                className="ui-btn primary min-h-[42px] text-xs"
              >
                <Crosshair size={15} />
                <span>{lang === 'ru' ? 'Атака кулаком / ногой' : 'Roll Brawling Attack'}</span>
                <span className="font-mono opacity-85">1d10+{brawlingBase}</span>
              </button>

              <button
                type="button"
                onClick={handleRollBrawlingStrikeDamage}
                className="ui-btn money min-h-[42px] text-xs"
              >
                <Flame size={15} />
                <span>{lang === 'ru' ? 'Бросить урон удара' : 'Roll Strike Damage'}</span>
                <span className="font-mono">({unarmedDamage})</span>
              </button>
            </div>
          </div>

          {/* Interactive Brawling Maneuvers Grid */}
          <div className="space-y-2.5">
            <h4 className="text-sm font-semibold text-[var(--ui-text)]">
              {lang === 'ru' ? 'Официальные манёвры рукопашного боя (CPR Core Rules)' : 'Official Brawling Maneuvers (CPR Core Rules)'}
            </h4>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {/* Maneuver 1: Grab / Grapple */}
              <div className="ui-panel p-3.5 flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-sm text-[var(--ui-text)] flex items-center gap-1.5">
                      <Hand size={15} className="text-[var(--ui-money)]" />
                      {lang === 'ru' ? '1. Захват (Grab)' : '1. Grapple / Grab'}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        sfx.playClick();
                        setIsGrapplingTarget(!isGrapplingTarget);
                      }}
                      className={`ui-badge cursor-pointer ${isGrapplingTarget ? 'danger' : ''}`}
                    >
                      {isGrapplingTarget ? (lang === 'ru' ? 'Захвачен ✓' : 'Grappled ✓') : (lang === 'ru' ? 'Не активен' : 'Inactive')}
                    </button>
                  </div>
                  <p className="text-xs text-[var(--ui-muted)] mt-1.5 leading-relaxed">
                    {lang === 'ru'
                      ? 'Проверка ЛВК + Драка против ЛВК + Драка/Уклонение цели. При успехе цель не может двигаться сама и получает штраф -2 ко всем действиям.'
                      : 'DEX + Brawling vs target DEX + Brawling/Evasion. Target cannot move on their own and suffers -2 to all actions.'}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleRollGrab}
                  className="ui-btn money w-full min-h-[38px] text-xs"
                >
                  <Hand size={14} />
                  <span>{lang === 'ru' ? 'Проверка захвата' : 'Roll Grab Check'}</span>
                </button>
              </div>

              {/* Maneuver 2: Choke */}
              <div className="ui-panel p-3.5 flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-sm text-[var(--ui-danger)] flex items-center gap-1.5">
                      <ShieldAlert size={15} />
                      {lang === 'ru' ? '2. Удушение (Choke)' : '2. Choke'}
                    </span>
                    <span className="ui-badge danger font-mono">
                      {lang === 'ru' ? 'Игнор ОС!' : 'Bypasses SP!'}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--ui-muted)] mt-1.5 leading-relaxed">
                    {lang === 'ru'
                      ? `Требует активного захвата. Наносит ${character.stats.BODY} урона (значение ТЕЛО) напрямую в ПЗ без учёта брони. 3 хода подряд = потеря сознания.`
                      : `Requires target grappled. Deals ${character.stats.BODY} damage directly to target HP bypassing all armor! 3 turns = unconscious.`}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleRollChoke}
                  className="ui-btn danger w-full min-h-[38px] text-xs"
                >
                  <Flame size={14} />
                  <span>{lang === 'ru' ? `Удушить (−${character.stats.BODY} ПЗ)` : `Choke (-${character.stats.BODY} direct HP)`}</span>
                </button>
              </div>

              {/* Maneuver 3: Throw */}
              <div className="ui-panel p-3.5 flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-sm text-[var(--ui-text)] flex items-center gap-1.5">
                      <RotateCcw size={15} className="text-[var(--ui-money)]" />
                      {lang === 'ru' ? '3. Бросок (Throw)' : '3. Throw'}
                    </span>
                    <span className="ui-badge font-mono">Prone</span>
                  </div>
                  <p className="text-xs text-[var(--ui-muted)] mt-1.5 leading-relaxed">
                    {lang === 'ru'
                      ? `Швыряет захваченную цель на землю: цель падает и получает ${body} урона (ТЕЛО) напрямую по ПЗ. Захват прекращается.`
                      : `Throws grappled target to ground: target falls Prone and takes ${body} BODY damage directly to HP. Ends grapple.`}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleRollThrow}
                  className="ui-btn subtle w-full min-h-[38px] text-xs"
                >
                  <RotateCcw size={14} />
                  <span>{lang === 'ru' ? 'Бросить цель о землю' : 'Throw to Ground'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 2: MARTIAL ARTS (Боевые искусства — 27 стилей DataPool) */}
      {combatSubTab === 'martial_arts' && (
        <div className="space-y-4 animate-fade-in">
          {/* Main Martial Arts Card */}
          <div className="ui-section space-y-3.5" style={{ borderColor: 'var(--ui-border-info)' }}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--ui-line)] pb-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-md" style={{ background: 'var(--ui-tint-info)', border: '1px solid var(--ui-border-info)', color: 'var(--ui-info)' }}>
                  <Zap size={20} />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-bold text-base text-[var(--ui-text)]">
                      {lang === 'ru' ? 'Боевые искусства (Martial Arts ×2)' : 'Martial Arts (×2 Skill)'}
                    </h3>
                    <span className="ui-badge info font-mono">
                      27 {lang === 'ru' ? 'стилей' : 'styles'}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--ui-muted)] mt-1">
                    <span className="inline-flex items-center gap-1.5">
                      {lang === 'ru' ? 'Навык:' : 'Skill:'}
                      <input
                        aria-label={lang === 'ru' ? 'Ранг выбранного стиля' : 'Selected style rank'}
                        type="number"
                        min={0}
                        max={10}
                        value={maLvl}
                        onChange={event => onUpdateCharacter({ ...character, legacyMartialArtsStyle: character.legacyMartialArtsStyle || character.martialArtsStyle || 'Karate', martialArtsLevels: { ...character.martialArtsLevels, [currentMaStyle]: Math.max(0, Math.min(10, Number(event.target.value) || 0)) } })}
                        className="w-14 bg-[var(--ui-canvas)] border border-[var(--ui-line)] rounded px-2 py-0.5 text-center font-mono font-bold text-[var(--ui-text)]"
                      />
                      <strong className="text-[var(--ui-text)]">{lang === 'ru' ? 'ЛВК' : 'DEX'} ({character.stats.DEX}) + {lang === 'ru' ? 'БИ' : 'MA'} ({maLvl})</strong> = {lang === 'ru' ? 'База' : 'Base'} <strong className="text-[var(--ui-text)] font-mono">{maBase}</strong>
                    </span>
                    <span>·</span>
                    <span className="text-[var(--ui-info)] font-medium">{t.halfSpNotice}</span>
                  </div>
                </div>
              </div>

              {/* Responsive Style Selector */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <label className="text-xs text-[var(--ui-muted)] font-medium sm:hidden">
                  {lang === 'ru' ? 'Выбрать стиль боевых искусств:' : 'Select Martial Arts Style:'}
                </label>
                <div className="min-w-[240px]">
                  <select
                    value={currentMaStyle}
                    onChange={(e) => handleSelectMaStyle(e.target.value as MartialArtsStyle)}
                    className="w-full bg-[var(--ui-canvas)] border border-[var(--ui-border-info)] text-[var(--ui-text)] font-semibold text-xs py-2 px-3 rounded-lg cursor-pointer"
                  >
                    <optgroup label={lang === 'ru' ? 'Книга правил (Corebook — 4 стиля)' : 'Corebook Styles (4)'}>
                      {(['Aikido', 'Karate', 'Judo', 'Taekwondo'] as MartialArtsStyle[]).map((st) => (
                        <option key={st} value={st}>
                          {lang === 'ru' ? CPR_MARTIAL_ARTS_STYLES[st].nameRu : CPR_MARTIAL_ARTS_STYLES[st].nameEn}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label={lang === 'ru' ? '«Киберкулаки Ярости» (Cyberpunks of Fury — 23 стиля)' : 'Cyberpunks of Fury (23 styles)'}>
                      {(Object.keys(CPR_MARTIAL_ARTS_STYLES) as MartialArtsStyle[])
                        .filter((st) => !['Aikido', 'Karate', 'Judo', 'Taekwondo'].includes(st))
                        .map((st) => (
                          <option key={st} value={st}>
                            {lang === 'ru' ? CPR_MARTIAL_ARTS_STYLES[st].nameRu : CPR_MARTIAL_ARTS_STYLES[st].nameEn}
                          </option>
                        ))}
                    </optgroup>
                  </select>
                </div>
              </div>
            </div>

            {/* Style Description Banner */}
            <div className="ui-inset flex items-start gap-2.5 text-xs" style={{ borderColor: 'var(--ui-border-info)' }}>
              <Info size={16} className="text-[var(--ui-info)] shrink-0 mt-0.5" />
              <div className="flex-1 space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <strong className="text-[var(--ui-text)] text-sm">
                    {lang === 'ru' ? styleData.nameRu : styleData.nameEn}
                  </strong>
                  <span className={`ui-badge font-mono ${styleData.category === 'Corebook' ? 'money' : 'danger'}`}>
                    {styleData.source}
                  </span>
                </div>
                <p className="text-xs text-[var(--ui-muted)] leading-relaxed">
                  {lang === 'ru' ? styleData.descriptionRu : styleData.descriptionEn}
                </p>
              </div>
            </div>

            {/* Attack & Damage Buttons */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleRollMartialArtsStrike}
                className="ui-btn primary min-h-[42px] text-xs"
              >
                <Crosshair size={15} />
                <span>{lang === 'ru' ? `Удар: ${styleData.nameRu}` : `Strike: ${styleData.nameEn}`}</span>
                <span className="font-mono opacity-85">1d10+{maBase}</span>
              </button>

              <button
                type="button"
                onClick={handleRollMartialArtsDamage}
                className="ui-btn info min-h-[42px] text-xs"
              >
                <Flame size={15} />
                <span>{lang === 'ru' ? 'Бросить урон удара' : 'Roll Strike Damage'}</span>
                <span className="font-mono">({unarmedDamage})</span>
              </button>
            </div>
          </div>

          {/* 2 Special Moves for the active style */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-semibold text-[var(--ui-text)] flex items-center gap-1.5">
                <Zap size={14} className="text-[var(--ui-info)]" />
                {lang === 'ru' ? `Уникальные приёмы стиля: ${styleData.nameRu}` : `Unique Style Moves: ${styleData.nameEn}`}
              </h4>
              <span className="ui-badge font-mono">
                2 {lang === 'ru' ? 'приёма' : 'moves'}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {styleData.moves.map((move) => (
                <div
                  key={move.id}
                  className="ui-panel p-3.5 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 border-b border-[var(--ui-line)] pb-2">
                      <div>
                        <span className="font-bold text-sm text-[var(--ui-info)] block">
                          {lang === 'ru' ? move.nameRu : move.nameEn}
                        </span>
                        <span className="text-[11px] text-[var(--ui-muted)] font-mono">
                          {lang === 'ru' ? move.checkRu : move.checkEn}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {move.targetDv && (
                          <span className="ui-badge info font-mono">
                            {lang === 'ru' ? 'СЛ' : 'DV'} {move.targetDv}
                          </span>
                        )}
                        {move.damageBonus && (
                          <span className="ui-badge danger font-mono">
                            {move.damageBonus}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="mt-2.5 space-y-2 text-xs">
                      <div className="text-[var(--ui-text)] leading-snug">
                        <strong className="text-[var(--ui-money)]">{lang === 'ru' ? 'Условие: ' : 'Requirement: '}</strong>
                        {lang === 'ru' ? move.requirementRu : move.requirementEn}
                      </div>

                      <div className="ui-inset text-xs text-[var(--ui-muted)] leading-relaxed">
                        <strong className="text-[var(--ui-info)] block mb-0.5 text-[11px]">
                          {lang === 'ru' ? 'Эффект правила CPR:' : 'CPR Rule Effect:'}
                        </strong>
                        {lang === 'ru' ? move.effectRu : move.effectEn}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleExecuteMaSpecialMove(move)}
                    className="ui-btn info w-full min-h-[38px] text-xs"
                  >
                    <Zap size={14} />
                    <span>{lang === 'ru' ? 'Выполнить приём' : 'Perform special move'}</span>
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Universal Special Move (Available to all styles) */}
          <div className="ui-section space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ui-line)] pb-2">
              <div className="flex items-center gap-2">
                <RotateCcw size={15} className="text-[var(--ui-money)]" />
                <span className="font-semibold text-sm text-[var(--ui-text)]">
                  {lang === 'ru' ? 'Общий спецприём боевых искусств (Universal Move)' : 'Universal Martial Arts Move'}
                </span>
              </div>
              <span className="ui-badge font-mono">
                {lang === 'ru' ? 'Для всех 27 стилей' : 'All 27 Styles'}
              </span>
            </div>

            {CPR_UNIVERSAL_MARTIAL_ARTS_MOVES.map((move) => (
              <div key={move.id} className="grid grid-cols-1 md:grid-cols-3 gap-3 items-center">
                <div className="md:col-span-2 space-y-1">
                  <div className="flex items-center gap-2">
                    <strong className="text-[var(--ui-text)] text-sm">
                      {lang === 'ru' ? move.nameRu : move.nameEn}
                    </strong>
                    <span className="ui-badge money font-mono">
                      {lang === 'ru' ? 'СЛ 13' : 'DV 13'}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--ui-muted)] leading-relaxed">
                    {lang === 'ru' ? move.effectRu : move.effectEn}
                  </p>
                </div>

                <div className="md:col-span-1">
                  <button
                    type="button"
                    onClick={() => handleExecuteMaSpecialMove(move)}
                    className="ui-btn money w-full min-h-[38px] text-xs"
                  >
                    <RotateCcw size={14} />
                    <span>{lang === 'ru' ? 'Восстановление (СЛ 13)' : 'Roll Kip Up (DV 13)'}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SECTION 3: CPR MELEE RULES REFERENCE */}
      {combatSubTab === 'rules' && (
        <div className="space-y-4 animate-fade-in text-xs">
          {/* Header Banner */}
          <div className="ui-section space-y-1" style={{ borderColor: 'var(--ui-border-money)' }}>
            <h3 className="font-bold text-sm text-[var(--ui-text)] flex items-center gap-2">
              <BookOpen size={16} className="text-[var(--ui-money)]" />
              {lang === 'ru' ? 'Справочник правил ближнего боя и боевых искусств (CPR Core Rules)' : 'Cyberpunk RED Melee Combat & Martial Arts Rules Reference'}
            </h3>
            <p className="text-[var(--ui-muted)] text-xs">
              {lang === 'ru'
                ? 'Официальные правила ближнего боя книги правил Cyberpunk RED (стр. 167–170, 176–180).'
                : 'Official melee combat and martial arts rules from the Cyberpunk RED Core Rulebook (pp. 167–170, 176–180).'}
            </p>
          </div>

          {/* Golden Rules Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="ui-inset space-y-1">
              <strong className="text-[var(--ui-danger)] text-xs block">1. {t.rulesHalvingSp}</strong>
              <p className="text-[var(--ui-muted)] text-xs leading-relaxed">{t.rulesHalvingSpDesc}</p>
            </div>
            <div className="ui-inset space-y-1">
              <strong className="text-[var(--ui-money)] text-xs block">2. {t.rulesEvasion}</strong>
              <p className="text-[var(--ui-muted)] text-xs leading-relaxed">{t.rulesEvasionDesc}</p>
            </div>
            <div className="ui-inset space-y-1">
              <strong className="text-[var(--ui-info)] text-xs block">3. {t.rulesDexForMelee}</strong>
              <p className="text-[var(--ui-muted)] text-xs leading-relaxed">{t.rulesDexForMeleeDesc}</p>
            </div>
            <div className="ui-inset space-y-1">
              <strong className="text-[var(--ui-text)] text-xs block">4. {t.rulesBrawlingChoke}</strong>
              <p className="text-[var(--ui-muted)] text-xs leading-relaxed">{t.rulesBrawlingChokeDesc}</p>
            </div>
          </div>

          {/* Table 1: BODY Damage Scale */}
          <div className="ui-section space-y-2">
            <h4 className="font-semibold text-sm text-[var(--ui-text)]">
              {lang === 'ru' ? 'Шкала безоружного урона от Телосложения (ТЕЛО)' : 'Unarmed Strike Damage Scale by BODY Stat'}
            </h4>
            <div className="overflow-x-auto touch-pan-x">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[var(--ui-line)] text-[var(--ui-muted)] font-mono text-[11px]">
                    <th className="py-1.5 px-2">{lang === 'ru' ? 'Показатель ТЕЛО' : 'BODY Stat'}</th>
                    <th className="py-1.5 px-2">{lang === 'ru' ? 'Урон удара' : 'Damage'}</th>
                    <th className="py-1.5 px-2">{lang === 'ru' ? 'Описание силы' : 'Description'}</th>
                  </tr>
                </thead>
                <tbody>
                  {CPR_BODY_DAMAGE_SCALE.map((row) => (
                    <tr key={row.range} className="border-b border-[var(--ui-line)]/50">
                      <td className="py-1.5 px-2 font-semibold font-mono text-[var(--ui-text)]">{row.range}</td>
                      <td className="py-1.5 px-2 font-bold font-mono text-[var(--ui-money)]">{row.damage}</td>
                      <td className="py-1.5 px-2 text-[var(--ui-muted)]">{lang === 'ru' ? row.descRu : row.descEn}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Table 2: Melee Weapons Tiers */}
          <div className="ui-section space-y-2">
            <h4 className="font-semibold text-sm text-[var(--ui-text)]">
              {lang === 'ru' ? 'Категории холодного оружия (Melee Weapon Tiers)' : 'Melee Weapon Tiers'}
            </h4>
            <div className="overflow-x-auto touch-pan-x">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[var(--ui-line)] text-[var(--ui-muted)] font-mono text-[11px]">
                    <th className="py-1.5 px-2">{lang === 'ru' ? 'Категория' : 'Category'}</th>
                    <th className="py-1.5 px-2">{lang === 'ru' ? 'Урон' : 'Damage'}</th>
                    <th className="py-1.5 px-2">ROF</th>
                    <th className="py-1.5 px-2">{lang === 'ru' ? 'Хват' : 'Hands'}</th>
                    <th className="py-1.5 px-2">{lang === 'ru' ? 'Скрытность' : 'Concealable'}</th>
                    <th className="py-1.5 px-2">{lang === 'ru' ? 'Примеры' : 'Examples'}</th>
                  </tr>
                </thead>
                <tbody>
                  {CPR_MELEE_WEAPON_TIERS.map((tier) => (
                    <tr key={tier.category} className="border-b border-[var(--ui-line)]/50">
                      <td className="py-1.5 px-2 font-semibold text-[var(--ui-text)]">{lang === 'ru' ? tier.nameRu : tier.nameEn}</td>
                      <td className="py-1.5 px-2 font-bold font-mono text-[var(--ui-money)]">{tier.damage}</td>
                      <td className="py-1.5 px-2 font-mono text-[var(--ui-text)]">ROF {tier.rof}</td>
                      <td className="py-1.5 px-2 text-[var(--ui-muted)]">{tier.hands === 1 ? (lang === 'ru' ? '1 рука' : '1 Hand') : (lang === 'ru' ? '2 руки' : '2 Hands')}</td>
                      <td className="py-1.5 px-2 text-[var(--ui-muted)]">{tier.concealable ? (lang === 'ru' ? 'Да' : 'Yes') : (lang === 'ru' ? 'Нет' : 'No')}</td>
                      <td className="py-1.5 px-2 text-[var(--ui-muted)] italic">{lang === 'ru' ? tier.examplesRu : tier.examplesEn}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Table 3: 27 CPR Martial Arts Styles Catalog */}
          <div className="ui-section space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="font-semibold text-sm text-[var(--ui-text)]">
                {lang === 'ru' ? 'Каталог всех 27 стилей боевых искусств («Киберкулаки Ярости» & Corebook)' : 'Catalog of 27 Martial Arts Styles (Cyberpunks of Fury & Corebook)'}
              </h4>
              <span className="ui-badge font-mono">DataPool Reference</span>
            </div>
            <div className="overflow-x-auto touch-pan-x max-h-72 overflow-y-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[var(--ui-line)] text-[var(--ui-muted)] font-mono text-[11px]">
                    <th className="py-1.5 px-2">{lang === 'ru' ? 'Стиль' : 'Style'}</th>
                    <th className="py-1.5 px-2">{lang === 'ru' ? 'Источник' : 'Source'}</th>
                    <th className="py-1.5 px-2">{lang === 'ru' ? 'Специальные приёмы стиля' : 'Special moves'}</th>
                  </tr>
                </thead>
                <tbody>
                  {(Object.keys(CPR_MARTIAL_ARTS_STYLES) as MartialArtsStyle[]).map((st) => {
                    const info = CPR_MARTIAL_ARTS_STYLES[st];
                    return (
                      <tr key={st} className="border-b border-[var(--ui-line)]/50">
                        <td className="py-1.5 px-2 font-semibold text-[var(--ui-text)]">
                          {lang === 'ru' ? info.nameRu : info.nameEn}
                        </td>
                        <td className="py-1.5 px-2 font-mono text-[11px]">
                          <span className={`ui-badge ${info.category === 'Corebook' ? 'money' : 'danger'}`}>
                            {info.source}
                          </span>
                        </td>
                        <td className="py-1.5 px-2 text-[var(--ui-muted)]">
                          {info.moves.map((m) => lang === 'ru' ? m.nameRu : m.nameEn).join(' · ')}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 4: WEAPONS CARDS LIST (All, Ranged, or Melee) */}
      {(combatSubTab === 'all' || combatSubTab === 'ranged' || combatSubTab === 'melee') && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {displayedWeapons.length === 0 ? (
            <div className="col-span-full ui-empty">
              <div className="ui-empty-icon"><Crosshair size={24} /></div>
              <h3>{lang === 'ru' ? 'В этой категории нет оружия' : 'No weapons in this category'}</h3>
              <p>{lang === 'ru' ? 'Добавьте оружие вручную или выберите из каталога DataPool.' : 'Add a custom weapon or buy from DataPool.'}</p>
            </div>
          ) : (
            displayedWeapons.map((weapon) => {
              const isMelee = weapon.category.includes('Melee') || ['melee_weapon','martial_arts','brawling'].includes(weapon.skillId || '');
              const halvesSP = weaponPenetration(weapon) === 'half';
              const isGrenade = weapon.category === 'Thrown Grenade';
              const isOutOfAmmo = !isMelee && weapon.currentAmmo <= 0;

              return (
                <div
                  key={weapon.id}
                  className="ui-panel p-4 flex flex-col justify-between gap-3"
                  style={isMelee ? { borderColor: 'var(--ui-border-money)' } : undefined}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <h3 className="font-bold text-base text-[var(--ui-text)] flex flex-wrap items-center gap-1.5">
                          <span>{weapon.name}</span>
                          {weapon.sourceCyberwareId && <span className="ui-badge info">{lang === 'ru' ? 'Кибероружие' : 'Cyberweapon'}</span>}
                          {weapon.concealable && <span className="ui-badge">{lang === 'ru' ? 'Скрытое' : 'Concealable'}</span>}
                          {isMelee && <span className="ui-badge money">{lang === 'ru' ? 'Холодное' : 'Melee'}</span>}
                        </h3>
                        <div className="text-xs text-[var(--ui-accent)] font-medium mt-0.5">{weapon.category}</div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {!weapon.sourceCyberwareId && (
                          <button
                            type="button"
                            onClick={() => onUpdateCharacter(setWeaponEquipped(character, weapon.id, false))}
                            className="ui-btn subtle min-h-[34px] text-xs px-2.5"
                            title={lang === 'ru' ? 'Убрать в рюкзак' : 'Store in backpack'}
                          >
                            {lang === 'ru' ? 'В рюкзак' : 'Stow'}
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={!!weapon.sourceCyberwareId && character.cyberware.some(item => item.id === weapon.sourceCyberwareId && cyberwareDefinition(item).weapon)}
                          onClick={() => handleDeleteWeapon(weapon.id)}
                          className="ui-btn icon-btn min-h-[34px] min-w-[34px] text-[var(--ui-muted)] hover:text-[var(--ui-danger)]"
                          title={lang === 'ru' ? 'Удалить оружие' : 'Delete weapon'}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>

                    {/* Weapon Stats Badge */}
                    <div className="grid grid-cols-3 gap-2 text-center ui-inset">
                      <div>
                        <span className="text-[11px] text-[var(--ui-muted)] block">{t.damage}</span>
                        <span className="font-orbitron font-bold text-base text-[var(--ui-money)]">
                          {weapon.damage || '—'}
                        </span>
                        {weapon.damageProfiles && (
                          <select
                            aria-label={lang === 'ru' ? 'Режим урона' : 'Damage profile'}
                            value={weapon.selectedProfile ?? 0}
                            onChange={event => onUpdateCharacter({ ...character, weapons: character.weapons.map(item => item.id === weapon.id ? { ...item, selectedProfile: Number(event.target.value) } : item) })}
                            className="mt-1 w-full bg-[var(--ui-panel)] border border-[var(--ui-line)] rounded text-xs px-2 py-1 text-[var(--ui-text)]"
                          >
                            {weapon.damageProfiles.map((profile,index) => <option key={index} value={index}>{profile.name}</option>)}
                          </select>
                        )}
                      </div>
                      <div>
                        <span className="text-[11px] text-[var(--ui-muted)] block">{lang === 'ru' ? 'Скоростр.' : 'ROF'}</span>
                        <span className="font-orbitron font-bold text-base text-[var(--ui-text)]">
                          ROF {weapon.standardRof}
                        </span>
                      </div>
                      <div>
                        <span className="text-[11px] text-[var(--ui-muted)] block">
                          {isMelee
                            ? (lang === 'ru' ? 'Пробитие' : 'Armor')
                            : weapon.consumable
                            ? (lang === 'ru' ? 'Осталось' : 'Remaining')
                            : (lang === 'ru' ? 'Патроны' : 'Ammo')}
                        </span>
                        <span className="font-orbitron font-bold text-base" style={{ color: isOutOfAmmo ? 'var(--ui-danger)' : 'var(--ui-text)' }}>
                          {isMelee ? (halvesSP ? (lang === 'ru' ? '50% ОС' : '50% SP') : (lang === 'ru' ? 'Полн. ОС' : 'Full SP')) : `${weapon.currentAmmo} / ${weapon.magCapacity}`}
                        </span>
                      </div>
                    </div>

                    {isMelee && (
                      <div className="text-xs text-[var(--ui-money)] font-medium flex items-center gap-1.5">
                        <Swords size={13} />
                        <span>{halvesSP ? (lang === 'ru' ? 'Игнорирует половину ОС брони цели' : 'Halves target armor SP') : (lang === 'ru' ? 'Броня применяется полностью' : 'Full armor applies')}</span>
                      </div>
                    )}

                    {weapon.notes && (isGrenade ? <details className="text-xs text-[var(--ui-muted)]"><summary className="cursor-pointer font-medium">{lang === 'ru' ? 'Описание и особый эффект' : 'Description & special effect'}</summary><p className="whitespace-pre-line mt-2 max-h-48 overflow-y-auto">{weapon.notes}</p></details> : <div className="text-xs text-[var(--ui-muted)] leading-relaxed">{weapon.notes}</div>)}
                  </div>

                  {/* Action Buttons */}
                  <div className="space-y-2 pt-2.5 border-t border-[var(--ui-line)] mt-auto">
                    {!isMelee && !weapon.consumable && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={weapon.currentAmmo <= 0 || weapon.skillId === 'autofire'}
                          onClick={() => handleFireSingle(weapon.id)}
                          className="ui-btn subtle flex-1 min-h-[36px] text-xs"
                        >
                          {t.fireSingle}
                        </button>
                        {weapon.magCapacity >= 10 && (
                          <button
                            type="button"
                            disabled={weapon.currentAmmo < 10}
                            onClick={() => handleFireAutofire(weapon.id)}
                            className="ui-btn danger flex-1 min-h-[36px] text-xs"
                          >
                            {t.fireAutofire}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleReload(weapon.id)}
                          className="ui-btn subtle min-h-[36px] text-xs"
                          title={t.reload}
                        >
                          <RotateCcw size={13} />
                          <span>{t.reload}</span>
                        </button>
                      </div>
                    )}

                    {isGrenade && weapon.attackRequiresRoll !== false && (
                      <div className="grid grid-cols-3 gap-1.5" aria-label={lang === 'ru' ? 'Метание гранаты — до 25 м' : 'Throw grenade — up to 25m'}>
                        {[16, 15, 15].map((dv, index) => (
                          <button type="button" key={index} disabled={isOutOfAmmo} onClick={() => onRollWeaponAttack(weapon, dv, CPR_RANGE_DISTANCES[index])} className="ui-btn danger min-h-[34px] text-xs px-1.5">
                            {CPR_RANGE_DISTANCES[index]} · DV {dv}
                          </button>
                        ))}
                      </div>
                    )}
                    {weapon.consumable && weapon.attackRequiresRoll === false && (
                      <button type="button" disabled={isOutOfAmmo} onClick={() => handleFireSingle(weapon.id)} className="ui-btn money w-full text-xs">
                        {lang === 'ru' ? 'Активировать вручную (расход 1)' : 'Activate manually (consume 1)'}
                      </button>
                    )}
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={weapon.attackRequiresRoll === false || (!!weapon.consumable && isOutOfAmmo)}
                        onClick={() => weapon.skillId === 'autofire' ? setShowRangeMatrix(true) : onRollWeaponAttack(weapon)}
                        className="ui-btn primary min-h-[40px] text-xs"
                      >
                        <Crosshair size={14} />
                        {weapon.attackRequiresRoll === false ? (lang === 'ru' ? 'Эффект без броска' : 'Effect without attack roll') : isGrenade ? (lang === 'ru' ? 'Бросить (ЛВК)' : 'Throw (DEX)') : isMelee ? (lang === 'ru' ? 'Атака (DEX)' : 'Attack (DEX)') : t.rollAttack}
                      </button>

                      <button
                        type="button"
                        disabled={weapon.skillId === 'autofire' || !weapon.damage}
                        onClick={() => onRollWeaponDamage(weapon)}
                        className="ui-btn money min-h-[40px] text-xs"
                      >
                        <Flame size={14} />
                        {t.rollDamage} ({weapon.damage})
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Add Weapon Modal */}
      {showAddModal && (
        <Modal label={t.addWeapon} onClose={() => setShowAddModal(false)}>
          <div className="ui-modal-shell" style={{ width: 'min(100%, 540px)' }}>
            <div className="ui-modal-head">
              <h3><Crosshair size={18} />{t.addWeapon}</h3>
              <button type="button" aria-label={lang === 'ru' ? 'Закрыть' : 'Close'} onClick={() => setShowAddModal(false)} className="ui-btn icon-btn">
                <X size={18} />
              </button>
            </div>

            <div className="ui-modal-body">
              <div className="ui-field">
                <label>{lang === 'ru' ? 'Быстрый шаблон оружия' : 'Quick weapon template'}</label>
                <select
                  onChange={(e) => {
                    const preset = WEAPON_PRESETS.find((p) => p.name === e.target.value);
                    if (preset) handleApplyPreset(preset);
                  }}
                >
                  <option value="">{lang === 'ru' ? 'Выберите шаблон...' : 'Select template...'}</option>
                  {WEAPON_PRESETS.map((p) => (
                    <option key={p.name} value={p.name}>
                      {p.name} ({p.damage}, ROF {p.standardRof})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="ui-field">
                  <span>{t.weaponName}</span>
                  <input type="text" value={newWeapon.name} onChange={(e) => setNewWeapon({ ...newWeapon, name: e.target.value })} />
                </label>

                <label className="ui-field">
                  <span>{t.weaponType}</span>
                  <input type="text" value={newWeapon.category} onChange={(e) => setNewWeapon({ ...newWeapon, category: e.target.value as WeaponCategory })} />
                </label>

                <label className="ui-field">
                  <span>{t.damage} (e.g. 3d6)</span>
                  <input type="text" value={newWeapon.damage} onChange={(e) => setNewWeapon({ ...newWeapon, damage: e.target.value })} />
                </label>

                <label className="ui-field">
                  <span>{t.rof} ({lang === 'ru' ? '1 или 2' : '1 or 2'})</span>
                  <input type="number" min="1" max="2" value={newWeapon.standardRof} onChange={(e) => setNewWeapon({ ...newWeapon, standardRof: parseInt(e.target.value, 10) || 1 })} />
                </label>

                <label className="ui-field">
                  <span>{t.magCapacity} ({lang === 'ru' ? '0 для холодного' : '0 for melee'})</span>
                  <input type="number" value={newWeapon.magCapacity} onChange={(e) => setNewWeapon({ ...newWeapon, magCapacity: parseInt(e.target.value, 10) || 0 })} />
                </label>

                <label className="ui-field">
                  <span>{lang === 'ru' ? 'Тип патронов' : 'Ammo type'}</span>
                  <input type="text" value={newWeapon.ammoType} onChange={(e) => setNewWeapon({ ...newWeapon, ammoType: e.target.value })} />
                </label>
              </div>

              <label className="ui-field">
                <span>{t.notes}</span>
                <input type="text" value={newWeapon.notes} onChange={(e) => setNewWeapon({ ...newWeapon, notes: e.target.value })} />
              </label>

              {catalog.notice}
            </div>

            <div className="ui-modal-foot">
              <button type="button" onClick={() => setShowAddModal(false)} className="ui-btn">
                {lang === 'ru' ? 'Закрыть' : 'Close'}
              </button>
              <button type="button" onClick={handleAddWeapon} className="ui-btn primary">
                {lang === 'ru' ? 'Добавить' : 'Add'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
