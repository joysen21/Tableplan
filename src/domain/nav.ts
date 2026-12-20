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
