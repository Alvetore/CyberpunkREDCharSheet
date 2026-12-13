import React, { useState } from 'react';
import { Language } from '../locales/i18n';

export interface CatalogCard {
  id: string;
  name: string;
  description: string;
  searchText?: string;
  summary: React.ReactNode;
}

interface Props {
  lang: Language;
  groups: { id: string; label: string; items: CatalogCard[] }[];
  selectedId?: string;
  onSelect: (id: string) => void;
}

/** Shared navigation, search and card selection for gear and cyberware. */
export const CatalogBrowser: React.FC<Props> = ({ lang, groups, selectedId, onSelect }) => {
  const [activeSection, setActiveSection] = useState('all');
  const [query, setQuery] = useState('');
  const normalizedQuery = query.trim().toLocaleLowerCase(lang);
  const filtered = groups.map(group => ({ ...group, total: group.items.length, items: group.items.filter(item =>
    `${item.name} ${item.description} ${item.searchText ?? ''} ${group.label}`.toLocaleLowerCase(lang).includes(normalizedQuery)) }));
  const visibleGroups = filtered.filter(group => (activeSection === 'all' || group.id === activeSection) && group.items.length);
  const resultCount = visibleGroups.reduce((total, group) => total + group.items.length, 0);
  const all = { id: 'all', label: lang === 'ru' ? 'Все разделы' : 'All sections', total: groups.reduce((total, group) => total + group.items.length, 0), items: filtered.flatMap(group => group.items) };

  return <div className="space-y-3">
    <label className="ui-field">
      <span>{lang === 'ru' ? 'Поиск по каталогу' : 'Search catalog'}</span>
      <input
        type="search"
        value={query}
        onChange={event => setQuery(event.target.value)}
        placeholder={lang === 'ru' ? 'Название, описание или раздел...' : 'Name, description or section...'}
      />
    </label>
    <div className="grid sm:grid-cols-[200px_minmax(0,1fr)] gap-3">
      <nav aria-label={lang === 'ru' ? 'Разделы каталога' : 'Catalog sections'} className="flex sm:flex-col gap-1.5 overflow-x-auto sm:overflow-y-auto sm:max-h-[34dvh] pb-1">
        {[all, ...filtered].filter(group => group.total > 0).map(group => {
          const active = activeSection === group.id;
          return (
            <button
              key={group.id}
              type="button"
              aria-pressed={active}
              onClick={() => setActiveSection(group.id)}
              className="shrink-0 text-left rounded-lg px-2.5 py-2 text-xs flex items-center justify-between gap-2 border transition"
              style={active
                ? { background: 'var(--ui-tint-info)', color: 'var(--ui-info)', borderColor: 'var(--ui-border-info)', fontWeight: 600 }
                : { background: 'var(--ui-canvas)', color: 'var(--ui-text)', borderColor: 'var(--ui-line)' }}
            >
              <span>{group.label}</span>
              <span className="text-[11px] font-mono opacity-75">{normalizedQuery ? group.items.length : group.total}</span>
            </button>
          );
        })}
      </nav>
      <div key={`${activeSection}:${normalizedQuery}`} role="region" aria-label={lang === 'ru' ? 'Предметы каталога' : 'Catalog items'} tabIndex={0} className="min-w-0 max-h-[34dvh] overflow-y-auto space-y-4 pr-1">
        <p role="status" className="text-xs text-[var(--ui-muted)]">{lang === 'ru' ? 'Найдено' : 'Found'}: {resultCount}</p>
        {visibleGroups.map(group => <section key={group.id} aria-label={group.label}>
          <h4 className="text-xs font-semibold text-[var(--ui-info)] mb-2">{group.label} · {group.items.length}</h4>
          <div className="grid md:grid-cols-2 gap-2">
            {group.items.map(item => {
              const selected = selectedId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={selected}
                  aria-label={`${lang === 'ru' ? 'Выбрать' : 'Select'}: ${item.name}`}
                  onClick={() => onSelect(item.id)}
                  className="text-left rounded-lg border p-3 min-w-0 transition"
                  style={selected
                    ? { background: 'var(--ui-tint-info)', borderColor: 'var(--ui-border-info)' }
                    : { background: 'var(--ui-canvas)', borderColor: 'var(--ui-line)' }}
                >
                  <span className="block text-sm font-semibold text-[var(--ui-text)]">{item.name}</span>
                  {item.summary}
                  <span className="mt-1 text-xs text-[var(--ui-muted)] line-clamp-2">{item.description}</span>
                </button>
              );
            })}
          </div>
        </section>)}
        {!resultCount && <p className="text-sm text-[var(--ui-muted)] py-5">{lang === 'ru' ? 'Ничего не найдено. Измените запрос или выберите другой раздел.' : 'No matches. Change the query or choose another section.'}</p>}
      </div>
    </div>
  </div>;
};
