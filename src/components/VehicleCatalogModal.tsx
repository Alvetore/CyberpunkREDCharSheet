import { Modal } from './Modal';
import React, { useState } from 'react';
import { Car, X } from 'lucide-react';
import { Character, Vehicle, VehicleCategory } from '../types/character';
import { Language } from '../locales/i18n';
import { addVehicleToGarage, vehicleErrorMessage, vehicleFromCatalog, VEHICLE_SECTIONS } from '../utils/vehicles';
import { VehicleCatalogBrowser } from './VehicleCatalogBrowser';
import { useCatalogNotice } from './CatalogNotice';

interface Props {
  character: Character;
  lang: Language;
  onUpdateCharacter: (character: Character) => void;
  onClose: () => void;
}

export const VehicleCatalogModal: React.FC<Props> = ({ character, lang, onUpdateCharacter, onClose }) => {
  const [vehicle, setVehicle] = useState<Vehicle>({ id: '', name: '', model: '', category: 'Ground', sdpMax: 50, sdpCurrent: 50, armorSp: 0, seats: 4, speedCombat: '20 СКО', speedNarrative: '160 км/ч', costEb: 0, notes: '', nomadRankReq: 0, upgrades: [] });
  const [error, setError] = useState('');
  const catalog = useCatalogNotice(lang);
  const add = (purchase: boolean) => {
    const result = addVehicleToGarage(character, vehicle, purchase);
    if (!result.character) { setError(vehicleErrorMessage(result.error!, lang)); return; }
    onUpdateCharacter(result.character);
    setError('');
    catalog.added(vehicle.name);
  };

  return <Modal label={lang === 'ru' ? 'Каталог транспорта' : 'Vehicle catalog'} onClose={onClose}>
    <section className="ui-modal-shell wide">
      <div className="ui-modal-head">
        <h3><Car size={18} />{lang === 'ru' ? 'Каталог транспорта' : 'Vehicle catalog'}</h3>
        <button type="button" aria-label={lang === 'ru' ? 'Закрыть каталог' : 'Close catalog'} onClick={onClose} className="ui-btn icon-btn"><X size={18} /></button>
      </div>
      <div className="ui-modal-body">
        <VehicleCatalogBrowser lang={lang} selectedId={vehicle.catalogId} onSelect={item => { setVehicle(vehicleFromCatalog(item, lang)); setError(''); }} />
        <div className="ui-inset space-y-1.5 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2"><p className="font-semibold text-[var(--ui-info)]">{vehicle.name ? `${lang === 'ru' ? 'Выбран' : 'Selected'}: ${vehicle.name}` : (lang === 'ru' ? 'Выберите транспорт' : 'Choose a vehicle')}</p>{vehicle.name && <span className="ui-badge money">{vehicle.costEb.toLocaleString(lang)} eb</span>}</div>
          <p className="text-xs text-[var(--ui-muted)] whitespace-pre-line max-h-24 overflow-y-auto">{vehicle.notes || (lang === 'ru' ? 'Выберите карточку из каталога или введите свой транспорт ниже.' : 'Choose a catalog card or enter a custom vehicle below.')}</p>
          {vehicle.sourceUrl && <a href={vehicle.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-block text-xs text-[var(--ui-info)] underline">Data Pool ↗</a>}
        </div>
        <details className="space-y-3">
          <summary className="text-sm text-[var(--ui-muted)] cursor-pointer font-medium">{lang === 'ru' ? 'Изменить параметры / свой транспорт' : 'Edit parameters / custom vehicle'}</summary>
          <div className="grid sm:grid-cols-2 gap-3 pt-2">
            {([
              ['name', lang === 'ru' ? 'Название транспорта' : 'Vehicle name'],
              ['model', lang === 'ru' ? 'Модель' : 'Model'],
              ['speedCombat', lang === 'ru' ? 'Скорость в бою' : 'Combat speed'],
              ['speedNarrative', lang === 'ru' ? 'Скорость вне боя' : 'Narrative speed'],
            ] as const).map(([key, label]) => <label key={key} className="ui-field"><span>{label}</span><input aria-label={label} value={vehicle[key]} onChange={event => setVehicle({ ...vehicle, [key]: event.target.value })} /></label>)}
            <label className="ui-field"><span>{lang === 'ru' ? 'Категория' : 'Category'}</span><select aria-label={lang === 'ru' ? 'Категория транспорта' : 'Vehicle category'} value={vehicle.category} onChange={event => setVehicle({ ...vehicle, category: event.target.value as VehicleCategory })}>{VEHICLE_SECTIONS.map(section => <option key={section.id} value={section.id}>{section[lang]}</option>)}</select></label>
            <label className="ui-field"><span>{lang === 'ru' ? 'Места (число или описание)' : 'Seats (number or description)'}</span><input aria-label={lang === 'ru' ? 'Места' : 'Seats'} value={vehicle.seats} onChange={event => setVehicle({ ...vehicle, seats: event.target.value })} /></label>
            {([
              ['sdpMax', lang === 'ru' ? 'Прочность ПЗТ' : 'SDP maximum', 1],
              ['armorSp', lang === 'ru' ? 'Броня ОС' : 'Armor SP', 0],
              ['costEb', lang === 'ru' ? 'Цена eb' : 'Price eb', 0],
              ['nomadRankReq', lang === 'ru' ? 'Ранг Мото' : 'Moto rank', 0],
            ] as const).map(([key, label, min]) => <label key={key} className="ui-field"><span>{label}</span><input aria-label={label} type="number" min={min} max={key === 'nomadRankReq' ? 10 : undefined} value={vehicle[key] ?? 0} onChange={event => setVehicle({ ...vehicle, [key]: Number(event.target.value) })} /></label>)}
          </div>
          <label className="ui-field mt-3"><span>{lang === 'ru' ? 'Описание и особенности' : 'Description & notes'}</span><textarea aria-label={lang === 'ru' ? 'Описание транспорта' : 'Vehicle description'} rows={3} value={vehicle.notes} onChange={event => setVehicle({ ...vehicle, notes: event.target.value })} /></label>
        </details>
        <div className="flex flex-wrap justify-between gap-2 text-xs font-mono text-[var(--ui-muted)]"><span>{lang === 'ru' ? 'Стоимость' : 'Price'}: <b className="text-[var(--ui-money)]">{vehicle.costEb.toLocaleString(lang)} eb</b></span><span>{lang === 'ru' ? 'Наличные' : 'Cash'}: {character.cashEb.toLocaleString(lang)} eb</span></div>
        <p className="text-xs text-[var(--ui-muted)]">{lang === 'ru' ? 'Уже имеющийся транспорт добавляется без списания eb. Покупка оплачивается из наличных. Ранг Мото относится к доступу через семью Кочевника.' : 'Adding an owned vehicle does not charge eb. Purchases use cash. Moto rank refers to Nomad family access.'}</p>
        {error && <p role="alert" className="ui-alert">{error}</p>}
        {catalog.notice}
      </div>
      <div className="ui-modal-foot">
        <button type="button" onClick={onClose} className="ui-btn">{lang === 'ru' ? 'Закрыть' : 'Close'}</button>
        <button type="button" onClick={() => add(false)} className="ui-btn subtle">{lang === 'ru' ? 'Добавить без покупки' : 'Add owned vehicle'}</button>
        <button type="button" onClick={() => add(true)} className="ui-btn primary">{lang === 'ru' ? 'Купить' : 'Buy'}</button>
      </div>
    </section>
  </Modal>;
};
