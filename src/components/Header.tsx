import React, { useRef, useState } from 'react';
import { Character } from '../types/character';
import { roleName } from '../locales/roles';
import { Language, translations } from '../locales/i18n';
import {
  Plus,
  Copy,
  Trash2,
  Download,
  Upload,
  Volume2,
  VolumeX,
  Languages,
  Printer,
  Dice6,
  FileArchive,
  Wand2,
  ShoppingCart,
  Sun,
  Moon,
  Menu,
  ChevronDown,
  X,
  BookA,
  Monitor,
  Play,
} from 'lucide-react';
import { UILayoutMode } from '../utils/storage';
import { Modal } from './Modal';
import { SupportLink } from './SupportLink';

interface HeaderProps {
  onPlay?: () => void;
  characters: Character[];
  activeChar: Character;
  onSelectCharacter: (id: string) => void;
  onNewCharacter: () => void;
  onDuplicateCharacter: () => void;
  onDeleteCharacter: () => void;
  onExportCharacter: () => void;
  onExportAll: () => void;
  onImportCharacter: (text: string) => void;
  onOpenDiceRoller: () => void;
  onOpenWizard: () => void;
  onOpenShop: () => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  lang: Language;
  onToggleLang: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  dualTerms: boolean;
  onToggleDualTerms: () => void;
  layoutMode?: UILayoutMode;
  onToggleLayoutMode?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  onPlay,
  characters,
  activeChar,
  onSelectCharacter,
  onNewCharacter,
  onDuplicateCharacter,
  onDeleteCharacter,
  onExportCharacter,
  onExportAll,
  onImportCharacter,
  onOpenDiceRoller,
  onOpenWizard,
  onOpenShop,
  theme,
  onToggleTheme,
  lang,
  onToggleLang,
  soundEnabled,
  onToggleSound,
  dualTerms,
  onToggleDualTerms,
  layoutMode = 'auto',
  onToggleLayoutMode
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [menu, setMenu] = useState(false);
  const [fileError, setFileError] = useState('');
  const t = translations[lang];
  const ru = lang === 'ru';
  const menuName = ru ? 'Меню и настройки' : 'Menu & settings';

  async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setFileError('');
    try {
      const text = await file.text();
      setMenu(false);
      onImportCharacter(text);
    } catch {
      setFileError(ru ? 'Не удалось прочитать файл.' : 'Could not read the file.');
    }
  }

  function run(action: () => void) {
    setMenu(false);
    action();
  }
  const quickTools = [
    { icon: Wand2, name: ru ? 'Конструктор' : 'Wizard', open: onOpenWizard },
    { icon: ShoppingCart, name: ru ? 'Магазин' : 'Shop', open: onOpenShop },
    { icon: Dice6, name: t.tabDice, open: onOpenDiceRoller },
  ];
  const toolButtons = quickTools.map(({ icon: Icon, name, open }) =>
    <button className="ui-btn" key={name} title={name} aria-label={name} onClick={() => run(open)}><Icon size={17} /><span>{name}</span></button>);

  return <header className="sheet-header no-print">
    <div className="header-inner">
      <img className="game-emblem" src="./app.svg" alt="" />
      <div className="sheet-player">
        <select aria-label={ru ? 'Персонаж' : 'Character'} value={activeChar.id} onChange={event => onSelectCharacter(event.target.value)}>
          {characters.map(char => <option key={char.id} value={char.id}>{char.handle && char.handle !== char.name ? char.handle + ' · ' : ''}{char.name}</option>)}
        </select>
        <span aria-hidden="true" className="short-name"><b>{activeChar.handle || activeChar.name}</b><ChevronDown size={14}/></span>
        <span>{roleName(activeChar.role, lang)} · {ru ? 'ранг' : 'rank'} {activeChar.roleRank}</span>
      </div>
      <div className="header-tools">{toolButtons}</div>
      <SupportLink lang={lang} />
      <button className="ui-btn primary" onClick={onPlay}><Play size={15} fill="currentColor"/>{ru ? 'Игра' : 'Play'}</button>
      <button className="ui-btn icon-btn" aria-label={menuName} title={menuName} aria-haspopup="dialog" onClick={() => setMenu(true)}><Menu size={20} /></button>
    </div>
    <input type="file" accept=".json,application/json" hidden ref={fileInputRef} onChange={handleFileChange} />
    {menu && <Modal label={menuName} onClose={() => setMenu(false)}>
      <section className="ui-dialog sheet-menu">
        <div className="ui-heading"><h2>{menuName}</h2><button className="ui-btn icon-btn" aria-label={ru?'Закрыть':'Close'} onClick={() => setMenu(false)}><X size={18}/></button></div>
        {fileError && <p role="alert" className="ui-alert">{fileError}</p>}
        <div className="menu-tools">{toolButtons.slice(0,2)}</div>
        <h3>{ru ? 'Персонажи' : 'Characters'}</h3>
        <div className="menu-grid">
          <button className="ui-btn" onClick={() => run(onNewCharacter)}><Plus size={16} />{t.newCharacter}</button>
          <button className="ui-btn" onClick={() => run(onDuplicateCharacter)}><Copy size={16} />{t.duplicateChar}</button>
          <button disabled={characters.length < 2} className="ui-btn danger" onClick={() => run(onDeleteCharacter)}><Trash2 size={16} />{t.deleteChar}</button>
        </div>
        <h3>{ru ? 'Файлы и копии' : 'Files and backups'}</h3>
        <div className="menu-grid">
          <button className="ui-btn" onClick={onExportCharacter}><Download size={16} />{t.exportJson}</button>
          <button className="ui-btn" onClick={onExportAll}><FileArchive size={16} />{t.exportAll}</button>
          <button className="ui-btn" onClick={() => fileInputRef.current?.click()}><Upload size={16} />{t.importJson}</button>
          <button className="ui-btn" onClick={() => {setMenu(false); requestAnimationFrame(() => window.print());}}><Printer size={16} />{t.printSheet}</button>
        </div>
        <h3>{ru ? 'Настройки' : 'Settings'}</h3>
        <div className="menu-grid">
          <button className="ui-btn" onClick={onToggleTheme}>{theme === 'dark' ? <Sun size={16}/> : <Moon size={16}/>}{theme === 'dark' ? (ru ? 'Светлая тема' : 'Light theme') : (ru ? 'Тёмная тема' : 'Dark theme')}</button>
          <button className="ui-btn" onClick={onToggleLang}><Languages size={16}/>{ru ? 'English' : 'Русский'}</button>
          <button className="ui-btn" aria-pressed={soundEnabled} onClick={onToggleSound}>{soundEnabled ? <Volume2 size={16}/> : <VolumeX size={16}/>}{ru?'Звук':'Sound'}</button>
          <button className="ui-btn" aria-pressed={dualTerms} onClick={onToggleDualTerms}><BookA size={16}/>{ru?'Два языка в навыках':'Bilingual skills'}</button>
          <button className="ui-btn" onClick={onToggleLayoutMode}><Monitor size={16}/>{ru?'Вид':'Layout'} · {layoutMode==='auto'?(ru?'Авто':'Auto'):layoutMode==='mobile'?(ru?'Телефон':'Mobile'):(ru?'ПК':'Desktop')}</button>
        </div>
      </section>
    </Modal>}
  </header>;
};
