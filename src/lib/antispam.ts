import { HONEYPOT_FIELD } from "@/lib/forms";

/**
 * Protections anti-spam des routes de formulaires publics.
 *
 * Limite de débit en mémoire : chaque instance serverless tient son propre
 * compteur, donc la limite est approximative (un robot réparti sur plusieurs
 * instances passe un peu plus). Elle suffit contre un script qui martèle un
 * formulaire depuis une même IP ; pour une garantie stricte il faudrait un
 * stockage partagé (Upstash Redis, Vercel KV) ou un captcha.
 */

type Bucket = { count: number; resetAt: number };
const buckets = new Map<string, Bucket>();
const MAX_BUCKETS = 10_000;

/** IP du client. Sur Vercel, x-real-ip / x-forwarded-for sont posés par la plateforme. */
export function clientIp(request: Request): string {
  const real = request.headers.get("x-real-ip")?.trim();
  if (real) return real;
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || "unknown";
}

function prune(now: number) {
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
  // Garde-fou mémoire si une attaque remplit la table d'IP encore actives.
  if (buckets.size > MAX_BUCKETS) buckets.clear();
}

/** Compte une tentative ; renvoie le délai d'attente en secondes si la limite est dépassée. */
export function hitRateLimit(key: string, limit: number, windowMs: number): number | null {
  const now = Date.now();
  if (buckets.size > MAX_BUCKETS / 2) prune(now);

  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return null;
  }
  bucket.count += 1;
  if (bucket.count > limit) return Math.ceil((bucket.resetAt - now) / 1000);
  return null;
}

export type FormGuardOptions = {
  /** Identifiant de la route, pour séparer les compteurs. */
  route: string;
  /** Envois autorisés par IP sur la fenêtre. */
  limit: number;
  windowMs: number;
};

/**
 * À appeler en tête de chaque route de formulaire. Renvoie une Response à
 * retourner telle quelle si la requête doit s'arrêter là, sinon null.
 * - Champ piège rempli : fausse réussite (200), rien n'est envoyé, et le
 *   robot n'apprend pas qu'il a été repéré.
 * - Trop d'envois depuis la même IP : 429 avec Retry-After.
 */
export function guardForm(
  request: Request,
  honeypot: unknown,
  { route, limit, windowMs }: FormGuardOptions,
): Response | null {
  if (typeof honeypot === "string" && honeypot.trim() !== "") {
    console.warn(`[antispam] ${route} : champ piège rempli, envoi ignoré`);
    return Response.json({ ok: true });
  }

  const retryAfter = hitRateLimit(`${route}:${clientIp(request)}`, limit, windowMs);
  if (retryAfter !== null) {
    console.warn(`[antispam] ${route} : limite atteinte pour ${clientIp(request)}`);
    const minutes = Math.max(1, Math.ceil(retryAfter / 60));
    return Response.json(
      {
        ok: false,
        error: `Trop d'envois depuis votre connexion. Réessayez dans ${minutes} minute${minutes > 1 ? "s" : ""}.`,
      },
      { status: 429, headers: { "Retry-After": String(retryAfter) } },
    );
  }

  return null;
}

/** Lit le champ piège d'un corps JSON. */
export function jsonHoneypot(body: unknown): unknown {
  return (body as Record<string, unknown> | null)?.[HONEYPOT_FIELD];
}

/** Longueurs maximales communes des champs texte. */
export const MAX_LEN = {
  name: 120,
  email: 254,
  short: 200,
  message: 5000,
} as const;

/** Vrai si une valeur texte dépasse sa longueur maximale. */
export function tooLong(value: unknown, max: number): boolean {
  return typeof value === "string" && value.length > max;
}

const MINUTE = 60_000;
/** Limites par route : un humain n'envoie jamais plus de quelques messages. */
export const FORM_LIMITS = {
  contact: { route: "contact", limit: 5, windowMs: 10 * MINUTE },
  partenaire: { route: "devenir-partenaire", limit: 5, windowMs: 10 * MINUTE },
  newsletter: { route: "newsletter", limit: 5, windowMs: 10 * MINUTE },
  alumni: { route: "alumni-notify", limit: 5, windowMs: 10 * MINUTE },
  evenement: { route: "evenement-inscription", limit: 10, windowMs: 10 * MINUTE },
  candidature: { route: "candidature", limit: 5, windowMs: 60 * MINUTE },
} satisfies Record<string, FormGuardOptions>;
