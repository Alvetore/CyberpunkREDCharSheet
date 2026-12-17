import { Component, lazy, Suspense, useState, type ComponentProps, type ReactNode } from 'react';
import type { NotesSection as NotesSectionComponent } from './NotesSection';

type NotesProps = ComponentProps<typeof NotesSectionComponent>;

// Keep the editor out of the initial render. Vite also includes this chunk
// in the service worker's shell, so opening notes offline still works.
const loadEditor = () => lazy(() => import('./NotesSection').then(module => ({ default: module.NotesSection })));
let Editor = loadEditor();

class NotesBoundary extends Component<
  { fallback: (retry: () => void) => ReactNode; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: Error) {
    console.error('Notes editor failed to load or render:', error);
  }
  private retry = () => {
    Editor = loadEditor();
    this.setState({ failed: false });
  };
  render() {
    return this.state.failed ? this.props.fallback(this.retry) : this.props.children;
  }
}

export function NotesPanel(props: NotesProps) {
  const [attempt, setAttempt] = useState(0);
  const ru = props.lang === 'ru';
  const heading = ru ? 'Личные записи' : 'Personal notes';

  return (
    <NotesBoundary
      key={attempt}
      fallback={(retry) => (
        <div className="personal-notes">
          <div className="ui-section space-y-3">
            <div className="ui-heading">
              <h2>{heading}</h2>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  className="ui-btn"
                  onClick={() => {
                    retry();
                    setAttempt(n => n + 1);
                  }}
                >
                  {ru ? 'Повторить загрузку' : 'Retry editor'}
                </button>
                <button
                  type="button"
                  className="ui-btn"
                  onClick={() => globalThis.window?.location?.reload?.()}
                >
                  {ru ? 'Обновить страницу' : 'Reload page'}
                </button>
              </div>
            </div>
            <p role="alert" className="ui-alert warning">
              {ru
                ? 'Не удалось загрузить расширенный редактор (нет связи с сервером или обновилась версия). Вы можете редактировать заметки здесь — все изменения сохраняются.'
                : 'Could not load the rich editor (offline or app updated). You can still edit notes here — changes are saved automatically.'}
            </p>
            <textarea
              aria-label={heading}
              value={props.character.notes || ''}
              onChange={(e) => props.onUpdateNotes(props.character.id, e.target.value)}
              rows={16}
              className="w-full bg-[var(--ui-canvas)] border border-[var(--ui-line)] focus:border-[var(--ui-accent)] rounded-lg p-3 sm:p-4 text-sm font-mono text-[var(--ui-text)] focus:outline-none resize-y leading-relaxed min-h-[340px]"
            />
          </div>
        </div>
      )}
    >
      <Suspense fallback={<p role="status" className="ui-panel p-4 text-sm text-[var(--ui-muted)]">{ru ? 'Загрузка заметок…' : 'Loading notes…'}</p>}>
        <Editor {...props} />
      </Suspense>
    </NotesBoundary>
  );
}
