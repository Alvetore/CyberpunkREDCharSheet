import type { Character, Weapon, ArmorItem, CyberwareItem } from '../types/character';
import type { Language } from '../locales/i18n';
import type { CatalogWeaponItem, CatalogGearItem, CatalogArmorItem, CatalogCyberwareItem } from '../data/datapoolCatalog';
import type { CatalogVehicleItem, CatalogVehicleUpgrade } from '../data/datapoolVehicles';
import { addGearToInventory, gearErrorMessage } from './gear';
import { addVehicleToGarage, vehicleErrorMessage, vehicleFromCatalog, availableVehicleUpgrades, installVehicleUpgrade, vehicleUpgradeErrorMessage } from './vehicles';
import { stowArmor, isGrenadeWeapon, isSameGrenadeType, mergeGrenadeStack } from './backpack';
import { cyberwareMounts, cyberwareSlotLabel, findCyberwarePlacement, installCyberware, cyberwareHosts, cyberwareInstallError } from './cyberware';
import { effectiveStat, maxHP, initializeCyberware } from './rules';

export interface UnifiedShopItem {
  id: string;
  originalId: string;
  name: string;
  type: 'weapon' | 'armor' | 'cyberware' | 'gear' | 'vehicle' | 'vehicle_upgrade';
  categoryLabel: string;
  costEb: number;
  description: string;
  weaponData?: CatalogWeaponItem;
  armorData?: CatalogArmorItem;
  cyberwareData?: CatalogCyberwareItem;
  gearData?: CatalogGearItem;
  vehicleData?: CatalogVehicleItem;
  vehicleUpgradeData?: CatalogVehicleUpgrade;
}

export type OrderLine = { item: UnifiedShopItem; target?: string };

// Simulate the whole order before committing a single character update.
export function checkout(c: Character, lines: OrderLine[], free: boolean, lang: Language) {
  let current = c;
  for (const line of lines) {
    const next = purchase(current, line, free, lang);
    if (typeof next === 'string') return line.item.name + ' — ' + next;
    current = next;
  }
  return current;
}

function purchase(character: Character, { item, target }: OrderLine, isFreeMode: boolean, lang: Language): Character | string {
  const finalPrice = isFreeMode ? 0 : item.costEb;

  if (!isFreeMode && character.cashEb < item.costEb) {
    return lang === 'ru' ? 'Недостаточно евродолларов!' : 'Not enough Eurodollars!';
  }
  if (!Number.isFinite(finalPrice) || finalPrice < 0) return gearErrorMessage("price", lang);
  let updatedChar = { ...character };
  updatedChar.cashEb = Math.max(0, character.cashEb - finalPrice);

  if (item.type === 'weapon' && item.weaponData) {
    if (isGrenadeWeapon(item.weaponData)) {
      const existingGrenade = updatedChar.weapons.find(
        w => w.isEquipped !== false && !w.sourceCyberwareId && isSameGrenadeType(w, item.weaponData!)
      );
      if (existingGrenade) {
        const addedAmmo = item.weaponData.magCapacity || item.weaponData.currentAmmo || 1;
        updatedChar.weapons = updatedChar.weapons.map(w =>
          w.id === existingGrenade.id ? { ...w, ...mergeGrenadeStack(existingGrenade, addedAmmo, addedAmmo) } : w
        );
      } else {
        const newWeap: Weapon = {
          ...item.weaponData,
          id: 'weap-dp-' + crypto.randomUUID(),
          catalogId: item.weaponData.id,
          name: item.weaponData.name,
          category: item.weaponData.category,
          damage: item.weaponData.damage,
          standardRof: item.weaponData.standardRof,
          magCapacity: item.weaponData.magCapacity,
          currentAmmo: item.weaponData.magCapacity,
          ammoType: item.weaponData.ammoType,
          concealable: item.weaponData.concealable,
          notes: item.weaponData.notes,
          skillId: item.weaponData.skillId,
          isEquipped: true
        };
        updatedChar.weapons = [...updatedChar.weapons, newWeap];
      }
    } else {
      const newWeap: Weapon = {
        ...item.weaponData,
        id: 'weap-dp-' + crypto.randomUUID(),
        catalogId: item.weaponData.id,
        name: item.weaponData.name,
        category: item.weaponData.category,
        damage: item.weaponData.damage,
        standardRof: item.weaponData.standardRof,
        magCapacity: item.weaponData.magCapacity,
        currentAmmo: item.weaponData.magCapacity,
        ammoType: item.weaponData.ammoType,
        concealable: item.weaponData.concealable,
        notes: item.weaponData.notes,
        skillId: item.weaponData.skillId
      };
      updatedChar.weapons = [...updatedChar.weapons, newWeap];
    }
  } else if (item.type === 'armor' && item.armorData) {
    const newArmor: ArmorItem = {
      ...item.armorData,
      id: 'armor-dp-' + crypto.randomUUID(),
      catalogId: item.armorData.id,
      name: item.armorData.name,
      location: item.armorData.location,
      spMax: item.armorData.spMax,
      spCurrent: item.armorData.spMax,
      penalty: item.armorData.penalty,
      notes: item.armorData.notes
    };

    updatedChar = stowArmor(updatedChar, newArmor.location, lang);
    if (newArmor.location === 'head') {
      updatedChar.armor = { ...updatedChar.armor, head: newArmor };
    } else if (newArmor.location === 'body') {
      updatedChar.armor = { ...updatedChar.armor, body: newArmor };
    } else if (newArmor.location === 'shield') {
      updatedChar.armor = { ...updatedChar.armor, shield: newArmor };
    }
  } else if (item.type === 'cyberware' && item.cyberwareData) {
    const newCyber: CyberwareItem = {
      ...item.cyberwareData,
      id: 'cyber-dp-' + crypto.randomUUID(),
      catalogId: item.cyberwareData.id,
      name: item.cyberwareData.name,
      category: item.cyberwareData.category,
      installLocation: item.cyberwareData.installLocation,
      humanityCost: item.cyberwareData.humanityCost,
      humanityLoss: item.cyberwareData.humanityCost,
      isInstalled: false,
      description: item.cyberwareData.description
    };
    updatedChar.cyberware = [...updatedChar.cyberware, initializeCyberware(newCyber)];

    // Purchase creates inventory. Installation allocates slots and deducts HL separately.
  } else if (item.type === 'gear' && item.gearData) {
    // Check if gear with same name exists
    const result = addGearToInventory(character, item.gearData, 1, !isFreeMode);
    if (!result.character) { return gearErrorMessage(result.error!, lang); }
    updatedChar.gear = result.character.gear;
    updatedChar.cashEb = result.character.cashEb;
  } else if (item.type === 'vehicle' && item.vehicleData) {
    const result = addVehicleToGarage(character, vehicleFromCatalog(item.vehicleData, lang), !isFreeMode);
    if (!result.character) { return vehicleErrorMessage(result.error!, lang); }
    updatedChar.vehicles = result.character.vehicles;
    updatedChar.cashEb = result.character.cashEb;
  } else if (item.type === 'vehicle_upgrade' && item.vehicleUpgradeData) {
    const upgrade = item.vehicleUpgradeData;
    const compatible = (updatedChar.vehicles ?? []).filter(vehicle =>
      availableVehicleUpgrades(updatedChar, vehicle).some(candidate => candidate.id === upgrade.id));
    const requested = target;
    const targetId = requested ? compatible.find(v => v.id === requested)?.id : compatible[0]?.id;
    if (!targetId) {
      return lang === 'ru' ? 'Сначала купите или добавьте совместимый транспорт.' : 'Buy or add a compatible vehicle first.';
    }
    const result = installVehicleUpgrade(updatedChar, targetId, upgrade, false, lang);
    if (!result.character) {
      return vehicleUpgradeErrorMessage(result.error!, lang);
    }
    updatedChar = result.character;
  } else return lang === 'ru' ? 'Неизвестный товар' : 'Unknown item';

  return updatedChar;
}

export function previewImplant(c: Character, data: CatalogCyberwareItem, lang: Language) {
  const item = { ...data, id: 'preview:' + data.id, catalogId: data.id, isInstalled: false, humanityLoss: data.humanityCost };
  const staged = { ...c, cyberware: [...c.cyberware, item] };
  const hosts = cyberwareHosts(staged, item.id);
  const mounts = cyberwareMounts(item);
  const placement = findCyberwarePlacement(staged, item);
  const slots = mounts.map((m, i) => {
    const host = hosts.find(h => h.id === placement?.[i]);
    return host ? host.name + ' ' + host.used + ' → ' + (host.used + m.slots) + '/' + host.capacity :
      m.allowedHosts.map(key => cyberwareSlotLabel(key, lang)).join('/') + ' × ' + m.slots;
  }).join(' · ');
  const fallback: string[] = [];
  for (const mount of mounts) {
    const host = hosts.find(h => mount.allowedHosts.includes(h.type) && !fallback.includes(h.id));
    if (host) fallback.push(host.id);
  }
  const result = placement ? installCyberware(staged, item.id, placement, lang) : {
    error: cyberwareInstallError(staged, item, fallback, lang) ?? (lang === 'ru' ? 'Нет места' : 'No space')
  };
  const after = result.character;
  if (!after) return { compatible: false, text: [slots, result.error].filter(Boolean).join(' · ') };
  const stats = (['EMP', 'BODY', 'REF', 'DEX', 'MOVE'] as const)
    .filter(key => key === 'EMP' || effectiveStat(c, key) !== effectiveStat(after, key))
    .map(key => key + ' ' + effectiveStat(c, key) + ' → ' + effectiveStat(after, key));
  if (maxHP(c) !== maxHP(after)) stats.push('HP ' + maxHP(c) + ' → ' + maxHP(after));
  return { compatible: true, text: [slots, (lang === 'ru' ? 'Человечность ' : 'Humanity ') + c.humanityCurrent + ' → ' + after.humanityCurrent, ...stats].join(' · ') };
}

export function sourceOf(item: UnifiedShopItem) {
  if (item.cyberwareData?.sourceBook) return item.cyberwareData.sourceBook;
  const url = (item.gearData ?? item.armorData ?? item.weaponData ?? item.cyberwareData ?? item.vehicleData)?.sourceUrl;
  return url?.split('#')[0].split('/').filter(Boolean).pop() || 'CPR';
}
