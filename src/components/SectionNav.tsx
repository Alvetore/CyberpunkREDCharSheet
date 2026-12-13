import { useState } from 'react';
import { LayoutDashboard, BookOpen, Backpack, NotebookPen, Ellipsis, Activity, Cpu, HeartCrack, Car, Compass, CircuitBoard, X, UserRound } from 'lucide-react';
import type { Language } from '../locales/i18n';
import type { Character } from '../types/character';
import { Modal } from './Modal';

const sections = [
  ['overview', 'Обзор', 'Overview', LayoutDashboard],
  ['skills', 'Навыки', 'Skills', BookOpen],
  ['gear', 'Снаряжение', 'Gear', Backpack],
  ['notes', 'Заметки', 'Notes', NotebookPen],
  ['main', 'Бой и роль', 'Combat & role', Activity],
  ['injuries', 'Травмы и броня', 'Injuries & armor', HeartCrack],
  ['cyberware', 'Киберимпланты', 'Cyberware', CircuitBoard],
  ['netrunner', 'Нетраннинг', 'Netrunning', Cpu],
  ['vehicles', 'Гараж', 'Garage', Car],
  ['lifepath', 'Жизненный путь', 'Lifepath', Compass],
] as const;
export type NavigationTab = typeof sections[number][0];
type Props = {
  activeTab: NavigationTab; onChangeTab: (tab: NavigationTab) => void; character: Character;
  lang: Language; onProfile: () => void;
};

export function SectionNav({activeTab, onChangeTab, character, lang, onProfile}: Props) {
  const [more, setMore] = useState(false);
  const ru = lang === 'ru';
  const title = ru ? 'Разделы листа' : 'Sheet sections';
  const injured = character.criticalInjuries.some(i=>i.isActive);
  const secondary = sections.slice(4).some(([id]) => id === activeTab);
  const links = sections.map(([id, nameRu, nameEn, Icon]) => {
    const name = ru ? nameRu : nameEn;
    const count = id === 'vehicles' ? character.vehicles?.length : id === 'cyberware' ? character.cyberware.length : 0;
    return <button key={id} aria-label={name} aria-current={activeTab===id?'page':undefined}
      onClick={() => {setMore(false); onChangeTab(id);}}>
      <Icon size={18} />
      {id === 'gear' && ru ? <><span className="full-label">{name}</span><span className="short-label">Вещи</span></> : name}
      {!!count && <small>{count}</small>}
      {id==='injuries' && injured && <b>!</b>}
    </button>;
  });
  const profile = <button onClick={()=>{setMore(false);onProfile();}}><UserRound size={18}/>{ru?'Досье':'Profile'}</button>;
  return <nav className="sheet-nav" aria-label={title}>
    {links.slice(0,4)}
    <div className="extra-links">{links.slice(4)}{profile}</div>
    <button className="more-sections" aria-haspopup="dialog" aria-expanded={more} data-active={secondary} onClick={()=>setMore(true)}>
      <Ellipsis size={18} />{ru?'Ещё':'More'}{injured && <b>!</b>}
    </button>
    {more && <Modal label={title} onClose={()=>setMore(false)}>
      <div className="ui-dialog">
        <div className="ui-heading"><h2>{title}</h2><button className="ui-btn icon-btn" aria-label={ru?'Закрыть':'Close'} onClick={()=>setMore(false)}><X size={18}/></button></div>
        <div className="sheet-sections">{links.slice(4)}{profile}</div>
      </div>
    </Modal>}
  </nav>;
}
