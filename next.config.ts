import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";
// Déploiements de prévisualisation Vercel : ils injectent la barre d'outils
// Vercel (commentaires de relecture), servie depuis vercel.live.
const isVercelPreview = process.env.VERCEL_ENV === "preview";

/** Origine de l'API backend, appelée par l'admin depuis le navigateur. */
function apiOrigin(): string | null {
  const url = process.env.NEXT_PUBLIC_API_URL || (isDev ? "http://localhost:3001/api" : "");
  try {
    return url ? new URL(url).origin : null;
  } catch {
    return null;
  }
}

const vercelLive = isVercelPreview
  ? {
      script: ["https://vercel.live"],
      connect: ["https://vercel.live", "wss://ws-us3.pusher.com"],
      img: ["https://vercel.live", "https://vercel.com"],
      style: ["https://vercel.live"],
      font: ["https://vercel.live", "https://assets.vercel.com"],
      frame: ["https://vercel.live"],
    }
  : { script: [], connect: [], img: [], style: [], font: [], frame: [] };

/**
 * Content Security Policy sans nonce : le site est presque entièrement
 * statique (SSG/ISR), et une CSP à nonce imposerait le rendu dynamique de
 * toutes les pages (voir node_modules/next/dist/docs/app/guides/
 * content-security-policy.md). 'unsafe-inline' reste donc nécessaire pour
 * les scripts inline de Next.js et pour les attributs style="" rendus côté
 * serveur ; la politique bloque malgré tout les scripts externes, eval,
 * les plugins, l'intégration en iframe, le détournement de <base> et
 * l'envoi de formulaires vers un autre domaine.
 */
const csp = [
  `default-src 'self'`,
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""} ${vercelLive.script.join(" ")}`,
  `style-src 'self' 'unsafe-inline' ${vercelLive.style.join(" ")}`,
  `img-src 'self' data: blob: ${vercelLive.img.join(" ")}`,
  `font-src 'self' ${vercelLive.font.join(" ")}`,
  `connect-src 'self' ${[apiOrigin(), ...vercelLive.connect].filter(Boolean).join(" ")}`,
  `frame-src 'self' ${vercelLive.frame.join(" ")}`,
  `object-src 'none'`,
  `base-uri 'self'`,
  `form-action 'self'`,
  `frame-ancestors 'none'`,
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
]
  .map((directive) => directive.replace(/\s+/g, " ").trim())
  .join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  // 2 ans, sans includeSubDomains ni preload : ces options imposeraient
  // HTTPS à tous les sous-domaines du domaine, y compris ceux qui ne sont
  // pas gérés ici, et preload est quasiment irréversible.
  { key: "Strict-Transport-Security", value: "max-age=63072000" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Doublon de frame-ancestors 'none' pour les navigateurs anciens.
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()",
  },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
];

const nextConfig: NextConfig = {
  // Ne pas annoncer la techno et sa version (en-tête X-Powered-By: Next.js).
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
