type Fields = Record<string, unknown> | null | undefined;

/** Élément tel que renvoyé par l'API d'administration. */
export interface AdminItem {
  id: string;
  published?: boolean;
  [key: string]: unknown;
}

/** Données envoyées par un formulaire d'administration. */
export type AdminPayload = Record<string, unknown>;

export interface AdminFormProps {
  initialData?: AdminItem | null;
  onSubmit: (data: AdminPayload) => void;
  onCancel: () => void;
  error?: string | null;
  isLoading?: boolean;
}

/** Chaîne non vide d'un champ (les nombres sont convertis), sinon la valeur par défaut. */
export function text(item: Fields, key: string, fallback = ''): string {
  const value = item?.[key];
  if (typeof value === 'string' && value !== '') return value;
  if (typeof value === 'number') return String(value);
  return fallback;
}

/** Booléen d'un champ, sinon la valeur par défaut. */
export function flag(item: Fields, key: string, fallback: boolean): boolean {
  const value = item?.[key];
  return typeof value === 'boolean' ? value : fallback;
}

/** Tableau de chaînes d'un champ, une valeur par ligne. */
export function lines(item: Fields, key: string): string {
  const value = item?.[key];
  return Array.isArray(value) ? value.map(String).join('\n') : '';
}

/** Objet imbriqué d'un champ, sinon undefined. */
export function record(value: unknown): Record<string, unknown> | undefined {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

/** Message d'erreur renvoyé par l'API (champ `error` de la réponse), s'il y en a un. */
export function apiErrorMessage(err: unknown): string | undefined {
  const data = record(record(record(err)?.response)?.data);
  return typeof data?.error === 'string' && data.error ? data.error : undefined;
}

/** Message d'erreur lisible : celui de l'API, sinon celui de l'erreur, sinon la valeur par défaut. */
export function errorMessage(err: unknown, fallback: string): string {
  const message = err instanceof Error ? err.message : undefined;
  return apiErrorMessage(err) || message || fallback;
}
