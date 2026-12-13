import { useEffect, useRef, useState } from 'react';
import type { Character } from './types/character';
import {
  CHARACTERS_STORAGE_KEY, clearStorageRecovery, decodeStoredCharacters,
  hasStorageRecovery, readCharacterSnapshot, writeCharacterSnapshot,
} from './utils/storage';

type SaveStatus = 'saved' | 'failed' | 'conflict';
type Update = Character[] | ((current: Character[]) => Character[]);

function startSession() {
  return {
    ...readCharacterSnapshot(), dirty: false, waiting: false, resolvingRecovery: false,
    callbacks: [] as (() => void)[]
  };
}

export function useCharacterCollection() {
  // Keep the latest edit available to the lock callback even before React renders.
  const ref = useRef<ReturnType<typeof startSession> | null>(null);
  if (!ref.current) ref.current = startSession();
  const session = ref.current;
  const [characters, showCharacters] = useState(session.characters);
  const [status, setStatus] = useState<SaveStatus>('saved');
  const [saving, setSaving] = useState(false);
  const [recovery, setRecovery] = useState(hasStorageRecovery);
  const [documentVersion, setDocumentVersion] = useState(0);

  function save() {
    session.dirty = true;
    setSaving(true);
    if (session.waiting) return;
    const write = () => {
      session.waiting = false;
      const result = writeCharacterSnapshot(session.characters, session.raw);
      setSaving(false);
      const callbacks = session.callbacks.splice(0);
      setStatus(result.status);
      if (result.status === 'saved') {
        session.raw = result.raw;
        session.dirty = false;
        if (session.resolvingRecovery) clearStorageRecovery();
        callbacks.forEach(callback => callback());
      }
      session.resolvingRecovery = false;
      setRecovery(hasStorageRecovery());
    };
    // Serialize the entire read/compare/backup/write sequence across tabs.
    // On older browsers the version check still rejects stale snapshots.
    if (!globalThis.navigator?.locks) return write();
    session.waiting = true;
    void navigator.locks.request(CHARACTERS_STORAGE_KEY, write).catch(() => {
      session.callbacks = [];
      setSaving(false);
      session.waiting = false;
      session.resolvingRecovery = false;
      setStatus('failed');
    });
  }

  function setCharacters(update: Update, onSaved?: () => void) {
    if (onSaved) session.callbacks.push(onSaved);
    session.characters = typeof update === 'function' ? update(session.characters) : update;
    showCharacters(session.characters);
    save();
  }

  function replaceCollection(next: Character[], resolveRecovery = false, onSaved?: () => void) {
    session.callbacks = [];
    session.resolvingRecovery = resolveRecovery;
    setDocumentVersion(version => version + 1);
    setCharacters(next, onSaved);
  }

  useEffect(() => {
    const refresh = () => {
      setRecovery(hasStorageRecovery());
      try {
        const raw = localStorage.getItem(CHARACTERS_STORAGE_KEY);
        if (raw === session.raw) return;
        if (session.dirty || raw === null) {
          setStatus('conflict');
          return;
        }
        session.characters = decodeStoredCharacters(raw);
        session.raw = raw;
        setDocumentVersion(version => version + 1);
        showCharacters(session.characters);
        setStatus('saved');
      } catch {
        setStatus('failed');
      }
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === CHARACTERS_STORAGE_KEY) refresh();
      else setRecovery(hasStorageRecovery());
    };
    const warnIfUnsaved = (event: BeforeUnloadEvent) => {
      if (!session.dirty) return;
      event.preventDefault();
      event.returnValue = true;
    };
    window.addEventListener('storage', onStorage);
    window.addEventListener('pageshow', refresh);
    window.addEventListener('beforeunload', warnIfUnsaved);
    if (JSON.stringify(session.characters) !== session.raw) save();
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('pageshow', refresh);
      window.removeEventListener('beforeunload', warnIfUnsaved);
    };
  }, [session]);

  return { characters, setCharacters, replaceCollection, status, saving, recovery, documentVersion };
}
