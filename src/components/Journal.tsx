import { useState, useEffect, type ReactNode } from 'react';
import { Download, Play, Square } from 'lucide-react';
import type { Character, JournalEntry } from '../types/character';
import { describe, resourceNames, summarize } from '../utils/journal';
import { downloadTextFile, exportSingleCharacter } from '../utils/storage';
import { sessionBackups, type Backup } from '../utils/backups';
import { GameRoll } from './GameRoll';

type Props = {
  c: Character; ru: boolean; undo: ReactNode;
  append: (e: Pick<JournalEntry, 'kind' | 'title'>) => void;
  onSession: (name?: string) => void;
  backupVersion: number; restore: (snapshot: Character) => void;
};
export function Journal({ c, ru, undo, append, onSession, backupVersion, restore }: Props) {
  const [copies, setCopies] = useState<Backup[] | null>([]);
  useEffect(() => {
    let active = true;
    void sessionBackups(c.id).then(rows => { if (active) setCopies(rows); }).catch(() => { if (active) setCopies(null); });
    return () => { active = false; };
  }, [backupVersion, c.id]);
  const [session, setSession] = useState(c.session ?? '');
  const [filter, setFilter] = useState('');
  const [draft, setDraft] = useState('');
  const all = c.journal ?? [];
  const sessions = Array.from(new Set([c.session, ...all.map(e => e.session)].filter((s): s is string => !!s)));
  const entries = all.filter(e => !session || e.session === session);
  const visible = entries.filter(e => !filter || filter === e.kind || e.changes?.some(d => d.resource === filter ||
    filter === 'money' && ['cashEb', 'bankEb'].includes(d.resource)));
  function toggle() {
    if (c.session) { setSession(c.session); onSession(); setFilter(''); return; }
    const stamp = new Date().toLocaleString(ru ? 'ru' : 'en');
    let name = stamp;
    for (let i = 2; sessions.includes(name); i++)name = stamp + ' #' + i;
    setSession(name);
    onSession(name);
    setFilter('');
  }
  const time = (at: number) => new Date(at).toLocaleString(ru ? 'ru' : 'en');
  function exportLog() {
    const plain = (s: string) => s.replace(/[\r\n]+/g, ' ').replace(/[\\<>!*_\[\]`]/g, '\\$&');
    const lines = visible.slice().reverse().map(e => '- ' + time(e.at) + ' — ' + plain(describe(e, ru)));
    const md = ['# ' + plain(c.name) + ' · ' + plain(session || (ru ? 'Журнал' : 'Journal')), summarize(visible, ru), lines.join('\n')].join('\n\n');
    downloadTextFile('CPR-session-' + Date.now() + '.md', md, 'text/markdown;charset=utf-8');
  }
  return <section className="panel journal">
    <div className="bar">
      <div>
        <h2>{ru ? 'Журнал сессий' : 'Session journal'}</h2>
        <small>{c.session ? (ru ? 'Идёт сессия с ' : 'Playing since ') + c.session : ru ? 'Между сессиями' : 'Between sessions'}</small>
      </div>
      <div className="tools">
        <button className="primary" onClick={toggle}>{c.session ? <Square size={15} /> : <Play size={15} />}
          {c.session ? (ru ? 'Завершить сессию' : 'End session') : (ru ? 'Начать сессию' : 'Start session')}</button>
        <button disabled={!visible.length} onClick={exportLog}><Download size={15} />Markdown</button>
      </div>
    </div>
    {undo}
    <details className="subtle">
      <summary>{ru ? 'Резервные копии' : 'Session backups'} · {copies?.length ?? '!'}/10</summary>
      {copies === null ? <p role="alert">{ru ? 'Не удалось открыть хранилище копий' : 'Backup storage is unavailable'}</p> :
        <small>{ru ? 'Локальные снимки в начале и конце сессии. Восстановление создаёт отдельного персонажа.' : 'Local start and end snapshots. Restore creates a separate character.'}</small>}
      {copies?.map(b => <div className="tools my-2" key={b.id}>
        <span>{time(b.at)} · {b.boundary === 'start' ? (ru ? 'Начало' : 'Start') : (ru ? 'Конец' : 'End')}</span>
        <button onClick={() => exportSingleCharacter(b.character)}>JSON</button>
        <button onClick={() => restore(b.character)}>{ru ? 'Восстановить копию' : 'Restore copy'}</button>
      </div>)}
    </details>
    <form className="flex gap-2" onSubmit={e => {
      e.preventDefault(); if (!draft.trim()) return;
      append({ kind: 'note', title: draft.trim() }); setSession(c.session ?? ''); setFilter(''); setDraft('');
    }}>
      <input placeholder={ru ? 'Заметка в журнал' : 'Journal note'} maxLength={1000} value={draft} onChange={e => setDraft(e.target.value)} />
      <button disabled={!draft.trim()}>{ru ? 'Записать' : 'Add'}</button>
    </form>
    <div className="grid gap-2 sm:grid-cols-2">
      <select aria-label={ru ? 'Сессия' : 'Session'} value={session} onChange={e => setSession(e.target.value)}>
        <option value="">{ru ? 'Все сессии' : 'All sessions'}</option>
        {sessions.map(s => <option key={s}>{s}</option>)}
      </select>
      <select aria-label={ru ? 'События' : 'Events'} value={filter} onChange={e => setFilter(e.target.value)}>
        <option value="">{ru ? 'Все события' : 'All events'}</option>
        <option value="roll">{ru ? 'Броски' : 'Rolls'}</option><option value="note">{ru ? 'Заметки' : 'Notes'}</option>
        <option value="money">{ru ? 'Финансы' : 'Finances'}</option>
        {Object.entries(resourceNames).map(([k, v]) => <option key={k} value={k}>{v[ru ? 0 : 1]}</option>)}
      </select>
    </div>
    <b>{summarize(entries, ru)}</b>
    <small>{ru ? 'Хранятся последние 350 событий. Экспорт учитывает фильтры.' : 'Last 350 events. Filters apply to export.'}</small>
    {!visible.length && <p>{ru ? 'Нет записей' : 'No entries'}</p>}
    {visible.map((e, i) => e.roll
      ? <div key={e.roll.id}>
          <GameRoll roll={e.roll} ru={ru} caption={time(e.at)} title={e.title} />
          {!!e.changes?.length && describe({ ...e, title: '', roll: undefined }, ru)}
        </div>
      : <div className="journal-entry" key={i}>
          <small>{time(e.at)}</small>
          <span>{describe(e, ru)}</span>
        </div>)}
  </section>;
}
