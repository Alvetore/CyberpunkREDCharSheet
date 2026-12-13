import React from 'react';
import { Character } from '../types/character';
import { roleAbilityNotes, roleName } from '../locales/roles';
import { effectiveStat, skillBase, interfaceRank } from '../utils/rules';
import { RoleActions } from './RoleActions';
import { setRoleRank } from '../utils/roleUtils';
import type { RollResult } from '../types/character';
import { Language, translations } from '../locales/i18n';
import { sfx } from '../utils/audio';
import { 
  Award, 
  Crosshair, 
  ShieldAlert, 
  Wrench, 
  HeartHandshake, 
  Radio, 
  BadgeAlert, 
  Briefcase, 
  Car, 
  Coins,
  Plane,
  Ship,
  Sparkles,
  Info
} from 'lucide-react';

interface RoleSectionProps {
  character: Character;
  onUpdateCharacter: (char: Character) => void;
  lang: Language;
  onRollResult?: (result:RollResult) => void;
}

export const RoleSection: React.FC<RoleSectionProps> = ({
  character,
  onUpdateCharacter,
  lang,
  onRollResult
}) => {
  const t = translations[lang];
  const role = character.role;
  const rank = character.roleRank;

  // Solo Points allocation handler
  const handleSoloPointChange = (
    field: keyof Character['roleAbilities']['solo'],
    delta: number
  ) => {
    sfx.playClick();
    const current = character.roleAbilities.solo[field] ?? 0;
    const totalSpent =
      Object.values(character.roleAbilities.solo).reduce((a, b) => a + b, 0) - current;
    const newVal = delta < 0 ? Math.max(0, current + delta) : Math.max(current, Math.min(rank - totalSpent, current + delta));

    onUpdateCharacter({
      ...character,
      roleAbilities: {
        ...character.roleAbilities,
        solo: {
          ...character.roleAbilities.solo,
          [field]: newVal
        }
      }
    });
  };

  // Tech Maker allocation handler
  const handleTechPointChange = (
    field: keyof Character['roleAbilities']['tech'],
    delta: number
  ) => {
    sfx.playClick();
    const current = character.roleAbilities.tech[field];
    const tech = character.roleAbilities.tech;
    const makerRank = rank;
    const spent = tech.fieldExpertise + tech.upgrade + tech.fabrication + tech.invention - current;
    const newVal = delta < 0 ? Math.max(0, current + delta) : Math.max(current, Math.min(makerRank, 2 * makerRank - spent, current + delta));

    onUpdateCharacter({
      ...character,
      roleAbilities: {
        ...character.roleAbilities,
        tech: {
          ...character.roleAbilities.tech,
          [field]: newVal
        }
      }
    });
  };

  // Medtech allocation handler
  const handleMedtechPointChange = (
    field: keyof Character['roleAbilities']['medtech'],
    delta: number
  ) => {
    sfx.playClick();
    const current = character.roleAbilities.medtech[field];
    const medicine = character.roleAbilities.medtech;
    const specialties = ['surgery','medicalTech','pharmaceuticals'];
    const spent = medicine.surgery + medicine.medicalTech + medicine.pharmaceuticals - current;
    const newVal = specialties.includes(field) ? (delta < 0 ? Math.max(0, current + delta) : Math.max(current, Math.min(5, rank - spent, current + delta))) : Math.max(0, current + delta);

    onUpdateCharacter({
      ...character,
      roleAbilities: {
        ...character.roleAbilities,
        medtech: {
          ...character.roleAbilities.medtech,
          [field]: newVal
        }
      }
    });
  };

  const soloPointsAllocated = Object.values(character.roleAbilities.solo).reduce((a, b) => a + b, 0);
  const techPoints = ['fieldExpertise','upgrade','fabrication','invention'].map(key => character.roleAbilities.tech[key as 'fieldExpertise']);
  const medtechPoints = character.roleAbilities.medtech.surgery + character.roleAbilities.medtech.medicalTech + character.roleAbilities.medtech.pharmaceuticals;
  const invalidAllocation = role === 'Solo' ? soloPointsAllocated > rank : role === 'Tech' ? techPoints.some(value => value > rank) || techPoints.reduce((sum, value) => sum + value, 0) > 2 * rank : role === 'Medtech' ? medtechPoints > rank || ['surgery','medicalTech','pharmaceuticals'].some(key=>character.roleAbilities.medtech[key as 'surgery']>5) : false;

  return (
    <div className="ui-section">
      {invalidAllocation && <p role="alert" className="ui-alert money">{lang === 'ru' ? 'Распределение превышает текущий ранг. Уменьшите специализации; сохранённые очки не удаляются автоматически.' : 'Allocation exceeds the current rank. Reduce specialties; saved points are preserved for correction.'}</p>}
      <div className="ui-heading border-b border-[var(--ui-line)] pb-3">
        <h2 className="ui-section-slash">
          <Award size={18} />
          <span>{roleName(role, lang)}</span>
          <small className="ui-badge accent">{lang === 'ru' ? 'Ранг' : 'Rank'} {rank}</small>
        </h2>
        {role === 'Solo' && (
          <button type="button" onClick={() => onUpdateCharacter({ ...character, soloSpotWeaknessUsed: false, soloDamageDeflectionUsed: false })} className="ui-btn money text-xs min-h-[36px]">
            {lang === 'ru' ? 'Новый ход: сбросить Spot / Deflection' : 'New turn: reset Spot / Deflection'}
          </button>
        )}
      </div>

      {role === 'Solo' && (
        <label className="ui-inset flex items-start gap-2.5 text-sm text-[var(--ui-muted)] cursor-pointer">
          <input type="checkbox" className="mt-1 shrink-0" checked={(character.roleAbilities.solo.fumbleRecovery ?? 0) >= 4} disabled={!character.roleAbilities.solo.fumbleRecovery && rank-soloPointsAllocated<4} onChange={event=>onUpdateCharacter({...character,roleAbilities:{...character.roleAbilities,solo:{...character.roleAbilities.solo,fumbleRecovery:event.target.checked?4:0}}})} />
          <span>{lang === 'ru' ? 'Восстановление после осечки (4 очка): натуральная 1 в атаке считается 1 без дополнительного штрафного d10.' : 'Fumble Recovery (4 points): natural 1 on attacks counts as 1 without a penalty d10.'}</span>
        </label>
      )}
      {/* SOLO: Combat Awareness */}
      {role === 'Solo' && (
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 text-sm">
            <span className="font-semibold text-[var(--ui-money)]">
              {t.soloCombatAwareness}: {lang === 'ru' ? `распределено ${soloPointsAllocated} / ${rank}` : `allocated ${soloPointsAllocated} / ${rank}`}
            </span>
            <span className="text-xs text-[var(--ui-muted)]">
              {lang === 'ru' ? 'Перераспределяется вне боя или за действие' : 'Reallocates out of combat or as an Action'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {([
              ['threatDetection', t.threatDetection, lang === 'ru' ? '+1 к Восприятию за очко' : '+1 Perception per point'],
              ['initiativeReaction', t.initiativeReaction, lang === 'ru' ? '+1 к Инициативе за очко' : '+1 Initiative per point'],
              ['precisionAttack', t.precisionAttack, lang === 'ru' ? '+1 к атакам за каждые 3 очка' : '+1 attacks per 3 pts'],
              ['spotWeakness', t.spotWeakness, lang === 'ru' ? '+1 к первому урону за очко' : '+1 first hit damage per pt'],
              ['damageAbsorb', t.damageAbsorb, lang === 'ru' ? '−1 к первому урону за каждые 2 очка' : '−1 first damage per 2 pts'],
            ] as const).map(([field, labelText, hint]) => (
              <div key={field} className="ui-inset flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="font-semibold text-sm text-[var(--ui-text)] block">{labelText}</span>
                  <span className="text-xs text-[var(--ui-muted)]">{hint}</span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleSoloPointChange(field, -1)}
                    className="ui-btn subtle min-h-[34px] min-w-[34px] p-0"
                  >
                    −
                  </button>
                  <span className="font-orbitron font-bold text-base text-[var(--ui-text)] min-w-[22px] text-center">
                    {character.roleAbilities.solo[field]}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleSoloPointChange(field, 1)}
                    className="ui-btn subtle min-h-[34px] min-w-[34px] p-0"
                  >
                    +
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TECH: Maker */}
      {role === 'Tech' && (
        <div className="space-y-3">
          <div className="text-sm font-semibold text-[var(--ui-money)]">{t.techMaker}</div>
          <p className="text-xs text-[var(--ui-muted)]">{lang === 'ru'
            ? `Распределено ${techPoints.reduce((sum,value)=>sum+value,0)} / ${2*rank}. Свободно: ${Math.max(0,2*rank-techPoints.reduce((sum,value)=>sum+value,0))}. Каждая специализация — не выше ${rank}. Новые очки распределяются вручную.`
            : `Allocated ${techPoints.reduce((sum,value)=>sum+value,0)} / ${2*rank}. Unspent: ${Math.max(0,2*rank-techPoints.reduce((sum,value)=>sum+value,0))}. Each specialty is capped at ${rank}. Allocate new points manually.`}</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5">
            {([
              { key: 'fieldExpertise', label: t.fieldExpertise },
              { key: 'upgrade', label: t.upgrade },
              { key: 'fabrication', label: t.fabrication },
              { key: 'invention', label: t.invention },
            ] as const).map((item) => (
              <div key={item.key} className="ui-inset flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[var(--ui-text)]">{item.label}</span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button type="button" onClick={() => handleTechPointChange(item.key, -1)} className="ui-btn subtle min-h-[28px] min-w-[28px] px-0 text-xs font-bold">-</button>
                  <span className="font-mono font-bold text-sm text-[var(--ui-text)] min-w-[20px] text-center">{character.roleAbilities.tech[item.key]}</span>
                  <button type="button" onClick={() => handleTechPointChange(item.key, 1)} className="ui-btn subtle min-h-[28px] min-w-[28px] px-0 text-xs font-bold">+</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* MEDTECH: Medicine */}
      {role === 'Medtech' && (
        <div className="space-y-3">
          <div className="text-sm font-semibold text-[var(--ui-money)]">{t.medtechMedicine}</div>
          <p className="text-xs text-[var(--ui-muted)]">{lang === 'ru'
            ? `Распределено ${medtechPoints} / ${rank}. Свободно: ${Math.max(0,rank-medtechPoints)}. Каждая специализация — не выше 5. Новые очки распределяются вручную.`
            : `Allocated ${medtechPoints} / ${rank}. Unspent: ${Math.max(0,rank-medtechPoints)}. Each specialty is capped at 5. Allocate new points manually.`}</p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {([
              { key: 'surgery', label: `${t.surgery} (${lang === 'ru' ? 'очков; ранг навыка ×2' : 'points; skill rank ×2'})` },
              { key: 'medicalTech', label: lang === 'ru' ? 'Криотехника (очки)' : 'Cryotech Operation (points)' },
              { key: 'pharmaceuticals', label: t.pharmaceuticals },
            ] as const).map((item) => (
              <div key={item.key} className="ui-inset flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[var(--ui-text)]">{item.label}</span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button type="button" onClick={() => handleMedtechPointChange(item.key, -1)} className="ui-btn subtle min-h-[28px] min-w-[28px] px-0 text-xs font-bold">-</button>
                  <span className="font-mono font-bold text-sm text-[var(--ui-text)] min-w-[20px] text-center">{character.roleAbilities.medtech[item.key]}</span>
                  <button type="button" onClick={() => handleMedtechPointChange(item.key, 1)} className="ui-btn subtle min-h-[28px] min-w-[28px] px-0 text-xs font-bold">+</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* NETRUNNER notice */}
      {role === 'Netrunner' && (
        <div className="ui-alert info text-xs">
          <span>
            {lang === 'ru' ? (
              <>Интерфейс: Ранг {interfaceRank(character)}. Управление кибердекой и сетевые действия доступны во вкладке <strong>«Нетраннинг»</strong>.</>
            ) : (
              <>Interface: Rank {interfaceRank(character)}. Cyberdeck management and Net actions are located in the <strong>&quot;Netrunning&quot;</strong> tab.</>
            )}
          </span>
        </div>
      )}

      {/* NOMAD: Moto */}
      {role === 'Nomad' && (
        <div className="space-y-3">
          <div className="ui-inset flex flex-wrap items-center justify-between gap-3" style={{ borderColor: 'var(--ui-border-money)' }}>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Car size={16} className="text-[var(--ui-money)]" />
                <span className="font-semibold text-sm text-[var(--ui-text)]">
                  {lang === 'ru' ? 'Способность роли: Мото (Moto)' : 'Role Ability: Moto'}
                </span>
                <span className="ui-badge money font-mono">
                  +{rank} {lang === 'ru' ? 'к навыкам' : 'to skills'}
                </span>
              </div>
              <p className="text-xs text-[var(--ui-muted)] mt-1 leading-relaxed max-w-2xl">
                {lang === 'ru'
                  ? 'Ранг способности «Мото» автоматически добавляется ко всем проверкам управления и ремонта транспорта, а также определяет класс доступного семейного транспорта и модификаций (Cyberpunk RED стр. 161–166).'
                  : 'Your Moto rank is automatically added to all vehicle driving and tech checks, and determines access to your Nomad Family vehicle fleet and upgrades (Corebook p. 161–166).'}
              </p>
            </div>
            <div className="flex items-center gap-1.5 self-center">
              <span className="text-xs text-[var(--ui-muted)] font-medium">{lang === 'ru' ? 'Ранг Мото:' : 'Moto Rank:'}</span>
              <button
                type="button"
                onClick={() => {
                  sfx.playClick();
                  onUpdateCharacter(setRoleRank(character, rank - 1));
                }}
                disabled={rank <= 1}
                className="ui-btn subtle min-h-[28px] min-w-[28px] px-0 text-xs font-bold"
              >
                -
              </button>
              <span className="font-mono font-bold text-sm text-[var(--ui-text)] w-6 text-center">
                {rank}
              </span>
              <button
                type="button"
                onClick={() => {
                  sfx.playClick();
                  onUpdateCharacter(setRoleRank(character, rank + 1));
                }}
                disabled={rank >= 10}
                className="ui-btn subtle min-h-[28px] min-w-[28px] px-0 text-xs font-bold"
              >
                +
              </button>
            </div>
          </div>

          {/* Affected Skills Grid */}
          <div>
            <div className="text-xs text-[var(--ui-muted)] font-medium mb-2 flex items-center gap-1.5">
              <Sparkles size={13} className="text-[var(--ui-money)]" />
              <span>{lang === 'ru' ? 'Бонусы «Мото» к навыкам персонажа:' : 'Moto Bonuses Applied to Skills:'}</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
              {[
                { id: 'drive_land', nameRu: 'Управление наз. транспортом', nameEn: 'Drive Land', stat: 'REF', icon: Car },
                { id: 'pilot_air', nameRu: 'Пилотирование возд. транспорта', nameEn: 'Pilot Air', stat: 'REF', icon: Plane },
                { id: 'pilot_sea', nameRu: 'Управление водным транспортом', nameEn: 'Pilot Sea', stat: 'REF', icon: Ship },
                { id: 'land_vehicle_tech', nameRu: 'Техобслуживание наз. трансп.', nameEn: 'Land Vehicle Tech', stat: 'TECH', icon: Wrench },
                { id: 'air_vehicle_tech', nameRu: 'Техобслуживание возд. трансп.', nameEn: 'Air Vehicle Tech', stat: 'TECH', icon: Wrench },
                { id: 'sea_vehicle_tech', nameRu: 'Техобслуживание водн. трансп.', nameEn: 'Sea Vehicle Tech', stat: 'TECH', icon: Wrench },
              ].map((item) => {
                const sk = character.skills.find((s) => s.id === item.id);
                const lvl = sk ? sk.level : 0;
                const statVal = effectiveStat(character, item.stat as keyof typeof character.stats);
                const totalBase = skillBase(character, item.id);
                const ItemIcon = item.icon;
                return (
                  <div key={item.id} className="ui-inset flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--ui-text)] truncate">
                        <ItemIcon size={13} className="text-[var(--ui-money)] shrink-0" />
                        <span className="truncate">{lang === 'ru' ? item.nameRu : item.nameEn}</span>
                      </div>
                      <div className="text-[11px] text-[var(--ui-muted)] font-mono mt-0.5">
                        {item.stat} {statVal} + {lang === 'ru' ? 'Ур' : 'Lvl'} {lvl} + <strong className="text-[var(--ui-money)]">Мото +{rank}</strong>
                      </div>
                    </div>
                    <div className="ui-badge money font-mono shrink-0">
                      {totalBase}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Family Fleet Pool Summary */}
          <div className="ui-inset space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[var(--ui-text)]">
                {lang === 'ru' ? 'Автопарк Семьи Кочевников (доступ по рангу)' : 'Nomad Family Fleet Access'}
              </span>
              <span className="text-[11px] text-[var(--ui-muted)] font-mono">
                {lang === 'ru' ? 'Cyberpunk RED стр. 161' : 'Cyberpunk RED p. 161'}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2 text-xs">
              {[
                { min: 1, titleRu: 'Ранги 1–4', titleEn: 'Ranks 1–4', descRu: 'Компактный авто, Автожир, Гидроцикл, Дорожный мотоцикл', descEn: 'Compact Car, Gyrocopter, Jet Ski, Roadbike' },
                { min: 5, titleRu: 'Ранги 5–6', titleEn: 'Ranks 5–6', descRu: 'Спорткар, Вертолёт, Скоростной катер', descEn: 'High Performance Car, Helicopter, Speedboat' },
                { min: 7, titleRu: 'Ранги 7–8', titleEn: 'Ranks 7–8', descRu: 'Супербайк, Круизный катер, Аэродин AV-4', descEn: 'Superbike, Cabin Cruiser, AV-4 Aerodyne' },
                { min: 9, titleRu: 'Ранги 9–10', titleEn: 'Ranks 9–10', descRu: 'Суперкар, Яхта, Дирижабль, Аэродин AV-9', descEn: 'Supercar, Yacht, Airship, AV-9 Aerodyne' },
              ].map((tier) => (
                <div
                  key={tier.min}
                  className="p-2.5 rounded-md border"
                  style={rank >= tier.min
                    ? { background: 'var(--ui-tint-money)', borderColor: 'var(--ui-border-money)', color: 'var(--ui-text)' }
                    : { background: 'var(--ui-panel)', borderColor: 'var(--ui-line)', color: 'var(--ui-muted)', opacity: 0.7 }}
                >
                  <div className="font-semibold text-[var(--ui-money)]">{lang === 'ru' ? tier.titleRu : tier.titleEn}</div>
                  <div className="mt-0.5 text-[11px] leading-snug">{lang === 'ru' ? tier.descRu : tier.descEn}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Family / Pack Notes */}
          <div className="ui-field">
            <label>
              {lang === 'ru' ? 'Клан / Семья Кочевника и заметки о стае' : 'Nomad Clan / Pack Details'}
            </label>
            <input
              type="text"
              placeholder={lang === 'ru' ? 'например: Клан Альдекальдо, Стая Бейкера / Внедорожник с турелью' : 'e.g. Aldecaldos Clan, Baker Pack / Upgraded Nomad Cruiser'}
              value={roleAbilityNotes(character.roleAbilities.generic.details)}
              onChange={(e) =>
                onUpdateCharacter({
                  ...character,
                  roleAbilities: {
                    ...character.roleAbilities,
                    generic: {
                      ...character.roleAbilities.generic,
                      details: e.target.value
                    }
                  }
                })
              }
            />
          </div>
        </div>
      )}

      <RoleActions character={character} lang={lang} onUpdateCharacter={onUpdateCharacter} onRollResult={onRollResult} />
      {/* Generic Role Description & Notes */}
      {role !== 'Solo' && role !== 'Tech' && role !== 'Medtech' && role !== 'Netrunner' && role !== 'Nomad' && (
        <div className="ui-field">
          <label htmlFor="role-ability-notes">
            {lang === 'ru' ? 'Заметки по способности роли' : 'Role ability notes'}
          </label>
          <p className="text-xs text-[var(--ui-muted)]">{lang === 'ru' ? 'Ваши личные записи. Правила и доступные возможности показаны выше и зависят от текущего ранга роли.' : 'Your personal notes. Rules and available features are shown above and follow the current role rank.'}</p>
          <textarea
            id="role-ability-notes"
            rows={3}
            placeholder={lang === 'ru' ? 'Контакты, договорённости, решения мастера…' : 'Contacts, agreements, GM rulings…'}
            value={roleAbilityNotes(character.roleAbilities.generic.details)}
            onChange={(e) =>
              onUpdateCharacter({
                ...character,
                roleAbilities: {
                  ...character.roleAbilities,
                  generic: {
                    ...character.roleAbilities.generic,
                    details: e.target.value
                  }
                }
              })
            }
          />
        </div>
      )}
    </div>
  );
};
