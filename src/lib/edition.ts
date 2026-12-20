/** Ausgabe der App: dieselbe Codebasis wird als „Tilia“ (alles) oder als eigenständiger „Dienstplan“ gebaut.
 *  Gesteuert über VITE_APP=dienstplan (lokal: npm run dev:dienstplan, in Vercel als Umgebungsvariable).
 *  Tilia hieß bis Dez. 2026 „Tischplan“: interne Kennungen (Edition 'tischplan', Speicher-Schlüssel tischplan.*,
 *  Sicherungsformat) bleiben bewusst beim alten Namen, sonst gingen gespeicherte Daten verloren. */
export type Edition = 'tischplan' | 'dienstplan';
export const EDITION: Edition = import.meta.env.VITE_APP === 'dienstplan' ? 'dienstplan' : 'tischplan';
export const APP_NAME = EDITION === 'dienstplan' ? 'Dienstplan' : 'Tilia';

/** Marke je Ausgabe: Tilia (früher „Tischplan“) hat ein eigenes Logo (Dateien `tilia-*` in public/), der Dienstplan läuft unter dem JoKe-Logo.
 *  `index.html` trägt die Tilia-Symbole; `main.tsx` tauscht sie für den Dienstplan aus. */
export const BRAND = EDITION === 'dienstplan'
  ? { icon: '/joke-icon.svg', iconNeg: '/joke-icon-weiss.svg', logo: '/joke-logo-horizontal.svg', logoNeg: '/joke-logo-horizontal-negativ.svg', touch: '/apple-touch-icon.png', alt: 'JoKe Smart Solutions', own: false }
  : { icon: '/tilia-icon.svg', iconNeg: '/tilia-icon-weiss.svg', logo: '/tilia-logo-horizontal.svg', logoNeg: '/tilia-logo-horizontal-negativ.svg', touch: '/tilia-apple-touch-icon.png', alt: 'Tilia', own: true };
