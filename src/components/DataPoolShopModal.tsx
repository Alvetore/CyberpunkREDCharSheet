import { Modal } from './Modal';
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
  DATAPOOL_GEAR_SECTIONS as GEAR_SECTIONS
} from '../data/datapoolCatalog';
import {
  DATAPOOL_ALL_VEHICLES,
  DATAPOOL_VEHICLE_UPGRADES,
} from '../data/datapoolVehicles';
import { ShoppingCart, X, Package, ChevronDown } from 'lucide-react';

interface DataPoolShopModalProps {
  isOpen: boolean;
  onClose: () => void;
  character: Character;
  onUpdateCharacter: (char: Character) => void;
  lang: Language;
  initialCategory?: 'all' | 'weapons' | 'armor' | 'cyberware' | 'gear' | 'vehicles';
}

const PAGE_SIZE = 24;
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
  const [shopError, setShopError] = useState<string | null>(null);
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
      setShopError(null);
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
        const q = searchQuery.trim().toLowerCase();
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

  const list = React.useRef<HTMLDivElement>(null);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [filtersOpen, setFiltersOpen] = useState(false);
  useEffect(() => {
    setLimit(PAGE_SIZE);
    setExpandedItemId(null);
    list.current?.scrollTo(0,0);
  }, [activeTab, searchQuery, gearSubFilter, vehicleSubFilter, sortBy, maxPrice, source, affordable, compatible, wished]);

  if (!isOpen) return null;
  const shown = filteredItems.slice(0, limit);
  const filterCount = [maxPrice, source, affordable, compatible, wished, sortBy !== 'default',
    activeTab === 'gear' && gearSubFilter !== 'all', activeTab === 'vehicles' && vehicleSubFilter !== 'all'].filter(Boolean).length;
  function resetFilters() {
    setMaxPrice(''); setSource(''); setWished(false); setCompatible(false); setAffordable(false);
    setSortBy('default'); setGearSubFilter('all'); setVehicleSubFilter('all');
  }
  const categories = [
    ['all','Все категории','All categories'], ['weapons','Оружие','Weapons'], ['armor','Броня','Armor'],
    ['cyberware','Киберимпланты','Cyberware'], ['gear','Снаряжение','Gear'], ['vehicles','Транспорт','Vehicles']
  ] as const;

  const handleAdjustCash = (delta: number) => {
    sfx.playClick();
    const updatedCash = Math.max(0, character.cashEb + delta);
    onUpdateCharacter({ ...character, cashEb: updatedCash });
  };

  const purchase = (lines:OrderLine[]) => {
    setShopError(null);
    const result=checkout(character,lines,isFreeMode,lang);
    if(typeof result==='string'){setShopError(result);return false;}
    onUpdateCharacter(result);
    sfx.playCritSuccess();
    setPurchaseSuccessMessage((ru?'Куплено · ':'Purchased · ')+lines.map(l=>l.item.name).join(', ')+' (−'+(character.cashEb-result.cashEb)+' eb)');
    return true;
  };
  const handleBuyItem = (item:UnifiedShopItem,target?:string) => purchase([{item,target}]);

  return (
    <Modal label="DataPool" onClose={onClose}>
      <section className="ui-panel market">
        <div className="market-header">
          <h2><ShoppingCart size={18}/>DataPool</h2>
          <button className="market-balance" aria-expanded={filtersOpen}
            onClick={()=>setFiltersOpen(!filtersOpen)}>
            {isFreeMode && (ru?'ГМ · ':'GM · ')}{character.cashEb} eb <ChevronDown size={16}/>
          </button>
          <button className="ui-btn icon-btn" aria-label={ru?'Закрыть':'Close'} onClick={onClose}><X size={20}/></button>
        </div>
        <div className="market-search">
          <input type="search" aria-label={ru?'Поиск товаров':'Search items'} value={searchQuery}
            onKeyDown={event=>{
              // A nonempty native search input otherwise consumes Escape before the dialog.
              if (event.key==='Escape' && !event.nativeEvent.isComposing && searchQuery) {
                event.preventDefault();
                onClose();
              }
            }}
            placeholder={ru?'Поиск по названию или описанию':'Search items...'} onChange={event=>setSearchQuery(event.target.value)}/>
          <select aria-label={ru?'Категория товаров':'Item category'} value={activeTab} onChange={e=>setActiveTab(e.target.value as ShopTab)}>
            {categories.map(([id,text,en])=><option key={id} value={id}>{ru?text:en}</option>)}
          </select>
          <button className="ui-btn" aria-expanded={filtersOpen} onClick={()=>setFiltersOpen(!filtersOpen)}>
            {ru?'Фильтры':'Filters'}{filterCount ? ' · '+filterCount : ''}
          </button>
        </div>
        <div className="market-filters" hidden={!filtersOpen}>
          <div className="ui-actions">
            <label><input type="checkbox" checked={isFreeMode} onChange={e=>setIsFreeMode(e.target.checked)}/>
              {ru?'Режим ГМ · бесплатно':'GM mode · free'}</label>
            {[100,500,-100].map(value=><button key={value} disabled={character.cashEb+value<0} onClick={()=>handleAdjustCash(value)}>
              {value>0?'+':''}{value} eb
            </button>)}
          </div>
          <div className="filter-fields">
            <select aria-label={ru?'Сортировка':'Sort'} value={sortBy} onChange={e=>setSortBy(e.target.value as typeof sortBy)}>
              <option value="default">{lang === 'ru' ? 'Сортировка: По умолчанию' : 'Sort: Default'}</option>
              <option value="price_asc">{lang === 'ru' ? 'Сначала дешевые' : 'Price: Low to High'}</option>
              <option value="price_desc">{lang === 'ru' ? 'Сначала дорогие' : 'Price: High to Low'}</option>
            </select>
              <input type="number" aria-label={ru?"Максимальная цена":"Maximum price"} min={0} className="w-32" placeholder={ru?'До, eb':'Max eb'} value={maxPrice} onChange={e=>setMaxPrice(e.target.value)}/>
              <select aria-label={ru?'Источник':'Source'} className="max-w-full" value={source} onChange={e=>setSource(e.target.value)}>
                <option value="">{ru?'Все источники':'All sources'}</option>
                {sources.map(s=><option key={s}>{s}</option>)}
              </select>
          </div>
          <div className="ui-actions">
              <label><input type="checkbox" checked={affordable} onChange={e=>setAffordable(e.target.checked)}/> {ru?'По карману':'Affordable'}</label>
              <label><input type="checkbox" checked={compatible} onChange={e=>setCompatible(e.target.checked)}/> {ru?'Совместимые импланты и улучшения':'Compatible implants and upgrades'}</label>
              <label><input type="checkbox" checked={wished} onChange={e=>setWished(e.target.checked)}/> {ru?'Избранное':'Wishlist'} ({wishlist.length})</label>
          </div>
          {activeTab === 'gear' && <div className="ui-actions">
            {[{ id:'all',ru:'Все разделы',en:'All sections' },...GEAR_SECTIONS].map(section =>
              <button key={section.id} aria-pressed={gearSubFilter===section.id} onClick={()=>setGearSubFilter(section.id)}>{section[lang]}</button>)}
          </div>}
          {activeTab === 'vehicles' && <div className="ui-actions">
            {([
                { key: 'all', labelRu: 'Все', labelEn: 'All' },
                { key: 'Ground', labelRu: 'Наземный', labelEn: 'Ground' },
                { key: 'Sea', labelRu: 'Водный', labelEn: 'Sea' },
                { key: 'Air', labelRu: 'Воздушный', labelEn: 'Air' },
                { key: 'Bicycle', labelRu: 'Велосипеды', labelEn: 'Bicycles' },
                { key: 'upgrades', labelRu: 'Модернизации', labelEn: 'Upgrades' },
            ] as const).map(sub => <button key={sub.key} aria-pressed={vehicleSubFilter===sub.key}
              onClick={()=>setVehicleSubFilter(sub.key)}>{ru?sub.labelRu:sub.labelEn}</button>)}
          </div>}
          <div className="ui-actions">
            <button onClick={resetFilters}>{ru?'Сбросить':'Reset'}</button>
            <button className="primary" onClick={()=>setFiltersOpen(false)}>{ru?'Показать':'Show'} · {filteredItems.length}</button>
          </div>
        </div>
        {shopError && <div role="alert" className="ui-alert mx-3 mt-2 flex items-center justify-between gap-2">
          <span>{shopError}</span>
          <button type="button" className="ui-btn icon-btn min-h-[28px] min-w-[28px]" aria-label={ru?'Скрыть ошибку':'Dismiss error'} onClick={()=>setShopError(null)}><X size={15}/></button>
        </div>}
        {purchaseSuccessMessage && <div className="market-receipt" role="status">
          <span>{purchaseSuccessMessage}</span>
          <button className="ui-btn icon-btn" aria-label={ru?'Скрыть уведомление':'Dismiss'} onClick={()=>setPurchaseSuccessMessage(null)}><X size={17}/></button>
        </div>}
        <div className="market-list" ref={list} hidden={filtersOpen}>
          {filteredItems.length === 0 ? (
            <div className="text-center py-12 text-zinc-500 space-y-2">
              <Package size={36} className="mx-auto text-zinc-600" />
              <p className="text-sm">
                {lang === 'ru' ? 'Товаров по данному запросу не найдено' : 'No items found matching query'}
              </p>
              <button className="ui-btn" onClick={()=>{resetFilters();setSearchQuery('');setActiveTab('all');}}>
                {ru?'Сбросить поиск и фильтры':'Clear search and filters'}
              </button>
            </div>
          ) : (
            <div className="market-results">
              {shown.map((item) => {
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
                  <div key={item.id} className="market-item">
                    <div className="item-head">
                      <h3>{item.name}</h3>
                      <strong className={canAfford?'':'low'}>
                        {isFreeMode ? (ru?'0 eb (ГМ)':'0 eb (GM)') : item.gearData ? gearPrice(item.gearData,lang) : item.costEb+' eb'}
                      </strong>
                    </div>
                    <p className="item-category">{item.categoryLabel}</p>
                    {item.description && <p className={isExpanded?'':'line-clamp-2'}>{item.description}</p>}
                    {/* Vehicle upgrade target */}
                    {item.type === 'vehicle_upgrade' && (
                      <div className="mt-2 pt-2 border-t border-[var(--ui-line)]">
                        <label className="block text-xs text-[var(--ui-muted)] font-medium mb-1">
                          {lang === 'ru' ? 'Установить на транспорт:' : 'Install on vehicle:'}
                        </label>
                        {compatibleVehicles.length > 0 ? (
                          <select
                            aria-label={ru?'Транспорт':'Vehicle'} value={selectedVehicleId}
                            onChange={(e) => setVehicleUpgradeTargets(previous => ({ ...previous, [item.id]: e.target.value }))}
                            className="w-full bg-[var(--ui-canvas)] border border-[var(--ui-line)] rounded-lg px-2.5 py-1.5 text-xs text-[var(--ui-text)] min-h-[34px]"
                          >
                            {compatibleVehicles.map(vehicle => (
                              <option key={vehicle.id} value={vehicle.id}>{vehicle.name}</option>
                            ))}
                          </select>
                        ) : (
                          <p className="text-xs text-[var(--ui-money)]">
                            {character.vehicles?.length
                              ? (lang === 'ru' ? 'Нет совместимого транспорта или улучшение уже установлено.' : 'No compatible vehicle, or the upgrade is already installed.')
                              : (lang === 'ru' ? 'Сначала купите или добавьте транспорт.' : 'Buy or add a vehicle first.')}
                          </p>
                        )}
                      </div>
                    )}
                    <div className="item-actions">
                      <button className="ui-btn" aria-expanded={isExpanded} onClick={()=>setExpandedItemId(isExpanded ? null : item.id)}>
                        {isExpanded ? (ru?'Свернуть':'Less') : (ru?'Подробнее':'Details')}
                      </button>
                        <button className="ui-btn wishlist" aria-label={(ru?'В избранное ':'Wishlist ')+item.name}
                          aria-pressed={wishlist.includes(item.id)} onClick={()=>onUpdateCharacter({...character,wishlist:wishlist.includes(item.id)?
                            wishlist.filter(id=>id!==item.id):[...wishlist,item.id]})}>★</button>
                        <button className="ui-btn primary" disabled={item.type==='vehicle_upgrade'&&!selectedVehicleId}
                          onClick={()=>setCart([...cart,{item,target:selectedVehicleId}])}>{ru?'+ В корзину':'+ Cart'}</button>
                    </div>
                    <div className="item-details" hidden={!isExpanded}>
                      {isExpanded && <>
                      <div className="flex flex-wrap items-center gap-1.5 my-2 font-mono text-xs">
                        {/* Weapon specs */}
                        {item.type === 'weapon' && item.weaponData && (
                          <>
                            <span className="ui-badge danger">
                              {lang === 'ru' ? 'Урон:' : 'DMG:'} <strong>{item.weaponData.damage}</strong>
                            </span>
                            <span className="ui-badge">
                              ROF: <strong>{item.weaponData.standardRof}</strong>
                            </span>
                            {item.weaponData.magCapacity > 0 && (
                              <span className="ui-badge">
                                {lang === 'ru' ? 'Маг:' : 'Mag:'} <strong>{item.weaponData.magCapacity}</strong>
                              </span>
                            )}
                            <span className="ui-badge">
                              {item.weaponData.ammoType}
                            </span>
                          </>
                        )}

                        {/* Armor specs */}
                        {item.type === 'armor' && item.armorData && (
                          <>
                            <span className="ui-badge info">
                              SP: <strong>{item.armorData.spMax}</strong>
                            </span>
                            {item.armorData.penalty !== 0 && (
                              <span className="ui-badge danger">
                                {lang === 'ru' ? 'Штраф:' : 'Pen:'} <strong>{item.armorData.penalty}</strong>
                              </span>
                            )}
                            <span className="ui-badge">
                              {item.armorData.location === 'shield' ? (lang === 'ru' ? 'Щит (ПЗ)' : 'Shield (HP)') : item.armorData.location === 'head' ? (lang === 'ru' ? 'Голова' : 'Head') : (lang === 'ru' ? 'Тело' : 'Body')}
                            </span>
                          </>
                        )}

                        {/* Cyberware specs */}
                        {item.type === 'cyberware' && item.cyberwareData && (
                          <>
                            <span className="ui-badge purple">
                              {lang === 'ru' ? 'ПЧ при установке:' : 'Installation HL:'} <strong>{item.cyberwareData.humanityCostKnown === false ? (lang === 'ru' ? 'не указана' : 'not specified') : item.cyberwareData.humanityCostFormula || item.cyberwareData.humanityCost}</strong>
                            </span>
                            <span className="ui-badge">
                              {item.cyberwareData.installLocation}
                            </span>
                          </>
                        )}

                        {/* Vehicle specs */}
                        {item.type === 'vehicle' && item.vehicleData && (
                          <>
                            <span className="ui-badge money">
                              {lang === 'ru' ? 'SDP:' : 'SDP:'} <strong>{item.vehicleData.sdpMax}</strong>
                            </span>
                            <span className="ui-badge">
                              {lang === 'ru' ? 'Мест:' : 'Seats:'} <strong>{item.vehicleData.seats}</strong>
                            </span>
                            <span className="ui-badge">
                              {item.vehicleData.speedCombat}
                            </span>
                            <span className="ui-badge">
                              {item.vehicleData.speedNarrative}
                            </span>
                            {item.vehicleData.armorSp !== undefined && item.vehicleData.armorSp > 0 && (
                              <span className="ui-badge info">
                                SP: <strong>{item.vehicleData.armorSp}</strong>
                              </span>
                            )}
                            {item.vehicleData.nomadRankReq !== undefined && item.vehicleData.nomadRankReq > 0 && (
                              <span className="ui-badge purple">
                                {lang === 'ru' ? `Кочевник ${item.vehicleData.nomadRankReq}` : `Nomad ${item.vehicleData.nomadRankReq}`}
                              </span>
                            )}
                          </>
                        )}

                        {/* Vehicle Upgrade specs */}
                        {item.type === 'vehicle_upgrade' && item.vehicleUpgradeData && (
                          <>
                            <span className="ui-badge money">
                              {lang === 'ru' ? `Кочевник ${item.vehicleUpgradeData.nomadRank}` : `Nomad ${item.vehicleUpgradeData.nomadRank}`}
                            </span>
                            <span className="ui-badge">
                              {item.vehicleUpgradeData.applicableCategory}
                            </span>
                          </>
                        )}
                      </div>
                      {previews.has(item.id)&&<p className="my-2 text-xs text-[var(--ui-info)]">
                        {ru?'Пример установки · ':'Installation preview · '}{previews.get(item.id)?.text}
                      </p>}
                      </>}
                      <div className="ui-actions">
                        <button className="ui-btn"
                          aria-pressed={compare.some(i=>i.id===item.id)} disabled={compare.length>=2&&!compare.includes(item)}
                          onClick={()=>setCompare(compare.includes(item)?compare.filter(i=>i!==item):[...compare,item])}>{ru?'Сравнить':'Compare'}</button>
                        <button onClick={()=>handleBuyItem(item,selectedVehicleId)} disabled={!canBuy}>
                          {item.type==='cyberware' ? (ru?'Купить в инвентарь':'Buy to inventory') : (ru?'Купить':'Buy')}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          {shown.length < filteredItems.length && <button className="ui-btn load-more" onClick={()=>setLimit(limit+PAGE_SIZE)}>
            {ru?'Показать ещё':'Show more'} · {Math.min(PAGE_SIZE,filteredItems.length-shown.length)}
          </button>}
        </div>
        <div className="market-footer">
          <span role="status">{shown.length} / {filteredItems.length}</span>
          {(cart.length>0 || compare.length>0) ? <button className="ui-btn primary" onClick={()=>setReview(true)}>
            {ru?'Корзина':'Cart'} ({cart.length}) · {total} eb {compare.length>0 && (ru?' · Сравнение ':' · Compare ')+compare.length+'/2'}
          </button> : <a href="https://alec-leon.github.io/data-pool/" target="_blank" rel="noreferrer">DataPool CPR ↗</a>}
        </div>
        {review && <Modal label={ru ? 'Корзина и сравнение' : 'Cart and comparison'} onClose={() => setReview(false)}>
          <section className="market-cart ui-modal-shell" style={{ width: 'min(100%, 680px)' }}>
            <div className="ui-modal-head">
              <h3>
                <ShoppingCart size={17} className="text-[var(--ui-accent)]" />
                <span>{ru ? 'Корзина и сравнение' : 'Cart & comparison'}</span>
              </h3>
              <button type="button" className="ui-btn subtle min-h-[34px] text-xs" onClick={() => setReview(false)}>
                ← {ru ? 'В магазин' : 'Back to shop'}
              </button>
            </div>
            <div className="ui-modal-body space-y-4 text-sm">
              {shopError && <p role="alert" className="ui-alert">{shopError}</p>}
              {compare.length > 0 && <div className="grid sm:grid-cols-2 gap-3">
                {compare.map(i => <article key={i.id} className="ui-inset min-w-0 break-words space-y-1.5">
                  <div className="font-semibold text-[var(--ui-text)]">{i.name}</div>
                  <p className="text-xs text-[var(--ui-muted)]">{i.categoryLabel} · {sourceOf(i)}</p>
                  <strong className="text-[var(--ui-money)] font-mono">{gearPrice(i.gearData ?? i, lang)}</strong>
                  {i.armorData && <p className="text-xs font-mono">SP {i.armorData.spMax} · {i.armorData.penalty}</p>}
                  {i.vehicleData && <p className="text-xs font-mono">SDP {i.vehicleData.sdpMax} · SP {i.vehicleData.armorSp ?? 0}</p>}
                  {previews.get(i.id)?.text && <p className="text-xs text-[var(--ui-info)]">{previews.get(i.id)?.text}</p>}
                  <p className="text-xs text-[var(--ui-muted)] leading-relaxed">{i.description}</p>
                  <button type="button" className="ui-btn subtle min-h-[30px] text-xs" onClick={() => setCompare(compare.filter(v => v !== i))}>{ru ? 'Убрать' : 'Remove'}</button>
                </article>)}
              </div>}
              <div className="space-y-2">
                <h4 className="font-semibold text-[var(--ui-text)]">{ru ? 'Корзина' : 'Cart'} · <span className="font-mono text-[var(--ui-money)]">{total} eb</span></h4>
                {cart.length === 0 ? (
                  <p className="text-xs text-[var(--ui-muted)]">{ru ? 'Корзина пуста' : 'Cart is empty'}</p>
                ) : cart.map(({ item, target }, i) => <div key={i} className="ui-inset flex items-center justify-between gap-2 text-xs">
                  <span className="text-[var(--ui-text)]">
                    <strong>{item.name}</strong>{target && ' · ' + character.vehicles?.find(v => v.id === target)?.name} · <span className="font-mono text-[var(--ui-money)]">{isFreeMode ? 0 : item.costEb} eb</span>
                  </span>
                  <button type="button" className="ui-btn subtle min-h-[30px] text-xs px-2.5" onClick={() => setCart(cart.filter((_, idx) => idx !== i))}>{ru ? 'Убрать' : 'Remove'}</button>
                </div>)}
              </div>
              <p className="text-xs font-mono text-[var(--ui-muted)]">{ru ? 'Наличные' : 'Cash'}: {character.cashEb} → <strong className={character.cashEb - total < 0 ? 'text-[var(--ui-danger)]' : 'text-[var(--ui-ok)]'}>{character.cashEb - total} eb</strong></p>
            </div>
            <div className="ui-modal-foot">
              <button type="button" className="ui-btn subtle" onClick={() => setReview(false)}>{ru ? 'Закрыть' : 'Close'}</button>
              <button type="button" className="ui-btn primary" disabled={!cart.length || total > character.cashEb}
                onClick={() => { if (purchase(cart)) { setCart([]); setReview(false); } }}>{ru ? 'Оформить заказ' : 'Checkout'}</button>
            </div>
          </section>
        </Modal>}
      </section>
    </Modal>
  );
};
