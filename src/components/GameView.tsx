import { useState, useEffect, type ReactNode, type CSSProperties } from 'react';
import { Profile, localPortrait } from './Profile';
import { Activity, ArrowLeft, ArrowRight, BookOpen, Check, ChevronDown, Clover, Coins, Dice5, HeartPulse, History, NotebookPen, Search, Shield, ShoppingBag, SlidersHorizontal, Star, Trash2, UserRound, Zap } from 'lucide-react';
import type { Character, RollResult, Skill, SkillCategory, StatKey } from '../types/character';
import { translations, type Language } from '../locales/i18n';
import { CPR_SKILLS } from '../data/initialData';
import { roleName } from '../locales/roles';
import { executeCyberpunkCheck } from '../utils/dice';
import { isTrainedSkill, effectiveSP, effectiveStat, initiativeBase, injuryActionPenalty, martialArtsLevel, maxHP, skillParts, woundPenalty } from '../utils/rules';
import { charismaticImpactBase, fixerTradingBase, medtechSkills, roleTechnicalBase, rollLawmanBackup, rollExecLoyalty } from '../utils/roleAbilities';
import { calculateHumanityStats } from '../utils/roleUtils';
import { SKILL_CATEGORIES, SKILL_CATEGORY_ICONS, STAT_DISPLAY_RU, sortCategorySkills } from '../utils/skillCategories';
import { RoleSection } from './RoleSection';
import { GameRoll, rollOutcome } from './GameRoll';
import { NotesPanel } from './NotesPanel';
import { SupportLink } from './SupportLink';
import { ConfirmModal } from './ConfirmModal';
import { gearCyberwareDevice } from '../utils/gearCyberware';
import { isAgentApp } from '../utils/agentApps';

type Props = {
  c: Character; characters: Character[]; lang: Language; saved: boolean;
  onSelect: (id: string) => void; onSheet: () => void; onShop: () => void; onDice: () => void;
  update: (c: Character, reason?: string) => void; onRoll: (roll: RollResult) => void; onNotes: (id: string, notes: string) => void;
  rolls: RollResult[]; journal: ReactNode; undo?: ReactNode;
  onAction: (name: string) => void; page: string; onPage: (page: string) => void;
};
type Action = { id: string; name: string; detail: string; base?: number; type?: RollResult['type']; multiplier?: 1 | 2; run?: () => void };
const defaults = ['skill:perception', 'skill:stealth', 'skill:evasion', 'skill:first_aid', 'initiative', 'role'];
const signed = (n: number) => (n >= 0 ? '+' : '') + n;
const canonicalSkills = new Map(CPR_SKILLS.map(skill => [skill.id, skill]));

export function GameView({ c, characters, lang, saved, onSelect, onSheet, onShop, onDice, update, onRoll, onNotes, rolls, journal, undo, onAction, page, onPage }: Props) {
  const ru = lang === 'ru';
  const t = translations[lang];
  const prefsKey = 'cpr_play_options:' + c.id;
  const [prefs] = useState(() => {
    try { return JSON.parse(sessionStorage.getItem(prefsKey) ?? '{}'); } catch { return {}; }
  });
  const [query, setQuery] = useState<string>(typeof prefs?.query === 'string' ? prefs.query : '');
  const [category, setCategory] = useState<'all' | SkillCategory>(
    SKILL_CATEGORIES.find(cat => cat.key === prefs?.category)?.key ?? 'all'
  );
  const [dv, setDv] = useState('');
  const [mod, setMod] = useState(0);
  const [spend, setSpend] = useState(0);
  const [name, setName] = useState('');
  const [customBase, setCustomBase] = useState('10');
  const [error, setError] = useState('');
  const [trained, setTrained] = useState(prefs?.trained === true);
  const [details, setDetails] = useState(prefs?.details !== false);
  const [cash, setCash] = useState('');
  useEffect(() => {
    try { sessionStorage.setItem(prefsKey, JSON.stringify({ query, category, trained, details })); }
    catch { /* continue with in-memory filters */ }
  }, [prefsKey, query, category, trained, details]);
  const [settings, setSettings] = useState(false);
  const [notice, setNotice] = useState('');
  const [confirmItem, setConfirmItem] = useState<{ id: string; name: string } | null>(null);
  const [showResult, setShowResult] = useState(false);
  const [positions] = useState(() => new Map<string, number>());
  const hp = maxHP(c), hum = calculateHumanityStats(c);
  const wound = woundPenalty(c), injury = injuryActionPenalty(c);
  const last = rolls[0];
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 2500);
    return () => clearTimeout(timer);
  }, [notice]);
  useEffect(() => {
    if (!showResult) return;
    const timer = setTimeout(() => setShowResult(false), 3500);
    return () => clearTimeout(timer);
  }, [showResult, last]);
  const go = (next: string) => {
    positions.set(page, window.scrollY);
    onPage(next); setError(''); setNotice(''); setShowResult(false);
    requestAnimationFrame(() => window.scrollTo(0, positions.get(next) ?? 0));
  };
  const nav = [
    { id: 'play', icon: Zap, label: ru ? 'Игра' : 'Play' },
    { id: 'skills', icon: BookOpen, label: ru ? 'Навыки' : 'Skills' },
    { id: 'history', icon: History, label: ru ? 'Журнал' : 'Journal' },
    { id: 'notes', icon: NotebookPen, label: ru ? 'Заметки' : 'Notes' },
    { id: 'profile', icon: UserRound, label: ru ? 'Досье' : 'Profile' },
  ];
  const changeHP = (delta: number) => {
    const value = Math.min(hp, Math.max(0, c.hpCurrent + delta));
    if (value === c.hpCurrent) return;
    update({ ...c, hpCurrent: value, deathSavePenalties: c.hpCurrent <= 0 && value > 0 ? 0 : c.deathSavePenalties });
    setNotice('');
  };
  const emit = (result: RollResult) => {
    onRoll(result);
    setShowResult(window.scrollY > 100);
  };
  const skillToAction = (s: Skill): Action => {
    const effective = s.id === 'martial_arts' ? { ...s, level: martialArtsLevel(c) } : s;
    const canonical = canonicalSkills.get(s.id);
    const parts = skillParts(c, effective, lang);
    return {
      id: 'skill:' + s.id,
      name: ru ? (canonical?.nameRu ?? s.nameRu) : (canonical?.nameEn ?? s.nameEn),
      type: 'skill',
      multiplier: canonical?.multiplier ?? s.multiplier ?? 1,
      base: parts.reduce((sum, p) => sum + p.value, 0),
      detail: parts.map(p => p.label + ' ' + p.value).join(' · ')
    };
  };
  const pinned = c.favorites ?? defaults;
  const buildFavoriteActions = (): Action[] => {
    const roleActions: Action[] = [];
    const roleCheck = (id: string, label: string, base: number) => roleActions.push({
      id: 'role:' + id, name: label, detail: roleName(c.role, lang), base, type: 'custom'
    });
    if (c.role === 'Fixer') roleCheck('haggle', ru ? 'Торг' : 'Haggle', fixerTradingBase(c));
    if (c.role === 'Rockerboy') roleCheck('impact', ru ? 'Харизматическое влияние' : 'Charismatic impact', charismaticImpactBase(c));
    if (c.role === 'Medtech') {
      const levels = medtechSkills(c);
      if (levels.surgery) roleCheck('surgery', ru ? 'Хирургия' : 'Surgery', roleTechnicalBase(c, levels.surgery));
      if (levels.medicalTech) roleCheck('medtech', ru ? 'Медицинские технологии' : 'Medical tech', roleTechnicalBase(c, levels.medicalTech));
    }
    if (c.role === 'Lawman') roleActions.push({
      id: 'role:backup', name: ru ? 'Вызвать подкрепление' : 'Call backup',
      detail: '1d10 ≤ ' + c.roleRank, run: () => emit(rollLawmanBackup(c, lang))
    });
    if (c.role === 'Exec') for (const member of c.roleAbilities.exec?.members ?? []) {
      roleActions.push({
        id: 'loyalty:' + member.id, name: (ru ? 'Лояльность · ' : 'Loyalty · ') + member.name,
        detail: '1d6 < ' + member.loyalty, run: () => emit(rollExecLoyalty(member.name, member.loyalty, lang))
      });
    }
    return [
      ...c.skills.filter(s => pinned.includes('skill:' + s.id)).map(skillToAction),
      {
        id: 'initiative', name: ru ? 'Инициатива' : 'Initiative', base: initiativeBase(c), type: 'initiative',
        detail: (ru ? 'РЕФ ' : 'REF ') + effectiveStat(c, 'REF') + ' · ' + (ru ? 'Бонусы ' : 'Bonuses ') + signed(initiativeBase(c) - effectiveStat(c, 'REF'))
      },
      { id: 'role', name: roleName(c.role, lang), detail: ru ? 'Способности роли' : 'Role abilities', run: () => go('role') },
      ...roleActions,
      ...Object.keys(c.stats).map(k => ({ id: 'stat:' + k, name: k, detail: ru ? 'Характеристика' : 'Attribute', base: effectiveStat(c, k as StatKey), type: 'stat' as const })),
      ...c.gear.filter(g => !g.storage && !gearCyberwareDevice(g) && !isAgentApp(g)).map(g => ({
        id: 'item:' + g.id, name: g.name, detail: (ru ? 'В рюкзаке · ' : 'Backpack · ') + g.quantity,
        run: () => {
          if (g.quantity < 1) { setError(ru ? 'Предмет закончился' : 'Out of stock'); return; }
          setConfirmItem({ id: g.id, name: g.name });
        }
      })),
      ...(c.shortcuts ?? []).map(s => ({
        id: 'custom:' + s.id, name: s.name, detail: s.base === undefined ? (ru ? 'Действие' : 'Action') :
          (ru ? 'База ' : 'Base ') + s.base + ' · ' + (ru ? 'Ранения и травмы ' : 'Wounds and injuries ') + signed(wound + injury),
        base: s.base === undefined ? undefined : s.base + wound + injury, type: 'custom' as const,
        run: s.base === undefined ? () => {
          onAction(s.name);
          setNotice(s.name + ' ✓');
        } : undefined
      }))
    ];
  };
  const favoriteActions = page === 'play' ? buildFavoriteActions() : [];
  const favorites = pinned.map(id => favoriteActions.find(a => a.id === id)).filter((a): a is Action => !!a);
  const toggle = (id: string) => {
    if (!pinned.includes(id) && pinned.length >= 100) { setError(ru ? 'До 100 избранных' : 'Up to 100 favorites'); return; }
    update({ ...c, favorites: pinned.includes(id) ? pinned.filter(i => i !== id) : [...pinned, id] });
  };
  function run(a: Action) {
    setError(''); setNotice('');
    if (a.run) { a.run(); return; }
    if (a.base === undefined) return;
    if (!Number.isInteger(mod) || Math.abs(mod) > 100 || !Number.isInteger(spend) || spend < 0 || spend > c.luckCurrent ||
      (dv !== '' && (!Number.isInteger(+dv) || +dv < 0 || +dv > 999))) {
      setError(ru ? 'Проверьте СЛ, поправку и доступную удачу' : 'Check DV, modifier and available Luck'); return;
    }
    const result = executeCyberpunkCheck({
      title: a.name, baseVal: a.base, type: a.type, lang, targetDv: dv === '' ? undefined : +dv,
      luckSpent: spend, modifiers: mod ? [{ name: ru ? 'Поправка' : 'Modifier', val: mod }] : []
    });
    result.summary = a.detail + ' · ' + result.summary;
    if (spend) update({ ...c, luckCurrent: c.luckCurrent - spend });
    emit(result); setMod(0); setSpend(0); setSettings(false);
  }
  function actionRow(a: Action, picker: boolean) {
    const checked = pinned.includes(a.id);
    return <div key={a.id} className="act-row">
      {picker && <button className="pin" aria-label={(ru ? 'Избранное · ' : 'Favorite · ') + a.name} aria-pressed={checked} onClick={() => toggle(a.id)}>
        <Star size={15} fill={checked ? 'currentColor' : 'none'} /></button>}
      <button className="run" onClick={() => run(a)}>
        <span>
          <b>{a.name}{a.multiplier === 2 && <em className="skill-x2" title={t.x2Notice}> ×2</em>}</b>
          {details && <small>{a.detail}</small>}
        </span>
        {a.base !== undefined
          ? <strong><Dice5 size={15} />{signed(a.base + mod + spend)}</strong>
          : a.id === 'role' ? <ArrowRight size={18} /> : <Zap size={16} />}
      </button>
      {!picker && a.id.startsWith('custom:') && <button aria-label={ru ? 'Удалить действие' : 'Remove action'} onClick={() => update({ ...c, shortcuts: c.shortcuts?.filter(x => 'custom:' + x.id !== a.id), favorites: pinned.filter(i => i !== a.id) })}><Trash2 size={15} /></button>}
    </div>;
  }
  const normalizedQuery = query.trim().toLowerCase();
  const trainedCount = page === 'skills'
    ? c.skills.filter(s => isTrainedSkill(c, s.id === 'martial_arts' ? { ...s, level: martialArtsLevel(c) } : s)).length
    : 0;
  const skillGroups = page === 'skills'
    ? SKILL_CATEGORIES
        .filter(cat => category === 'all' || cat.key === category)
        .map(cat => {
          const items = sortCategorySkills(c.skills.filter(s => s.category === cat.key))
            .filter(s => {
              const effective = s.id === 'martial_arts' ? { ...s, level: martialArtsLevel(c) } : s;
              if (trained && !isTrainedSkill(c, effective)) return false;
              if (!normalizedQuery) return true;
              const canonical = canonicalSkills.get(s.id);
              const statRu = STAT_DISPLAY_RU[s.stat] ?? '';
              return [
                canonical?.nameRu ?? s.nameRu,
                canonical?.nameEn ?? s.nameEn,
                s.nameRu,
                s.nameEn,
                s.stat,
                statRu,
              ].join(' ').toLowerCase().includes(normalizedQuery);
            })
            .map(skillToAction);
          return {
            key: cat.key,
            title: (t[cat.translationKey] as string) || cat.key,
            Icon: SKILL_CATEGORY_ICONS[cat.key] || BookOpen,
            items,
          };
        })
        .filter(group => group.items.length > 0)
    : [];
  const visibleSkillCount = skillGroups.reduce((sum, group) => sum + group.items.length, 0);
  const listedCount = page === 'play' ? favorites.length : visibleSkillCount;
  const result = last && <GameRoll roll={last} ru={ru} caption={ru ? 'Последний бросок' : 'Latest roll'} />;
  const viewOptions = <div className="view-options">
    <label><input type="checkbox" checked={details} onChange={e => setDetails(e.target.checked)} /> {ru ? 'Состав базы' : 'Show base'}</label>
  </div>;
  return <div className="game" style={{ '--player-accent': c.accent } as CSSProperties} aria-label={ru ? 'Игровой режим' : 'Play mode'}>
    <div className="game-top">
      {localPortrait(c) ? <img src={localPortrait(c)} className="size-12 object-cover rounded" alt="" /> : <img className="game-emblem" src="./app.svg" alt="" />}
      <label className="player"><select aria-label={ru ? 'Персонаж' : 'Character'} value={c.id} onChange={e => onSelect(e.target.value)}>
        {characters.map(char => <option key={char.id} value={char.id}>{char.handle && char.handle !== char.name ? char.handle + ' · ' : ''}{char.name}</option>)}</select>
        <small>{roleName(c.role, lang)} · {ru ? 'ранг' : 'rank'} {c.roleRank}</small></label>
      <SupportLink lang={lang} />
      <button onClick={onSheet}><ArrowLeft size={16} />{ru ? 'Лист' : 'Edit'}</button>
    </div>
    <nav aria-label={ru ? 'Игровые разделы' : 'Play sections'}>{nav.map(({ id, icon: Icon, label }) =>
      <button key={id} aria-current={page === id ? 'page' : undefined} onClick={() => go(id)}><Icon size={19} />{label}</button>)}</nav>
    <div className={'game-body ' + (page === 'play' || page === 'skills' ? 'console-pane' : '')}>
      {(page === 'play' || page === 'skills') && <>
        <div className="game-side">
          {page === 'play' ? <section className="vitals">
            <div className={'health' + (wound ? ' injured' : '')}>
              <div className="bar">
                <h2><HeartPulse size={21} />{ru ? 'Здоровье' : 'Health'}</h2>
                <b>{c.hpCurrent}<span> / {hp}</span></b>
              </div>
              <div className="hp-track-wrap">
                <progress max={Math.max(1, hp)} value={c.hpCurrent} aria-label="HP" />
                <span className="hp-threshold" style={{ left: `${Math.min(98, Math.round((Math.ceil(hp / 2) / Math.max(1, hp)) * 100))}%` }} />
              </div>
              <div className="steps">{[-5, -1, 1, 5].map(n => <button key={n} onClick={() => changeHP(n)} disabled={n < 0 ? c.hpCurrent === 0 : c.hpCurrent >= hp}>{signed(n)}</button>)}</div>
              {!!wound && <b className="warning">{c.hpCurrent === 0 ? (ru ? 'При смерти' : 'Mortally wounded') : (ru ? 'Тяжёлое ранение' : 'Seriously wounded')} {wound}</b>}
              {!!injury && <b className="warning">{ru ? 'Штраф травм' : 'Injury penalty'} {injury}</b>}
            </div>
            <dl className="balances">
              <div><dt><Clover size={16} />{ru ? 'Удача' : 'Luck'}</dt><dd>{c.luckCurrent}<span> / {c.stats.LUCK}</span></dd></div>
              <div><dt><Coins size={16} />{ru ? 'Наличные' : 'Cash'}</dt><dd>{c.cashEb.toLocaleString(lang)}<span> eb</span></dd></div>
              <div><dt><Shield size={16} />{ru ? 'ОС головы' : 'Head SP'}</dt><dd>{effectiveSP(c, 'head')}</dd></div>
              <div><dt><Shield size={16} />{ru ? 'ОС тела' : 'Body SP'}</dt><dd>{effectiveSP(c, 'body')}</dd></div>
            </dl>
            <details className="status-info"><summary>{ru ? 'Состояние и расчёты' : 'Status and calculations'}<b>{ru ? 'ЭМП' : 'EMP'} {hum.currentEmp}</b><ChevronDown size={16} /></summary>
              <p>{ru ? 'ПЗ' : 'HP'} {hp} = {c.hpMaxManual !== undefined ? (ru ? 'вручную' : 'manual') : `10 + 5 × ⌈(${ru ? 'ТЕЛО' : 'BODY'} ${effectiveStat(c, 'BODY')} + ${ru ? 'ВОЛЯ' : 'WILL'} ${effectiveStat(c, 'WILL')}) / 2⌉`}</p>
              <p>{ru ? 'Человечность' : 'Humanity'} {hum.currentHumanity}/{hum.maxRecoverableHumanity} · {ru ? 'ЭМП' : 'EMP'} {hum.currentEmp} · {ru ? 'Штраф травм' : 'Injuries'} {injury}</p>
              <p>{ru ? 'Броня · голова и тело' : 'Armor · head and body'} {c.armor.head.spCurrent}/{c.armor.body.spCurrent} · {ru ? 'с имплантами' : 'with implants'} {effectiveSP(c, 'head')}/{effectiveSP(c, 'body')}</p>
              <div className="tools my-2">
                <button disabled={c.luckCurrent >= c.stats.LUCK} onClick={() => update({ ...c, luckCurrent: c.stats.LUCK })}>
                  {ru ? 'Восстановить удачу' : 'Restore Luck'} · {c.stats.LUCK}
                </button>
              </div>
              <form onSubmit={e => {
                e.preventDefault();
                if (!Number(cash) || !Number.isSafeInteger(c.cashEb + Number(cash)) || c.cashEb + Number(cash) < 0) return;
                update({ ...c, cashEb: c.cashEb + Number(cash) }); setCash('');
              }}>
                <label>{ru ? 'Доход (+) или расход (−)' : 'Income (+) or expense (−)'}
                  <input type="number" step={1} min={-c.cashEb} placeholder="± eb" value={cash} onChange={e => setCash(e.target.value)} />
                </label>
                <button disabled={!Number(cash) || c.cashEb + Number(cash) < 0}>{ru ? 'Записать' : 'Apply'} eb</button>
              </form>
            </details>
          </section> : <div className="action-filters">
            <div className="action-search"><Search size={18} />
              <input type="search" aria-label={ru ? 'Поиск навыков' : 'Search skills'} placeholder={ru ? 'Найти навык' : 'Find skill'} value={query} onChange={e => {
                setQuery(e.target.value);
                globalThis.window?.scrollTo?.(0, 0);
              }} />
            </div>
            <select
              aria-label={ru ? 'Категория навыков' : 'Skill category'}
              value={category}
              onChange={e => {
                setCategory(e.target.value as 'all' | SkillCategory);
                globalThis.window?.scrollTo?.(0, 0);
              }}
            >
              <option value="all">{t.allCategories}</option>
              {SKILL_CATEGORIES.map(cat => (
                <option key={cat.key} value={cat.key}>{t[cat.translationKey] as string}</option>
              ))}
            </select>
            <label><input type="checkbox" checked={trained} onChange={e => setTrained(e.target.checked)} /> {ru ? 'Изученные' : 'Trained'} · {trainedCount}</label>
          </div>}
          <div className="roll-feedback" aria-live="polite">{result}{notice && <p>{notice}</p>}</div>
          {undo}
          <div className="quick-tools">
            <button onClick={onDice}><Dice5 size={18} />{ru ? 'Кубики' : 'Dice'}</button>
            <button onClick={onShop}><ShoppingBag size={18} />{ru ? 'Магазин' : 'Shop'}</button>
            <button onClick={() => go('role')}><Activity size={18} />{ru ? 'Роль' : 'Role'}</button>
          </div>
        </div>
        <section className="game-actions">
          <div className="actions-heading">
            <h2>{page === 'play' ? <Star size={19} /> : <BookOpen size={19} />}
              {page === 'play' ? (ru ? 'Избранное' : 'Favorites') : (ru ? 'Навыки' : 'Skills')}
              <span>{listedCount}</span>
            </h2>
            <button onClick={() => setSettings(!settings)} aria-expanded={settings}><SlidersHorizontal size={16} />{dv ? (ru ? 'СЛ ' : 'DV ') + dv : ru ? 'Без СЛ' : 'No DV'}{mod !== 0 && ' ' + signed(mod)}{spend > 0 && <><Clover size={14} />{spend}</>}</button>
          </div>
          {settings && <div className="game-settings">
            <label>{ru ? 'Сложность' : 'DV'}<input type="number" placeholder="—" min={0} max={999} value={dv} onChange={e => setDv(e.target.value)} /></label>
            <label>{ru ? 'Поправка' : 'Modifier'}<input type="number" value={mod} min={-100} max={100} onChange={e => setMod(+e.target.value)} /></label>
            <label>{ru ? 'Удача' : 'Luck'}<input type="number" min={0} max={c.luckCurrent} value={spend} onChange={e => setSpend(+e.target.value)} /></label>
            <div className="presets">{['', '9', '13', '15', '17', '21', '24', '29'].map(s => <button key={s} onClick={() => setDv(s)} aria-pressed={dv === s}>{s || '—'}</button>)}</div>
            <small>{ru ? 'Поправка и удача действуют на один бросок.' : 'Luck and modifier apply to one roll.'}</small>
          </div>}
          {error && <p role="alert">{error}</p>}
          {page === 'skills' && viewOptions}
          {page === 'play' ? (
            <>
              <div className="action-list">{favorites.map(a => actionRow(a, false))}</div>
              {!favorites.length && <button onClick={() => go('skills')}>{ru ? 'Закрепить навыки' : 'Pin skills'}</button>}
              {!!favorites.length && <div className="favorites-options">
                {viewOptions}
                <button onClick={() => go('skills')}><Star size={15} />{ru ? 'Выбрать навыки' : 'Choose skills'}</button>
              </div>}
              <details className="subtle"><summary>{ru ? 'Добавить свой бросок или действие' : 'New check or action'}</summary>
                <label>{ru ? 'Название' : 'Name'}<input maxLength={70} value={name} onChange={e => setName(e.target.value)} /></label>
                <label>{ru ? 'База · оставьте пустой для действия без броска' : 'Base · empty for a non-roll action'}<input type="number" value={customBase} onChange={e => setCustomBase(e.target.value)} /></label>
                <button disabled={!name.trim() || !Number.isSafeInteger(+customBase) || (c.shortcuts?.length ?? 0) >= 50 || pinned.length >= 100} onClick={() => {
                  const id = crypto.randomUUID();
                  update({ ...c, shortcuts: [...c.shortcuts ?? [], { id, name: name.trim(), base: customBase === '' ? undefined : +customBase }], favorites: [...pinned, 'custom:' + id] });
                  setName('');
                }}><Check size={16} />{ru ? 'Закрепить' : 'Pin'}</button>
              </details>
            </>
          ) : (
            <>
              {skillGroups.length > 0 ? (
                <div className="game-skill-groups">
                  {skillGroups.map(({ key, title, Icon, items }) => (
                    <section className="game-skill-group" key={key} aria-label={title}>
                      <h3 className="game-skill-group-head">
                        <Icon size={16} />
                        <span>{title}</span>
                        <small>{items.length}</small>
                      </h3>
                      <div className="action-list">{items.map(a => actionRow(a, true))}</div>
                    </section>
                  ))}
                </div>
              ) : (
                <div className="empty-search"><p>{ru ? 'Ничего не найдено' : 'No matches'}</p>
                  <button onClick={() => { setTrained(false); setQuery(''); setCategory('all'); }}>{ru ? 'Сбросить фильтры' : 'Reset filters'}</button>
                </div>
              )}
            </>
          )}
        </section>
      </>}
      {page === 'role' && <><button className="back" onClick={() => go('play')}><ArrowLeft size={16} />{ru ? 'Игра' : 'Play'}</button>{result}<RoleSection character={c} lang={lang} onRollResult={emit} onUpdateCharacter={update} /></>}
      {page === 'notes' && <NotesPanel character={c} lang={lang} saved={saved} onUpdateNotes={onNotes} />}
      {page === 'profile' && <Profile c={c} lang={lang} update={update} undo={undo}
        toNotes={text => { onNotes(c.id, [c.notes, text].filter(Boolean).join('\n\n')); go('notes'); }} />}
      {page === 'history' && journal}
    </div>
    {showResult && last && <button className="quick-feedback" onClick={() => { setShowResult(false); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>
      {last.title} · {last.total}{last.isSuccess !== undefined && ' · ' + rollOutcome(last, ru)}</button>}
    {confirmItem && (
      <ConfirmModal
        title={ru ? 'Использовать предмет' : 'Use item'}
        message={(ru ? 'Использовать 1 шт. — ' : 'Use one — ') + confirmItem.name + '?'}
        confirmLabel={ru ? 'Использовать' : 'Use 1'}
        cancelLabel={ru ? 'Отмена' : 'Cancel'}
        onClose={() => setConfirmItem(null)}
        onConfirm={() => {
          update({ ...c, gear: c.gear.map(x => x.id === confirmItem.id ? { ...x, quantity: Math.max(0, x.quantity - 1) } : x) });
          setNotice(confirmItem.name + ' · −1');
        }}
      />
    )}
  </div>;
}
