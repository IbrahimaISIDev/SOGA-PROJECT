/**
 * Utilitaires partagés par les formulaires publics (client) et leurs routes
 * /api/* (serveur). Aucun import serveur ici : ce fichier part dans le bundle.
 */

/**
 * Nom du champ piège (honeypot). Volontairement sans rapport avec un vrai
 * champ (ni « website » ni « url ») pour que l'autoremplissage des
 * navigateurs ne le remplisse jamais chez un humain.
 */
export const HONEYPOT_FIELD = "soga_hp_7f3a";

/** Lit le champ piège dans le formulaire qui vient d'être soumis. */
export function honeypotValue(e: React.FormEvent): string {
  const form = e.currentTarget as HTMLFormElement;
  const value = new FormData(form).get(HONEYPOT_FIELD);
  return typeof value === "string" ? value : "";
}

/**
 * Message à afficher quand une route répond en erreur : celui du serveur
 * pour les refus explicites (400 champs invalides, 429 trop de tentatives),
 * sinon le message générique fourni.
 */
export async function submitErrorMessage(res: Response, fallback: string): Promise<string> {
  if (res.status === 400 || res.status === 429) {
    try {
      const json = (await res.json()) as { error?: unknown };
      if (typeof json?.error === "string" && json.error) return json.error;
    } catch {
      // corps illisible : message générique
    }
  }
  return fallback;
}
