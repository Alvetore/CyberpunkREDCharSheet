import { X } from 'lucide-react';
import { useState } from 'react';
import type { Character } from '../types/character';
import { Modal } from './Modal';

type Props = {
  data: Character | Character[];
  current: Character[];
  ru: boolean;
  canReplace: boolean;
  onClose: () => void;
  onImport: (rows: Character[], replace: boolean) => void;
};

export function ImportDialog({ data, current, ru, canReplace, onClose, onImport }: Props) {
  const [confirming, setConfirming] = useState(false);
  const rows = Array.isArray(data) ? data : [data];
  const existing = new Set(current.map(c => c.name.trim().toLowerCase()));
  const matches = rows.filter(c => existing.has(c.name.trim().toLowerCase()));
  const title = confirming ? (ru ? 'Заменить всю коллекцию?' : 'Replace the entire collection?')
    : (ru ? 'Импорт персонажей' : 'Import characters');
  return <Modal label={title} onClose={onClose}>
    <section className="ui-dialog">
      <div className="ui-heading"><h2>{title}</h2>
        <button className="ui-btn icon-btn" aria-label={ru ? 'Закрыть' : 'Close'} onClick={onClose}><X size={18}/></button>
      </div>
      <p>{ru ? 'Сейчас в коллекции' : 'Current collection'} · {current.length}　{ru ? 'В файле' : 'In file'} · {rows.length}</p>
      <ul className="import-list">{rows.map(c => <li key={c.id}>{c.name} · {c.handle}</li>)}</ul>
      {confirming
        ? <p role="alert">{ru ? 'Все текущие персонажи будут заменены данными из файла. Перед заменой сохраните копию коллекции.' :
          'All current characters will be replaced with the file contents. Export a backup before replacing.'}</p>
        : <>
          {!!matches.length && <p>{ru ? 'Совпадения по имени' : 'Matching names'} · {matches.map(c => c.name).join(', ')}</p>}
          <p>{ru ? 'При добавлении все текущие персонажи сохранятся.' : 'Adding copies keeps all current characters.'}</p>
        </>}
      <div className="ui-actions">
        <button onClick={onClose}>{ru ? 'Отмена' : 'Cancel'}</button>
        {!confirming && <button className="primary" onClick={() => onImport(rows, false)}>{ru ? 'Добавить копии' : 'Add copies'}</button>}
        {Array.isArray(data) && <button className="danger" disabled={!canReplace}
          onClick={() => confirming ? onImport(rows, true) : setConfirming(true)}>
          {confirming ? (ru ? 'Подтвердить замену' : 'Confirm replacement') : (ru ? 'Заменить коллекцию' : 'Replace collection')}
        </button>}
      </div>
    </section>
  </Modal>;
}
