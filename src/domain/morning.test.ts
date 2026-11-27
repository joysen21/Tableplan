import { describe, expect, it } from 'vitest';
import { emptyVenueData, newId } from './demo';
import { cycleDay, issueContent, longDate, morningMenu, nameday, nextDateOfDay, weatherLook, weatherText } from './morning';
import type { Dish } from './types';

describe('Morgenpost: 28-Tage-Zyklus', () => {
  it('zählt ab dem Startdatum 1–28 und beginnt dann von vorn', () => {
    expect(cycleDay('2026-01-05', '2026-01-05')).toBe(1);
    expect(cycleDay('2026-02-01', '2026-01-05')).toBe(28);
    expect(cycleDay('2026-02-02', '2026-01-05')).toBe(1);
    expect(cycleDay('2026-01-04', '2026-01-05')).toBe(28); // vor dem Start rückwärts
    expect(cycleDay('2026-03-29', '2026-03-01')).toBe(1); // über die Zeitumstellung hinweg
  });
  it('findet das nächste Datum eines Zyklustags', () => {
    expect(nextDateOfDay(1, '2026-01-05', '2026-01-05')).toBe('2026-01-05');
    expect(nextDateOfDay(3, '2026-01-06', '2026-01-05')).toBe('2026-01-07');
    expect(nextDateOfDay(1, '2026-01-06', '2026-01-05')).toBe('2026-02-02');
  });
});

describe('Morgenpost: Inhalt des Tages', () => {
  it('Vorlage des Zyklustags, Änderungen nur für das eine Datum', () => {
    const d = emptyVenueData('v1', 'Test');
    d.venue.morningSettings = { cycleStart: '2026-11-01' };
    d.morningTemplates.push({ id: newId(), day: 4, content: { quote: 'Spruch Tag 4', tipTitle: 'Knottnkino' } });
    d.morningIssues.push({ id: newId(), date: '2026-11-04', content: { tipTitle: 'Eisenbahnwelt', nameday: 'Karla' } });
    const x = issueContent(d, '2026-11-04');
    expect(x.day).toBe(4);
    expect(x.content.quote).toBe('Spruch Tag 4');
    expect(x.content.tipTitle).toBe('Eisenbahnwelt');
    expect(x.changed.sort()).toEqual(['nameday', 'tipTitle']);
    // 28 Tage später wieder die Vorlage, ohne die Änderung
    expect(issueContent(d, '2026-12-02').content.tipTitle).toBe('Knottnkino');
    expect(issueContent(d, '2026-11-05').content.tipLabel).toBe('Tipp des Tages');
  });
  it('Namenstag aus dem Kalender, Datum ausgeschrieben', () => {
    expect(nameday('2026-11-04')).toBe('Karl & Karla');
    expect(nameday('2028-02-29')).toBe('Oswald');
    expect(longDate('2026-11-04')).toBe('Mittwoch, 04.11.2026');
  });
});

describe('Morgenpost: Menü des Abends', () => {
  it('Abendmenü nach Gängen, vegetarisch zuletzt mit eigener Überschrift', () => {
    const d = emptyVenueData('v1', 'Test');
    const abend = d.services.find(s => s.kind === 'abend')!.id;
    const dish = (name: string, course: Dish['course'], diet: Dish['diet'] = []): Dish => ({ id: newId(), name, nameIt: '', nameEn: '', course, diet, notes: '', ingredients: [] });
    const suppe = dish('Steinpilzsuppe', 'suppe'), penne = dish('Penne Rigate', 'hauptgang', ['vegetarisch']), ente = dish('Entenbrust', 'hauptgang'),
      rind = dish('Rinderwange', 'hauptgang'), panna = dish('Panna Cotta', 'dessert');
    d.dishes.push(suppe, penne, ente, rind, panna);
    const it = (x: Dish) => ({ course: x.course, dishId: x.id, share: null, name: x.name, allergens: [] });
    d.menus.push({ id: newId(), date: '2026-11-04', serviceId: abend, portions: null, bufferPct: 0, notes: '', items: [it(panna), it(penne), it(ente), it(suppe), it(rind)] });
    const m = morningMenu(d, '2026-11-04');
    expect(m.map(b => [b.course, b.label ?? '', b.dishes.flat().join(' / ')])).toEqual([
      ['suppe', '', 'Steinpilzsuppe'],
      ['hauptgang', '', 'Entenbrust / Rinderwange'],
      ['hauptgang', 'Vegetarisch', 'Penne Rigate'],
      ['dessert', '', 'Panna Cotta']
    ]);
    expect(morningMenu(d, '2026-11-05')).toEqual([]);
  });
});

describe('Morgenpost: Wetter', () => {
  it('Wettercode → Text und Symbol', () => {
    expect(weatherLook(0)).toEqual({ label: 'Sonnig', icon: 'sonne' });
    expect(weatherLook(2).icon).toBe('heiter');
    expect(weatherLook(63).icon).toBe('regen');
    expect(weatherLook(73).icon).toBe('schnee');
    expect(weatherText({ date: '2026-11-04', code: 2, min: 3.6, max: 13.7 })).toBe('Sonne und Wolken. Temperaturen von 4° bis 14°.');
  });
});
