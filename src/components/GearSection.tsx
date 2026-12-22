import { Modal } from './Modal';
import React, { useState } from 'react';
import { Character, GearItem, RollResult, Weapon } from '../types/character';
import { Language, translations } from '../locales/i18n';
import { sfx } from '../utils/audio';
import { GearCatalogBrowser } from './GearCatalogBrowser';
import {
  HOUSING_GROUPS,
  HOUSING_OPTIONS,
  findHousingOption,
  housingLabel,
  housingMeta,
} from '../data/housingCatalog';
import { AMMUNITION_CATALOG } from '../data/ammunitionCatalog';
import { GRENADE_CATALOG } from '../data/grenadeCatalog';
import { gearCyberwareDevice, wearCyberwareGear } from '../utils/gearCyberware';
import { useCatalogNotice } from './CatalogNotice';
import { addEquipmentToBackpack, BackpackEquipment, backpackCyberware, isSameGrenadeType, mergeGrenadeStack } from '../utils/backpack';
import { BackpackEquipmentSection } from './BackpackEquipmentSection';
import { addGearToInventory, gearErrorMessage, gearPrice } from '../utils/gear';
import { isAgentApp } from '../utils/agentApps';
import { AgentAppsSection } from './AgentAppsSection';
import {
  ChevronDown,
  Coins,
  Home,
  Plus,
  Search,
  ShoppingCart,
  Trash2,
  CreditCard,
  Utensils,
  X
} from 'lucide-react';

interface GearSectionProps {
  character: Character;
  onUpdateCharacter: (char: Character) => void;
  onAddRollResult?: (roll: RollResult) => void;
  lang: Language;
  onShop: () => void;
}

const ammunitionIds = new Set(AMMUNITION_CATALOG.map(item => item.id));
const isPackAmmo = (item: Partial<GearItem>) => !!item.catalogId && ammunitionIds.has(item.catalogId);
const isGearItemGrenade = (item: GearItem): boolean => {
  if (item.category === 'Grenade' || item.category === 'Thrown Grenade') return true;
  const name = item.name.toLowerCase();
  return name.includes('граната') || name.includes('grenade');
};

const LIFESTYLES: { id: string; nameRu: string; nameEn: string }[] = [
  { id: 'kibble', nameRu: 'На киббле (100 eb/мес)', nameEn: 'Kibble (100 eb/mo)' },
  { id: 'generic_prepak', nameRu: 'На обычных полуфабрикатах (300 eb/мес)', nameEn: 'Generic Prepak (300 eb/mo)' },
  { id: 'good_prepak', nameRu: 'На хороших полуфабрикатах (600 eb/мес)', nameEn: 'Good Prepak (600 eb/mo)' },
  { id: 'fresh_food', nameRu: 'На свежей еде (1 500 eb/мес)', nameEn: 'Fresh Food (1,500 eb/mo)' }
];

export const GearSection: React.FC<GearSectionProps> = ({
  character,
  onUpdateCharacter,
  onAddRollResult,
  lang, onShop
}) => {
  const t = translations[lang];
  const [place,setPlace]=useState('all');
  const [query,setQuery]=useState('');
  const places=[['',lang==='ru'?'При себе':'Carried'],['home',lang==='ru'?'Дома':'Home'],['vehicle',lang==='ru'?'В транспорте':'Vehicle']];
  const physicalGear = character.gear.filter(g => !isAgentApp(g));
  const visibleGear=physicalGear.filter(g=>(place==='all'||(g.storage??'')===place)
    && [g.name,g.category,g.notes].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
  const groups = places.map(([id,text])=>({
    id, text, items:visibleGear.filter(item=>(item.storage??'')===id)
  })).filter(group=>group.items.length);
  const location=(item:GearItem)=><div className="mt-1"><select className="bg-[var(--ui-canvas)] text-xs border border-[var(--ui-line)] rounded-md px-2 py-1 text-[var(--ui-text)]"
    aria-label={(lang==='ru'?'Где хранится ':'Storage ')+item.name} value={item.storage??''} disabled={!!item.wornOn}
    title={item.wornOn?(lang==='ru'?'Сначала снимите предмет':'Unequip first'):undefined}
    onChange={e=>{
      const storage=e.target.value as GearItem['storage']||undefined;
      onUpdateCharacter({...character,gear:character.gear.map(g=>g.id===item.id?{...g,storage}:g)});
    }}>{places.map(([id,text])=><option key={id} value={id}>{text}</option>)}</select></div>;
  const [showAddModal, setShowAddModal] = useState(false);
  const [error, setError] = useState('');
  const catalog = useCatalogNotice(lang);
  const [selectedEquipment, setSelectedEquipment] = useState<BackpackEquipment | undefined>();
  const backpackCount = physicalGear.length + character.weapons.filter(item => item.isEquipped === false).length + (character.spareArmor?.length ?? 0) + backpackCyberware(character).length;

  const [newItem, setNewItem] = useState<Partial<GearItem>>({
    name: '',
    category: 'Gear',
    quantity: 1,
    costEb: 0,
    notes: ''
  });

  const handleAddItem = (purchase = false) => {
    sfx.playClick();
    const item: GearItem = {
      ...newItem,
      id: '',
      name: newItem.name ?? '',
      category: newItem.category || 'Gear',
      quantity: newItem.quantity ?? 1,
      costEb: newItem.costEb ?? 0,
      notes: newItem.notes || ''
    };

    const result = selectedEquipment ? addEquipmentToBackpack(character, selectedEquipment, item, item.quantity, purchase) : addGearToInventory(character, item, item.quantity, purchase);
    if (!result.character) { setError(gearErrorMessage(result.error!, lang)); return; }
    onUpdateCharacter(result.character);
    setError('');
    catalog.added(item.name, item.quantity);
  };

  const handleDeleteItem = (itemId: string) => {
    sfx.playClick();
    const updated = character.gear.filter((g) => g.id !== itemId);
    onUpdateCharacter({ ...character, gear: updated });
  };

  const handleEquipGearGrenade = (item: GearItem) => {
    sfx.playClick();
    const updatedGear = item.quantity > 1
      ? character.gear.map(g => g.id === item.id ? { ...g, quantity: g.quantity - 1 } : g)
      : character.gear.filter(g => g.id !== item.id);

    const catalogMatch = GRENADE_CATALOG.find(g =>
      (item.catalogId && g.id === item.catalogId) ||
      g.name.toLowerCase() === item.name.toLowerCase() ||
      (item.name.toLowerCase().includes('smoke') && g.name.toLowerCase().includes('дымов')) ||
      (item.name.toLowerCase().includes('flashbang') && g.name.toLowerCase().includes('светошум')) ||
      (item.name.toLowerCase().includes('teargas') && g.name.toLowerCase().includes('слезоточи'))
    );

    const baseWeapon: Weapon = catalogMatch ? {
      ...catalogMatch,
      id: 'weap-gear-' + crypto.randomUUID(),
      catalogId: catalogMatch.id,
      notes: item.notes || catalogMatch.notes,
      currentAmmo: 1,
      magCapacity: 1,
      isEquipped: true
    } : {
      id: 'weap-gear-' + crypto.randomUUID(),
      name: item.name,
      category: 'Thrown Grenade',
      // Unknown/utility grenades are resolved manually. Do not invent a
      // generic 6d6 explosion for smoke, flashbang, tear gas, etc.
      damage: '',
      standardRof: 1,
      magCapacity: 1,
      currentAmmo: 1,
      ammoType: 'Grenade',
      skillId: 'athletics',
      concealable: true,
      consumable: true,
      canCrit: false,
      attackRequiresRoll: true,
      notes: item.notes,
      isEquipped: true
    };

    const charWithUpdatedGear = { ...character, gear: updatedGear };
    const existing = charWithUpdatedGear.weapons.find(
      w => w.isEquipped !== false && !w.sourceCyberwareId && isSameGrenadeType(w, baseWeapon)
    );
    if (existing) {
      onUpdateCharacter({
        ...charWithUpdatedGear,
        weapons: charWithUpdatedGear.weapons.map(w =>
          w.id === existing.id ? { ...w, ...mergeGrenadeStack(existing, 1, 1) } : w
        )
      });
    } else {
      onUpdateCharacter({
        ...charWithUpdatedGear,
        weapons: [...charWithUpdatedGear.weapons, baseWeapon]
      });
    }
  };

  const handleAdjustQuantity = (itemId: string, delta: number) => {
    sfx.playClick();
    const item = character.gear.find(item=>item.id===itemId);
    if (item && gearCyberwareDevice(item) && item.quantity>=1 && delta>0) {
      const result=addGearToInventory(character,item,1,false);
      if (result.character) onUpdateCharacter(result.character);
      return;
    }
    const updated = character.gear.map((g) => {
      if (g.id === itemId) {
        return { ...g, quantity: Math.max(0, g.quantity + delta), wornOn:g.quantity+delta<=0 ? undefined : g.wornOn };
      }
      return g;
    });
    onUpdateCharacter({ ...character, gear: updated });
  };

  return (
    <div className="inventory space-y-4">
      {/* Economy & Lifestyle Summary */}
      <div className="gear-finances">
        {/* Cash */}
        <div className="ui-panel p-3.5">
          <div className="flex items-center gap-1.5 font-semibold text-sm text-[var(--ui-money)] mb-1.5">
            <Coins size={15} />
            <span>{t.cash}</span>
          </div>
          <input
            type="number"
            key={character.id+':'+character.cashEb}
            aria-label={t.cash}
            min={0} step={1} required
            defaultValue={character.cashEb}
            onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur();}}
            onBlur={e=>{
              const cashEb=e.currentTarget.valueAsNumber;
              if(!Number.isSafeInteger(cashEb)||cashEb<0)e.currentTarget.value=String(character.cashEb);
              else if(cashEb!==character.cashEb)onUpdateCharacter({...character,cashEb});
            }}
            className="w-full bg-[var(--ui-canvas)] border border-[var(--ui-line)] rounded-lg px-3 py-1.5 text-[var(--ui-money)] font-orbitron font-bold text-lg sm:text-xl focus:border-[var(--ui-accent)] focus:outline-none"
          />
        </div>

        {/* Bank */}
        <div className="ui-panel p-3.5">
          <div className="flex items-center gap-1.5 font-semibold text-sm text-[var(--ui-info)] mb-1.5">
            <CreditCard size={15} />
            <span>{t.bank}</span>
          </div>
          <input
            type="number"
            key={character.id+':'+character.bankEb}
            aria-label={t.bank}
            min={0} step={1} required
            defaultValue={character.bankEb}
            onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur();}}
            onBlur={e=>{
              const bankEb=e.currentTarget.valueAsNumber;
              if(!Number.isSafeInteger(bankEb)||bankEb<0)e.currentTarget.value=String(character.bankEb);
              else if(bankEb!==character.bankEb)onUpdateCharacter({...character,bankEb});
            }}
            className="w-full bg-[var(--ui-canvas)] border border-[var(--ui-line)] rounded-lg px-3 py-1.5 text-[var(--ui-info)] font-orbitron font-bold text-lg sm:text-xl focus:border-[var(--ui-accent)] focus:outline-none"
          />
        </div>

        <details className="gear-home ui-panel">
          <summary>
            <span className="flex items-center gap-2"><Home size={15} className="text-[var(--ui-accent)]" />{lang==='ru'?'Быт и жильё':'Lifestyle and housing'}</span>
            <ChevronDown size={16} className="text-[var(--ui-muted)]" />
          </summary>
          <div className="grid gap-3 sm:grid-cols-2 px-3.5 pt-1">
            {/* Lifestyle */}
            <div className="ui-inset">
              <div className="flex items-center gap-1.5 font-semibold text-xs text-[var(--ui-money)] mb-1.5">
                <Utensils size={14} />
                <span>{t.lifestyle}</span>
              </div>
              <select
                value={(() => {
                  const matched = LIFESTYLES.find(ls => ls.nameRu === character.lifestyle || ls.nameEn === character.lifestyle);
                  return matched ? (lang === 'ru' ? matched.nameRu : matched.nameEn) : character.lifestyle;
                })()}
                onChange={(e) => onUpdateCharacter({ ...character, lifestyle: e.target.value })}
                className="w-full bg-[var(--ui-panel)] border border-[var(--ui-line)] rounded-lg px-2.5 py-2 text-sm text-[var(--ui-text)]"
              >
                {character.lifestyle && !LIFESTYLES.some(ls => ls.nameRu === character.lifestyle || ls.nameEn === character.lifestyle) && (
                  <option value={character.lifestyle}>{character.lifestyle}</option>
                )}
                {LIFESTYLES.map((ls) => {
                  const val = lang === 'ru' ? ls.nameRu : ls.nameEn;
                  return (
                    <option key={ls.id} value={val}>
                      {val}
                    </option>
                  );
                })}
              </select>
            </div>

            {/* Housing */}
            {(() => {
              const matchedHousing = findHousingOption(character.housing);
              const housingValue = matchedHousing ? housingLabel(matchedHousing, lang) : character.housing;
              return (
                <div className="ui-inset">
                  <div className="flex items-center gap-1.5 font-semibold text-xs text-[var(--ui-info)] mb-1.5">
                    <Home size={14} />
                    <span>{t.housing}</span>
                  </div>
                  <select
                    aria-label={t.housing}
                    value={housingValue}
                    onChange={(e) => {
                      const next = findHousingOption(e.target.value);
                      onUpdateCharacter({
                        ...character,
                        housing: e.target.value,
                        rentDueEb: next ? next.rentEb : character.rentDueEb,
                      });
                    }}
                    className="w-full bg-[var(--ui-panel)] border border-[var(--ui-line)] rounded-lg px-2.5 py-2 text-sm text-[var(--ui-text)]"
                  >
                    {character.housing && !matchedHousing && (
                      <option value={character.housing}>{character.housing}</option>
                    )}
                    {HOUSING_GROUPS.map((group) => (
                      <optgroup key={group.id} label={lang === 'ru' ? group.labelRu : group.labelEn}>
                        {HOUSING_OPTIONS.filter((h) => h.group === group.id).map((h) => {
                          const val = housingLabel(h, lang);
                          return (
                            <option key={h.id} value={val}>
                              {val}
                            </option>
                          );
                        })}
                      </optgroup>
                    ))}
                  </select>
                  {matchedHousing && (
                    <div className="mt-1.5 text-[11px] text-[var(--ui-muted)] leading-snug">
                      {housingMeta(matchedHousing, lang)}
                    </div>
                  )}
                </div>
              );
            })()}

          </div>
        </details>
      </div>

      {/* Gear Inventory Table */}
      <div className="ui-section">
        <div className="ui-heading">
          <h2 className="ui-section-slash">{lang==='ru'?'Инвентарь':'Inventory'} <small className="ui-badge">{backpackCount}</small></h2>
          <div className="ui-actions">
            <button onClick={onShop}><ShoppingCart size={15}/>{lang==='ru'?'Магазин':'Shop'}</button>
            <button
              onClick={() => {
                sfx.playClick();
                setShowAddModal(true);
                catalog.reset();
                setError('');
              }}
              className="primary"
            >
              <Plus size={15}/>{t.addGear}
            </button>
          </div>
        </div>

        <div className="gear-search">
          <label className="gear-search-box">
            <Search size={16} />
            <input type="search" aria-label={lang==='ru'?'Найти в рюкзаке':'Search backpack'} value={query} onChange={e=>setQuery(e.target.value)} placeholder={lang==='ru'?'Найти в рюкзаке':'Search backpack'}/>
          </label>
          <select aria-label={lang==='ru'?'Место хранения':'Storage'} className="bg-[var(--ui-canvas)] border border-[var(--ui-line)] px-3 py-2 rounded-lg text-[var(--ui-text)]" value={place} onChange={e=>setPlace(e.target.value)}>
            <option value="all">{lang==='ru'?'Все места':'All places'}</option>
            {places.map(([id,text])=><option key={id} value={id}>{text} ({physicalGear.filter(g=>(g.storage??'')===id).length})</option>)}
          </select>
        </div>
        {groups.length === 0 && (physicalGear.length ? <div className="ui-heading">
          <p role="status">{lang==='ru'?'Нет совпадений':'No matches'}</p>
          <button className="ui-btn" onClick={()=>{setPlace('all');setQuery('');}}>{lang==='ru'?'Сбросить':'Clear'}</button>
        </div> : <p>{lang==='ru'?'Рюкзак пуст':'Backpack is empty'}</p>)}
        {groups.map(({id,text,items})=><section className="gear-group" key={id}>
          <h3>{text} <small>· {items.length}</small></h3>
        {/* Desktop Table View (>= md) */}
        <div className="desktop-only hidden md:block overflow-x-auto touch-pan-x -mx-2 px-2 sm:mx-0 sm:px-0">
          <table className="w-full text-sm text-left border-collapse min-w-[620px]">
            <thead>
              <tr className="border-b border-[var(--ui-line)] text-[var(--ui-muted)] font-semibold text-xs">
                <th className="py-2.5 px-2.5">{t.itemName}</th>
                <th className="py-2.5 px-2.5">{lang === 'ru' ? 'Категория' : 'Category'}</th>
                <th className="py-2.5 px-2.5 text-center">{t.quantity}</th>
                <th className="py-2.5 px-2.5 text-right">{t.cost}</th>
                <th className="py-2.5 px-2.5">{t.notes}</th>
                <th className="py-2.5 px-2.5 text-right">{lang === 'ru' ? 'Действия' : 'Actions'}</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id} className="border-b border-[var(--ui-line)]/60">
                  <td className="py-2.5 px-2.5 font-semibold text-[var(--ui-text)]">{item.name}{location(item)}
                    {!item.storage&&gearCyberwareDevice(item) && <label className="block text-xs text-[var(--ui-info)] mt-2">{lang === 'ru' ? 'Ношение (надеть/снять — действие)' : 'Wear (equip/remove: Action)'}
                      <div className="mt-1"><select aria-label={`${lang === 'ru' ? 'Ношение' : 'Wear'}: ${item.name}`} value={item.wornOn ?? ''} onChange={event => onUpdateCharacter(wearCyberwareGear(character,item.id,event.target.value as GearItem['wornOn'] || undefined))} className="px-2 py-1 bg-[var(--ui-canvas)] border border-[var(--ui-border-info)] rounded-md text-[var(--ui-text)]">
                        <option value="">{lang === 'ru' ? 'В рюкзаке' : 'Stored'}</option>
                        {gearCyberwareDevice(item)!.sites.map(site => <option key={site} value={site}>{lang === 'ru' ? ({eyes:'На глазах',ears:'На ушах','left-arm':'Левая рука','right-arm':'Правая рука'}[site]) : site}</option>)}
                      </select></div>
                      <span className="block text-[var(--ui-muted)] mt-1 font-normal">{lang === 'ru' ? 'Слоты доступны в разделе имплантов. Опции внешнего устройства не снижают человечность.' : 'Mount options in Cyberware. External device options cause no Humanity loss.'}</span>
                    </label>}
                  </td>
                  <td className="py-2.5 px-2.5 text-[var(--ui-muted)]">{item.category === 'Ammunition' && lang === 'ru' ? 'Боеприпасы' : item.category}</td>
                  <td className="py-2.5 px-2.5 text-center">
                    <div className="inline-flex items-center gap-1.5 bg-[var(--ui-canvas)] px-1.5 py-0.5 rounded-lg border border-[var(--ui-line)] whitespace-nowrap">
                      <button
                        type="button"
                        aria-label={item.name+' -1'} onClick={() => handleAdjustQuantity(item.id, -1)}
                        className="w-7 h-7 flex items-center justify-center rounded hover:bg-[var(--ui-raised)] text-[var(--ui-muted)] hover:text-[var(--ui-text)] font-bold text-sm transition"
                      >
                        -
                      </button>
                      <span className="font-mono font-bold text-[var(--ui-text)] min-w-[26px] text-center whitespace-nowrap">
                        {item.quantity}
                        {isPackAmmo(item) && <span className="ml-1 text-xs text-[var(--ui-muted)]">{lang === 'ru' ? 'уп.' : 'packs'}</span>}
                      </span>
                      <button
                        type="button"
                        aria-label={item.name+' +1'} onClick={() => handleAdjustQuantity(item.id, 1)}
                        className="w-7 h-7 flex items-center justify-center rounded hover:bg-[var(--ui-raised)] text-[var(--ui-muted)] hover:text-[var(--ui-text)] font-bold text-sm transition"
                      >
                        +
                      </button>
                    </div>
                  </td>
                  <td className="py-2.5 px-2.5 text-right font-mono font-semibold text-[var(--ui-success)]">
                    {gearPrice(item, lang)}
                  </td>
                  <td className="py-2.5 px-2.5 text-[var(--ui-muted)] max-w-md">{item.notes.length > 160 ? <details><summary className="cursor-pointer">{item.notes.slice(0,100)}…</summary><p className="whitespace-pre-line mt-2">{item.notes}</p></details> : item.notes}</td>
                  <td className="py-2.5 px-2.5 text-right whitespace-nowrap">
                    {!item.storage&&isGearItemGrenade(item) && (
                      <button
                        type="button"
                        onClick={() => handleEquipGearGrenade(item)}
                        className="ui-btn info mr-2 min-h-[32px] py-1 px-2.5 text-xs"
                        title={lang === 'ru' ? 'Снарядить 1 шт. как оружие' : 'Equip 1 as weapon'}
                      >
                        {lang === 'ru' ? 'Снарядить' : 'Equip'}
                      </button>
                    )}
                    <button
                      type="button"
                      aria-label={(lang==='ru'?'Удалить ':'Delete ')+item.name} onClick={() => handleDeleteItem(item.id)}
                      className="ui-btn icon-btn min-h-[32px] min-w-[32px] text-[var(--ui-muted)] hover:text-[var(--ui-danger)]"
                    >
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Mobile Cards View (< md) */}
        <div className="mobile-only md:hidden space-y-2">
          {            items.map((item) => (
              <div key={item.id} className="bg-zinc-950 border border-zinc-800/80 rounded-lg p-2.5 space-y-2">
                {/* Header: Name, Category, Price, Equip Grenade, Delete */}
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-zinc-100 text-xs break-words leading-tight">{item.name}</div>
                    {location(item)}
                    <div className="flex items-center gap-2 mt-1 text-[10px]">
                      <span className="text-zinc-400">{item.category === 'Ammunition' && lang === 'ru' ? 'Боеприпасы' : item.category}</span>
                      <span className="font-mono font-bold text-emerald-400">{gearPrice(item, lang)}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {!item.storage&&isGearItemGrenade(item) && (
                      <button
                        onClick={() => handleEquipGearGrenade(item)}
                        className="px-2 py-1 rounded bg-cyan-950 text-cyan-300 text-[11px] font-semibold hover:bg-cyan-900 border border-cyan-800 transition active:scale-95 touch-manipulation"
                        title={lang === 'ru' ? 'Снарядить 1 шт. как оружие' : 'Equip 1 as weapon'}
                      >
                        {lang === 'ru' ? 'Снарядить' : 'Equip'}
                      </button>
                    )}
                    <button
                      aria-label={(lang==='ru'?'Удалить ':'Delete ')+item.name} onClick={() => handleDeleteItem(item.id)}
                      className="text-zinc-500 hover:text-red-400 p-1.5 rounded transition"
                      title={lang === 'ru' ? 'Удалить предмет' : 'Delete item'}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                {/* Wear selector if cyberware device */}
                {!item.storage&&gearCyberwareDevice(item) && (
                  <div className="text-[11px] text-cyan-300 bg-cyan-950/30 border border-cyan-900/60 rounded p-1.5">
                    <span className="font-semibold block mb-0.5">{lang === 'ru' ? 'Ношение (надеть/снять):' : 'Wear (equip/remove):'}</span>
                    <select
                      aria-label={`${lang === 'ru' ? 'Ношение' : 'Wear'}: ${item.name}`}
                      value={item.wornOn ?? ''}
                      onChange={event => onUpdateCharacter(wearCyberwareGear(character, item.id, event.target.value as GearItem['wornOn'] || undefined))}
                      className="w-full p-1 bg-zinc-950 border border-cyan-800 rounded text-xs text-zinc-200"
                    >
                      <option value="">{lang === 'ru' ? 'В рюкзаке' : 'Stored'}</option>
                      {gearCyberwareDevice(item)!.sites.map(site => (
                        <option key={site} value={site}>
                          {lang === 'ru' ? ({eyes:'На глазах', ears:'На ушах', 'left-arm':'Левая рука', 'right-arm':'Правая рука'}[site]) : site}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Bottom row: Quantity stepper & Notes */}
                <div className="grid gap-2 pt-1.5 border-t border-zinc-900 text-sm">
                  <div className="inline-flex items-center gap-1.5 bg-zinc-900 px-2 py-1 rounded border border-zinc-800">
                    <span className="text-[10px] text-zinc-400 uppercase font-semibold mr-0.5">{t.quantity}:</span>
                    <button
                      aria-label={item.name+' -1'} onClick={() => handleAdjustQuantity(item.id, -1)}
                      className="w-6 h-6 flex items-center justify-center text-zinc-300 hover:text-white font-bold text-sm bg-zinc-800 rounded active:scale-95 touch-manipulation"
                    >
                      -
                    </button>
                    <span className="font-bold text-white min-w-[18px] text-center font-mono">
                      {item.quantity}
                      {isPackAmmo(item) && <span className="ml-0.5 text-[10px] text-zinc-400">{lang === 'ru' ? 'уп.' : 'pk'}</span>}
                    </span>
                    <button
                      aria-label={item.name+' +1'} onClick={() => handleAdjustQuantity(item.id, 1)}
                      className="w-6 h-6 flex items-center justify-center text-zinc-300 hover:text-white font-bold text-sm bg-zinc-800 rounded active:scale-95 touch-manipulation"
                    >
                      +
                    </button>
                  </div>

                  {item.notes && (
                    <div className="min-w-0">
                      {item.notes.length > 40 ? (
                        <details className="text-[11px] text-zinc-400 inline-block text-left">
                          <summary className="cursor-pointer">{item.notes.slice(0, 30)}…</summary>
                          <p className="whitespace-pre-line mt-1 p-1.5 bg-zinc-900 rounded border border-zinc-800 text-[11px] text-zinc-300">{item.notes}</p>
                        </details>
                      ) : (
                        <span className="text-[11px] text-zinc-400 block">{item.notes}</span>
                      )}
                    </div>
                  )}
                </div>
              </div>
          ))}
        </div>
        </section>)}
      </div>

      {/* Agent Apps Subsection (DLC: All About Agents) */}
      <AgentAppsSection
        character={character}
        onUpdateCharacter={onUpdateCharacter}
        onAddRollResult={onAddRollResult}
        lang={lang}
      />

      {/* Add Gear Modal */}
      <BackpackEquipmentSection character={character} lang={lang} onUpdateCharacter={onUpdateCharacter} />
      {showAddModal && (
        <Modal label={lang === 'ru' ? 'Каталог снаряжения' : 'Gear catalog'} onClose={() => setShowAddModal(false)}>
          <div className="ui-modal-shell wide">
            <div className="ui-modal-head">
              <h3>{lang === 'ru' ? 'Каталог снаряжения' : 'Gear catalog'}</h3>
              <button
                type="button"
                aria-label={lang === 'ru' ? 'Закрыть каталог' : 'Close catalog'}
                onClick={() => setShowAddModal(false)}
                className="ui-btn icon-btn"
              >
                <X size={18} />
              </button>
            </div>
            <div className="ui-modal-body">

            <GearCatalogBrowser lang={lang} selectedId={newItem.catalogId} onSelect={(item, equipment) => { setNewItem({ ...item, quantity: newItem.quantity ?? 1 }); setSelectedEquipment(equipment); setError(''); }} />

            <div className="ui-inset space-y-1.5 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2"><p className="font-semibold text-[var(--ui-info)]">{newItem.name ? `${lang === 'ru' ? 'Выбран' : 'Selected'}: ${newItem.name}` : (lang === 'ru' ? 'Выберите предмет' : 'Choose an item')}</p>{newItem.name && <span className="ui-badge money">{gearPrice({ costEb: newItem.costEb ?? 0, billingPeriod: newItem.billingPeriod }, lang)}</span>}</div>
              <p className="text-xs text-[var(--ui-muted)] whitespace-pre-line max-h-24 overflow-y-auto">{newItem.notes || (lang === 'ru' ? 'Выберите карточку из каталога или заполните свой предмет ниже.' : 'Choose a catalog card or enter a custom item below.')}</p>
              {newItem.sourceUrl && <a href={newItem.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-block text-xs text-[var(--ui-info)] underline">Data Pool ↗</a>}
            </div>

            <details className="space-y-3">
              <summary className="text-sm text-[var(--ui-muted)] cursor-pointer font-medium">{lang === 'ru' ? 'Изменить параметры / свой предмет' : 'Edit parameters / custom item'}</summary>
              <div className="grid gap-3 pt-2">
                <label className="ui-field">
                  <span>{t.itemName}</span>
                  <input
                    aria-label={lang === 'ru' ? 'Название предмета' : 'Item name'}
                    type="text"
                    value={newItem.name}
                    onChange={(e) => setNewItem({ ...newItem, name: e.target.value })}
                  />
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="ui-field">
                    <span>{lang === 'ru' ? 'Категория' : 'Category'}</span>
                    <input
                      aria-label={lang === 'ru' ? 'Категория предмета' : 'Item category'}
                      disabled={!!selectedEquipment}
                      type="text"
                      value={newItem.category}
                      onChange={(e) => setNewItem({ ...newItem, category: e.target.value })}
                    />
                  </label>

                  <label className="ui-field">
                    <span>{t.cost} (eb)</span>
                    <input
                      aria-label={lang === 'ru' ? 'Цена предмета' : 'Item price'}
                      type="number"
                      min="0"
                      value={newItem.costEb}
                      onChange={(e) => setNewItem({ ...newItem, costEb: Number(e.target.value), priceLabel: undefined })}
                    />
                  </label>
                </div>

                <label className="ui-field">
                  <span>{t.notes}</span>
                  <textarea
                    aria-label={lang === 'ru' ? 'Описание предмета' : 'Item description'}
                    rows={3}
                    value={newItem.notes}
                    onChange={(e) => setNewItem({ ...newItem, notes: e.target.value })}
                  />
                </label>
              </div>
            </details>

            <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
              <label className="flex items-center gap-2 text-[var(--ui-muted)]">{isPackAmmo(newItem) ? (lang === 'ru' ? 'Количество упаковок' : 'Number of packs') : (lang === 'ru' ? 'Количество' : 'Quantity')} <input aria-label={lang === 'ru' ? 'Количество предметов' : 'Item quantity'} type="number" min="1" max="999" step="1" value={newItem.quantity ?? 1} onChange={event => { setNewItem({ ...newItem, quantity: Number(event.target.value) }); setError(''); }} className="w-20 bg-[var(--ui-canvas)] border border-[var(--ui-line)] px-2.5 py-1.5 rounded-lg text-[var(--ui-text)]" /></label>
              <span className="font-mono text-xs text-[var(--ui-muted)]">{lang === 'ru' ? 'Итого' : 'Total'}: <b className="text-[var(--ui-money)]">{((newItem.costEb ?? 0) * (newItem.quantity ?? 1)).toLocaleString(lang)} eb</b>{newItem.billingPeriod === 'monthly' ? (lang === 'ru' ? ' за первый месяц' : ' for the first month') : ''} · {lang === 'ru' ? 'Наличные' : 'Cash'}: {character.cashEb.toLocaleString(lang)} eb</span>
            </div>
            {isPackAmmo(newItem) && <p className="ui-alert money">{lang === 'ru' ? 'Размер упаковки указан в названии. Ракеты — поштучно. Запасы и перезарядка учитываются вручную.' : 'Pack size is shown in the name. Rockets are individual rounds. Track reserve ammo and reloads manually.'}</p>}
            <p className="text-xs text-[var(--ui-muted)]">{lang === 'ru' ? 'Добавление без покупки не списывает eb. Покупка оплачивается из наличных; подписки — за первый месяц.' : 'Adding owned gear does not charge eb. Purchases use cash; subscriptions charge the first month.'}</p>
            {error && <p role="alert" className="ui-alert">{error}</p>}
            {catalog.notice}
            </div>

            <div className="ui-modal-foot">
              <button type="button" onClick={() => setShowAddModal(false)} className="ui-btn">
                {lang === 'ru' ? 'Закрыть' : 'Close'}
              </button>
              <button type="button" onClick={() => handleAddItem(false)} className="ui-btn subtle">
                {lang === 'ru' ? 'Добавить без покупки' : 'Add owned gear'}
              </button>
              <button type="button" onClick={() => handleAddItem(true)} className="ui-btn primary">
                {lang === 'ru' ? 'Купить' : 'Buy'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
