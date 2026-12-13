import { Modal } from './Modal';
import { ConfirmModal } from './ConfirmModal';
import React, { useState, useMemo } from 'react';
import { Character, Vehicle, VehicleCategory } from '../types/character';
import { Language, translations } from '../locales/i18n';
import { sfx } from '../utils/audio';
import { VehicleCatalogModal } from './VehicleCatalogModal';
import { useCatalogNotice } from './CatalogNotice';
import { functionalCyberware } from '../utils/cyberware';
import { skillBase } from '../utils/rules';
import { DATAPOOL_VEHICLE_UPGRADES } from '../data/datapoolVehicles';
import { availableVehicleUpgrades, installVehicleUpgrade, vehicleUpgradeErrorMessage } from '../utils/vehicles';
import {
  Car,
  Wrench,
  Plus,
  Trash2,
  Shield,
  Gauge,
  Users,
  Dices,
  Flame,
  AlertTriangle,
  X,
  Layers,
  ShoppingCart,
  Zap
} from 'lucide-react';

interface VehiclesSectionProps {
  character: Character;
  onUpdateCharacter: (char: Character) => void;
  onRollCustomCheck: (title: string, baseVal: number, dv?: number) => void;
  onRollCustomDamage: (title: string, formula: string) => void;
  onOpenShop?: (category?: 'all' | 'weapons' | 'armor' | 'cyberware' | 'gear' | 'vehicles') => void;
  lang: Language;
}

export const VehiclesSection: React.FC<VehiclesSectionProps> = ({
  character,
  onUpdateCharacter,
  onRollCustomCheck,
  onRollCustomDamage,
  onOpenShop,
  lang
}) => {
  const t = translations[lang];
  const vehicles = character.vehicles || [];

  const [categoryFilter, setCategoryFilter] = useState<'all' | VehicleCategory>('all');
  const [showAddModal, setShowAddModal] = useState(false);
  const [upgradeTargetVehId, setUpgradeTargetVehId] = useState<string | null>(null);
  const [selectedUpgradeId, setSelectedUpgradeId] = useState<string>('');
  const [customUpgradeText, setCustomUpgradeText] = useState<string>('');
  const [upgradeError, setUpgradeError] = useState<string>('');
  const [vehicleToDelete, setVehicleToDelete] = useState<Vehicle | null>(null);
  const catalog = useCatalogNotice(lang);
  const upgradeTargetVehicle = upgradeTargetVehId ? vehicles.find(vehicle => vehicle.id === upgradeTargetVehId) : undefined;
  const upgradeChoices = upgradeTargetVehicle ? availableVehicleUpgrades(character, upgradeTargetVehicle) : [];
  const selectedCatalogUpgrade = upgradeChoices.find(upgrade => upgrade.id === selectedUpgradeId);
  const upgradeAffordable = !selectedCatalogUpgrade || character.cashEb >= selectedCatalogUpgrade.costEb;

  // Calculate fleet stats
  const totalFleetCost = useMemo(() => {
    return vehicles.reduce((sum, v) => sum + (v.costEb || 0), 0);
  }, [vehicles]);

  const totalMaxSdp = useMemo(() => {
    return vehicles.reduce((sum, v) => sum + (v.sdpMax || 0), 0);
  }, [vehicles]);

  const totalCurrentSdp = useMemo(() => {
    return vehicles.reduce((sum, v) => sum + (v.sdpCurrent || 0), 0);
  }, [vehicles]);

  // Filtered vehicles
  const filteredVehicles = useMemo(() => {
    if (categoryFilter === 'all') return vehicles;
    return vehicles.filter((v) => v.category === categoryFilter);
  }, [vehicles, categoryFilter]);

  // Handlers for Vehicle Management
  const handleDeleteVehicle = (vehId: string) => {
    const veh = vehicles.find((v) => v.id === vehId);
    if (!veh) return;
    setVehicleToDelete(veh);
  };

  const confirmDeleteVehicle = () => {
    if (!vehicleToDelete) return;
    sfx.playClick();
    onUpdateCharacter({
      ...character,
      vehicles: vehicles.filter((v) => v.id !== vehicleToDelete.id)
    });
    setVehicleToDelete(null);
  };

  const handleAdjustSdp = (vehId: string, delta: number) => {
    sfx.playClick();
    const updated = vehicles.map((v) => {
      if (v.id === vehId) {
        const next = Math.max(0, Math.min(v.sdpMax, v.sdpCurrent + delta));
        return { ...v, sdpCurrent: next };
      }
      return v;
    });
    onUpdateCharacter({ ...character, vehicles: updated });
  };

  const handleFullRepair = (vehId: string) => {
    sfx.playCritSuccess();
    const updated = vehicles.map((v) => {
      if (v.id === vehId) {
        return { ...v, sdpCurrent: v.sdpMax };
      }
      return v;
    });
    onUpdateCharacter({ ...character, vehicles: updated });
  };

  // Upgrades management
  const handleAddUpgradeToVehicle = () => {
    if (!upgradeTargetVehId) return;
    const targetVehicle = vehicles.find(vehicle => vehicle.id === upgradeTargetVehId);
    if (!targetVehicle) return;
    sfx.playClick();

    if (selectedUpgradeId === 'custom') {
      const upgradeNameToAdd = customUpgradeText.trim();
      if (!upgradeNameToAdd) return;
      const updated = vehicles.map((v) => v.id === upgradeTargetVehId
        ? { ...v, upgrades: [...(v.upgrades || []), upgradeNameToAdd] }
        : v);
      onUpdateCharacter({ ...character, vehicles: updated });
      catalog.added(`${upgradeNameToAdd} → ${targetVehicle.name}`);
      return;
    }

    const match = DATAPOOL_VEHICLE_UPGRADES.find((u) => u.id === selectedUpgradeId);
    if (!match) return;
    const result = installVehicleUpgrade(character, upgradeTargetVehId, match, true, lang);
    if (!result.character) {
      setUpgradeError(vehicleUpgradeErrorMessage(result.error!, lang));
      return;
    }
    setUpgradeError('');
    onUpdateCharacter(result.character);
    catalog.added(`${lang === 'ru' ? match.nameRu : match.nameEn} → ${targetVehicle.name}`);
    // A non-repeatable upgrade disappears from the list; move to the next legal choice.
    const updatedTarget = result.character.vehicles?.find(vehicle => vehicle.id === upgradeTargetVehId);
    setSelectedUpgradeId(updatedTarget
      ? availableVehicleUpgrades(result.character, updatedTarget)[0]?.id || 'custom'
      : 'custom');
  };

  const handleRemoveUpgrade = (vehId: string, upgIdx: number) => {
    sfx.playClick();
    const updated = vehicles.map((v) => {
      if (v.id === vehId && v.upgrades) {
        const copy = [...v.upgrades];
        copy.splice(upgIdx, 1);
        return { ...v, upgrades: copy };
      }
      return v;
    });
    onUpdateCharacter({ ...character, vehicles: updated });
  };

  // Roll Checks for Vehicles
  const handleRollDriveCheck = (veh: Vehicle) => {
    // Determine driving skill
    let skillId = 'drive_land';

    if (veh.category === 'Bicycle') {
      skillId = 'athletics';
    } else if (veh.category === 'Air') {
      skillId = 'pilot_air';
    } else if (veh.category === 'Sea') {
      skillId = 'pilot_sea';
    }

    const skillObj = character.skills.find((s) => s.id === skillId);

    // Penalties
    let sdpPenalty = 0;
    const isCriticalDamage = veh.sdpCurrent < Math.ceil(veh.sdpMax / 2);
    if (isCriticalDamage) {
      sdpPenalty = -2; // -2 to all driving checks if vehicle SDP < 50%
    }

    // Neural link / interface plugs upgrade check
    let interfaceBonus = 0;
    const hasInterfaceUpgrade = veh.upgrades?.some((u) => 
      u.toLowerCase().includes('интерфейс') || u.toLowerCase().includes('interface')
    );
    const hasInterfacePlugs = functionalCyberware(character).some((c) =>
      c.name.toLowerCase().includes('штекер') || 
      c.name.toLowerCase().includes('интерфейс') || 
      c.name.toLowerCase().includes('interface plug')
    );
    if (hasInterfaceUpgrade && hasInterfacePlugs) {
      interfaceBonus = 2; // +2 for direct neural drive link
    }

    const baseVal = skillBase(character, skillId) + sdpPenalty + interfaceBonus;

    const skillTitle = skillObj 
      ? (lang === 'ru' ? skillObj.nameRu : skillObj.nameEn)
      : (veh.category === 'Bicycle' ? (lang === 'ru' ? 'Атлетика' : 'Athletics') : (lang === 'ru' ? 'Вождение' : 'Drive'));

    const title = lang === 'ru'
      ? `Управление: ${veh.name} [${skillTitle} ${baseVal}]${sdpPenalty < 0 ? ' (Штраф ПЗТ -2)' : ''}${interfaceBonus > 0 ? ' (Нейросвязь +2)' : ''}`
      : `Drive: ${veh.name} [${skillTitle} ${baseVal}]${sdpPenalty < 0 ? ' (SDP Penalty -2)' : ''}${interfaceBonus > 0 ? ' (Neural Link +2)' : ''}`;

    onRollCustomCheck(title, baseVal);
  };

  const handleRollRamDamage = (veh: Vehicle) => {
    const isBike = veh.category === 'Bicycle';
    const formula = isBike ? '3d6' : '6d6';
    const title = lang === 'ru'
      ? `Таран: ${veh.name} (${formula} урона)`
      : `Ram: ${veh.name} (${formula} damage)`;

    onRollCustomDamage(title, formula);
  };

  const handleRollRepairCheck = (veh: Vehicle) => {
    let skillId = 'land_vehicle_tech';
    if (veh.category === 'Bicycle') skillId = 'basic_tech';
    else if (veh.category === 'Sea') skillId = 'sea_vehicle_tech';
    else if (veh.category === 'Air') skillId = 'air_vehicle_tech';

    const skillObj = character.skills.find((s) => s.id === skillId);
    const baseVal = skillBase(character, skillId);

    const skillTitle = skillObj
      ? (lang === 'ru' ? skillObj.nameRu : skillObj.nameEn)
      : (lang === 'ru' ? 'Техника транспорта' : 'Vehicle Tech');

    const title = lang === 'ru'
      ? `Ремонт: ${veh.name} [${skillTitle} База: ${baseVal}]`
      : `Repair: ${veh.name} [${skillTitle} Base: ${baseVal}]`;

    onRollCustomCheck(title, baseVal, 13); // Default CPR repair DV is 13-17
  };

  return (
    <div className="space-y-4">
      {/* Top Banner & Fleet Overview */}
      <div className="ui-section">
        <div className="ui-heading">
          <div>
            <h2 className="ui-section-slash">
              <Car size={18} />
              <span>{lang === 'ru' ? 'Гараж' : 'Garage'}</span>
              <small className="ui-badge">{vehicles.length}</small>
            </h2>
            <p className="ui-heading-sub">
              {lang === 'ru'
                ? 'Автомобили, мотоциклы, катера и аэрокары. Прочность ПЗТ, таран и улучшения.'
                : 'Personal garage: groundcars, roadbikes, aerodynes, boats and bikes. Track SDP, ramming and upgrades.'}
            </p>
          </div>

          <div className="ui-actions">
            {onOpenShop && (
              <button
                type="button"
                onClick={() => {
                  sfx.playClick();
                  onOpenShop('vehicles');
                }}
                className="ui-btn money"
              >
                <ShoppingCart size={15} />
                <span>{lang === 'ru' ? 'Магазин' : 'Shop'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                sfx.playClick();
                setShowAddModal(true);
              }}
              className="ui-btn primary"
            >
              <Plus size={15} />
              <span>{t.addVehicle}</span>
            </button>
          </div>
        </div>

        {/* Fleet KPI Metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-3 border-t border-[var(--ui-line)] text-xs">
          <div className="ui-inset">
            <div className="text-[var(--ui-muted)]">{lang === 'ru' ? 'Транспортных средств' : 'Total vehicles'}</div>
            <div className="font-orbitron font-bold text-[var(--ui-text)] text-lg mt-0.5">{vehicles.length}</div>
          </div>

          <div className="ui-inset">
            <div className="text-[var(--ui-muted)]">{lang === 'ru' ? 'Стоимость автопарка' : 'Fleet value'}</div>
            <div className="font-orbitron font-bold text-[var(--ui-money)] text-lg mt-0.5">{totalFleetCost.toLocaleString(lang)} eb</div>
          </div>

          <div className="ui-inset">
            <div className="text-[var(--ui-muted)]">{lang === 'ru' ? 'Общий запас ПЗТ' : 'Total SDP'}</div>
            <div className="font-orbitron font-bold text-[var(--ui-success)] text-lg mt-0.5">{totalCurrentSdp} / {totalMaxSdp}</div>
          </div>

          <div className="ui-inset">
            <div className="text-[var(--ui-muted)]">{lang === 'ru' ? 'Повреждение' : 'Damage rule'}</div>
            <div className="text-[var(--ui-text)] text-xs font-mono mt-1">{lang === 'ru' ? '≤50% ПЗТ = −2 к проверкам' : '≤50% SDP = −2 checks'}</div>
          </div>
        </div>
      </div>

      {/* Category Filter Chips */}
      {vehicles.length > 0 && (
        <div className="ui-tabs">
          {[
            { key: 'all', labelRu: 'Все', labelEn: 'All', count: vehicles.length },
            { key: 'Ground', labelRu: 'Наземный', labelEn: 'Ground', count: vehicles.filter((v) => v.category === 'Ground').length },
            { key: 'Sea', labelRu: 'Водный', labelEn: 'Sea', count: vehicles.filter((v) => v.category === 'Sea').length },
            { key: 'Air', labelRu: 'Воздушный', labelEn: 'Air', count: vehicles.filter((v) => v.category === 'Air').length },
            { key: 'Bicycle', labelRu: 'Велосипеды', labelEn: 'Bicycles', count: vehicles.filter((v) => v.category === 'Bicycle').length },
          ].map((cat) => (
            <button
              type="button"
              key={cat.key}
              aria-pressed={categoryFilter === cat.key}
              onClick={() => {
                sfx.playClick();
                setCategoryFilter(cat.key as 'all' | VehicleCategory);
              }}
            >
              <span>{lang === 'ru' ? cat.labelRu : cat.labelEn}</span>
              <small className="ui-badge">{cat.count}</small>
            </button>
          ))}
        </div>
      )}

      {/* Vehicles Cards List */}
      {filteredVehicles.length === 0 ? (
        <div className="ui-empty">
          <div className="ui-empty-icon"><Car size={26} /></div>
          <h3>{lang === 'ru' ? 'В гараже пусто' : 'Garage is empty'}</h3>
          <p>{lang === 'ru' ? 'Выберите транспорт из каталога DataPool или добавьте свою модель.' : 'Choose a vehicle from DataPool or add a custom model.'}</p>
          <div className="ui-actions mt-1">
            {onOpenShop && (
              <button type="button" className="ui-btn money" onClick={() => onOpenShop('vehicles')}>
                <ShoppingCart size={15} />{lang === 'ru' ? 'Открыть магазин' : 'Open shop'}
              </button>
            )}
            <button type="button" className="ui-btn primary" onClick={() => setShowAddModal(true)}>
              <Plus size={15} />{t.addVehicle}
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredVehicles.map((vehicle) => {
            const isCriticalDamage = vehicle.sdpCurrent < Math.ceil(vehicle.sdpMax / 2) && vehicle.sdpCurrent > 0;
            const isDestroyed = vehicle.sdpCurrent === 0;
            const sdpPercent = Math.round((vehicle.sdpCurrent / Math.max(1, vehicle.sdpMax)) * 100);

            const categoryBadgeClass =
              vehicle.category === 'Air' ? 'info' :
              vehicle.category === 'Sea' ? 'info' :
              vehicle.category === 'Bicycle' ? 'success' :
              'money';

            const categoryName =
              vehicle.category === 'Air' ? (lang === 'ru' ? 'Воздушный' : 'Air') :
              vehicle.category === 'Sea' ? (lang === 'ru' ? 'Водный' : 'Sea') :
              vehicle.category === 'Bicycle' ? (lang === 'ru' ? 'Велосипед' : 'Bicycle') :
              (lang === 'ru' ? 'Наземный' : 'Ground');

            const barColor = isDestroyed ? 'var(--ui-danger)' : isCriticalDamage ? 'var(--ui-money)' : 'var(--ui-success)';

            return (
              <div
                key={vehicle.id}
                className="ui-panel p-4 flex flex-col justify-between gap-3"
                style={isDestroyed ? { borderColor: 'var(--ui-danger)' } : isCriticalDamage ? { borderColor: 'var(--ui-money)' } : undefined}
              >
                <div className="space-y-3">
                  {/* Card Header */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1 flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className={`ui-badge ${categoryBadgeClass}`}>{categoryName}</span>
                        {vehicle.nomadRankReq !== undefined && vehicle.nomadRankReq > 0 && (
                          <span className="ui-badge purple">
                            {lang === 'ru' ? `Кочевник ${vehicle.nomadRankReq}+` : `Nomad ${vehicle.nomadRankReq}+`}
                          </span>
                        )}
                      </div>
                      <h3 className="font-bold text-base text-[var(--ui-text)] truncate">{vehicle.name}</h3>
                      {vehicle.model && vehicle.model !== vehicle.name && (
                        <div className="text-xs text-[var(--ui-muted)] font-mono">{vehicle.model}</div>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="ui-badge money">{vehicle.costEb.toLocaleString(lang)} eb</span>
                      <button
                        type="button"
                        onClick={() => handleDeleteVehicle(vehicle.id)}
                        className="ui-btn icon-btn min-h-[34px] min-w-[34px] text-[var(--ui-muted)] hover:text-[var(--ui-danger)]"
                        title={lang === 'ru' ? 'Удалить из гаража' : 'Remove from garage'}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>

                  {/* SDP Health Bar & Controls */}
                  <div className="ui-inset space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-1.5 font-semibold text-[var(--ui-text)]">
                        <Shield size={14} style={{ color: barColor }} />
                        <span>{t.sdp}</span>
                        <span className="text-[var(--ui-muted)] font-mono">({sdpPercent}%)</span>
                      </div>

                      <div className="font-orbitron font-bold text-base" style={{ color: barColor }}>
                        {vehicle.sdpCurrent}
                        <span className="text-[var(--ui-muted)] text-xs font-medium"> / {vehicle.sdpMax}</span>
                      </div>
                    </div>

                    <div className="hp-track-wrap" style={{ margin: '4px 0 6px' }}>
                      <div className="hp-track" style={{ '--hp': barColor } as React.CSSProperties}>
                        <div style={{ width: `${Math.max(0, Math.min(100, sdpPercent))}%` }} />
                      </div>
                      <span className="hp-threshold" style={{ left: '50%' }} />
                    </div>

                    {isDestroyed && (
                      <div className="ui-alert text-xs py-1.5">
                        <span className="flex items-center gap-1.5"><AlertTriangle size={14} />{lang === 'ru' ? 'Выведено из строя (0 ПЗТ)' : 'Destroyed / Disabled (0 SDP)'}</span>
                      </div>
                    )}

                    {isCriticalDamage && (
                      <div className="ui-alert money text-xs py-1.5">
                        <span className="flex items-center gap-1.5"><AlertTriangle size={14} />{lang === 'ru' ? 'Критическое повреждение: −2 к проверкам управления' : 'Critical damage: −2 to drive checks'}</span>
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-1.5 pt-1 flex-wrap">
                      <div className="flex items-center gap-1">
                        {[-5, -1, 1, 5].map(delta => (
                          <button
                            type="button"
                            key={delta}
                            onClick={() => handleAdjustSdp(vehicle.id, delta)}
                            className="ui-btn subtle min-h-[34px] min-w-[36px] px-2 text-xs font-mono"
                            title={`${delta > 0 ? `+${delta}` : delta} SDP`}
                          >
                            {delta > 0 ? `+${delta}` : delta}
                          </button>
                        ))}
                      </div>

                      <button
                        type="button"
                        onClick={() => handleFullRepair(vehicle.id)}
                        disabled={vehicle.sdpCurrent >= vehicle.sdpMax}
                        className="ui-btn success min-h-[34px] text-xs"
                        title={lang === 'ru' ? 'Восстановить ПЗТ до максимума' : 'Restore SDP to max'}
                      >
                        <Wrench size={13} />
                        <span>{t.restoreSdp}</span>
                      </button>
                    </div>
                  </div>

                  {/* Vehicle Characteristics Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                    <div className="ui-inset py-2 px-2.5">
                      <div className="text-[var(--ui-muted)] flex items-center gap-1"><Users size={12} /><span>{t.seats}</span></div>
                      <div className="font-semibold text-[var(--ui-text)] mt-0.5">{vehicle.seats}</div>
                    </div>

                    <div className="ui-inset py-2 px-2.5">
                      <div className="text-[var(--ui-muted)] flex items-center gap-1"><Zap size={12} /><span>{t.speedCombat}</span></div>
                      <div className="font-semibold text-[var(--ui-text)] mt-0.5">{vehicle.speedCombat}</div>
                    </div>

                    <div className="ui-inset py-2 px-2.5">
                      <div className="text-[var(--ui-muted)] flex items-center gap-1"><Gauge size={12} /><span>{t.speedNarrative}</span></div>
                      <div className="font-semibold text-[var(--ui-text)] mt-0.5">{vehicle.speedNarrative}</div>
                    </div>

                    <div className="ui-inset py-2 px-2.5">
                      <div className="text-[var(--ui-muted)] flex items-center gap-1"><Shield size={12} /><span>{lang === 'ru' ? 'Броня SP' : 'Armor SP'}</span></div>
                      <div className="font-semibold text-[var(--ui-info)] mt-0.5 font-mono">
                        {vehicle.armorSp !== undefined && vehicle.armorSp > 0 ? `${vehicle.armorSp} SP` : '0 SP'}
                      </div>
                    </div>
                  </div>

                  {/* Installed Upgrades */}
                  <div className="ui-inset space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-1.5 text-[var(--ui-text)] font-semibold">
                        <Layers size={13} className="text-[var(--ui-money)]" />
                        <span>{t.vehicleUpgrades}</span>
                        <span className="ui-badge">{vehicle.upgrades?.length || 0}</span>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          sfx.playClick();
                          catalog.reset();
                          setUpgradeError('');
                          setUpgradeTargetVehId(vehicle.id);
                          setSelectedUpgradeId(availableVehicleUpgrades(character, vehicle)[0]?.id || 'custom');
                        }}
                        className="text-xs text-[var(--ui-accent)] hover:underline font-semibold flex items-center gap-1"
                      >
                        <Plus size={13} />
                        <span>{lang === 'ru' ? 'Установить' : 'Install Upgrade'}</span>
                      </button>
                    </div>

                    {vehicle.upgrades && vehicle.upgrades.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {vehicle.upgrades.map((upg, idx) => (
                          <span key={idx} className="ui-badge">
                            <span>{upg}</span>
                            <button
                              type="button"
                              onClick={() => handleRemoveUpgrade(vehicle.id, idx)}
                              className="text-[var(--ui-muted)] hover:text-[var(--ui-danger)]"
                              title={lang === 'ru' ? 'Снять улучшение' : 'Remove upgrade'}
                            >
                              <X size={12} />
                            </button>
                          </span>
                        ))}
                      </div>
                    ) : (
                      <div className="text-xs text-[var(--ui-muted)]">
                        {lang === 'ru' ? 'Модернизации не установлены' : 'No upgrades installed'}
                      </div>
                    )}
                  </div>

                  {vehicle.notes && (
                    <div className="text-xs text-[var(--ui-muted)] leading-relaxed ui-inset max-h-40 overflow-y-auto whitespace-pre-line">
                      {vehicle.notes}
                    </div>
                  )}
                </div>

                {/* Card Actions Footer */}
                <div className="pt-3 border-t border-[var(--ui-line)] grid grid-cols-3 gap-2 mt-auto">
                  <button
                    type="button"
                    onClick={() => handleRollDriveCheck(vehicle)}
                    disabled={isDestroyed}
                    className="ui-btn primary min-h-[38px] text-xs px-2"
                    title={lang === 'ru' ? 'Бросить проверку управления' : 'Roll drive check'}
                  >
                    <Dices size={14} />
                    <span>{t.rollDrive}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleRollRamDamage(vehicle)}
                    disabled={isDestroyed}
                    className="ui-btn danger min-h-[38px] text-xs px-2"
                    title={vehicle.category === 'Bicycle' ? 'Таран 3d6 урона' : 'Таран 6d6 урона'}
                  >
                    <Flame size={14} />
                    <span>{t.rollRam}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleRollRepairCheck(vehicle)}
                    className="ui-btn subtle min-h-[38px] text-xs px-2"
                    title={lang === 'ru' ? 'Проверка техники для ремонта' : 'Roll tech repair check'}
                  >
                    <Wrench size={14} />
                    <span>{lang === 'ru' ? 'Ремонт' : 'Repair'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Upgrade Selector Modal */}
      {upgradeTargetVehId && (
        <Modal label={lang === 'ru' ? 'Улучшения транспорта' : 'Vehicle upgrades'} onClose={() => setUpgradeTargetVehId(null)}>
          <div className="ui-modal-shell" style={{ width: 'min(100%, 520px)' }}>
            <div className="ui-modal-head">
              <h3><Layers size={18} />{lang === 'ru' ? 'Установить улучшение на транспорт' : 'Install vehicle upgrade'}</h3>
              <button type="button" aria-label={lang === 'ru' ? 'Закрыть улучшения транспорта' : 'Close vehicle upgrades'} onClick={() => setUpgradeTargetVehId(null)} className="ui-btn icon-btn">
                <X size={18} />
              </button>
            </div>

            <div className="ui-modal-body">
              <div className="ui-field">
                <label>{lang === 'ru' ? 'Официальное улучшение Кочевников / Мастерской' : 'Official upgrade'}</label>
                <select value={selectedUpgradeId} onChange={(e) => { setSelectedUpgradeId(e.target.value); setUpgradeError(''); }}>
                  {upgradeChoices.map((u) => (
                    <option key={u.id} value={u.id}>
                      {lang === 'ru' ? u.nameRu : u.nameEn} ({u.costEb} eb, {lang === 'ru' ? `Ранг ${u.nomadRank}` : `Rank ${u.nomadRank}`})
                    </option>
                  ))}
                  <option value="custom">{lang === 'ru' ? '— Ввести своё название вручную —' : '— Enter custom name —'}</option>
                </select>
                {upgradeTargetVehicle && upgradeChoices.length === 0 && (
                  <p className="text-xs text-[var(--ui-muted)] mt-1">
                    {lang === 'ru' ? 'Для этого транспорта больше нет доступных официальных улучшений.' : 'No further official upgrades are available for this vehicle.'}
                  </p>
                )}
                {upgradeTargetVehicle && (
                  <p className="text-xs text-[var(--ui-muted)] mt-1">
                    {lang === 'ru' ? `Транспорт: ${upgradeTargetVehicle.name}` : `Target vehicle: ${upgradeTargetVehicle.name}`}
                  </p>
                )}
              </div>

              {selectedUpgradeId === 'custom' ? (
                <div className="ui-field">
                  <label>{lang === 'ru' ? 'Название и описание улучшения' : 'Custom upgrade title'}</label>
                  <input
                    type="text"
                    value={customUpgradeText}
                    onChange={(e) => setCustomUpgradeText(e.target.value)}
                    placeholder={lang === 'ru' ? 'Например: Бронестекла IV класса (+5 SP)' : 'e.g. Heavy Plating (+5 SP)'}
                  />
                </div>
              ) : (
                (() => {
                  const currentUpg = selectedCatalogUpgrade;
                  if (!currentUpg) return null;
                  return (
                    <div className="ui-inset space-y-2 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-sm text-[var(--ui-text)]">{lang === 'ru' ? currentUpg.nameRu : currentUpg.nameEn}</span>
                        <span className="ui-badge money">{currentUpg.costEb} eb</span>
                      </div>
                      <p className="text-[var(--ui-muted)] leading-relaxed">
                        {lang === 'ru' ? currentUpg.descriptionRu : currentUpg.descriptionEn}
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        <span className="ui-badge">{currentUpg.applicableCategory}</span>
                        <span className="ui-badge purple">{lang === 'ru' ? `Мото ${currentUpg.nomadRank}+` : `Moto ${currentUpg.nomadRank}+`}</span>
                        {currentUpg.requiresUpgradeId && (
                          <span className="ui-badge money">{lang === 'ru' ? 'Нужно Тяжёлое шасси' : 'Requires Heavy Chassis'}</span>
                        )}
                      </div>
                    </div>
                  );
                })()
              )}

              {upgradeError && <p role="alert" className="ui-alert">{upgradeError}</p>}
              {catalog.notice}
            </div>

            <div className="ui-modal-foot">
              <button type="button" onClick={() => setUpgradeTargetVehId(null)} className="ui-btn">{t.close}</button>
              <button
                type="button"
                onClick={handleAddUpgradeToVehicle}
                disabled={!upgradeAffordable || (selectedUpgradeId === 'custom' && !customUpgradeText.trim())}
                className="ui-btn primary"
              >
                {lang === 'ru' ? 'Установить' : 'Install'}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {showAddModal && <VehicleCatalogModal character={character} lang={lang} onUpdateCharacter={onUpdateCharacter} onClose={() => setShowAddModal(false)} />}
      {vehicleToDelete && (
        <ConfirmModal
          title={lang === 'ru' ? 'Удалить транспорт' : 'Remove vehicle'}
          message={lang === 'ru' ? `Удалить транспорт «${vehicleToDelete.name}» из гаража?` : `Remove "${vehicleToDelete.name}" from garage?`}
          confirmLabel={lang === 'ru' ? 'Удалить' : 'Remove'}
          cancelLabel={lang === 'ru' ? 'Отмена' : 'Cancel'}
          danger
          onClose={() => setVehicleToDelete(null)}
          onConfirm={confirmDeleteVehicle}
        />
      )}
    </div>
  );
};
export default VehiclesSection;
