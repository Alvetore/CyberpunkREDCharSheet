import React, { useState, useMemo, useEffect } from 'react';
import { Character } from '../types/character';
import { Language } from '../locales/i18n';
import { sfx } from '../utils/audio';
import { availableVehicleUpgrades } from '../utils/vehicles';
import { gearPrice } from '../utils/gear';
import { checkout,previewImplant,sourceOf,type UnifiedShopItem,type OrderLine } from '../utils/shop';
import { 
  DATAPOOL_WEAPONS, 
  DATAPOOL_ARMORS, 
  DATAPOOL_CYBERWARE, 
  DATAPOOL_GEAR,
  CatalogWeaponItem,
  CatalogArmorItem,
  CatalogCyberwareItem,
  CatalogGearItem
} from '../data/datapoolCatalog';
import { DATAPOOL_GEAR_SECTIONS as GEAR_SECTIONS } from '../data/datapoolCatalog';
import {
  DATAPOOL_ALL_VEHICLES,
  DATAPOOL_VEHICLE_UPGRADES,
  CatalogVehicleItem,
  CatalogVehicleUpgrade
} from '../data/datapoolVehicles';
import { 
  ShoppingCart, 
  X, 
  Search, 
  Crosshair, 
  Shield, 
  Cpu, 
  Package, 
  Coins, 
  Check, 
  ChevronDown, 
  ChevronUp,
  AlertCircle,
  ExternalLink,
  Plus,
  Minus,
  Sparkles,
  Car
} from 'lucide-react';

interface DataPoolShopModalProps {
  isOpen: boolean;
  onClose: () => void;
  character: Character;
  onUpdateCharacter: (char: Character) => void;
  lang: Language;
  initialCategory?: 'all' | 'weapons' | 'armor' | 'cyberware' | 'gear' | 'vehicles';
}

type ShopTab = 'all' | 'weapons' | 'armor' | 'cyberware' | 'gear' | 'vehicles';

export const DataPoolShopModal: React.FC<DataPoolShopModalProps> = ({
  isOpen,
  onClose,
  character,
  onUpdateCharacter,
  lang,
  initialCategory = 'all'
}) => {
  const [activeTab, setActiveTab] = useState<ShopTab>(initialCategory);
  const [vehicleSubFilter, setVehicleSubFilter] = useState<'all' | 'Ground' | 'Sea' | 'Air' | 'Bicycle' | 'upgrades'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [gearSubFilter, setGearSubFilter] = useState('all');
  const [sortBy, setSortBy] = useState<'default' | 'price_asc' | 'price_desc'>('default');
  const [isFreeMode, setIsFreeMode] = useState(false);
  const [expandedItemId, setExpandedItemId] = useState<string | null>(null);
  const [purchaseSuccessMessage, setPurchaseSuccessMessage] = useState<string | null>(null);
  const [vehicleUpgradeTargets, setVehicleUpgradeTargets] = useState<Record<string, string>>({});
  const ru=lang==='ru';
  const [cart,setCart]=useState<OrderLine[]>([]);
  const [compare,setCompare]=useState<UnifiedShopItem[]>([]);
  const [maxPrice,setMaxPrice]=useState('');
  const [source,setSource]=useState('');
  const [affordable,setAffordable]=useState(false);
  const [compatible,setCompatible]=useState(false);
  const [wished,setWished]=useState(false);
  const [review,setReview]=useState(false);
  const wishlist=character.wishlist??[];
  const total=isFreeMode?0:cart.reduce((sum,row)=>sum+row.item.costEb,0);

  const [prevCat, setPrevCat] = useState(initialCategory);
  if (initialCategory !== prevCat) {
    setPrevCat(initialCategory);
    setActiveTab(initialCategory);
  }

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialCategory);
      setIsFreeMode(false);
      setSearchQuery('');
    }
  }, [isOpen, initialCategory]);

  // Normalize all items into a unified list
  const allItems: UnifiedShopItem[] = useMemo(() => {
    if (!isOpen) return [];
    const list: UnifiedShopItem[] = [];

    // Weapons
    DATAPOOL_WEAPONS.forEach((w) => {
      list.push({
        id: 'shop-' + w.id,
        originalId: w.id,
        name: w.name,
        type: 'weapon',
        categoryLabel: lang === 'ru' ? `Оружие (${w.category})` : `Weapon (${w.category})`,
        costEb: w.costEb,
        description: w.notes,
        weaponData: w
      });
    });

    // Armors
    DATAPOOL_ARMORS.forEach((a) => {
      list.push({
        id: 'shop-' + a.id,
        originalId: a.id,
        name: a.name,
        type: 'armor',
        categoryLabel: a.location === 'shield' ? (lang === 'ru' ? 'Щит' : 'Shield') : a.location === 'head' ? (lang === 'ru' ? 'Шлем' : 'Helmet') : (lang === 'ru' ? 'Броня' : 'Armor'),
        costEb: a.costEb,
        description: a.notes || (lang === 'ru' ? `ОС: ${a.spMax}, Штраф: ${a.penalty}` : `SP: ${a.spMax}, Penalty: ${a.penalty}`),
        armorData: a
      });
    });

    // Cyberware
    DATAPOOL_CYBERWARE.forEach((c) => {
      list.push({
        id: 'shop-' + c.id,
        originalId: c.id,
        name: c.name,
        type: 'cyberware',
        categoryLabel: lang === 'ru' ? `Имплант (${c.category})` : `Cyberware (${c.category})`,
        costEb: c.costEb,
        description: c.description,
        cyberwareData: c
      });
    });

    // Gear
    DATAPOOL_GEAR.forEach((g) => {
      list.push({
        id: 'shop-' + g.id,
        originalId: g.id,
        name: g.name,
        type: 'gear',
        categoryLabel: GEAR_SECTIONS.find(section => section.id === g.section)?.[lang] ?? g.category,
        costEb: g.costEb,
        description: g.notes,
        gearData: g
      });
    });

    // Vehicles
    DATAPOOL_ALL_VEHICLES.forEach((v) => {
      const catRu = v.category === 'Ground' ? 'Наземный' : v.category === 'Sea' ? 'Водный' : v.category === 'Air' ? 'Воздушный' : 'Велосипед';
      list.push({
        id: 'shop-' + v.id,
        originalId: v.id,
        name: lang === 'ru' ? v.name : (v.nameEn || v.name),
        type: 'vehicle',
        categoryLabel: lang === 'ru' ? `Транспорт (${catRu})` : `Vehicle (${v.category})`,
        costEb: v.costEb,
        description: lang === 'ru' ? v.descriptionRu : (v.descriptionEn || v.descriptionRu),
        vehicleData: v
      });
    });

    // Vehicle Upgrades
    DATAPOOL_VEHICLE_UPGRADES.forEach((u) => {
      list.push({
        id: 'shop-' + u.id,
        originalId: u.id,
        name: lang === 'ru' ? u.nameRu : u.nameEn,
        type: 'vehicle_upgrade',
        categoryLabel: lang === 'ru' ? 'Модернизация ТС' : 'Vehicle Upgrade',
        costEb: u.costEb,
        description: lang === 'ru'
          ? `${u.descriptionRu} (Подходит: ${u.applicableCategory}, Ранг: ${u.nomadRank})`
          : `${u.descriptionEn} (Applicable: ${u.applicableCategory}, Rank: ${u.nomadRank})`,
        vehicleUpgradeData: u
      });
    });

    return list;
  }, [lang, isOpen]);

  const sources=useMemo(()=>Array.from(new Set(allItems.map(sourceOf))).sort(),[allItems]);
  const previews=useMemo(()=>new Map(allItems.flatMap(item=>
    item.cyberwareData&&(compatible||expandedItemId===item.id||compare.some(i=>i.id===item.id))?
      [[item.id,previewImplant(character,item.cyberwareData,lang)] as const]:[]
  )),[allItems,compatible,expandedItemId,compare,character,lang]);
  // Filtered and sorted items
  const filteredItems = useMemo(() => {
    if (!isOpen) return [];
    return allItems.filter((item) => {
      // Category filter
      if (activeTab === 'weapons' && item.type !== 'weapon') return false;
      if (activeTab === 'armor' && item.type !== 'armor') return false;
      if (activeTab === 'cyberware' && item.type !== 'cyberware') return false;
      if (activeTab === 'gear' && item.type !== 'gear') return false;
      if (activeTab === 'gear' && gearSubFilter !== 'all' && item.gearData?.section !== gearSubFilter) return false;
      if (activeTab === 'vehicles') {
        if (item.type !== 'vehicle' && item.type !== 'vehicle_upgrade') return false;
        if (vehicleSubFilter === 'upgrades' && item.type !== 'vehicle_upgrade') return false;
        if (vehicleSubFilter !== 'all' && vehicleSubFilter !== 'upgrades') {
          if (item.type !== 'vehicle' || item.vehicleData?.category !== vehicleSubFilter) return false;
        }
      }

      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesName = item.name.toLowerCase().includes(q);
        const matchesDesc = item.description.toLowerCase().includes(q);
        const matchesCat = item.categoryLabel.toLowerCase().includes(q);
        if (!matchesName && !matchesDesc && !matchesCat) return false;
      }

      if(maxPrice!==''&&item.costEb>Number(maxPrice))return false;
      if(affordable&&item.costEb>character.cashEb)return false;
      if(source&&sourceOf(item)!==source)return false;
      if(wished&&!wishlist.includes(item.id))return false;
      if(compatible) {
        if(item.cyberwareData)return previews.get(item.id)?.compatible===true;
        if(item.vehicleUpgradeData)return character.vehicles?.some(v=>availableVehicleUpgrades(character,v).some(u=>u.id===item.originalId));
      }
      return true;
    }).sort((a, b) => {
      if (sortBy === 'price_asc') return a.costEb - b.costEb;
      if (sortBy === 'price_desc') return b.costEb - a.costEb;
      return 0;
    });
  }, [allItems, activeTab, vehicleSubFilter, gearSubFilter, searchQuery, sortBy,maxPrice,affordable,source,wished,character,compatible,previews]);

  if (!isOpen) return null;

  const handleAdjustCash = (delta: number) => {
    sfx.playClick();
    const updatedCash = Math.max(0, character.cashEb + delta);
    onUpdateCharacter({ ...character, cashEb: updatedCash });
  };

  const purchase = (lines:OrderLine[]) => {
    const result=checkout(character,lines,isFreeMode,lang);
    if(typeof result==='string'){alert(result);return false;}
    onUpdateCharacter(result);
    sfx.playCritSuccess();
    setPurchaseSuccessMessage((ru?'Куплено · ':'Purchased · ')+lines.map(l=>l.item.name).join(', ')+' (−'+(character.cashEb-result.cashEb)+' eb)');
    return true;
  };
  const handleBuyItem = (item:UnifiedShopItem,target?:string) => purchase([{item,target}]);

  return (
    <div role="dialog" aria-modal="true" aria-label="DataPool" className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
      <div className="bg-zinc-900 border border-red-900/80 rounded-xl w-full max-w-4xl max-h-[94dvh] sm:max-h-[92vh] flex flex-col shadow-2xl overflow-y-auto">
        
        {/* Top Header */}
        <div className="bg-zinc-950 px-4 py-3 border-b border-zinc-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="hidden sm:block p-2 bg-red-950/60 border border-red-600 rounded text-red-500">
              <ShoppingCart size={20} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-orbitron font-bold text-base sm:text-lg text-red-500 uppercase tracking-wider">
                  {lang === 'ru' ? 'Рынок Найт-Сити · DataPool' : 'Night Market · DataPool'}
                </h2>
                <span className="hidden sm:inline text-[10px] bg-red-950 text-red-300 border border-red-800 px-1.5 py-0.5 rounded font-mono">
                  {lang === 'ru' ? '500+ предметов' : '500+ items'}
                </span>
              </div>
              <span className="hidden sm:block text-[11px] text-zinc-400">
                {lang === 'ru'
                  ? 'Каталог снаряжения, оружия, брони и имплантов из датапула CPR'
                  : 'Official catalog of gear, weapons, armor and implants'}
              </span>
            </div>
          </div>

          <button
            onClick={() => {
              sfx.playClick();
              onClose();
            }}
            className="text-zinc-400 hover:text-white p-1.5 rounded-lg hover:bg-zinc-800 transition min-w-[36px] min-h-[36px] flex items-center justify-center"
          >
            <X size={20} />
          </button>
        </div>

        {/* Currency & Quick Tools Bar */}
        <div className="bg-zinc-950/80 px-4 py-2.5 border-b border-zinc-800 flex flex-wrap items-center justify-between gap-3 text-xs">
          {/* Character Balance */}
          <div className="flex items-center gap-2 flex-wrap">
            <Coins size={16} className="text-yellow-400" />
            <span className="text-zinc-400 font-semibold">{lang === 'ru' ? 'Баланс персонажа:' : 'Cash balance:'}</span>
            <span className="font-orbitron font-bold text-yellow-400 text-sm">
              {character.cashEb} eb
            </span>

            {/* Quick cash adjust */}
            <div className="flex items-center gap-1 ml-1 sm:ml-2">
              <button
                onClick={() => handleAdjustCash(100)}
                className="px-2 py-1 min-h-[28px] min-w-[38px] bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 rounded text-[10px] text-zinc-300 font-mono flex items-center justify-center transition"
                title="+100 eb"
              >
                +100
              </button>
              <button
                onClick={() => handleAdjustCash(500)}
                className="px-2 py-1 min-h-[28px] min-w-[38px] bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 rounded text-[10px] text-zinc-300 font-mono flex items-center justify-center transition"
                title="+500 eb"
              >
                +500
              </button>
              <button
                onClick={() => handleAdjustCash(-100)}
                disabled={character.cashEb < 100}
                className="px-2 py-1 min-h-[28px] min-w-[38px] bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 rounded text-[10px] text-zinc-300 font-mono disabled:opacity-30 flex items-center justify-center transition"
                title="-100 eb"
              >
                -100
              </button>
            </div>
          </div>

          {/* GM Mode toggle */}
          <label className="flex items-center gap-2 cursor-pointer text-zinc-300 select-none">
            <input
              type="checkbox"
              checked={isFreeMode}
              onChange={(e) => {
                sfx.playClick();
                setIsFreeMode(e.target.checked);
              }}
              className="accent-red-500 rounded cursor-pointer"
            />
            <span className="text-[11px] text-zinc-400">
              {lang === 'ru' ? 'Режим ГМ (бесплатная выдача)' : 'GM Mode (Free add)'}
            </span>
          </label>
        </div>

        {/* Purchase Notification Banner */}
        {purchaseSuccessMessage && (
          <div role="status" aria-live="polite" className="bg-emerald-950 border-b border-emerald-800 px-4 py-2 flex items-center gap-2 text-xs text-emerald-300 animate-fade-in">
            <Check size={14} className="text-emerald-400 shrink-0" />
            <span className="font-semibold line-clamp-2">{purchaseSuccessMessage}</span>
          </div>
        )}

        {/* Search & Tabs Controls */}
        <div className="p-3 sm:p-4 bg-zinc-900 border-b border-zinc-800 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            {/* Search Box */}
            <div className="relative flex-1 min-w-[200px]">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
              <input
                type="text"
                placeholder={lang === 'ru' ? 'Поиск по названию или описанию...' : 'Search items...'}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-lg pl-8 pr-8 py-2 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-red-500 min-h-[38px]"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-white"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            {/* Sort Select */}
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-2 text-xs text-zinc-200 focus:outline-none focus:border-red-500 min-h-[38px]"
            >
              <option value="default">{lang === 'ru' ? 'Сортировка: По умолчанию' : 'Sort: Default'}</option>
              <option value="price_asc">{lang === 'ru' ? 'Сначала дешевые' : 'Price: Low to High'}</option>
              <option value="price_desc">{lang === 'ru' ? 'Сначала дорогие' : 'Price: High to Low'}</option>
            </select>
          </div>

          {/* Category Tabs */}
          <div className="flex items-center gap-1.5 text-xs overflow-x-auto touch-pan-x scrollbar-none pb-1 -mb-1">
            <button
              onClick={() => {
                sfx.playClick();
                setActiveTab('all');
              }}
              className={`px-3 py-1.5 rounded font-bold transition flex items-center gap-1.5 shrink-0 min-h-[36px] ${
                activeTab === 'all'
                  ? 'bg-red-600 text-white shadow-md'
                  : 'bg-zinc-950 text-zinc-400 hover:text-zinc-200 border border-zinc-800'
              }`}
            >
              <span>{lang === 'ru' ? 'Все товары' : 'All'}</span>
              <span className="text-[10px] opacity-75">({allItems.length})</span>
            </button>

            <button
              onClick={() => {
                sfx.playClick();
                setActiveTab('weapons');
              }}
              className={`px-3 py-1.5 rounded font-bold transition flex items-center gap-1.5 shrink-0 min-h-[36px] ${
                activeTab === 'weapons'
                  ? 'bg-red-600 text-white shadow-md'
                  : 'bg-zinc-950 text-zinc-400 hover:text-zinc-200 border border-zinc-800'
              }`}
            >
              <Crosshair size={13} />
              <span>{lang === 'ru' ? 'Оружие' : 'Weapons'}</span>
              <span className="text-[10px] opacity-75">({DATAPOOL_WEAPONS.length})</span>
            </button>

            <button
              onClick={() => {
                sfx.playClick();
                setActiveTab('armor');
              }}
              className={`px-3 py-1.5 rounded font-bold transition flex items-center gap-1.5 shrink-0 min-h-[36px] ${
                activeTab === 'armor'
                  ? 'bg-red-600 text-white shadow-md'
                  : 'bg-zinc-950 text-zinc-400 hover:text-zinc-200 border border-zinc-800'
              }`}
            >
              <Shield size={13} />
              <span>{lang === 'ru' ? 'Броня и щиты' : 'Armor & Shields'}</span>
              <span className="text-[10px] opacity-75">({DATAPOOL_ARMORS.length})</span>
            </button>

            <button
              onClick={() => {
                sfx.playClick();
                setActiveTab('cyberware');
              }}
              className={`px-3 py-1.5 rounded font-bold transition flex items-center gap-1.5 shrink-0 min-h-[36px] ${
                activeTab === 'cyberware'
                  ? 'bg-cyan-600 text-white shadow-md'
                  : 'bg-zinc-950 text-zinc-400 hover:text-zinc-200 border border-zinc-800'
              }`}
            >
              <Cpu size={13} />
              <span>{lang === 'ru' ? 'Киберимпланты' : 'Cyberware'}</span>
              <span className="text-[10px] opacity-75">({DATAPOOL_CYBERWARE.length})</span>
            </button>

            <button
              onClick={() => {
                sfx.playClick();
                setActiveTab('gear');
              }}
              className={`px-3 py-1.5 rounded font-bold transition flex items-center gap-1.5 shrink-0 min-h-[36px] ${
                activeTab === 'gear'
                  ? 'bg-yellow-600 text-black shadow-md'
                  : 'bg-zinc-950 text-zinc-400 hover:text-zinc-200 border border-zinc-800'
              }`}
            >
              <Package size={13} />
              <span>{lang === 'ru' ? 'Снаряжение' : 'Gear & Items'}</span>
              <span className="text-[10px] opacity-75">({DATAPOOL_GEAR.length})</span>
            </button>

            <button
              onClick={() => {
                sfx.playClick();
                setActiveTab('vehicles');
              }}
              className={`px-3 py-1.5 rounded font-bold transition flex items-center gap-1.5 shrink-0 min-h-[36px] ${
                activeTab === 'vehicles'
                  ? 'bg-amber-600 text-white shadow-md'
                  : 'bg-zinc-950 text-zinc-400 hover:text-zinc-200 border border-zinc-800'
              }`}
            >
              <Car size={13} />
              <span>{lang === 'ru' ? 'Транспорт' : 'Vehicles'}</span>
              <span className="text-[10px] opacity-75">({DATAPOOL_ALL_VEHICLES.length + DATAPOOL_VEHICLE_UPGRADES.length})</span>
            </button>
          </div>

          {activeTab === 'gear' && <nav aria-label={lang === 'ru' ? 'Разделы снаряжения' : 'Gear sections'} className="flex flex-wrap gap-1.5">
            {[{ id: 'all', ru: 'Все разделы', en: 'All sections' }, ...GEAR_SECTIONS].map(section => <button key={section.id} aria-pressed={gearSubFilter === section.id} onClick={() => setGearSubFilter(section.id)} className={`px-2.5 py-1.5 rounded text-[11px] border ${gearSubFilter === section.id ? 'bg-cyan-950 border-cyan-600 text-cyan-200' : 'bg-zinc-950 border-zinc-800 text-zinc-400'}`}>{section[lang]}</button>)}
          </nav>}

          {/* Sub-filters for Vehicles */}
          {activeTab === 'vehicles' && (
            <div className="flex items-center gap-1.5 overflow-x-auto touch-pan-x scrollbar-none pt-1">
              <span className="text-[11px] text-zinc-400 font-semibold shrink-0">
                {lang === 'ru' ? 'Категория:' : 'Type:'}
              </span>
              {[
                { key: 'all', labelRu: 'Все', labelEn: 'All' },
                { key: 'Ground', labelRu: 'Наземный', labelEn: 'Ground' },
                { key: 'Sea', labelRu: 'Водный', labelEn: 'Sea' },
                { key: 'Air', labelRu: 'Воздушный', labelEn: 'Air' },
                { key: 'Bicycle', labelRu: 'Велосипеды', labelEn: 'Bicycles' },
                { key: 'upgrades', labelRu: 'Модернизации', labelEn: 'Upgrades' },
              ].map((sub) => (
                <button
                  key={sub.key}
                  onClick={() => {
                    sfx.playClick();
                    setVehicleSubFilter(sub.key as any);
                  }}
                  className={`px-2.5 py-1 rounded text-[11px] font-semibold transition shrink-0 ${
                    vehicleSubFilter === sub.key
                      ? 'bg-amber-500 text-black font-bold shadow'
                      : 'bg-zinc-950 text-zinc-400 hover:text-zinc-200 border border-zinc-800'
                  }`}
                >
                  {lang === 'ru' ? sub.labelRu : sub.labelEn}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Items List Content */}
        <div className="flex-1 min-h-48 overflow-y-auto p-3 sm:p-4 space-y-2.5">
          <details className="text-sm border border-zinc-700 rounded p-2">
            <summary className="cursor-pointer">{ru?'Фильтры и избранное':'Filters and wishlist'} · {filteredItems.length}</summary>
            <div className="flex flex-wrap gap-3 items-center mt-2">
              <input type="number" min={0} className="bg-zinc-950 w-32 p-2 rounded" placeholder={ru?'До, eb':'Max eb'} value={maxPrice} onChange={e=>setMaxPrice(e.target.value)}/>
              <select aria-label={ru?'Источник':'Source'} className="bg-zinc-950 p-2 rounded max-w-full" value={source} onChange={e=>setSource(e.target.value)}>
                <option value="">{ru?'Все источники':'All sources'}</option>
                {sources.map(s=><option key={s}>{s}</option>)}
              </select>
              <label><input type="checkbox" checked={affordable} onChange={e=>setAffordable(e.target.checked)}/> {ru?'По карману':'Affordable'}</label>
              <label><input type="checkbox" checked={compatible} onChange={e=>setCompatible(e.target.checked)}/> {ru?'Совместимые импланты и улучшения':'Compatible implants and upgrades'}</label>
              <label><input type="checkbox" checked={wished} onChange={e=>setWished(e.target.checked)}/> {ru?'Избранное':'Wishlist'} ({wishlist.length})</label>
              <button className="underline" onClick={()=>{setMaxPrice('');setSource('');setWished(false);setCompatible(false);setAffordable(false);}}>{ru?'Сбросить':'Reset'}</button>
            </div>
          </details>
          {filteredItems.length === 0 ? (
            <div className="text-center py-12 text-zinc-500 space-y-2">
              <Package size={36} className="mx-auto text-zinc-600" />
              <p className="text-sm">
                {lang === 'ru' ? 'Товаров по данному запросу не найдено' : 'No items found matching query'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {filteredItems.map((item) => {
                const canAfford = isFreeMode || character.cashEb >= item.costEb;
                const isExpanded = expandedItemId === item.id;
                const compatibleVehicles = item.type === 'vehicle_upgrade' && item.vehicleUpgradeData
                  ? (character.vehicles ?? []).filter(vehicle =>
                      availableVehicleUpgrades(character, vehicle).some(upgrade => upgrade.id === item.vehicleUpgradeData!.id))
                  : [];
                const selectedVehicleId = item.type === 'vehicle_upgrade'
                  ? (compatibleVehicles.some(vehicle => vehicle.id === vehicleUpgradeTargets[item.id])
                      ? vehicleUpgradeTargets[item.id]
                      : compatibleVehicles[0]?.id || '')
                  : '';
                const canBuy = canAfford && (item.type !== 'vehicle_upgrade' || !!selectedVehicleId);

                return (
                  <div
                    key={item.id}
                    className="bg-zinc-950 border border-zinc-800 hover:border-zinc-700 rounded-lg p-3 flex flex-col justify-between transition group"
                  >
                    <div>
                      {/* Item Title & Cost Header */}
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-bold text-xs sm:text-sm text-zinc-100 group-hover:text-red-400 transition">
                              {item.name}
                            </span>
                            <span className="text-[10px] bg-zinc-900 border border-zinc-800 px-1.5 py-0.5 rounded text-zinc-400">
                              {item.categoryLabel}
                            </span>
                          </div>
                        </div>

                        {/* Price Badge */}
                        <div className="text-right shrink-0">
                          <span
                            className={`font-orbitron font-bold text-xs px-2 py-0.5 rounded ${
                              canAfford
                                ? 'bg-yellow-950 text-yellow-400 border border-yellow-800/80'
                                : 'bg-red-950 text-red-400 border border-red-800/80'
                            }`}
                          >
                            {isFreeMode ? (lang === 'ru' ? '0 eb (ГМ)' : '0 eb (GM)') : item.gearData ? gearPrice(item.gearData, lang) : `${item.costEb} eb`}
                          </span>
                        </div>
                      </div>

                      {/* Technical Specs Tags */}
                      <div className="flex flex-wrap items-center gap-1.5 my-2 font-mono text-[11px]">
                        {/* Weapon specs */}
                        {item.type === 'weapon' && item.weaponData && (
                          <>
                            <span className="bg-red-950/60 text-red-300 border border-red-800 px-1.5 py-0.5 rounded">
                              {lang === 'ru' ? 'Урон:' : 'DMG:'} <strong>{item.weaponData.damage}</strong>
                            </span>
                            <span className="bg-zinc-900 text-zinc-300 border border-zinc-800 px-1.5 py-0.5 rounded">
                              ROF: <strong>{item.weaponData.standardRof}</strong>
                            </span>
                            {item.weaponData.magCapacity > 0 && (
                              <span className="bg-zinc-900 text-zinc-300 border border-zinc-800 px-1.5 py-0.5 rounded">
                                {lang === 'ru' ? 'Маг:' : 'Mag:'} <strong>{item.weaponData.magCapacity}</strong>
                              </span>
                            )}
                            <span className="bg-zinc-900 text-zinc-400 border border-zinc-800 px-1.5 py-0.5 rounded">
                              {item.weaponData.ammoType}
                            </span>
                          </>
                        )}

                        {/* Armor specs */}
                        {item.type === 'armor' && item.armorData && (
                          <>
                            <span className="bg-cyan-950 text-cyan-300 border border-cyan-800 px-1.5 py-0.5 rounded">
                              {lang === 'ru' ? 'ОС:' : 'SP:'} <strong>{item.armorData.spMax}</strong>
                            </span>
                            {item.armorData.penalty !== 0 && (
                              <span className="bg-red-950 text-red-300 border border-red-800 px-1.5 py-0.5 rounded">
                                {lang === 'ru' ? 'Штраф:' : 'Pen:'} <strong>{item.armorData.penalty}</strong>
                              </span>
                            )}
                            <span className="bg-zinc-900 text-zinc-400 border border-zinc-800 px-1.5 py-0.5 rounded">
                              {item.armorData.location === 'shield' ? (lang === 'ru' ? 'Щит (HP)' : 'Shield (HP)') : item.armorData.location === 'head' ? (lang === 'ru' ? 'Голова' : 'Head') : (lang === 'ru' ? 'Тело' : 'Body')}
                            </span>
                          </>
                        )}

                        {/* Cyberware specs */}
                        {item.type === 'cyberware' && item.cyberwareData && (
                          <>
                            <span className="bg-purple-950 text-purple-300 border border-purple-800 px-1.5 py-0.5 rounded">
                              {lang === 'ru' ? 'ПЧ при установке:' : 'Installation HL:'} <strong>{item.cyberwareData.humanityCostKnown === false ? (lang === 'ru' ? 'не указана' : 'not specified') : item.cyberwareData.humanityCostFormula || item.cyberwareData.humanityCost}</strong>
                            </span>
                            <span className="bg-zinc-900 text-zinc-400 border border-zinc-800 px-1.5 py-0.5 rounded">
                              {item.cyberwareData.installLocation}
                            </span>
                          </>
                        )}

                        {/* Vehicle specs */}
                        {item.type === 'vehicle' && item.vehicleData && (
                          <>
                            <span className="bg-amber-950 text-amber-300 border border-amber-800 px-1.5 py-0.5 rounded">
                              {lang === 'ru' ? 'ПЗТ:' : 'SDP:'} <strong>{item.vehicleData.sdpMax}</strong>
                            </span>
                            <span className="bg-zinc-900 text-zinc-300 border border-zinc-800 px-1.5 py-0.5 rounded">
                              {lang === 'ru' ? 'Мест:' : 'Seats:'} <strong>{item.vehicleData.seats}</strong>
                            </span>
                            <span className="bg-zinc-900 text-zinc-300 border border-zinc-800 px-1.5 py-0.5 rounded">
                              {item.vehicleData.speedCombat}
                            </span>
                            <span className="bg-zinc-900 text-zinc-400 border border-zinc-800 px-1.5 py-0.5 rounded">
                              {item.vehicleData.speedNarrative}
                            </span>
                            {item.vehicleData.armorSp !== undefined && item.vehicleData.armorSp > 0 && (
                              <span className="bg-cyan-950 text-cyan-300 border border-cyan-800 px-1.5 py-0.5 rounded">
                                {lang === 'ru' ? 'ОС:' : 'SP:'} <strong>{item.vehicleData.armorSp}</strong>
                              </span>
                            )}
                            {item.vehicleData.nomadRankReq !== undefined && item.vehicleData.nomadRankReq > 0 && (
                              <span className="bg-purple-950 text-purple-300 border border-purple-800 px-1.5 py-0.5 rounded">
                                {lang === 'ru' ? `Кочевник ${item.vehicleData.nomadRankReq}` : `Nomad ${item.vehicleData.nomadRankReq}`}
                              </span>
                            )}
                          </>
                        )}

                        {/* Vehicle Upgrade specs */}
                        {item.type === 'vehicle_upgrade' && item.vehicleUpgradeData && (
                          <>
                            <span className="bg-amber-950 text-amber-300 border border-amber-800 px-1.5 py-0.5 rounded">
                              {lang === 'ru' ? `Кочевник ${item.vehicleUpgradeData.nomadRank}` : `Nomad ${item.vehicleUpgradeData.nomadRank}`}
                            </span>
                            <span className="bg-zinc-900 text-zinc-300 border border-zinc-800 px-1.5 py-0.5 rounded">
                              {item.vehicleUpgradeData.applicableCategory}
                            </span>
                          </>
                        )}
                      </div>

                      {/* Description */}
                      {item.description && (
                        <div className="text-[11px] text-zinc-400 my-1.5 leading-relaxed">
                          <p className={isExpanded ? '' : 'line-clamp-2'}>
                            {item.description}
                          </p>
                          {item.description.length > 90 && (
                            <button
                              onClick={() => setExpandedItemId(isExpanded ? null : item.id)}
                              className="text-red-400 hover:text-red-300 text-[10px] mt-0.5 flex items-center gap-0.5 font-semibold"
                            >
                              {isExpanded ? (
                                <>
                                  <span>{lang === 'ru' ? 'Свернуть' : 'Collapse'}</span>
                                  <ChevronUp size={12} />
                                </>
                              ) : (
                                <>
                                  <span>{lang === 'ru' ? 'Подробнее' : 'Details'}</span>
                                  <ChevronDown size={12} />
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Vehicle upgrade target */}
                    {item.type === 'vehicle_upgrade' && (
                      <div className="mt-2 pt-2 border-t border-zinc-900">
                        <label className="block text-[10px] text-zinc-400 font-semibold mb-1">
                          {lang === 'ru' ? 'Установить на транспорт:' : 'Install on vehicle:'}
                        </label>
                        {compatibleVehicles.length > 0 ? (
                          <select
                            value={selectedVehicleId}
                            onChange={(e) => setVehicleUpgradeTargets(previous => ({ ...previous, [item.id]: e.target.value }))}
                            className="w-full bg-zinc-900 border border-zinc-700 rounded px-2 py-1.5 text-[11px] text-zinc-100 min-h-[32px]"
                          >
                            {compatibleVehicles.map(vehicle => (
                              <option key={vehicle.id} value={vehicle.id}>{vehicle.name}</option>
                            ))}
                          </select>
                        ) : (
                          <p className="text-[10px] text-amber-400">
                            {character.vehicles?.length
                              ? (lang === 'ru' ? 'Нет совместимого транспорта или улучшение уже установлено.' : 'No compatible vehicle, or the upgrade is already installed.')
                              : (lang === 'ru' ? 'Сначала купите или добавьте транспорт.' : 'Buy or add a vehicle first.')}
                          </p>
                        )}
                      </div>
                    )}

                      {isExpanded&&previews.has(item.id)&&<p className="my-2 text-sm text-cyan-500">
                        {ru?'Пример установки · ':'Installation preview · '}{previews.get(item.id)?.text}
                      </p>}
                      <div className="flex flex-wrap gap-2 text-xs mt-2">
                        <button className="border rounded p-2 aria-pressed:text-yellow-500" aria-label={(ru?'В избранное ':'Wishlist ')+item.name}
                          aria-pressed={wishlist.includes(item.id)} onClick={()=>onUpdateCharacter({...character,wishlist:wishlist.includes(item.id)?
                            wishlist.filter(id=>id!==item.id):[...wishlist,item.id]})}>★</button>
                        <button className="border border-zinc-700 p-2 rounded aria-pressed:text-cyan-500 disabled:opacity-40"
                          aria-pressed={compare.some(i=>i.id===item.id)} disabled={compare.length>=2&&!compare.includes(item)}
                          onClick={()=>setCompare(compare.includes(item)?compare.filter(i=>i!==item):[...compare,item])}>{ru?'Сравнить':'Compare'}</button>
                        <button className="border border-zinc-700 p-2 rounded disabled:opacity-40" disabled={item.type==='vehicle_upgrade'&&!selectedVehicleId}
                          onClick={()=>setCart([...cart,{item,target:selectedVehicleId}])}>{ru?'+ В корзину':'+ Cart'}</button>
                      </div>
                      {/* Buy Action Button */}
                    <div className="pt-2 border-t border-zinc-900 flex items-center justify-between gap-2 mt-2">
                      <span className="text-[10px] text-zinc-500 font-mono">
                        {item.type === 'cyberware' && item.cyberwareData?.humanityCost ? `${lang === 'ru' ? 'При установке:' : 'On installation:'} -${item.cyberwareData.humanityCost} HL` : ''}
                      </span>

                      <button
                        onClick={() => handleBuyItem(item,selectedVehicleId)}
                        disabled={!canBuy}
                        className={`flex items-center gap-1.5 px-3.5 py-1.5 min-h-[36px] rounded text-xs font-bold font-orbitron uppercase tracking-wider transition ${
                          canBuy
                            ? 'bg-red-600 hover:bg-red-500 text-white shadow'
                            : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                        }`}
                      >
                        <ShoppingCart size={13} />
                        <span>{item.type === 'cyberware' ? (lang === 'ru' ? 'Купить в инвентарь' : 'Buy to inventory') : (lang === 'ru' ? 'Купить' : 'Buy')}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {(cart.length>0||compare.length>0)&&<button className="sticky bottom-0 bg-red-700 text-white text-sm p-2 font-semibold" onClick={()=>setReview(true)}>
          {ru?'Корзина':'Cart'} ({cart.length}) · {total} eb　{ru?'Сравнение':'Compare'} ({compare.length}/2)
        </button>}
        {review&&<div className="absolute inset-0 bg-black/80 z-10 grid place-items-center p-3">
          <section className="bg-zinc-900 p-4 rounded-lg max-w-2xl w-full max-h-[90dvh] overflow-y-auto text-sm space-y-4">
            <button className="underline p-2" onClick={()=>setReview(false)}>← {ru?'В магазин':'Back to shop'}</button>
            {compare.length>0&&<div className="grid grid-cols-2 gap-3">
              {compare.map(i=><article key={i.id} className="min-w-0 break-words space-y-2 border border-zinc-700 rounded p-2">
                <b>{i.name}</b><p>{i.categoryLabel} · {sourceOf(i)}</p>
                <strong className="text-amber-500">{gearPrice(i.gearData??i,lang)}</strong>
                {i.armorData&&<p>SP {i.armorData.spMax} · {i.armorData.penalty}</p>}
                {i.vehicleData&&<p>SDP {i.vehicleData.sdpMax} · SP {i.vehicleData.armorSp??0}</p>}
                <p>{previews.get(i.id)?.text}</p><p>{i.description}</p>
                <button className="underline" onClick={()=>setCompare(compare.filter(v=>v!==i))}>{ru?'Убрать':'Remove'}</button>
              </article>)}
            </div>}
            <h3 className="font-bold">{ru?'Корзина':'Cart'} · {total} eb</h3>
            {cart.map(({item,target},i)=><div key={i} className="flex items-center justify-between gap-2">
              <span>{item.name} {target&&' · '+character.vehicles?.find(v=>v.id===target)?.name} · {isFreeMode?0:item.costEb} eb</span>
              <button className="p-2 underline" onClick={()=>setCart(cart.filter((_,idx)=>idx!==i))}>{ru?'Убрать':'Remove'}</button>
            </div>)}
            <p>{ru?'Наличные':'Cash'} {character.cashEb} → {character.cashEb-total} eb</p>
            <button className="bg-red-600 text-white rounded p-3 disabled:opacity-40" disabled={!cart.length||total>character.cashEb}
              onClick={()=>{if(purchase(cart)){setCart([]);setReview(false);}}}>{ru?'Оформить заказ':'Checkout'}</button>
          </section>
        </div>}
        {/* Footer */}
        <div className="bg-zinc-950 px-4 py-2.5 border-t border-zinc-800 flex items-center justify-between text-xs text-zinc-400">
          <div className="flex items-center gap-1 text-[11px]">
            <span>{lang === 'ru' ? `Показано: ${filteredItems.length} товаров` : `Showing: ${filteredItems.length} items`}</span>
            <span className="text-zinc-600">•</span>
            <a
              href="https://alec-leon.github.io/data-pool/"
              target="_blank"
              rel="noreferrer"
              className="text-red-400 hover:underline flex items-center gap-1"
            >
              <span>DataPool CPR</span>
              <ExternalLink size={11} />
            </a>
          </div>

          <button
            onClick={() => {
              sfx.playClick();
              onClose();
            }}
            className="px-4 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded font-bold transition"
          >
            {lang === 'ru' ? 'Закрыть' : 'Close'}
          </button>
        </div>

      </div>
    </div>
  );
};
