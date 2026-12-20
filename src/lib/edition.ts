/** Ausgabe der App: dieselbe Codebasis wird als „Tilia“ (alles) oder als eigenständiger „Dienstplan“ gebaut.
 *  Gesteuert über VITE_APP=dienstplan (lokal: npm run dev:dienstplan, in Vercel als Umgebungsvariable).
 *  Tilia hieß bis Dez. 2026 „Tischplan“: interne Kennungen (Edition 'tischplan', Speicher-Schlüssel tischplan.*,
 *  Sicherungsformat) bleiben bewusst beim alten Namen, sonst gingen gespeicherte Daten verloren. */
export type Edition = 'tischplan' | 'dienstplan';
export const EDITION: Edition = import.meta.env.VITE_APP === 'dienstplan' ? 'dienstplan' : 'tischplan';
export const APP_NAME = EDITION === 'dienstplan' ? 'Dienstplan' : 'Tilia';
