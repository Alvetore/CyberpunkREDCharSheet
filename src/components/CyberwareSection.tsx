import { Modal } from './Modal';
import React, { useState } from 'react';
import { Character, CyberwareItem, CyberwareCategory, RollResult, CYBERWARE_SLOT_TYPES, CyberwareSlotType } from '../types/character';
import { Language, translations } from '../locales/i18n';
import { sfx } from '../utils/audio';
import { calculateHumanityStats } from '../utils/roleUtils';
import { initializeCyberware } from '../utils/rules';
import { TherapyModal } from './TherapyModal';
import { DATAPOOL_CYBERWARE } from '../data/datapoolCatalog';
import { isExternalCyberware, cyberwareCapLoss, cyberwareDefinition, cyberwareHosts, cyberwareSlotLabel, cyberwareWarnings, isCyberwareInstalled, uninstallCyberware } from '../utils/cyberware';
import { CyberwareInstallModal } from './CyberwareInstallModal';
import { CyberwareCatalogBrowser } from './CyberwareCatalogBrowser';
import { useCatalogNotice } from './CatalogNotice';
import { 
  Cpu, 
  Plus, 
  Trash2, 
  Brain, 
  Zap, 
  ShieldAlert,
  Layers,
  ShoppingCart,
  Sparkles,
  RotateCcw,
  X
} from 'lucide-react';

interface CyberwareSectionProps {
  character: Character;
  onUpdateCharacter: (char: Character) => void;
  onOpenShop?: (category?: 'all' | 'weapons' | 'armor' | 'cyberware' | 'gear' | 'vehicles') => void;
  onAddRollResult?: (roll: RollResult) => void;
  lang: Language;
}

const CATEGORIES: CyberwareCategory[] = [
  'Neuralware',
  'Cyberoptics',
  'Cyberaudio',
  'Internal',
  'External',
  'Cyberlimb',
  'Borgware',
  'Fashionware'
];

export const CyberwareSection: React.FC<CyberwareSectionProps> = ({
  character,
  onUpdateCharacter,
  onOpenShop,
  onAddRollResult,
  lang
}) => {
  const t = translations[lang];
  const [showAddModal, setShowAddModal] = useState(false);
  const catalog = useCatalogNotice(lang);
  const [showTherapyModal, setShowTherapyModal] = useState(false);

  const [newItem, setNewItem] = useState<Partial<CyberwareItem>>({
    name: 'Neural Link',
    category: 'Neuralware',
    installLocation: 'Spine',
    humanityCost: 7,
    description: lang === 'ru' ? 'Основа для нервных имплантов' : 'Baseline neural interface foundation',
    installRule: DATAPOOL_CYBERWARE.find(item => item.name === 'Нейролинк')?.installRule,
  });

  const stats = calculateHumanityStats(character);

  const [itemToDelete, setItemToDelete] = useState<CyberwareItem | null>(null);
  const [installId, setInstallId] = useState<string | null>(null);
  const itemToInstall = character.cyberware.find(item => item.id === installId);
  const warnings = cyberwareWarnings(character, lang);
  const hosts = cyberwareHosts(character);

  const confirmDeleteItem = (mode: 'full' | 'cpr') => {
    if (!itemToDelete) return;
    sfx.playClick();
    const uninstalled = uninstallCyberware(character, itemToDelete.id);
    const updated = uninstalled.cyberware.filter((c) => c.id !== itemToDelete.id);
    const cost = isCyberwareInstalled(character, itemToDelete) && !isExternalCyberware(character,itemToDelete) ? itemToDelete.humanityLoss ?? itemToDelete.humanityCost : 0;
    const nextStats = calculateHumanityStats({ ...uninstalled, cyberware: updated });

    let newHumanity: number;
    if (mode === 'full') {
      // Full refund (undo adding / mistake): refund full humanityCost
      newHumanity = Math.min(nextStats.maxRecoverableHumanity, character.humanityCurrent + cost);
    } else {
      // CPR in-game removal rules: only refund permanent cap penalty (+2 standard, +4 borgware)
      newHumanity = Math.min(nextStats.maxRecoverableHumanity, character.humanityCurrent);
    }

    onUpdateCharacter({
      ...uninstalled,
      cyberware: updated,
      humanityCurrent: newHumanity
    });

    setItemToDelete(null);
  };

  const handleAddItem = (chooseSlots: boolean) => {
    sfx.playClick();
    const cost = newItem.humanityCost || 0;
    const item: CyberwareItem = cyberwareDefinition({
      ...newItem,
      id: 'cyb-' + crypto.randomUUID(),
      name: newItem.name || (lang === 'ru' ? 'Имплант' : 'Cyberware'),
      category: (newItem.category as CyberwareCategory) || 'Internal',
      installLocation: newItem.installLocation || (lang === 'ru' ? 'Тело' : 'Body'),
      humanityCost: cost,
      description: newItem.description || '',
      isInstalled: false,
    });

    const newCyberware = [...character.cyberware, initializeCyberware(item)];
    onUpdateCharacter({
      ...character,
      cyberware: newCyberware,
    });

    catalog.added(item.name);
    if (chooseSlots) setInstallId(item.id);
  };

  const handleApplyPreset = (preset: Partial<CyberwareItem>) => {
    setNewItem({ ...preset });
  };

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <div className="ui-section flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Cpu size={18} className="text-[var(--ui-info)]" />
          <h2 className="font-bold text-base text-[var(--ui-text)]">
            {t.cyberwareTitle}
          </h2>
          <span className="ui-badge">{character.cyberware.length}</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="ui-inset py-1.5 px-2.5 text-xs flex items-center gap-1.5"
            title={lang === 'ru' ? `Установка: −${stats.totalInstallationHL} ПЧ. Постоянный штраф: −${stats.cyberwarePermanentLoss} ПЧ` : `Total Install: -${stats.totalInstallationHL} HL. Permanent Cap Loss: -${stats.cyberwarePermanentLoss} HL`}
          >
            <span className="text-[var(--ui-muted)]">
              {lang === 'ru' ? 'Штраф порога:' : 'Cap Loss:'}
            </span>
            <strong className="font-mono text-[var(--ui-danger)]">
              -{stats.cyberwarePermanentLoss} HL
            </strong>
            <span className="text-[11px] text-[var(--ui-muted)] font-mono">
              ({lang === 'ru' ? 'уст.' : 'inst.'} -{stats.totalInstallationHL})
            </span>
          </div>

          <div
            className="ui-inset py-1.5 px-2.5 text-xs flex items-center gap-1.5"
            title={lang === 'ru' ? `Текущая: ${stats.currentHumanity} / Порог с имплантами: ${stats.maxRecoverableHumanity} (База: ${stats.baseHumanityMax})` : `Current: ${stats.currentHumanity} / Cap: ${stats.maxRecoverableHumanity} (Base: ${stats.baseHumanityMax})`}
          >
            <Brain size={14} className="text-[var(--ui-info)]" />
            <span className="text-[var(--ui-muted)]">{t.humanity}:</span>
            <strong className="font-mono text-[var(--ui-info)]">
              {stats.currentHumanity} / {stats.maxRecoverableHumanity}
            </strong>
            <span className="text-[11px] text-[var(--ui-muted)] font-mono">
              (EMP {stats.currentEmp})
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              sfx.playClick();
              setShowTherapyModal(true);
            }}
            className="ui-btn info text-xs"
            title={lang === 'ru' ? "Медицинская терапия человечности" : "Humanity psychological therapy"}
          >
            <Brain size={14} />
            <span>{lang === 'ru' ? 'Терапия' : 'Therapy'}</span>
          </button>

          {onOpenShop && (
            <button
              type="button"
              onClick={() => {
                sfx.playClick();
                onOpenShop('cyberware');
              }}
              className="ui-btn money text-xs"
              title={lang === 'ru' ? "Купить импланты из каталога DataPool" : "Buy cyberware from DataPool catalog"}
            >
              <ShoppingCart size={14} />
              <span>{lang === 'ru' ? 'Каталог DataPool' : 'DataPool Catalog'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              sfx.playClick();
              setShowAddModal(true);
              catalog.reset();
            }}
            className="ui-btn primary text-xs"
          >
            <Plus size={14} />
            <span>{t.addCyberware}</span>
          </button>
        </div>
      </div>

      {/* Installation Slots - Collapsible on mobile (< md), fully visible on tablet & desktop (>= md) */}
      <details className="mobile-only md:hidden ui-panel p-3 space-y-2.5">
        <summary className="flex items-center justify-between cursor-pointer font-semibold text-[var(--ui-text)] text-xs select-none">
          <div className="flex items-center gap-1.5">
            <Layers size={14} className="text-[var(--ui-info)]" />
            <span>{lang === 'ru' ? 'Слоты установки' : 'Installation slots'}</span>
            <span className="ui-badge info">{hosts.filter(h => h.used > 0).length} {lang === 'ru' ? 'акт.' : 'act.'}</span>
          </div>
          <span className="text-xs text-[var(--ui-muted)] font-mono">▸</span>
        </summary>
        <p className="text-xs text-[var(--ui-muted)] pt-1 leading-relaxed">
          {lang === 'ru' ? 'Покупка и установка разделены. Снятые импланты не дают эффектов и не занимают слоты.' : 'Purchase and installation are separate. Uninstalled inventory provides no effects and occupies no slots.'}
        </p>
        <div className="grid grid-cols-2 gap-2 text-xs pt-1">
          {hosts.map(host => (
            <div
              key={host.id}
              className="ui-inset p-2"
              style={host.used > host.capacity ? { borderColor: 'var(--ui-border-danger)' } : undefined}
            >
              <span className="truncate block text-[11px] font-medium text-[var(--ui-muted)]">{host.name}</span>
              <strong className="block font-mono text-xs mt-0.5" style={{ color: host.used > host.capacity ? 'var(--ui-danger)' : 'var(--ui-info)' }}>
                {host.capacity === 0 ? (lang === 'ru' ? 'Особ.' : 'Spec.') : `${host.used} / ${host.capacity}`}
              </strong>
            </div>
          ))}
        </div>
        {warnings.length > 0 && (
          <details className="ui-alert warning text-xs">
            <summary className="cursor-pointer font-semibold">{lang === 'ru' ? `Проверьте условия (${warnings.length})` : `Review conditions (${warnings.length})`}</summary>
            <ul className="list-disc pl-4 space-y-1 mt-1.5 text-xs">{warnings.map((warning, index) => <li key={index}>{warning}</li>)}</ul>
          </details>
        )}
      </details>

      <section className="desktop-only hidden md:block ui-panel p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-semibold text-sm text-[var(--ui-text)] flex items-center gap-1.5">
            <Layers size={15} className="text-[var(--ui-info)]" />
            <span>{lang === 'ru' ? 'Слоты установки' : 'Installation slots'}</span>
          </h3>
          <span className="ui-badge info">{hosts.filter(h => h.used > 0).length} / {hosts.length}</span>
        </div>
        <p className="text-xs text-[var(--ui-muted)] leading-relaxed">{lang === 'ru' ? 'Покупка и установка разделены. Выберите конкретное основание для каждой опции. Снятые импланты не дают эффектов и не занимают слоты.' : 'Purchase and installation are separate. Assign each option to a specific host. Uninstalled inventory provides no effects and occupies no slots.'}</p>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
          {hosts.map(host => (
            <div
              key={host.id}
              className="ui-inset p-2.5"
              style={host.used > host.capacity ? { borderColor: 'var(--ui-border-danger)' } : undefined}
            >
              <span className="text-[var(--ui-muted)] block">{host.name}</span>
              <strong className="block font-mono mt-0.5" style={{ color: host.used > host.capacity ? 'var(--ui-danger)' : 'var(--ui-info)' }}>
                {host.capacity === 0 ? (lang === 'ru' ? 'Особое крепление — см. описание' : 'Special mount — see description') : `${host.used} / ${host.capacity}`}
              </strong>
            </div>
          ))}
        </div>
        {warnings.length > 0 && (
          <details className="ui-alert warning text-xs">
            <summary className="cursor-pointer font-semibold">{lang === 'ru' ? `Проверьте размещение / условия (${warnings.length})` : `Review placement / conditions (${warnings.length})`}</summary>
            <ul className="list-disc pl-4 space-y-1 mt-2">{warnings.map((warning, index) => <li key={index}>{warning}</li>)}</ul>
          </details>
        )}
      </section>

      {/* Cyberware Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {character.cyberware.length === 0 ? (
          <div className="col-span-full ui-empty">
            <div className="ui-empty-icon"><Cpu size={24} /></div>
            <h3>{lang === 'ru' ? 'Нет имплантов' : 'No cyberware'}</h3>
            <p>{lang === 'ru' ? 'Добавьте имплант из каталога или купите в DataPool.' : 'Add cyberware from the catalog or buy it in DataPool.'}</p>
          </div>
        ) : character.cyberware.map((item) => {
          const installed = isCyberwareInstalled(character, item);
          return (
          <div
            key={item.id}
            className="ui-panel p-3.5 flex flex-col justify-between gap-2.5"
            style={installed ? { borderColor: 'var(--ui-border-info)' } : undefined}
          >
            <div>
              <div className="flex items-start justify-between gap-2 mb-1.5">
                <div className="min-w-0 flex-1">
                  <h3 className="font-bold text-sm text-[var(--ui-text)] truncate">
                    {item.name}
                  </h3>
                  <div className="flex flex-wrap items-center gap-1.5 mt-1">
                    <span className={`ui-badge ${installed ? 'info' : ''}`}>
                      {installed ? (lang === 'ru' ? 'Установлен' : 'Installed') : (lang === 'ru' ? 'В инвентаре' : 'Inventory')}
                    </span>
                    <span className="text-[11px] text-[var(--ui-muted)] font-mono truncate">
                      {item.category} · {item.installLocation}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <span className={`ui-badge font-mono ${isExternalCyberware(character, item) ? '' : 'danger'}`}>
                    {isExternalCyberware(character, item) ? (lang === 'ru' ? 'Вне тела · ПЧ 0' : 'External · HL 0') : item.humanityCostKnown === false ? (lang === 'ru' ? 'ПЧ —' : 'HL —') : `−${item.humanityCost} ${lang === 'ru' ? 'ПЧ' : 'HL'}`}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      sfx.playClick();
                      setItemToDelete(item);
                    }}
                    className="ui-btn icon-btn min-h-[32px] min-w-[32px] text-[var(--ui-muted)] hover:text-[var(--ui-danger)]"
                    title={lang === 'ru' ? "Удалить имплант" : "Delete cyberware"}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>

              {/* Desktop description */}
              <div className="desktop-only hidden md:block text-xs text-[var(--ui-muted)] mt-2 leading-relaxed">
                {item.description}
              </div>

              {/* Mobile description: compact preview with tap-to-expand */}
              <div className="mobile-only md:hidden mt-1.5 text-xs text-[var(--ui-muted)]">
                {item.description.length > 70 ? (
                  <details className="text-xs">
                    <summary className="cursor-pointer text-[var(--ui-text)] line-clamp-2">
                      {item.description.slice(0, 70)}…
                    </summary>
                    <p className="mt-1.5 ui-inset text-xs text-[var(--ui-muted)] whitespace-pre-line leading-relaxed">
                      {item.description}
                    </p>
                  </details>
                ) : (
                  <p className="text-xs leading-relaxed">{item.description}</p>
                )}
              </div>

              {cyberwareDefinition(item).installRule?.notes && (
                <p className="text-xs text-[var(--ui-money)] mt-2">{cyberwareDefinition(item).installRule?.notes}</p>
              )}
            </div>

            <div className="flex flex-wrap gap-2 pt-2.5 border-t border-[var(--ui-line)]">
              <button
                type="button"
                onClick={() => setInstallId(item.id)}
                className="ui-btn info min-h-[34px] text-xs"
              >
                {installed ? (lang === 'ru' ? 'Размещение / оружие' : 'Placement / weapon') : (lang === 'ru' ? 'Установить' : 'Install')}
              </button>
              {installed && (
                <button
                  type="button"
                  onClick={() => onUpdateCharacter(uninstallCyberware(character, item.id))}
                  className="ui-btn subtle min-h-[34px] text-xs"
                >
                  {lang === 'ru' ? 'Снять в инвентарь' : 'Uninstall to inventory'}
                </button>
              )}
            </div>
          </div>
          );
        })}
      </div>

      {/* Add Cyberware Modal */}
      {showAddModal && (
        <Modal label={lang === 'ru' ? 'Каталог имплантов' : 'Cyberware catalog'} onClose={() => setShowAddModal(false)}>
          <div className="ui-modal-shell wide">
            <div className="ui-modal-head">
              <h3>
                <Cpu size={17} className="text-[var(--ui-info)]" />
                <span>{t.addCyberware}</span>
              </h3>
              <button
                type="button"
                aria-label={lang === 'ru' ? 'Закрыть каталог' : 'Close catalog'}
                onClick={() => setShowAddModal(false)}
                className="ui-btn icon-btn"
              >
                <X size={16} />
              </button>
            </div>

            <div className="ui-modal-body space-y-4">
              <CyberwareCatalogBrowser lang={lang} selectedId={newItem.catalogId ?? newItem.id} onSelect={handleApplyPreset} />

              <div className="ui-inset space-y-1 text-xs" style={{ borderColor: 'var(--ui-border-info)' }}>
                <p className="font-semibold text-[var(--ui-info)]">{lang === 'ru' ? 'Выбран' : 'Selected'}: {newItem.name}</p>
                <p className="text-[var(--ui-muted)] whitespace-pre-line max-h-24 overflow-y-auto leading-relaxed">{newItem.description}</p>
              </div>

              <details className="ui-inset space-y-3">
                <summary className="text-xs font-medium text-[var(--ui-text)] cursor-pointer">{lang === 'ru' ? 'Изменить параметры / свой имплант' : 'Edit parameters / custom cyberware'}</summary>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                  <div className="ui-field">
                    <label>{lang === 'ru' ? 'Название импланта' : 'Cyberware Name'}</label>
                    <input
                      type="text"
                      value={newItem.name}
                      onChange={(e) => setNewItem({ ...newItem, name: e.target.value })}
                    />
                  </div>

                  <div className="ui-field">
                    <label>{lang === 'ru' ? 'Категория' : 'Category'}</label>
                    <select
                      value={newItem.category}
                      onChange={(e) => setNewItem({ ...newItem, category: e.target.value as CyberwareCategory })}
                    >
                      {CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="ui-field">
                    <label>{t.installLocation || (lang === 'ru' ? 'Локация установки' : 'Install Location')}</label>
                    <input
                      type="text"
                      value={newItem.installLocation}
                      onChange={(e) => setNewItem({ ...newItem, installLocation: e.target.value })}
                    />
                  </div>

                  <div className="ui-field">
                    <label>{t.humanityCost || (lang === 'ru' ? 'Потеря человечности (ПЧ)' : 'Humanity Loss (HL)')}</label>
                    <input
                      type="number"
                      value={newItem.humanityCost}
                      onChange={(e) => setNewItem({ ...newItem, humanityCost: parseInt(e.target.value, 10) || 0 })}
                      className="font-mono font-bold"
                    />
                  </div>
                </div>

                <div className="ui-field">
                  <label>{lang === 'ru' ? 'Описание и системные правила' : 'Description & Rules'}</label>
                  <textarea
                    rows={3}
                    value={newItem.description}
                    onChange={(e) => setNewItem({ ...newItem, description: e.target.value })}
                  />
                </div>

                <details className="text-xs text-[var(--ui-muted)]">
                  <summary className="cursor-pointer">{lang === 'ru' ? 'Правила слотов (ручной имплант / домашние правила)' : 'Slot rules (custom / homebrew implant)'}</summary>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                    <label className="ui-field">
                      <span>{lang === 'ru' ? 'Тип основания' : 'Host type'}</span>
                      <select
                        aria-label="Custom cyberware host type"
                        value={newItem.installRule?.allowedHosts[0] ?? 'internal'}
                        onChange={event => setNewItem({ ...newItem, catalogId: undefined, installRule: { ...newItem.installRule, allowedHosts: [event.target.value as CyberwareSlotType], slots: newItem.installRule?.slots ?? 1 } })}
                      >
                        {CYBERWARE_SLOT_TYPES.map(type => <option key={type} value={type}>{cyberwareSlotLabel(type, lang)}</option>)}
                      </select>
                    </label>
                    <label className="ui-field">
                      <span>{lang === 'ru' ? 'Занимает слотов' : 'Slots used'}</span>
                      <input
                        aria-label="Custom cyberware slot cost"
                        type="number"
                        min="0"
                        max="20"
                        value={newItem.installRule?.slots ?? 1}
                        onChange={event => setNewItem({ ...newItem, installRule: { allowedHosts: ['internal'], ...newItem.installRule, slots: Math.max(0, Math.min(20, Number(event.target.value) || 0)) } })}
                      />
                    </label>
                  </div>
                </details>
              </details>

              {catalog.notice}
            </div>

            <div className="ui-modal-foot">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="ui-btn subtle"
              >
                {lang === 'ru' ? 'Закрыть' : 'Close'}
              </button>
              <button
                type="button"
                onClick={() => handleAddItem(false)}
                className="ui-btn"
              >
                {lang === 'ru' ? 'Добавить в инвентарь' : 'Add to inventory'}
              </button>
              <button
                type="button"
                onClick={() => handleAddItem(true)}
                className="ui-btn primary"
              >
                {lang === 'ru' ? 'Добавить и выбрать слоты' : 'Add and choose slots'}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {itemToInstall && <CyberwareInstallModal key={itemToInstall.id} character={character} item={itemToInstall} lang={lang} onUpdateCharacter={onUpdateCharacter} onClose={() => setInstallId(null)} />}

      {/* Therapy Modal */}
      <TherapyModal
        isOpen={showTherapyModal}
        onClose={() => setShowTherapyModal(false)}
        character={character}
        onUpdateCharacter={onUpdateCharacter}
        onAddRollResult={onAddRollResult}
        lang={lang}
      />

      {/* Delete / Uninstall Cyberware Confirmation Modal */}
      {itemToDelete && (
        <Modal label={lang === 'ru' ? 'Удаление импланта' : 'Uninstall cyberware'} onClose={() => setItemToDelete(null)}>
          <div className="ui-modal-shell narrow">
            <div className="ui-modal-head">
              <h3>
                <Trash2 size={17} className="text-[var(--ui-danger)]" />
                <span>{lang === 'ru' ? 'Удаление импланта' : 'Uninstall Cyberware'}</span>
              </h3>
              <button
                type="button"
                aria-label={lang === 'ru' ? 'Закрыть' : 'Close'}
                onClick={() => setItemToDelete(null)}
                className="ui-btn icon-btn"
              >
                <X size={16} />
              </button>
            </div>

            <div className="ui-modal-body space-y-3.5">
              <div className="ui-inset space-y-1">
                <div className="flex items-center justify-between font-semibold text-sm text-[var(--ui-text)]">
                  <span>{itemToDelete.name}</span>
                  <span className="ui-badge danger font-mono">-{itemToDelete.humanityCost} HL</span>
                </div>
                <div className="text-xs text-[var(--ui-muted)]">
                  {itemToDelete.category} · {itemToDelete.installLocation}
                </div>
              </div>

              <p className="text-xs text-[var(--ui-muted)] leading-relaxed">
                {lang === 'ru'
                  ? 'Зависимые опции будут сняты в инвентарь. Встроенное обычное оружие вернётся с остатком патронов. Удаляется только выбранная запись.'
                  : 'Dependent options move to inventory. Embedded ordinary weapons return with remaining ammo. Only the selected record is deleted.'}
              </p>

              <div className="space-y-2">
                {/* Option 1: Full Refund */}
                <button
                  type="button"
                  onClick={() => confirmDeleteItem('full')}
                  className="ui-inset w-full text-left p-3 hover:border-[var(--ui-border-ok)] transition flex items-start gap-3"
                >
                  <div className="p-2 rounded-md shrink-0 mt-0.5" style={{ background: 'var(--ui-tint-ok)', border: '1px solid var(--ui-border-ok)', color: 'var(--ui-ok)' }}>
                    <RotateCcw size={16} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-sm text-[var(--ui-text)]">
                        {lang === 'ru' ? 'Полный возврат' : 'Full Refund'}
                      </span>
                      <span className="ui-badge success font-mono">
                        +{isCyberwareInstalled(character, itemToDelete) && !isExternalCyberware(character, itemToDelete) ? itemToDelete.humanityLoss ?? itemToDelete.humanityCost : 0} HL
                      </span>
                    </div>
                    <p className="text-xs text-[var(--ui-muted)] mt-1 leading-relaxed">
                      {lang === 'ru'
                        ? 'Отмена добавления (исправление ошибки). Полностью возвращает списанную человечность.'
                        : 'Undo addition / fix mistake. Fully returns all deducted Humanity.'}
                    </p>
                  </div>
                </button>

                {/* Option 2: CPR Rules */}
                <button
                  type="button"
                  onClick={() => confirmDeleteItem('cpr')}
                  className="ui-inset w-full text-left p-3 hover:border-[var(--ui-border-info)] transition flex items-start gap-3"
                >
                  <div className="p-2 rounded-md shrink-0 mt-0.5" style={{ background: 'var(--ui-tint-info)', border: '1px solid var(--ui-border-info)', color: 'var(--ui-info)' }}>
                    <Brain size={16} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-sm text-[var(--ui-text)]">
                        {lang === 'ru' ? 'По правилам Cyberpunk RED' : 'Official CPR Rules'}
                      </span>
                      <span className="ui-badge info font-mono">
                        +{isCyberwareInstalled(character, itemToDelete) ? cyberwareCapLoss(itemToDelete, character) : 0} {lang === 'ru' ? 'к порогу' : 'cap'}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--ui-muted)] mt-1 leading-relaxed">
                      {lang === 'ru'
                        ? 'Удаление не возвращает текущую человечность. Восстановление — через терапию.'
                        : 'Removal does not refund current Humanity. Recover through Therapy.'}
                    </p>
                  </div>
                </button>
              </div>
            </div>

            <div className="ui-modal-foot">
              <button
                type="button"
                onClick={() => setItemToDelete(null)}
                className="ui-btn subtle"
              >
                {lang === 'ru' ? 'Отмена (не удалять)' : 'Cancel (Keep)'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
