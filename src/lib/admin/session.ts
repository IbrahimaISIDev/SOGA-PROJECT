'use client';

import { useSyncExternalStore } from 'react';

/** Valeur renvoyée côté serveur et pendant l'hydratation, avant lecture du localStorage. */
export const SESSION_PENDING = undefined;

function subscribe(onChange: () => void) {
  window.addEventListener('storage', onChange);
  return () => window.removeEventListener('storage', onChange);
}

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** Lit une entrée du localStorage de session admin ; `undefined` tant qu'elle n'est pas lisible (rendu serveur). */
function useStoredItem(key: string): string | null | undefined {
  return useSyncExternalStore(
    subscribe,
    () => read(key),
    () => SESSION_PENDING,
  );
}

export function useAdminToken() {
  return useStoredItem('token');
}

export function useAdminEmail(): string {
  const raw = useStoredItem('user');
  if (!raw) return '';
  try {
    const user: unknown = JSON.parse(raw);
    const email = typeof user === 'object' && user !== null ? (user as { email?: unknown }).email : undefined;
    return typeof email === 'string' ? email : '';
  } catch {
    return '';
  }
}
