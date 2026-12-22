import type { CSSProperties } from 'react';
import { ArrowRight, BookOpen, ChevronRight, Crosshair, Dices, Flame, Shield } from 'lucide-react';
import type { Language } from '../locales/i18n';
import type { Character, RollResult, Skill, Weapon } from '../types/character';
import { effectiveSP, effectiveStat, injuryDeathPenalty, isTrainedSkill, selectedWeaponProfile, skillBase, weaponAttackBase } from '../utils/rules';
import { rollOutcome } from './GameRoll';
import { localPortrait } from './Profile';
import { roleName } from '../locales/roles';

export interface OverviewProps {
  character: Character;
  rolls: RollResult[];
  lang: Language;
  onProfile: () => void;
  onJournal: () => void;
  onSection: (tab: 'gear' | 'injuries' | 'skills' | 'main') => void;
  onRollSkill: (skill: Skill, effectiveBase: number) => void;
  onRollWeaponAttack?: (weapon: Weapon) => void;
  onRollWeaponDamage?: (weapon: Weapon) => void;
}

export function OverviewDetails({
  character: c,
  lang,
  rolls,
  onProfile,
  onJournal,
  onSection,
  onRollSkill,
  onRollWeaponAttack,
  onRollWeaponDamage,
}: OverviewProps) {
  const ru = lang === 'ru';
  const portrait = localPortrait(c);
  const injuries = c.criticalInjuries.filter(i => i.isActive);
  const deathPenalty = c.deathSavePenalties + injuryDeathPenalty(c);
  const missions = c.dossier?.missions.filter(m => !m.done) ?? [];
  const trained = c.skills.filter(skill => isTrainedSkill(c, skill))
    .map(skill => ({skill, base: skillBase(c, skill.id)}))
    .sort((a, b) => b.base - a.base);
  const equippedWeapons = (c.weapons ?? []).filter(w => w.isEquipped !== false);

  return <>
    <button className="ui-panel defense-link" onClick={() => onSection('injuries')}>
      <span className="info-title">
        <Shield size={17}/>{ru ? 'Защита' : 'Defense'}
        <span className={injuries.length ? 'low' : ''}>{ru ? 'Травмы' : 'Injuries'} · {injuries.length}</span>
        <ChevronRight size={16}/>
      </span>
      <span className="defense-values">
        <span>{ru ? 'ОС головы' : 'Head SP'} <b>{effectiveSP(c, 'head')}</b></span>
        <span>{ru ? 'ОС тела' : 'Body SP'} <b>{effectiveSP(c, 'body')}</b></span>
        <span>{ru ? 'Спасбросок' : 'Death save'} <b>{effectiveStat(c, 'BODY')}
          {deathPenalty > 0 && <em className="low"> (+{deathPenalty})</em>}</b></span>
      </span>
      {injuries.length > 0 && <span className="low">{injuries.map(i => ru ? i.nameRu : i.nameEn).join(' · ')}</span>}
    </button>
    <section className="trained">
      <div className="ui-heading">
        <h2><BookOpen size={17}/>{ru ? 'Изученные навыки' : 'Trained skills'} <small>{trained.length}</small></h2>
        <button onClick={() => onSection('skills')}>{ru ? 'К навыкам' : 'View skills'}<ArrowRight size={16}/></button>
      </div>
      <div className="ui-panel trained-grid">
        {trained.map(({skill, base}) => {
          const name = ru ? skill.nameRu : skill.nameEn;
          const value = base < 0 ? String(base) : '+' + base;
          const title = (ru ? 'Бросить ' : 'Roll ') + name + (ru ? ' · 1к10 ' : ' · 1d10 ') + value;
          return <button key={skill.id} aria-label={title} title={title} onClick={() => onRollSkill(skill, base)}>
            <span>{name}</span><small>{skill.stat}</small><b><Dices size={15}/>{value}</b>
          </button>;
        })}
        {!trained.length && <p>{ru ? 'У персонажа пока нет изученных навыков.' : 'No trained skills yet.'}</p>}
      </div>
    </section>
    <div className="overview-info">
      {equippedWeapons.length > 0 && onRollWeaponAttack && onRollWeaponDamage && (
        <section className="ui-panel overview-weapons" aria-label={ru ? 'Экипированное оружие' : 'Equipped weapons'}>
          <div className="overview-weapons-head">
            <h3><Crosshair size={16} />{ru ? 'Оружие в руках' : 'Equipped weapons'} <small className="ui-badge">{equippedWeapons.length}</small></h3>
            <button type="button" onClick={() => onSection('main')}>
              {ru ? 'Бой и роль' : 'Combat'}<ArrowRight size={15} />
            </button>
          </div>
          <div className="overview-weapon-list">
            {equippedWeapons.slice(0, 3).map(raw => {
              const w = selectedWeaponProfile(raw);
              const isMelee = w.category.includes('Melee') || ['melee_weapon', 'martial_arts', 'brawling'].includes(w.skillId || '');
              const atkBase = weaponAttackBase(c, w);
              const noAmmo = !!w.consumable && w.currentAmmo <= 0;
              const meta = isMelee
                ? `${w.damage || '—'} · ROF ${w.standardRof}`
                : `${w.damage || '—'} · ${w.currentAmmo}/${w.magCapacity}`;
              return (
                <div key={w.id} className="overview-weapon-row">
                  <div className="overview-weapon-meta">
                    <b title={w.name}>{w.name}</b>
                    <small>{meta}</small>
                  </div>
                  <div className="overview-weapon-btns">
                    <button
                      type="button"
                      className="atk"
                      disabled={w.attackRequiresRoll === false || noAmmo || w.skillId === 'autofire'}
                      title={ru ? `Атака: 1к10 + ${atkBase}` : `Attack: 1d10 + ${atkBase}`}
                      onClick={() => onRollWeaponAttack(raw)}
                    >
                      <Crosshair size={13} />{atkBase >= 0 ? '+' + atkBase : atkBase}
                    </button>
                    <button
                      type="button"
                      className="dmg"
                      disabled={w.skillId === 'autofire' || !w.damage}
                      title={ru ? `Урон: ${w.damage}` : `Damage: ${w.damage}`}
                      onClick={() => onRollWeaponDamage(raw)}
                    >
                      <Flame size={13} />{w.damage || '—'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
      <button
        className="ui-panel dossier-link"
        style={c.accent ? { '--player-accent': c.accent } as CSSProperties : undefined}
        onClick={onProfile}
      >
        <span className="info-title">
          {portrait ? <img className="mini-portrait" src={portrait} alt=""/> :
            <b className="mini-portrait" aria-hidden="true">{Array.from(c.name || c.handle).slice(0,2).join('').toUpperCase()}</b>}
          <strong>{c.name}<small>{c.handle && c.handle !== c.name ? `${c.handle} · ` : ''}{roleName(c.role, lang)} · {ru ? 'ранг' : 'rank'} {c.roleRank}</small></strong>
          <span>{ru ? 'Досье' : 'Profile'}</span><ChevronRight size={16}/>
        </span>
        <span className="profile-values">
          <span>{ru ? 'Репутация' : 'Reputation'} <b>{c.reputation ?? 0}</b></span>
          <span>IP <b>{c.ip ?? 0}</b></span>
          <span>{ru ? 'Задания' : 'Missions'} <b>{missions.length}</b></span>
        </span>
        {missions.length > 0 && <span>{missions[0].title}</span>}
      </button>
      {rolls.length > 0 && <button className="ui-panel recent-rolls" onClick={onJournal}>
        <span className="info-title"><Dices size={17}/>{ru ? 'Последние броски' : 'Recent rolls'}<ChevronRight size={16}/></span>
        {rolls.slice(0, 3).map(roll => <span key={roll.id}>
          <span>{roll.title}</span><small>{rollOutcome(roll, ru)}</small><b>{roll.total}</b>
        </span>)}
      </button>}
    </div>
  </>;
}
