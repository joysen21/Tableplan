/** Seitenmenü in Gruppen (Restaurant, Hotel, Küche, Büro; Verwaltung unten) – nur Anzeige, die Rechte regelt viewsFor() */
import type { ViewKey } from './constants';

export type NavGroupKey = 'restaurant' | 'hotel' | 'kueche' | 'buero' | 'verwaltung';
export type NavGroup = { key: NavGroupKey; views: ViewKey[]; bottom?: boolean };

/** Reihenfolge der Gruppen und der Ansichten darin; jede Ansicht steht in genau einer Gruppe */
export const NAV_GROUPS: NavGroup[] = [
  { key: 'restaurant', views: ['live', 'zeit', 'res', 'pass'] },
  { key: 'hotel', views: ['hotel', 'garage', 'massage', 'fahrrad', 'morgenpost'] },
  { key: 'kueche', views: ['menue', 'chef', 'bestell'] },
  { key: 'buero', views: ['dienst', 'faellig', 'berichte'] },
  { key: 'verwaltung', views: ['editor', 'settings'], bottom: true }
];

/** Bis zu so vielen Einträgen (ohne Verwaltung) bleibt das Menü eine einfache Liste ohne Überschriften */
export const NAV_FLAT_MAX = 5;

/** Sichtbare Ansichten nach Gruppen ordnen; leere Gruppen fallen weg */
export function groupViews(views: ViewKey[]): NavGroup[] {
  return NAV_GROUPS.map(g => ({ ...g, views: g.views.filter(v => views.includes(v)) })).filter(g => g.views.length > 0);
}

/** Gruppen fürs Seitenmenü – oder null, wenn das Menü kurz ist (höchstens NAV_FLAT_MAX Einträge oder nur eine Gruppe) und flach bleibt */
export function navGroups(views: ViewKey[]): NavGroup[] | null {
  const groups = groupViews(views), top = groups.filter(g => !g.bottom);
  const n = top.reduce((a, g) => a + g.views.length, 0);
  return n <= NAV_FLAT_MAX || top.length < 2 ? null : groups;
}

/** Ab dieser Fensterbreite steht das Seitenmenü neben dem Inhalt und die Wahl offen/schmal wird gemerkt (wie in Clear) */
export const NAV_WIDE_MIN = 1280;
export type NavChoice = 'open' | 'collapsed' | null;

/** Zustand des Seitenmenüs: breite Fenster nach gemerkter Wahl (Standard offen); schmale Fenster (z. B. Tablet) schmal –
 *  dort legt sich die aufgeklappte Liste über den Inhalt (overlay) und schließt nach der Auswahl */
export function navState(width: number, choice: NavChoice, overlayOpen: boolean): { collapsed: boolean; overlay: boolean } {
  if (width >= NAV_WIDE_MIN) return { collapsed: choice === 'collapsed', overlay: false };
  return { collapsed: !overlayOpen, overlay: overlayOpen };
}

/** Gemerkte Wahl lesen; frühere Einstellung „Menü fixieren“ (tischplan.nav.pinned = 1) zählt als offen */
export function loadNavChoice(get: (k: string) => string | null): NavChoice {
  const v = get('tischplan.nav.collapsed');
  if (v === '1') return 'collapsed';
  if (v === '0') return 'open';
  return get('tischplan.nav.pinned') === '1' ? 'open' : null;
}
