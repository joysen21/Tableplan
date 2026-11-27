/** Morgenpost: 28-Tage-Zyklus, Inhalt des Tages (Vorlage + Änderungen), Menü des Abends, Wettertexte – reine Fachlogik */
import { COURSES } from './constants';
import { byId } from './logic';
import { NAMEDAYS } from './namedays';
import type { Course, MorningContent, MorningSettings, Venue, VenueData } from './types';

export const CYCLE_DAYS = 28;
/** Ort für das Wetter: Schenna */
export const DEFAULT_MORNING: Required<MorningSettings> = { title: 'Tagespost', cycleStart: '2026-01-05', place: 'Schenna', lat: 46.689, lon: 11.188 };
export const morningSettings = (v: Pick<Venue, 'morningSettings'>): Required<MorningSettings> => ({ ...DEFAULT_MORNING, ...v.morningSettings });

export const EMPTY_CONTENT: MorningContent = {
  quote: '', quoteBy: '', coverUrl: '', tipLabel: 'Tipp des Tages', tipTitle: '', tipText: '', tipFacts: '', tipImage: '', events: [], wine: ''
};

const dayNo = (s: string) => Math.round(Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) / 86400000);

/** Tag im 28-Tage-Zyklus (1–28); Tag 1 ist das Startdatum, davor wird rückwärts weitergezählt */
export function cycleDay(date: string, cycleStart: string): number {
  const n = (dayNo(date) - dayNo(cycleStart)) % CYCLE_DAYS;
  return (n + CYCLE_DAYS) % CYCLE_DAYS + 1;
}

/** Nächstes Datum ab `from`, das auf den Zyklustag `day` fällt (für die Vorschau einer Vorlage) */
export function nextDateOfDay(day: number, from: string, cycleStart: string): string {
  const off = (day - cycleDay(from, cycleStart) + CYCLE_DAYS) % CYCLE_DAYS;
  const d = new Date(from + 'T12:00:00'); d.setDate(d.getDate() + off);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Inhalt einer Ausgabe: Vorlage des Zyklustags, darüber die Änderungen für genau dieses Datum */
export function issueContent(d: Pick<VenueData, 'venue' | 'morningTemplates' | 'morningIssues'>, date: string): { content: MorningContent; day: number; changed: (keyof MorningContent)[] } {
  const day = cycleDay(date, morningSettings(d.venue).cycleStart);
  const tpl = (d.morningTemplates ?? []).find(t => t.day === day)?.content ?? {};
  const own = (d.morningIssues ?? []).find(i => i.date === date)?.content ?? {};
  const changed = (Object.keys(own) as (keyof MorningContent)[]).filter(k => own[k] !== undefined);
  return { content: { ...EMPTY_CONTENT, ...tpl, ...own }, day, changed };
}

/** Namenstag laut Kalender (MM-TT), in der Ausgabe von Hand änderbar */
export const nameday = (date: string) => NAMEDAYS[date.slice(5, 10)] ?? '';

/* ---------- Menü des Abends ---------- */
export interface MenuBlock { course: Course; label?: string; dishes: string[][] }

/** Menü für die Morgenpost: Abendessen (sonst letzter Service mit Menü) des Tages, nach Gängen.
 *  Im Hauptgang stehen die Fleisch-/Fischgerichte mit „oder“ getrennt, vegetarische darunter mit eigener Überschrift. */
export function morningMenu(d: Pick<VenueData, 'menus' | 'services' | 'dishes'>, date: string): MenuBlock[] {
  const menus = d.menus.filter(m => m.date === date && m.items.length);
  const svc = (id: string) => byId(d.services, id);
  const m = menus.find(x => svc(x.serviceId)?.kind === 'abend')
    ?? [...menus].sort((a, b) => (svc(b.serviceId)?.start ?? '').localeCompare(svc(a.serviceId)?.start ?? ''))[0];
  if (!m) return [];
  const name = (id: string, fallback: string) => byId(d.dishes, id)?.name ?? fallback;
  const veg = (id: string) => (byId(d.dishes, id)?.diet ?? []).some(x => x === 'vegetarisch' || x === 'vegan');
  const out: MenuBlock[] = [];
  for (const c of COURSES) {
    const items = m.items.filter(i => i.course === c);
    if (!items.length) continue;
    if (c === 'hauptgang') {
      const meat = items.filter(i => !veg(i.dishId)), green = items.filter(i => veg(i.dishId));
      if (meat.length) out.push({ course: c, dishes: meat.map(i => [name(i.dishId, i.name)]) });
      if (green.length) out.push({ course: c, label: 'Vegetarisch', dishes: green.map(i => [name(i.dishId, i.name)]) });
    } else out.push({ course: c, dishes: items.map(i => [name(i.dishId, i.name)]) });
  }
  return out;
}

/* ---------- Wetter ---------- */
export type WeatherIcon = 'sonne' | 'heiter' | 'wolken' | 'nebel' | 'niesel' | 'regen' | 'schnee' | 'gewitter';
export interface WeatherDay { date: string; code: number; min: number; max: number }

/** WMO-Wettercode (Open-Meteo) → deutscher Text und Symbol */
export function weatherLook(code: number): { label: string; icon: WeatherIcon } {
  if (code === 0) return { label: 'Sonnig', icon: 'sonne' };
  if (code <= 2) return { label: code === 1 ? 'Überwiegend sonnig' : 'Sonne und Wolken', icon: 'heiter' };
  if (code === 3) return { label: 'Bewölkt', icon: 'wolken' };
  if (code === 45 || code === 48) return { label: 'Nebel', icon: 'nebel' };
  if (code >= 51 && code <= 57) return { label: 'Nieselregen', icon: 'niesel' };
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return { label: code >= 80 ? 'Regenschauer' : 'Regen', icon: 'regen' };
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return { label: 'Schneefall', icon: 'schnee' };
  if (code >= 95) return { label: 'Gewitter', icon: 'gewitter' };
  return { label: 'Wechselhaft', icon: 'wolken' };
}

/** Kurzer Wettertext für die Ausgabe, z. B. „Sonne und Wolken. Temperaturen von 4° bis 14°.“ */
export function weatherText(day: WeatherDay): string {
  return `${weatherLook(day.code).label}. Temperaturen von ${Math.round(day.min)}° bis ${Math.round(day.max)}°.`;
}

/** Kurzname des Wochentags */
export const weekdayShort = (date: string) => ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'][new Date(date + 'T12:00:00').getDay()];
/** „Mittwoch, 04.11.2026“ */
export const longDate = (date: string) =>
  `${['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'][new Date(date + 'T12:00:00').getDay()]}, ${date.slice(8, 10)}.${date.slice(5, 7)}.${date.slice(0, 4)}`;
