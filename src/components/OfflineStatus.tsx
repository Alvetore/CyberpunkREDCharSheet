import { useEffect, useState } from 'react';

export function OfflineStatus({ ru, saved, enabled }: { ru: boolean; saved: boolean; enabled: boolean }) {
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);
  const [failed, setFailed] = useState(false);
  const [offline, setOffline] = useState(!navigator.onLine);
  const [changed, setChanged] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    const connectivity = () => setOffline(!navigator.onLine);
    window.addEventListener('online', connectivity);
    window.addEventListener('offline', connectivity);
    let cancel = false;
    const sw = navigator.serviceWorker;
    let hadController = !!sw?.controller;
    const controllerChanged = () => {
      if (hadController) setChanged(true);
      hadController = true;
    };
    sw?.addEventListener('controllerchange', controllerChanged);
    if (!sw) setFailed(true);
    else sw.register('./sw.js', { updateViaCache: 'none' }).then(reg => {
      if (cancel) return;
      if (reg.waiting) setWaiting(reg.waiting);
      const watch = () => {
        const worker = reg.installing;
        worker?.addEventListener('statechange', () => {
          if (cancel) return;
          if (worker.state === 'installed' && sw.controller) setWaiting(worker);
          if (worker.state === 'redundant' && !reg.active) setFailed(true);
        });
      };
      watch();
      reg.addEventListener('updatefound', watch);
    }).catch(() => { if (!cancel) setFailed(true); });
    return () => {
      cancel = true;
      window.removeEventListener('online', connectivity);
      window.removeEventListener('offline', connectivity);
      sw?.removeEventListener('controllerchange', controllerChanged);
    };
  }, [enabled]);
  if (!enabled || (!offline && !waiting && !failed && !changed)) return null;
  return <div role="status" className="bg-zinc-900 text-center text-sm p-2 no-print">
    {offline && (ru ? 'Нет подключения. ' : 'Offline. ')}
    {failed && (ru ? 'Не удалось включить автономный запуск.' : 'Offline launch unavailable.')}
    {(waiting || changed) && <>
      {ru ? 'Доступна новая версия. ' : 'Update available. '}
      <button className="underline disabled:opacity-50" disabled={!saved} onClick={() => {
        if (!saved) return;
        if (changed) window.location.reload();
        else waiting?.postMessage('apply-update');
      }}>{changed ? (ru ? 'Перезагрузить' : 'Reload') : (ru ? 'Применить' : 'Apply')}</button>
      {!saved && (ru ? ' Сначала сохраните изменения и закройте диалоги.' : ' Save edits and close dialogs first.')}
    </>}
  </div>;
}
