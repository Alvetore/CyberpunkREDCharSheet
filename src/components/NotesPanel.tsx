import { lazy, Suspense, type ComponentProps } from 'react';

// Keep the editor out of the initial render. Vite also includes this chunk
// in the service worker's shell, so opening notes offline still works.
const Editor = lazy(() => import('./NotesSection').then(module => ({ default: module.NotesSection })));

export function NotesPanel(props: ComponentProps<typeof Editor>) {
  return <Suspense fallback={<p role="status">{props.lang === 'ru' ? 'Загрузка заметок…' : 'Loading notes…'}</p>}>
    <Editor {...props} />
  </Suspense>;
}
