import React, { useState } from 'react';
import { Character } from '../types/character';
import { Language } from '../locales/i18n';
import { backpackCyberware, equipBackpackArmor, setWeaponEquipped } from '../utils/backpack';
import { CyberwareInstallModal } from './CyberwareInstallModal';
import { uninstallCyberware } from '../utils/cyberware';

interface Props { character: Character; lang: Language; onUpdateCharacter: (character: Character) => void }

export const BackpackEquipmentSection: React.FC<Props> = ({ character, lang, onUpdateCharacter }) => {
  const [installId, setInstallId] = useState<string | null>(null);
  const cyberware = backpackCyberware(character);
  const removeCyberware = (id: string) => {
    const uninstalled = uninstallCyberware(character, id);
    onUpdateCharacter({ ...uninstalled, cyberware: uninstalled.cyberware.filter(item => item.id !== id) });
  };
  const rows = [
    ...character.weapons.filter(item => item.isEquipped === false).map(item => ({ id: item.id, name: item.name, type: lang === 'ru' ? 'Оружие' : 'Weapon', notes: item.notes, stats: `${item.damage || '—'} · ${item.currentAmmo}/${item.magCapacity}`, useLabel: lang === 'ru' ? 'Взять оружие' : 'Equip weapon', use: () => onUpdateCharacter(setWeaponEquipped(character, item.id, true)), remove: () => onUpdateCharacter({ ...character, weapons: character.weapons.filter(weapon => weapon.id !== item.id) }) })),
    ...(character.spareArmor ?? []).map(item => ({ id: item.id, name: item.name, type: lang === 'ru' ? 'Броня' : 'Armor', notes: item.notes ?? '', stats: `${lang === 'ru' ? 'ОС' : 'SP'} ${item.spCurrent}/${item.spMax} · ${item.location === 'head' ? (lang === 'ru' ? 'голова' : 'head') : item.location === 'body' ? (lang === 'ru' ? 'тело' : 'body') : (lang === 'ru' ? 'щит' : 'shield')}`, useLabel: lang === 'ru' ? 'Надеть' : 'Equip armor', use: () => onUpdateCharacter(equipBackpackArmor(character, item.id, lang)), remove: () => onUpdateCharacter({ ...character, spareArmor: character.spareArmor?.filter(armor => armor.id !== item.id) }) })),
    ...cyberware.map(item => ({ id: item.id, name: item.name, type: lang === 'ru' ? 'Киберимплант' : 'Cyberware', notes: item.description, stats: item.humanityCostKnown === false ? (lang === 'ru' ? 'ПЧ —' : 'HL —') : `${item.humanityCost} ${lang === 'ru' ? 'ПЧ' : 'HL'}`, useLabel: lang === 'ru' ? 'Установить' : 'Install', use: () => setInstallId(item.id), remove: () => removeCyberware(item.id) })),
  ];
  const install = character.cyberware.find(item => item.id === installId);
  if (!rows.length && !install) return null;
  return <section className="ui-section">
    <div>
      <h3 className="font-bold text-base text-[var(--ui-text)]">{lang === 'ru' ? 'Снаряжение в рюкзаке' : 'Backpack equipment'} <small className="ui-badge">{rows.length}</small></h3>
      <p className="ui-heading-sub">{lang === 'ru' ? 'Эти предметы не используются. Их параметры и состояние сохранены.' : 'These items are inactive. Their stats and condition are preserved.'}</p>
    </div>
    <div className="grid md:grid-cols-2 gap-3">{rows.map(row => <article key={row.id} className="ui-inset flex flex-col justify-between gap-2.5">
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2"><strong className="text-sm text-[var(--ui-text)]">{row.name}</strong><span className="ui-badge info">{row.type}</span></div>
        <p className="text-xs font-mono text-[var(--ui-muted)]">{row.stats}</p>
        {row.notes && <details className="text-xs text-[var(--ui-muted)]"><summary className="cursor-pointer">{lang === 'ru' ? 'Описание' : 'Description'}</summary><p className="whitespace-pre-line max-h-40 overflow-y-auto mt-2">{row.notes}</p></details>}
      </div>
      <div className="flex justify-between items-center gap-2 pt-2 border-t border-[var(--ui-line)]"><button onClick={row.use} className="ui-btn info min-h-[36px] text-xs">{row.useLabel}</button><button aria-label={`${lang === 'ru' ? 'Удалить из рюкзака' : 'Remove from backpack'}: ${row.name}`} onClick={row.remove} className="ui-btn danger min-h-[36px] text-xs">{lang === 'ru' ? 'Удалить' : 'Remove'}</button></div>
    </article>)}</div>
    {install && <CyberwareInstallModal key={install.id} character={character} item={install} lang={lang} onUpdateCharacter={onUpdateCharacter} onClose={() => setInstallId(null)} />}
  </section>;
};
