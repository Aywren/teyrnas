import EventEmitter from 'eventemitter3';

export const gameEvents = new EventEmitter();

const memoryStore = new Map<string, unknown>();

export async function storageGet<T>(key: string, defaultValue: T): Promise<T> {
  try {
    const pf = window.pillowfort?.storage;
    if (pf) {
      const sentinel = Symbol('timeout');
      const val = await Promise.race([
        pf.get<T>(key, defaultValue),
        new Promise<typeof sentinel>((resolve) => setTimeout(() => resolve(sentinel), 2500)),
      ]);
      if (val !== sentinel && val !== null && val !== undefined) {
        const parsed = typeof val === 'string' && typeof defaultValue !== 'string'
          ? ((): T => {
              try {
                return JSON.parse(val) as T;
              } catch {
                return val as T;
              }
            })()
          : (val as T);
        memoryStore.set(key, parsed);
        return parsed;
      }
    }
  } catch {
    // Fall back safely
  }
  try {
    const raw = window.localStorage.getItem(`teyrnas_${key}`);
    if (raw !== null) {
      const parsed = JSON.parse(raw) as T;
      memoryStore.set(key, parsed);
      return parsed;
    }
  } catch {
    // Fall through to memoryStore
  }
  if (memoryStore.has(key)) return memoryStore.get(key) as T;
  return defaultValue;
}

export interface StorageWriteResult {
  ok: boolean;
  backend: 'pillowfort' | 'localStorage' | 'memory';
  error?: string;
}

export async function storageSet<T>(key: string, value: T): Promise<StorageWriteResult> {
  memoryStore.set(key, value);
  let pfError: string | undefined;
  const pf = window.pillowfort?.storage;
  if (pf) {
    try {
      await pf.set(key, value);
      return { ok: true, backend: 'pillowfort' };
    } catch (err) {
      pfError = err instanceof Error ? err.message : String(err);
      console.warn(`[Storage] pillowfort.storage.set failed for "${key}":`, pfError);
    }
  }
  try {
    window.localStorage.setItem(`teyrnas_${key}`, JSON.stringify(value));
    return { ok: true, backend: 'localStorage' };
  } catch (err) {
    const lsError = err instanceof Error ? err.message : String(err);
    return { ok: false, backend: 'memory', error: pfError ?? lsError };
  }
}

export async function storageDelete(key: string): Promise<void> {
  memoryStore.delete(key);
  try {
    const pf = window.pillowfort?.storage;
    if (pf) {
      await pf.delete(key);
      return;
    }
  } catch {
    // Ignore
  }
  try {
    window.localStorage.removeItem(`teyrnas_${key}`);
  } catch {
    // Ignore
  }
}

export function registerAutoSave(getter: () => Record<string, unknown>): () => void {
  try {
    const pf = window.pillowfort?.storage;
    if (pf?.onAutoSave) {
      return pf.onAutoSave(getter, { intervalMs: 10000 });
    }
  } catch {
    // Ignore
  }
  return () => {};
}

let globalShiftHeld = false;
if (typeof window !== 'undefined') {
  window.addEventListener(
    'keydown',
    (e: KeyboardEvent) => {
      if (e.key === 'Shift' || e.shiftKey) {
        globalShiftHeld = true;
      }
    },
    true
  );
  window.addEventListener(
    'keyup',
    (e: KeyboardEvent) => {
      if (e.key === 'Shift' || !e.shiftKey) {
        globalShiftHeld = e.shiftKey;
      }
    },
    true
  );
  window.addEventListener('blur', () => {
    globalShiftHeld = false;
  });
}

export function isGlobalShiftHeld(): boolean {
  return globalShiftHeld;
}
