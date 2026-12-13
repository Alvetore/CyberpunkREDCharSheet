import { ArrowRight, BookOpen, ChevronRight, Dices, Shield } from 'lucide-react';
import type { Language } from '../locales/i18n';
import type { Character, RollResult, Skill } from '../types/character';
import { effectiveSP, effectiveStat, injuryDeathPenalty, isTrainedSkill, skillBase } from '../utils/rules';
import { rollOutcome } from './GameRoll';
import { localPortrait } from './Profile';
import { roleName } from '../locales/roles';

export interface OverviewProps {
  character: Character;
  rolls: RollResult[];
  lang: Language;
  onProfile: () => void;
  onJournal: () => void;
  onSection: (tab: 'gear' | 'injuries' | 'skills') => void;
  onRollSkill: (skill: Skill, effectiveBase: number) => void;
}

export function OverviewDetails({character: c, lang, rolls, onProfile, onJournal, onSection, onRollSkill}: OverviewProps) {
  const ru = lang === 'ru';
  const portrait = localPortrait(c);
  const injuries = c.criticalInjuries.filter(i => i.isActive);
  const deathPenalty = c.deathSavePenalties + injuryDeathPenalty(c);
  const missions = c.dossier?.missions.filter(m => !m.done) ?? [];
  const trained = c.skills.filter(skill => isTrainedSkill(c, skill))
    .map(skill => ({skill, base: skillBase(c, skill.id)}))
    .sort((a, b) => b.base - a.base);

  return <>
    <button className="ui-panel defense-link" onClick={() => onSection('injuries')}>
      <span className="info-title">
        <Shield size={17}/>{ru ? 'Защита' : 'Defense'}
        <span className={injuries.length ? 'low' : ''}>{ru ? 'Травмы' : 'Injuries'} · {injuries.length}</span>
        <ChevronRight size={16}/>
      </span>
      <span className="defense-values">
        <span>{ru ? 'SP головы' : 'Head SP'} <b>{effectiveSP(c, 'head')}</b></span>
        <span>{ru ? 'SP тела' : 'Body SP'} <b>{effectiveSP(c, 'body')}</b></span>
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
          const title = (ru ? 'Бросить ' : 'Roll ') + name + ' · 1d10 ' + value;
          return <button key={skill.id} aria-label={title} title={title} onClick={() => onRollSkill(skill, base)}>
            <span>{name}</span><small>{skill.stat}</small><b><Dices size={15}/>{value}</b>
          </button>;
        })}
        {!trained.length && <p>{ru ? 'У персонажа пока нет изученных навыков.' : 'No trained skills yet.'}</p>}
      </div>
    </section>
    <div className="overview-info">
      <button className="ui-panel dossier-link" onClick={onProfile}>
        <span className="info-title">
          {portrait ? <img className="mini-portrait" src={portrait} alt=""/> :
            <b className="mini-portrait" aria-hidden="true">{Array.from(c.handle || c.name).slice(0,2).join('').toUpperCase()}</b>}
          <strong>{c.name}<small>{roleName(c.role, lang)} · {ru ? 'ранг' : 'rank'} {c.roleRank}</small></strong>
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
