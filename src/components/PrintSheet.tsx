import type { Character, StatKey } from '../types/character';
import { roleName } from '../locales/roles';
import { effectiveSP, effectiveStat, maxHP, skillBase } from '../utils/rules';
import { calculateHumanityStats } from '../utils/roleUtils';
import { emptyLifepath } from '../utils/lifepath';
import { localPortrait } from './Profile';
import { displayAgentAppName, isAgentApp } from '../utils/agentApps';

export function PrintSheet({ c, lang }: { c: Character; lang: 'ru' | 'en' }) {
  const ru = lang === 'ru';
  const stats = Object.keys(c.stats) as StatKey[];
  const hum = calculateHumanityStats(c);
  const path = Object.keys(emptyLifepath()) as (keyof Character['lifepath'])[];
  const labels = ru ? ['Происхождение', 'Языки', 'Характер', 'Стиль', 'Причёска', 'Особая примета', 'Ценности', 'Люди', 'Важный человек', 'Дорогая вещь', 'Семья', 'Детство', 'Кризис', 'Цели', 'Друзья', 'Любовь', 'Враги', 'Роль'] :
    ['Origin', 'Languages', 'Personality', 'Style', 'Hair', 'Signature', 'Values', 'People', 'Important person', 'Possession', 'Family', 'Childhood', 'Crisis', 'Goals', 'Friends', 'Love', 'Enemies', 'Role'];
  const role = c.roleAbilities;
  const ability = c.role === 'Solo' ? role.solo : c.role === 'Tech' ? role.tech : c.role === 'Netrunner' ? role.netrunner : c.role === 'Medtech' ? role.medtech : role.generic;
  return <article className="print-sheet">
    {localPortrait(c) && <img src={localPortrait(c)} alt="" className="size-20 rounded float-right" />}
    <h1>CP RED　/　{c.name} «{c.handle}»　·　{roleName(c.role, lang)} {c.roleRank}</h1>
    <p>{Object.entries(ability).filter(([, v]) => v && typeof v !== 'object').map(([k, v]) => k.replace(/[A-Z]/g, s => ' ' + s.toLowerCase()) + ' ' + v).join(' · ')}</p>
    {c.role === 'Exec' && role.exec?.members.map(m => <p key={m.id}>{m.name} · {m.specialty} · {m.loyalty}</p>)}
    <p><b>{stats.map(k => k + ' ' + effectiveStat(c, k)).join('　')}</b></p>
    <p>{ru ? 'ПЗ' : 'HP'} {c.hpCurrent}/{maxHP(c)} · {ru ? 'УДЧ' : 'LUCK'} {c.luckCurrent}/{c.stats.LUCK} · {ru ? 'Человечность' : 'Humanity'} {hum.currentHumanity}/{hum.maxRecoverableHumanity} · {ru ? 'Репутация' : 'REP'} {c.reputation ?? 0} · {ru ? 'О.Р.' : 'IP'} {c.ip ?? 0}</p>
    {c.criticalInjuries.filter(i => i.isActive).map(i => <p key={i.id}>{ru ? i.nameRu + ' · ' + i.effectRu : i.nameEn + ' · ' + i.effectEn}</p>)}
    <h2>{ru ? 'Навыки · ранг / база' : 'Skills · level / base'}</h2>
    <div className="paper-cols">{c.skills.map(s => <p key={s.id}><b>{s.level}/{skillBase(c, s.id)}</b> {ru ? s.nameRu : s.nameEn} ({s.stat})</p>)}</div>
    <h2>{ru ? 'Экипировка' : 'Equipment'}</h2>
    <p>{c.armor.head.name} {ru ? 'ОС' : 'SP'} {effectiveSP(c, 'head')} · {c.armor.body.name} {ru ? 'ОС' : 'SP'} {effectiveSP(c, 'body')} · {c.armor.shield?.name} {c.armor.shield?.spCurrent}</p>
    <div className="paper-cols">
      {c.weapons.map(w => <p key={w.id}>{w.name} · {w.damage} · {w.currentAmmo}/{w.magCapacity}</p>)}
      {c.spareArmor?.map(a => <p key={a.id}>{a.name} · {ru ? 'ОС' : 'SP'} {a.spCurrent}</p>)}
      {c.cyberware.map(i => <p key={i.id}>{i.name} · {i.isInstalled === false ? (ru ? 'Запас' : 'Spare') : i.installLocation}</p>)}
      {c.programs.map(i => <p key={i.id}>{i.name} · REZ {i.rezCurrent}/{i.rezMax}</p>)}
    </div>
    <h2>{ru ? 'Имущество' : 'Inventory'}</h2>
    <p>{ru ? 'Наличные' : 'Cash'} {c.cashEb} eb · {ru ? 'Банк' : 'Bank'} {c.bankEb} eb · {c.lifestyle} · {c.housing} · {c.rentDueEb} eb</p>
    <div className="paper-cols">{c.gear.filter(g => !isAgentApp(g)).map(g => <p key={g.id}>{g.quantity} × {g.name} {g.storage === 'home' ? (ru ? '(дома)' : '(home)') : g.storage ? (ru ? '(транспорт)' : '(vehicle)') : ''}</p>)}</div>
    {c.gear.some(isAgentApp) && <>
      <h2>{ru ? 'Приложения для Агента' : 'Agent Apps'}</h2>
      <div className="paper-cols">{c.gear.filter(isAgentApp).map(app => <p key={app.id}>{displayAgentAppName(app, lang)}{app.isActive === false ? (ru ? ' (откл.)' : ' (off)') : ''}{app.billingPeriod === 'monthly' ? ` · ${app.costEb} eb/${ru ? 'мес.' : 'mo.'}` : ''}</p>)}</div>
    </>}
    {c.vehicles?.map(v => <p key={v.id}>{v.name} · SDP {v.sdpCurrent}/{v.sdpMax} · {v.upgrades?.join(', ')}</p>)}
    <h2>{ru ? 'Жизненный путь' : 'Lifepath'}</h2>
    {path.map((key, i) => c.lifepath[key] && <p key={key}><b>{labels[i]}</b>　{String(c.lifepath[key])}</p>)}
    {c.dossier && <>
      <h2>{ru ? 'Досье' : 'Profile'}</h2>
      {c.dossier.contacts.map(contact => <p key={contact.id}>
        <b>{contact.name}</b> · {ru ? { contact: 'Контакт', ally: 'Союзник', enemy: 'Враг', organization: 'Организация' }[contact.kind] : contact.kind} · {contact.details}
      </p>)}
      {c.dossier.missions.map(m => <p key={m.id}>{m.done ? '☑' : '☐'} {m.title} {c.dossier?.contacts.find(a => a.id === m.contact)?.name} · {m.details}</p>)}
      {c.dossier.timeline.map(t => <p key={t.id}>{t.date} · {t.text}</p>)}
      {c.dossier.progress.map((entry, i) => <p key={i}>{new Date(entry.at).toLocaleDateString(lang)} · {entry.delta > 0 ? '+' : ''}{entry.delta} IP · {entry.reason}</p>)}
    </>}
    <h2>{ru ? 'Заметки' : 'Notes'}</h2>
    <div style={{ whiteSpace: 'pre-wrap' }}>{c.notes}</div>
  </article>;
}
