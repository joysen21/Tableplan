import { describe, expect, it } from 'vitest';
import { emptyVenueData, newId } from './demo';
import {
  bikeCols, bikeRange, bookingConflicts, bookingWarnings, freeResources, garageCols, garageRange, bikeSpan, garageDays, massageCols, movedGarage, resizedGarage, massageRange, movedBike, movedMassage, presentFor, resizedBike, resizedMassage, spanOf, staysBetween, weekMonday, massagePlanText
} from './extras';
import type { Booking, HotelResource, Stay } from './types';

const R = (module: HotelResource['module'], name: string, x: Partial<HotelResource> = {}): HotelResource =>
  ({ id: newId(), module, name, sort: 0, active: true, ev: false, art: '', size: '', phone: '', ...x });
const stay = (roomNo: string, arrival: string, departure: string): Stay => ({ id: newId(), roomNo, name: 'Gast ' + roomNo, adults: 2, children: 0, arrival, departure, board: 'HP',
  phone: '', allergies: '', allergens: [], notes: '', vip: false, times: {}, tableIds: [] });
const B = (x: Partial<Booking> & Pick<Booking, 'module' | 'resourceId' | 'stayId' | 'starts' | 'ends'>): Booking =>
  ({ id: newId(), therapyId: null, plate: '', ev: false, part: null, price: null, note: '', createdBy: '', ...x });

describe('Garage, Massage, Fahrrad', () => {
  it('Garage: Abreisetag und Anreisetag eines anderen Gasts überschneiden sich nicht', () => {
    const d = emptyVenueData('v', 'H');
    const p1 = R('garage', 'Platz 1', { ev: true }), p2 = R('garage', 'Platz 2');
    d.hotelResources.push(p1, p2);
    const a = stay('101', '2026-10-10', '2026-10-13'), b = stay('102', '2026-10-13', '2026-10-15');
    d.stays.push(a, b);
    d.bookings.push(B({ module: 'garage', resourceId: p1.id, stayId: a.id, ...garageRange('2026-10-10', '2026-10-13') }));
    const next = B({ module: 'garage', resourceId: p1.id, stayId: b.id, ...garageRange('2026-10-13', '2026-10-15') });
    expect(bookingConflicts(d, next)).toHaveLength(0);
    const clash = B({ module: 'garage', resourceId: p1.id, stayId: b.id, ...garageRange('2026-10-12', '2026-10-14') });
    expect(bookingConflicts(d, clash)).toHaveLength(1);
    // E-Auto: Ladeplatz zuerst, belegter fällt weg
    expect(freeResources(d, 'garage', garageRange('2026-10-11', '2026-10-12'), { ev: true }).map(r => r.name)).toEqual(['Platz 2']);
    expect(freeResources(d, 'garage', garageRange('2026-10-13', '2026-10-14'), { ev: true }).map(r => r.name)).toEqual(['Platz 1', 'Platz 2']);
    expect(bookingWarnings(d, { ...clash, resourceId: p2.id, ev: true })).toEqual(expect.arrayContaining(['Platz 2 ist kein Ladeplatz.', expect.stringContaining('nur vom')]));
    // verschieben (gleiche Anzahl Nächte) und an den Rändern ziehen
    const g0 = d.bookings[0];
    expect(garageDays(movedGarage(g0, p2.id, '2026-10-20'))).toEqual({ from: '2026-10-20', to: '2026-10-23' });
    expect(garageDays(resizedGarage(g0, 'end', '2026-10-14')!)).toEqual({ from: '2026-10-10', to: '2026-10-15' });
    expect(garageDays(resizedGarage(g0, 'start', '2026-10-12')!)).toEqual({ from: '2026-10-12', to: '2026-10-13' });
    expect(resizedGarage(g0, 'start', '2026-10-13')).toBeNull();
    expect(resizedGarage(g0, 'end', '2026-10-09')).toBeNull();
    // Raster: 3 Nächte = 3 Spalten
    expect(spanOf(garageCols('2026-10-09', 14), d.bookings[0])).toEqual({ first: 1, n: 3 });
  });

  it('Fahrrad: ganzer Tag blockiert Vor- und Nachmittag, halbe Tage nicht gegenseitig', () => {
    const d = emptyVenueData('v', 'H');
    const bike = R('fahrrad', 'E-Bike 1'), s = stay('101', '2026-10-10', '2026-10-13');
    d.hotelResources.push(bike); d.stays.push(s);
    d.bookings.push(B({ module: 'fahrrad', resourceId: bike.id, stayId: s.id, ...bikeRange('2026-10-11', 'vm'), part: 'vm' }));
    expect(bookingConflicts(d, B({ module: 'fahrrad', resourceId: bike.id, stayId: s.id, ...bikeRange('2026-10-11', 'nm') }))).toHaveLength(0);
    expect(bookingConflicts(d, B({ module: 'fahrrad', resourceId: bike.id, stayId: s.id, ...bikeRange('2026-10-11', 'tag') }))).toHaveLength(1);
    const cols = bikeCols('2026-10-10', 7);
    expect(cols).toHaveLength(14);
    expect(spanOf(cols, bikeRange('2026-10-11', 'tag'))).toEqual({ first: 2, n: 2 });
    // mehrere Halbtage, verschieben und an den Rändern ziehen
    expect(bikeSpan('2026-10-11', 'nm', '2026-10-13', 'vm')).toEqual({ starts: '2026-10-11T13:00', ends: '2026-10-13T13:00', part: null });
    const b = d.bookings[0];
    const moved = movedBike({ ...b, ...bikeSpan('2026-10-11', 'vm', '2026-10-11', 'nm') }, bike.id, '2026-10-12', 'nm');
    expect([moved.starts, moved.ends]).toEqual(['2026-10-12T13:00', '2026-10-13T13:00']);
    const longer = resizedBike(b, 'end', '2026-10-13', 'nm')!;
    expect([longer.starts, longer.ends, longer.part]).toEqual(['2026-10-11T08:00', '2026-10-13T18:00', null]);
    expect(resizedBike(b, 'end', '2026-10-11', 'nm')!.part).toBe('tag');
    expect(resizedBike(b, 'end', '2026-10-10', 'nm')).toBeNull();
    expect(spanOf(cols, longer)).toEqual({ first: 2, n: 6 });
  });

  it('Massage: Dauer aus der Therapie, keine Überschneidung, Hinweis außerhalb der Anwesenheit', () => {
    const d = emptyVenueData('v', 'H');
    const lena = R('massage', 'Lena'), s = stay('101', '2026-10-10', '2026-10-13');
    d.hotelResources.push(lena); d.stays.push(s);
    d.presence.push({ id: newId(), resourceId: lena.id, date: '2026-10-11', start: '09:00', end: '17:00' });
    const m = massageRange('2026-10-11', '10:00', 50);
    expect(m).toEqual({ starts: '2026-10-11T10:00', ends: '2026-10-11T10:50' });
    d.bookings.push(B({ module: 'massage', resourceId: lena.id, stayId: s.id, ...m }));
    expect(bookingConflicts(d, B({ module: 'massage', resourceId: lena.id, stayId: s.id, ...massageRange('2026-10-11', '10:45', 25) }))).toHaveLength(1);
    expect(bookingConflicts(d, B({ module: 'massage', resourceId: lena.id, stayId: s.id, ...massageRange('2026-10-11', '10:50', 25) }))).toHaveLength(0);
    expect(presentFor(d, lena.id, massageRange('2026-10-11', '16:30', 50))).toBe(false);
    expect(bookingWarnings(d, B({ module: 'massage', resourceId: lena.id, stayId: s.id, ...massageRange('2026-10-11', '16:30', 50) }))).toEqual(['Lena ist zu dieser Zeit nicht eingetragen.']);
    expect(massageCols('2026-10-11')).toHaveLength(52);
    // verschieben: Dauer bleibt
    const moved = movedMassage(d.bookings[0], lena.id, '2026-10-11', '13:15');
    expect([moved.starts, moved.ends]).toEqual(['2026-10-11T13:15', '2026-10-11T14:05']);
    const ext = resizedMassage(d.bookings[0], 'end', { starts: '2026-10-11T11:00', ends: '2026-10-11T11:15' })!;
    expect([ext.starts, ext.ends]).toEqual(['2026-10-11T10:00', '2026-10-11T11:15']);
    expect(resizedMassage(d.bookings[0], 'start', { starts: '2026-10-11T11:00', ends: '2026-10-11T11:15' })).toBeNull();
  });

  it('Gäste im Zeitraum und Wochenanfang', () => {
    const d = emptyVenueData('v', 'H');
    d.stays.push(stay('12', '2026-10-01', '2026-10-05'), stay('3', '2026-10-04', '2026-10-08'), stay('7', '2026-10-09', '2026-10-10'));
    expect(staysBetween(d, '2026-10-05').map(s => s.roomNo)).toEqual(['3', '12']);
    expect(weekMonday('2026-10-22')).toBe('2026-10-19');
    expect(weekMonday('2026-10-19')).toBe('2026-10-19');
  });
});

describe('Massage-Plan per WhatsApp', () => {
  const setup = () => {
    const d = emptyVenueData('v', 'Hotel Test');
    const rosi = R('massage', 'Rosi', { phone: '+39 333 1234567' });
    d.hotelResources.push(rosi);
    const s = stay('103', '2026-11-28', '2026-12-05');
    s.name = 'Huber';
    d.stays.push(s);
    d.therapies.push({ id: 't1', name: 'Rückenmassage', duration: 25, price: 45, sort: 0, active: true });
    d.presence.push({ id: newId(), resourceId: rosi.id, date: '2026-11-30', start: '09:00', end: '17:00' });
    d.bookings.push(
      B({ module: 'massage', resourceId: rosi.id, stayId: s.id, ...massageRange('2026-11-30', '14:30', 25), therapyId: 't1', note: 'ohne Öl' }),
      B({ module: 'massage', resourceId: rosi.id, stayId: s.id, ...massageRange('2026-11-30', '10:00', 25), therapyId: 't1' }),
      B({ module: 'massage', resourceId: rosi.id, stayId: s.id, ...massageRange('2026-12-02', '11:00', 25), therapyId: 't1' }));
    return { d, rosi };
  };
  it('Tag: Anwesenheit, Termine nach Uhrzeit, Name und Bemerkung', () => {
    const { d, rosi } = setup();
    expect(massagePlanText(d, rosi.id, '2026-11-30', 1, { guest: 'name', notes: true })).toBe([
      '*Massage-Plan Rosi*', '*Montag, 30.11.*\nAnwesend 09:00–17:00', '',
      '10:00–10:25  Rückenmassage\n      Zi. 103 · Huber\n\n14:30–14:55  Rückenmassage\n      Zi. 103 · Huber\n      ⚠ ohne Öl',
      '', '2 Behandlungen', '– Hotel Test'].join('\n'));
  });
  it('ohne Name und Bemerkung: nur Zimmer', () => {
    const { d, rosi } = setup();
    const t = massagePlanText(d, rosi.id, '2026-11-30', 1, { guest: 'zimmer', notes: false });
    expect(t).toContain('      Zi. 103\n');
    expect(t).not.toContain('Huber');
    expect(t).not.toContain('Öl');
  });
  it('Woche: jeder Tag mit Anwesenheit oder frei, Summe', () => {
    const { d, rosi } = setup();
    const t = massagePlanText(d, rosi.id, '2026-11-30', 7, { guest: 'name', notes: true });
    expect(t.startsWith('*Massage-Plan Rosi*\n*Woche 30.11.–06.12.*')).toBe(true);
    expect(t).toContain('*Mo 30.11.* · da 09:00–17:00');
    expect(t).toContain('*Di 01.12.* · frei');
    expect(t).toContain('*Mi 02.12.* · nicht eingetragen\n11:00–11:25  Rückenmassage');
    expect(t).toContain('\n3 Behandlungen\n');
  });
});
