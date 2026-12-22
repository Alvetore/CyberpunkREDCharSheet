import { Modal } from './Modal';
import React, { useState } from 'react';
import { X } from 'lucide-react';
import { Character, CyberwareItem } from '../types/character';
import { Language } from '../locales/i18n';
import { cyberwareDefinition, cyberwareHosts, cyberwareInstallError, cyberwareMounts, cyberwareSlotLabel, findCyberwarePlacement, installCyberware, isCyberwareInstalled, isExternalCyberware, mountableWeapons } from '../utils/cyberware';

interface Props {
  character: Character;
  item: CyberwareItem;
  lang: Language;
  onUpdateCharacter: (character: Character) => void;
  onClose: () => void;
}

export const CyberwareInstallModal: React.FC<Props> = ({ character, item, lang, onUpdateCharacter, onClose }) => {
  const definition = cyberwareDefinition(item);
  const mounts = cyberwareMounts(item);
  const [targets, setTargets] = useState<string[]>(() => item.installedIn ?? findCyberwarePlacement(character, item) ?? mounts.map(() => ''));
  const [weaponId, setWeaponId] = useState(item.embeddedWeaponId ?? '');
  const [error, setError] = useState('');
  const hosts = cyberwareHosts(character, item.id);
  const alreadyInstalled = isCyberwareInstalled(character, item);
  const placementError = cyberwareInstallError(character, item, targets, lang);
  const requiresWeapon = definition.weaponMount && (!alreadyInstalled || !definition.weapon);
  const weapons = definition.weaponMount ? mountableWeapons(character, definition.weaponMount) : [];
  const submit = () => {
    const result = installCyberware(character, item.id, targets, lang, weaponId);
    if (!result.character) { setError(result.error ?? 'Installation failed'); return; }
    onUpdateCharacter(result.character);
    onClose();
  };
  return <Modal label={lang === 'ru' ? 'Установка импланта' : 'Install cyberware'} onClose={onClose}>
    <section className="ui-modal-shell">
      <div className="ui-modal-head">
        <h3>{definition.name}</h3>
        <button type="button" className="ui-btn icon-btn" aria-label={lang === 'ru' ? 'Закрыть установку' : 'Close installation'} onClick={onClose}><X size={18} /></button>
      </div>
      <div className="ui-modal-body">
        <p className="text-sm text-[var(--ui-muted)]">{isExternalCyberware(character,{...item,installedIn:targets}) ? (lang === 'ru' ? 'Внешнее устройство: потери человечности и снижения её максимума нет. Опции работают, когда устройство надето.' : 'External device: no Humanity loss or maximum reduction. Options work while the device is worn.') : alreadyInstalled && !isExternalCyberware(character,item) ? (lang === 'ru' ? 'Переназначение размещения: повторно человечность не списывается.' : 'Reassign placement: no repeated Humanity loss.') : (lang === 'ru' ? 'Установка в тело списывает человечность. Услуги клиники и особые условия сверяйте с описанием.' : 'Body installation deducts Humanity. Check clinic fees and special conditions in the description.')}</p>
        {mounts.map((mount, index) => <label key={index} className="ui-field">
          <span>{lang === 'ru' ? `Крепление ${index + 1}: ${mount.slots} слот(а)` : `Mount ${index + 1}: ${mount.slots} slot(s)`} · {mount.allowedHosts.map(type => cyberwareSlotLabel(type,lang)).join(' / ')}</span>
          <select aria-label={`${lang === 'ru' ? 'Место установки' : 'Installation host'} ${index + 1}`} value={targets[index] ?? ''} onChange={event => { setTargets(mounts.map((_, i) => i === index ? event.target.value : targets[i] ?? '')); setError(''); }}>
            <option value="">{lang === 'ru' ? 'Выберите основание / часть тела' : 'Choose a foundation / body part'}</option>
            {hosts.filter(host => host.ownerId !== item.id && mount.allowedHosts.includes(host.type)).map(host => <option key={host.id} value={host.id}>{host.name} · {host.capacity === 0 ? (lang === 'ru' ? 'особое крепление' : 'special mount') : `${host.used}/${host.capacity}`}</option>)}
          </select>
        </label>)}
        {definition.installRule?.paired && <p className="ui-alert money">{lang === 'ru' ? 'В теле нужны две отдельно купленные копии на разных основаниях. В смарт-очках опция считается парной: достаточно одной копии.' : 'Body installation requires two separately purchased copies on different hosts. Smart Glasses treat a single option as paired.'}</p>}
        {mounts.some(mount=>mount.allowedHosts.includes('arm-site')) && <p className="ui-alert info">{lang === 'ru' ? 'Эту опцию можно установить непосредственно в органическую руку, без киберруки. Выберите левую или правую руку; занятую другой опцией руку использовать нельзя.' : 'This option can be installed directly in a meat arm without a cyberarm. Choose a free left/right arm site.'}</p>}
        {requiresWeapon && <label className="ui-field">
          <span>{lang === 'ru' ? 'Имеющееся одноручное оружие' : 'Owned one-handed weapon'}</span>
          <select aria-label="Embedded weapon" value={weaponId} onChange={event => setWeaponId(event.target.value)}><option value="">{lang === 'ru' ? 'Выберите оружие' : 'Choose a weapon'}</option>{weapons.map(weapon => <option key={weapon.id} value={weapon.id}>{weapon.name}</option>)}</select>
          <span className="text-xs text-[var(--ui-muted)]">{lang === 'ru' ? 'Оружие переносится из инвентаря в имплант, без дублирования. При снятии вернётся в инвентарь с остатком патронов.' : 'Transfers the weapon into the implant without duplicating it. Uninstalling returns it with remaining ammo.'}</span>
        </label>}
        <details className="text-xs text-[var(--ui-muted)]"><summary className="cursor-pointer font-medium">{lang === 'ru' ? 'Условия и описание' : 'Conditions and description'}</summary><p className="whitespace-pre-line mt-2">{definition.description}</p></details>
        {definition.installRule?.notes && <p className="ui-alert money whitespace-pre-line">{definition.installRule.notes}</p>}
        {(error || placementError) && <p role="alert" className="ui-alert">{error || placementError}</p>}
      </div>
      <div className="ui-modal-foot">
        <button type="button" onClick={onClose} className="ui-btn">{lang === 'ru' ? 'Отмена' : 'Cancel'}</button>
        <button type="button" disabled={!!placementError || (!!requiresWeapon && !weaponId)} onClick={submit} className="ui-btn primary">{lang === 'ru' ? 'Подтвердить установку' : 'Confirm installation'}</button>
      </div>
    </section>
  </Modal>;
};
