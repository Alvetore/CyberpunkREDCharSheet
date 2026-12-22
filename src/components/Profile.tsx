import { Modal } from './Modal';
import { ConfirmModal } from './ConfirmModal';
import { useState, useRef, useEffect, type CSSProperties, type ReactNode } from 'react';
import { NotebookPen, Pencil, Pipette, Trash2 } from 'lucide-react';
import type { Character, ContactKind, Dossier } from '../types/character';
import { roleName } from '../locales/roles';
import { averageColorFromDataUrl, averageColorFromSource } from '../utils/portraitColor';

const PRESET_ACCENTS = ['#fb505d', '#ffb43e', '#46dfb3', '#50c8ff', '#b99bff', '#ff85c8'] as const;

export function localPortrait(c: Character) {
  return c.avatarUrl?.match(/^data:image\/(jpeg|webp|png);base64,[a-z0-9+/]+=*$/i)?.[0];
}

async function makePortrait(file: File): Promise<{ avatarUrl: string; accent: string }> {
  if (file.size > 8 * 1024 * 1024 || !['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) throw Error();
  const bitmap = await createImageBitmap(file, { resizeWidth: 420, resizeQuality: 'high' });
  try {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 320;
    const side = Math.min(bitmap.width, bitmap.height);
    const ctx = canvas.getContext('2d');
    if (!ctx || side === 0) throw Error();
    const sx = (bitmap.width - side) / 2;
    const sy = (bitmap.height - side) / 2;
    const accent = averageColorFromSource(bitmap, sx, sy, side, side);
    ctx.fillStyle = '#18181b'; ctx.fillRect(0, 0, 320, 320);
    ctx.drawImage(bitmap, sx, sy, side, side, 0, 0, 320, 320);
    return { avatarUrl: canvas.toDataURL('image/jpeg', 0.82), accent };
  } finally { bitmap.close(); }
}

type Props = {
  c: Character; lang: 'ru' | 'en'; update: (next: Character, reason?: string) => void;
  undo: ReactNode; toNotes: (line: string) => void;
};
const blankContact = { id: '', name: '', kind: 'contact' as ContactKind, details: '' };
const blankMission = { id: '', title: '', details: '', done: false, contact: '' };

export function Profile({ c, lang, update, undo, toNotes }: Props) {
  const ru = lang === 'ru';
  const d: Dossier = c.dossier ?? { contacts: [], missions: [], timeline: [], progress: [] };
  const save = (patch: Partial<Dossier>, reason: string) => update({ ...c, dossier: { ...d, ...patch } }, reason);
  const [form,setForm] = useState<'contact'|'mission'|'event'|'ip'>();
  const [contact, setContact] = useState(blankContact);
  const [task, setTask] = useState(blankMission);
  const [date, setDate] = useState('');
  const [event, setEvent] = useState('');
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [portraitError, setPortraitError] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<{ title: string; message: string; onConfirm: () => void } | null>(null);
  const upload = useRef(0);
  useEffect(() => () => { upload.current++; }, []);
  const kinds: Record<ContactKind, string> = ru ? { contact: 'Контакт', ally: 'Союзник', enemy: 'Враг', organization: 'Организация' } :
    { contact: 'Contact', ally: 'Ally', enemy: 'Enemy', organization: 'Organization' };
  const more = ru ? 'В заметки' : 'To notes';
  const remove = ru ? 'Удалить' : 'Delete';
  const edit = ru ? 'Изменить' : 'Edit';
  const commit = ru ? 'Сохранить' : 'Save';
  const details = ru ? 'Подробности' : 'Details';
  const cancel = ru ? 'Отмена' : 'Cancel';
  const closeForm = () => {
    setForm(undefined);
    setContact(blankContact);
    setTask(blankMission);
    setEvent('');
    setAmount('');
    setReason('');
  };
  const ip = (c.ip ?? 0) + Number(amount);
  const nameOf = (id?: string) => d.contacts.find(row => row.id === id)?.name;
  const full = (count: number) => count >= 300 ? <small>{ru ? 'Достигнут предел в 300 записей' : 'Limit of 300 entries reached'}</small> : null;
  const portrait = localPortrait(c);
  const activeAccent = (c.accent && /^#[0-9a-f]{6}$/i.test(c.accent) ? c.accent : '#fb505d').toLowerCase();
  const note = (parts: (string | undefined)[]) => <button onClick={() => toNotes('- ' + parts.filter(Boolean).join(' · '))}><NotebookPen size={14} />{more}</button>;
  return <div className="dossier" style={c.accent ? { '--player-accent': c.accent } as CSSProperties : undefined}>
    <section className="identity">
      {portrait ? <img className="portrait" src={portrait} alt={c.name} /> :
        <div className="portrait grid place-items-center bg-black/50 text-3xl font-bold">{(c.handle || c.name).slice(0, 2).toUpperCase()}</div>}
      <div className="min-w-0">
        <div className="serial">NIGHT CITY　//　RED</div>
        <h2 className="text-xl font-bold">{c.handle || c.name}</h2>
        <p>{c.name}</p>
        <p>{roleName(c.role, lang)} {c.roleRank} · REP {c.reputation ?? 0} · IP {c.ip ?? 0}</p>
      </div>
    </section>
    {undo}
    <details className="panel">
      <summary>{ru ? 'Портрет и цвет' : 'Portrait and color'}</summary>
      <label>{ru ? 'До 8 МБ, квадратная обрезка · цвет подбирается автоматически по фото' : 'Up to 8 MB, square crop · color auto-matched from image'} · JPEG / PNG / WebP
        <input type="file" accept="image/jpeg,image/png,image/webp" onChange={async e => {
          const file = e.target.files?.[0]; if (!file) return;
          e.target.value = '';
          const id = ++upload.current;
          setPortraitError(false);
          try {
            const { avatarUrl, accent } = await makePortrait(file);
            if (id === upload.current) update({ ...c, avatarUrl, accent });
          } catch { if (id === upload.current) setPortraitError(true); }
        }} />
      </label>
      {portraitError && <p role="alert">{ru ? 'Не удалось прочитать изображение. Проверьте формат и размер.' : 'Check file format and size.'}</p>}
      <div className="tools my-2">
        {PRESET_ACCENTS.map(color =>
          <button key={color} type="button" className="dossier-swatch" aria-label={(ru ? 'Цвет ' : 'Color ') + color} aria-pressed={activeAccent === color}
            onClick={() => update({ ...c, accent: color })}><span style={{ backgroundColor: color }} className="size-6 rounded-full" /></button>)}
        <label className="dossier-color-picker" title={ru ? 'Выбрать любой цвет вручную' : 'Pick a custom color'}>
          <input
            type="color"
            aria-label={ru ? 'Свой цвет' : 'Custom color'}
            value={activeAccent}
            onChange={e => {
              const next = e.target.value.toLowerCase();
              if (/^#[0-9a-f]{6}$/.test(next)) update({ ...c, accent: next });
            }}
          />
          <span>{ru ? 'Свой цвет' : 'Custom'}</span>
          <code>{activeAccent.toUpperCase()}</code>
        </label>
        {portrait && <button type="button" onClick={async () => {
          const id = ++upload.current;
          try {
            const accent = await averageColorFromDataUrl(portrait);
            if (id === upload.current) update({ ...c, accent });
          } catch { /* keep current accent */ }
        }}><Pipette size={14} />{ru ? 'По фото' : 'From photo'}</button>}
        {c.avatarUrl && <button type="button" onClick={() => { upload.current++; update({ ...c, avatarUrl: '' }); }}>{ru ? 'Убрать фото' : 'Remove photo'}</button>}
      </div>
    </details>
    <section className="panel">
      <div className="ui-heading">
        <h2>{ru ? 'Связи' : 'Contacts'} · {d.contacts.length}</h2>
        <button onClick={()=>setForm('contact')} aria-haspopup="dialog">{ru ? 'Добавить контакт' : 'Add contact'}</button>
      </div>
      {form==='contact' && <Modal label={contact.id ? edit : ru ? 'Добавить контакт' : 'Add contact'} onClose={closeForm}>
        <div className="ui-dialog">
          <h2>{contact.id ? edit : ru ? 'Добавить контакт' : 'Add contact'}</h2>
          <form onSubmit={e => {
            e.preventDefault(); if (!contact.name.trim()) return;
            const row = { ...contact, id: contact.id || crypto.randomUUID(), name: contact.name.trim() };
            save({ contacts: contact.id ? d.contacts.map(a => a.id === contact.id ? row : a) : [row, ...d.contacts] }, kinds[row.kind] + ' · ' + row.name);
            closeForm();
          }}>
            <select aria-label={ru ? 'Отношения' : 'Relationship'} value={contact.kind} onChange={e => setContact({ ...contact, kind: e.target.value as ContactKind })}>
              {Object.entries(kinds).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </select>
            <input maxLength={100} aria-label={ru ? 'Имя или организация' : 'Name or organization'} placeholder={ru ? 'Имя или организация' : 'Name or organization'} value={contact.name} onChange={e => setContact({ ...contact, name: e.target.value })} />
            <input maxLength={800} aria-label={details} placeholder={details} value={contact.details} onChange={e => setContact({ ...contact, details: e.target.value })} />
            <button className="primary" disabled={!contact.name.trim() || (!contact.id && d.contacts.length >= 300)}>{commit}</button>
            <button type="button" onClick={closeForm}>{cancel}</button>
          </form>
        </div>
      </Modal>}
      {full(d.contacts.length)}
      {d.contacts.map(row => <article key={row.id}>
        <b>{row.name}</b> · {kinds[row.kind]}<p>{row.details}</p>
        {note([kinds[row.kind], row.name, row.details])}
        <button aria-label={edit + ' ' + row.name} onClick={() => {setContact(row);setForm('contact');}}><Pencil size={14} /></button>
        <button aria-label={remove + ' ' + row.name} onClick={() => setPendingDelete({
          title: remove,
          message: ru ? `Удалить контакт «${row.name}» и отвязать его от заданий?` : `Remove "${row.name}" and unlink missions?`,
          onConfirm: () => {
            save({ contacts: d.contacts.filter(a => a.id !== row.id), missions: d.missions.map(m => m.contact === row.id ? { ...m, contact: undefined } : m) }, remove + ' · ' + row.name);
            if (contact.id === row.id) setContact(blankContact);
            if (task.contact === row.id) setTask({ ...task, contact: '' });
          }
        })}><Trash2 size={14} /></button>
      </article>)}
    </section>
    <section className="panel">
      <div className="ui-heading">
        <h2>{ru ? 'Задания' : 'Missions'} · {d.missions.filter(m => !m.done).length}</h2>
        <button onClick={()=>setForm('mission')} aria-haspopup="dialog">{ru ? 'Добавить задание' : 'Add mission'}</button>
      </div>
      {form==='mission' && <Modal label={task.id ? edit : ru ? 'Добавить задание' : 'Add mission'} onClose={closeForm}>
        <div className="ui-dialog">
          <h2>{task.id ? edit : ru ? 'Добавить задание' : 'Add mission'}</h2>
          <form onSubmit={e => {
            e.preventDefault(); if (!task.title.trim()) return;
            const row = { ...task, id: task.id || crypto.randomUUID(), title: task.title.trim(), contact: nameOf(task.contact) ? task.contact : undefined };
            save({ missions: task.id ? d.missions.map(m => m.id === task.id ? row : m) : [row, ...d.missions] }, (ru ? 'Задание · ' : 'Mission · ') + row.title);
            closeForm();
          }}>
            <input maxLength={150} aria-label={ru ? 'Название задания' : 'Mission title'} placeholder={ru ? 'Название задания' : 'Mission title'} value={task.title} onChange={e => setTask({ ...task, title: e.target.value })} />
            <select aria-label={ru ? 'Связанный контакт' : 'Related contact'} value={task.contact} onChange={e => setTask({ ...task, contact: e.target.value })}>
              <option value="">{ru ? 'Без контакта' : 'No contact'}</option>
              {d.contacts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
            <input maxLength={800} aria-label={details} placeholder={details} value={task.details} onChange={e => setTask({ ...task, details: e.target.value })} />
            <button className="primary" disabled={!task.title.trim() || (!task.id && d.missions.length >= 300)}>{commit}</button>
            <button type="button" onClick={closeForm}>{cancel}</button>
          </form>
        </div>
      </Modal>}
      {full(d.missions.length)}
      {[...d.missions].sort((a, b) => Number(a.done) - Number(b.done)).map(row => <article key={row.id}>
        <label><input type="checkbox" checked={row.done} onChange={() => {
          save({ missions: d.missions.map(m => m.id === row.id ? { ...m, done: !m.done } : m) }, (row.done ? '↺ ' : '✓ ') + row.title);
          if (task.id === row.id) setTask({ ...task, done: !row.done });
        }} /> <b className={row.done ? 'line-through' : ''}>{row.title}</b></label>
        <p>{[nameOf(row.contact), row.details].filter(Boolean).join(' · ')}</p>
        {note([row.done ? '[x]' : '[ ]', row.title, nameOf(row.contact), row.details])}
        <button aria-label={edit + ' ' + row.title} onClick={() => {setTask({ ...row, contact: row.contact ?? '' });setForm('mission');}}><Pencil size={14} /></button>
        <button aria-label={remove + ' ' + row.title} onClick={() => setPendingDelete({
          title: remove,
          message: remove + ' «' + row.title + '»?',
          onConfirm: () => {
            save({ missions: d.missions.filter(m => m.id !== row.id) }, remove + ' · ' + row.title);
            if (task.id === row.id) setTask(blankMission);
          }
        })}><Trash2 size={14} /></button>
      </article>)}
    </section>
    <section className="panel">
      <div className="ui-heading">
        <h2>{ru ? 'Хронология' : 'Timeline'}</h2>
        <button onClick={()=>setForm('event')} aria-haspopup="dialog">{ru ? 'Добавить событие' : 'Add event'}</button>
      </div>
      {form==='event' && <Modal label={ru ? 'Добавить событие' : 'Add event'} onClose={closeForm}>
        <div className="ui-dialog">
          <h2>{ru ? 'Добавить событие' : 'Add event'}</h2>
          <form onSubmit={e => {
            e.preventDefault(); if (!event.trim()) return;
            const row = { id: crypto.randomUUID(), date: date.trim() || new Date().toLocaleDateString(lang), text: event.trim() };
            save({ timeline: [row, ...d.timeline] }, row.date + ' · ' + row.text); closeForm();
          }}>
            <input maxLength={50} aria-label={ru ? 'Дата в мире игры' : 'In-game date'} placeholder={ru ? 'Дата в мире игры' : 'In-game date'} value={date} onChange={e => setDate(e.target.value)} />
            <input maxLength={800} aria-label={ru ? 'Что произошло' : 'Event'} placeholder={ru ? 'Что произошло' : 'Event'} value={event} onChange={e => setEvent(e.target.value)} />
            <button className="primary" disabled={!event.trim() || d.timeline.length >= 300}>{commit}</button>
            <button type="button" onClick={closeForm}>{cancel}</button>
          </form>
        </div>
      </Modal>}
      {full(d.timeline.length)}
      {d.timeline.map(row => <article key={row.id}><b>{row.date}</b><p>{row.text}</p>
        {note([row.date, row.text])}
        <button aria-label={remove + ' ' + row.date} onClick={() => setPendingDelete({
          title: remove,
          message: ru ? `Удалить событие «${row.date}»?` : `Delete event "${row.date}"?`,
          onConfirm: () => save({ timeline: d.timeline.filter(t => t.id !== row.id) }, remove + ' · ' + row.date)
        })}><Trash2 size={14} /></button>
      </article>)}
    </section>
    <section className="panel">
      <div className="ui-heading">
        <h2>{ru ? 'Развитие' : 'Progression'} · {c.ip ?? 0} {ru ? 'О.Р.' : 'IP'}</h2>
        <button onClick={()=>setForm('ip')} aria-haspopup="dialog">{ru ? 'Изменить О.Р.' : 'Adjust IP'}</button>
      </div>
      <small>{ru ? 'Начисления со знаком плюс, расходы со знаком минус. Последние 300 операций.' : 'Positive values earn IP, negative values spend it. Last 300 entries.'}</small>
      {form==='ip' && <Modal label={ru ? 'Изменить О.Р.' : 'Adjust IP'} onClose={closeForm}>
        <div className="ui-dialog">
          <h2>{ru ? 'Изменить О.Р.' : 'Adjust IP'}</h2>
          <form onSubmit={e => {
            e.preventDefault();
            if (!reason.trim() || !Number.isSafeInteger(ip) || ip < 0 || !Number(amount)) return;
            const entry = { at: Date.now(), delta: Number(amount), reason: reason.trim() };
            update({ ...c, ip, dossier: { ...d, progress: [entry, ...d.progress].slice(0, 300) } }, entry.reason);
            closeForm();
          }}>
            <input type="number" step={1} aria-label="+ / − IP" placeholder="+ / − IP" value={amount} onChange={e => setAmount(e.target.value)} />
            <input maxLength={200} aria-label={ru ? 'За что' : 'Reason'} placeholder={ru ? 'За что' : 'Reason'} value={reason} onChange={e => setReason(e.target.value)} />
            {ip < 0 && <p role="alert">{ru ? 'Недостаточно О.Р.' : 'Insufficient IP'}</p>}
            <button className="primary" disabled={!reason.trim() || !Number(amount) || ip < 0 || !Number.isSafeInteger(ip)}>{ru ? 'Записать' : 'Record'} · {ip} {ru ? 'О.Р.' : 'IP'}</button>
            <button type="button" onClick={closeForm}>{cancel}</button>
          </form>
        </div>
      </Modal>}
      {d.progress.map((p, i) => <p key={i}>{new Date(p.at).toLocaleDateString(lang)} · <b>{p.delta > 0 ? '+' : ''}{p.delta} IP</b> · {p.reason}</p>)}
    </section>
    {pendingDelete && (
      <ConfirmModal
        title={pendingDelete.title}
        message={pendingDelete.message}
        confirmLabel={remove}
        cancelLabel={cancel}
        danger
        onClose={() => setPendingDelete(null)}
        onConfirm={pendingDelete.onConfirm}
      />
    )}
  </div>;
}
