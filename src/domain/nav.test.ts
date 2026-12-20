import { describe, expect, it } from 'vitest';
import { NAV_GROUPS, groupViews, navGroups } from './nav';
import { viewsFor, type ViewKey } from './constants';
import { PATHS } from '../lib/paths';
import type { Venue } from './types';

const ALL_MODULES = ['dienstplan', 'pass', 'garage', 'massage', 'fahrrad', 'faelligkeiten', 'morgenpost', 'bestellliste'];
const venue = (modules: string[]) => ({ modules, moduleRoles: {} }) as unknown as Venue;
const keys = (g: ReturnType<typeof groupViews> | null) => g && g.map(x => `${x.key}:${x.views.join(',')}`);

describe('Seitenmenü-Gruppen', () => {
  it('jede Ansicht steht in genau einer Gruppe', () => {
    const all = NAV_GROUPS.flatMap(g => g.views);
    expect(new Set(all).size).toBe(all.length);
    expect([...all].sort()).toEqual((Object.keys(PATHS) as ViewKey[]).sort());
  });

  it('Admin mit allen Modulen: vier Gruppen + Verwaltung unten, Reihenfolge nach Gruppe', () => {
    const v = viewsFor('admin', venue(ALL_MODULES), [], 'u1');
    expect(keys(navGroups(v))).toEqual([
      'restaurant:live,zeit,res,pass', 'hotel:hotel,garage,massage,fahrrad,morgenpost', 'kueche:menue,chef,bestell',
      'buero:dienst,faellig,berichte', 'verwaltung:editor,settings'
    ]);
    expect(navGroups(v)!.at(-1)!.bottom).toBe(true);
  });

  it('leere Gruppen fallen weg (Modul aus, Rolle ohne Recht)', () => {
    const v = viewsFor('empfang', venue(['garage']), [], 'u1');
    expect(keys(navGroups(v))).toEqual(['restaurant:live,zeit,res', 'hotel:hotel,garage', 'kueche:menue', 'buero:berichte']);
  });

  it('kurze Menüs (höchstens 5 Einträge oder nur eine Gruppe) bleiben flach', () => {
    expect(navGroups(viewsFor('service', venue([]), [], 'u1'))).toBeNull();
    expect(navGroups(viewsFor('kueche', venue(ALL_MODULES), [], 'u1'))).toBeNull();
    expect(navGroups(['dienst', 'settings'])).toBeNull();
    expect(navGroups(['live', 'zeit', 'res', 'pass', 'editor', 'settings'])).toBeNull();
    expect(navGroups(['live', 'zeit', 'res', 'hotel', 'menue', 'berichte'])).not.toBeNull();
  });

  it('„Mehr“ am Handy: übrige Ansichten nach Gruppen', () => {
    expect(keys(groupViews(['berichte', 'settings', 'garage', 'editor']))).toEqual(['hotel:garage', 'buero:berichte', 'verwaltung:editor,settings']);
  });
});
