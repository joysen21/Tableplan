/** Massage: Wochenkalender (Tage nebeneinander, Uhrzeit von oben nach unten, Farbe je Masseurin)
 *  und Versand des Plans einer Masseurin per WhatsApp (Tag oder Woche). */
import { useRef, useState, type ReactNode } from 'react';
import { Copy, Plus, Send } from '../ui/icons';
import { fmtDay, massagePlanText, massageRange, movedMassage, presentFor, resourcesOf, stayLabel, weekMonday, type MassageTextOpts } from '../domain/extras';
import { byId } from '../domain/logic';
import { waLink, waNumber } from '../domain/orders';
import type { Booking, HotelResource } from '../domain/types';
import { addDays, fromMin, toMin, today } from '../lib/time';
import { useData } from '../store/hooks';
import { useUi } from '../store/ui';
import { Modal } from '../ui/Modal';
import { toast } from '../ui/notify';

/** Farbe je Masseurin (nach Reihenfolge in den Einstellungen) */
const COLORS = ['#a371f7', '#0e8a7d', '#d9480f', '#1f6feb', '#bf3989', '#6e7781'];
const FROM = 8 * 60, TO = 21 * 60, HOUR_PX = 44, SNAP = 15;
const px = (min: number) => (min * HOUR_PX) / 60;
/** Kalenderwoche nach ISO 8601 */
export function isoWeek(date: string): number {
  const t = new Date(date + 'T12:00:00');
  t.setDate(t.getDate() + 3 - ((t.getDay() + 6) % 7));
  const jan4 = new Date(t.getFullYear(), 0, 4, 12);
  return 1 + Math.round(((+t - +jan4) / 864e5 - 3 + ((jan4.getDay() + 6) % 7)) / 7);
}

/** Spuren je Tag, damit sich gleichzeitige Termine nebeneinander statt übereinander zeigen */
function lanesOf(items: Booking[]): Map<string, { lane: number; of: number }> {
  const out = new Map<string, { lane: number; of: number }>();
  const sorted = [...items].sort((a, b) => a.starts.localeCompare(b.starts));
  let group: Booking[] = [], groupEnd = '', ends: string[] = [];
  const flush = () => { const n = Math.max(1, ...group.map(b => out.get(b.id)!.lane + 1)); group.forEach(b => (out.get(b.id)!.of = n)); group = []; ends = []; };
  for (const b of sorted) {
    if (group.length && b.starts >= groupEnd) flush();
    let l = ends.findIndex(e => e <= b.starts);
    if (l < 0) { l = ends.length; ends.push(b.ends); } else ends[l] = b.ends;
    out.set(b.id, { lane: l, of: 1 });
    group.push(b);
    if (b.ends > groupEnd || group.length === 1) groupEnd = b.ends;
  }
  flush();
  return out;
}

interface WeekProps {
  /** Kopfzeile links (Datumsleiste) */
  dateBar: (label: string) => ReactNode;
  onAdd: (r: HotelResource | undefined, start: string, date: string) => void;
  onOpen: (b: Booking) => void;
  onMove: (b: Booking, next: Booking) => void;
  onWhatsApp: () => void;
}

/** Antippen = bearbeiten, freie Stelle = neue Buchung, ziehen = verschieben (Tag und Uhrzeit, 15-Minuten-Raster) */
export function MassageWeek({ dateBar, onAdd, onOpen, onMove, onWhatsApp }: WeekProps) {
  const d = useData();
  const ui = useUi();
  const [who, setWho] = useState('');
  const [drag, setDrag] = useState<{ id: string; dx: number; dy: number } | null>(null);
  const daysRef = useRef<HTMLDivElement>(null);
  const all = resourcesOf(d, 'massage');
  const rows = who ? all.filter(r => r.id === who) : all;
  const color = (id: string) => COLORS[Math.max(0, all.findIndex(r => r.id === id)) % COLORS.length];
  const mon = weekMonday(ui.date);
  const days = Array.from({ length: 7 }, (_, i) => addDays(mon, i));
  const list = d.bookings.filter(b => b.module === 'massage' && b.starts.slice(0, 10) >= days[0] && b.starts.slice(0, 10) <= days[6] && rows.some(r => r.id === b.resourceId));
  const sum = list.reduce((a, b) => a + (b.price ?? 0), 0);

  // Zeiten, in denen keine der gezeigten Masseurinnen eingetragen ist (schraffiert)
  const offSegs = (date: string) => {
    const on = d.presence.filter(p => p.date === date && rows.some(r => r.id === p.resourceId)).map(p => [toMin(p.start), toMin(p.end)]).sort((a, b) => a[0] - b[0]);
    const segs: [number, number][] = [];
    let cur = FROM;
    for (const [a, b] of on) { if (a > cur) segs.push([cur, Math.min(a, TO)]); cur = Math.max(cur, b); }
    if (cur < TO) segs.push([cur, TO]);
    return segs.filter(([a, b]) => b > a);
  };
  // Ziel beim Ziehen: Tag aus der waagrechten, Uhrzeit aus der senkrechten Bewegung
  const target = (b: Booking, dx: number, dy: number) => {
    const colW = (daysRef.current?.clientWidth ?? 700) / 7;
    const di = Math.min(6, Math.max(0, days.indexOf(b.starts.slice(0, 10)) + Math.round(dx / colW)));
    const s = toMin(b.starts.slice(11)), len = toMin(b.ends.slice(11)) - s;
    const start = Math.min(TO - len, Math.max(FROM, s + Math.round((dy * 60) / HOUR_PX / SNAP) * SNAP));
    return { date: days[di], start };
  };
  const onDown = (e: React.PointerEvent<HTMLButtonElement>, b: Booking) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    const x0 = e.clientX, y0 = e.clientY, el = e.currentTarget;
    el.setPointerCapture?.(e.pointerId);
    let moved = false;
    const move = (ev: PointerEvent) => {
      const dx = ev.clientX - x0, dy = ev.clientY - y0;
      if (!moved && Math.hypot(dx, dy) < 6) return;
      moved = true;
      setDrag({ id: b.id, dx, dy });
    };
    const up = (ev: PointerEvent) => {
      el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up);
      setDrag(null);
      if (ev.type === 'pointercancel') return;
      if (!moved) return onOpen(b);
      const t = target(b, ev.clientX - x0, ev.clientY - y0);
      onMove(b, movedMassage(b, b.resourceId, t.date, fromMin(t.start)));
    };
    el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  };
  const emptyClick = (e: React.MouseEvent<HTMLDivElement>, date: string) => {
    const y = e.clientY - e.currentTarget.getBoundingClientRect().top;
    const start = fromMin(Math.min(TO - SNAP, Math.max(FROM, FROM + Math.floor((y * 60) / HOUR_PX / SNAP) * SNAP)));
    onAdd(rows.find(r => presentFor(d, r.id, massageRange(date, start, 25))) ?? rows[0], start, date);
  };
  const hours = Array.from({ length: (TO - FROM) / 60 }, (_, i) => FROM / 60 + i);

  return (
    <div className="panel">
      <div className="xhead">
        {dateBar(`KW ${isoWeek(mon)} · ${list.length} Behandlungen · ${sum.toLocaleString('de-DE', { style: 'currency', currency: 'EUR' })}`)}
        <div className="row">
          {all.length > 1 && <select aria-label="Masseurin" value={who} onChange={e => setWho(e.target.value)} style={{ width: 'auto' }}>
            <option value="">Alle Masseurinnen</option>{all.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}</select>}
          <button className="btn small" onClick={onWhatsApp} disabled={!all.length}><Send />WhatsApp</button>
          <button className="btn primary small" disabled={!all.length}
            onClick={() => onAdd(rows[0], '09:00', ui.date >= days[0] && ui.date <= days[6] ? ui.date : days[0])}><Plus />Buchung</button>
        </div>
      </div>
      {!all.length ? <p className="muted pad">Noch keine Masseurinnen – in Einstellungen → Module anlegen.</p> : <>
        <div className="mw-legend">
          {rows.map(r => <span key={r.id}><i style={{ background: color(r.id) }} />{r.name}</span>)}
          <span><i className="off" />niemand eingetragen</span>
        </div>
        <div className="mweek-scroll">
          <div className="mweek" aria-label="Massage-Woche">
            <div className="mw-corner" />
            <div className="mw-heads">{days.map(x => <div key={x} className={'mw-dh' + (x === today() ? ' today' : '')}>{fmtDay(x)}</div>)}</div>
            <div className="mw-times" style={{ height: px(TO - FROM) }}>
              {hours.map(h => <span key={h} style={{ top: px(h * 60 - FROM) }}>{String(h).padStart(2, '0')}:00</span>)}
            </div>
            <div className="mw-days" ref={daysRef}>
              {days.map(date => {
                const items = list.filter(b => b.starts.startsWith(date)), ln = lanesOf(items);
                return (
                  <div key={date} className="mw-day" data-day={date} style={{ height: px(TO - FROM) }} onClick={e => emptyClick(e, date)}>
                    {offSegs(date).map(([a, b]) => <div key={a} className="mw-off" style={{ top: px(a - FROM), height: px(b - a) }} />)}
                    {items.map(b => {
                      const s = toMin(b.starts.slice(11)), len = toMin(b.ends.slice(11)) - s, { lane, of } = ln.get(b.id)!;
                      const dr = drag?.id === b.id ? drag : null, t = dr ? target(b, dr.dx, dr.dy) : null;
                      const st = byId(d.stays, b.stayId), th = byId(d.therapies, b.therapyId);
                      return (
                        <button key={b.id} type="button" className={'mw-ev' + (dr ? ' dragging' : '')} data-booking={b.id}
                          style={{ top: px(s - FROM), height: Math.max(18, px(len) - 2), left: `calc(${(lane / of) * 100}% + 2px)`, width: `calc(${100 / of}% - 4px)`,
                            background: color(b.resourceId), transform: dr ? `translate(${dr.dx}px, ${dr.dy}px)` : undefined }}
                          aria-label={`${byId(d.hotelResources, b.resourceId)?.name}: ${fmtDay(date)} ${b.starts.slice(11)}–${b.ends.slice(11)}, ${stayLabel(st)}, ${th?.name ?? 'Behandlung'}`}
                          onPointerDown={e => onDown(e, b)} onClick={e => e.stopPropagation()}>
                          <b>{t ? `${fmtDay(t.date)} ${fromMin(t.start)}` : b.starts.slice(11)} · Zi. {st?.roomNo ?? '?'}{b.note.trim() ? ' ⚠' : ''}</b>
                          <span>{th?.name ?? ''}</span>
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
        <p className="muted pad" style={{ fontSize: 12 }}>Antippen = bearbeiten, freie Stelle = neue Buchung, ziehen = auf einen anderen Tag oder eine andere Uhrzeit verschieben. Schraffiert = keine Masseurin eingetragen.</p>
      </>}
    </div>
  );
}

/** Plan einer Masseurin per WhatsApp: Tag oder Woche, Vorschau des Textes, öffnet WhatsApp mit ihrer Nummer */
export function MassageWhatsApp({ span: initial, onClose }: { span: 'tag' | 'woche'; onClose: () => void }) {
  const d = useData();
  const ui = useUi();
  const all = resourcesOf(d, 'massage');
  const [who, setWho] = useState(all.find(r => waNumber(r.phone).length >= 8)?.id ?? all[0]?.id ?? '');
  const [span, setSpan] = useState(initial);
  const [opts, setOpts] = useState<MassageTextOpts>({ guest: 'name', notes: true });
  const r = byId(d.hotelResources, who);
  const from = span === 'tag' ? ui.date : weekMonday(ui.date);
  const text = r ? massagePlanText(d, r.id, from, span === 'tag' ? 1 : 7, opts) : '';
  const phoneOk = !!r && waNumber(r.phone).length >= 8;
  const copy = async () => { try { await navigator.clipboard.writeText(text); toast('Text kopiert'); } catch { toast('Kopieren nicht möglich', 'err'); } };
  const open = () => {
    window.open(phoneOk ? waLink(r!.phone, text) : `https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
    onClose();
  };
  return (
    <Modal title="Massage-Plan per WhatsApp" onClose={onClose}>
      <div className="wa-form">
        <label>Masseurin<select value={who} onChange={e => setWho(e.target.value)}>
          {all.map(x => <option key={x.id} value={x.id}>{x.name}{x.phone ? ` · ${x.phone}` : ' · keine Nummer'}</option>)}</select></label>
        <label>Gast nennen als<select value={opts.guest} onChange={e => setOpts({ ...opts, guest: e.target.value as MassageTextOpts['guest'] })}>
          <option value="name">Zimmer + Name</option><option value="zimmer">nur Zimmernummer</option></select></label>
      </div>
      <div className="seg" role="group" aria-label="Zeitraum">
        <button type="button" className="btn small" aria-pressed={span === 'tag'} onClick={() => setSpan('tag')}>Tag {fmtDay(ui.date)}</button>
        <button type="button" className="btn small" aria-pressed={span === 'woche'} onClick={() => setSpan('woche')}>Woche ab {fmtDay(weekMonday(ui.date))}</button>
      </div>
      <label className="chk wa-notes"><input type="checkbox" checked={opts.notes} onChange={e => setOpts({ ...opts, notes: e.target.checked })} /> Bemerkungen mitsenden (z. B. „ohne Öl“, „schwanger“)</label>
      {/* Vorschau wie in WhatsApp: *fett* wird fett gezeigt */}
      <pre className="wa-preview" aria-label="Vorschau der Nachricht">{text.split(/(\*[^*\n]+\*)/).map((p, i) => (p.startsWith('*') && p.endsWith('*') && p.length > 2 ? <b key={i}>{p.slice(1, -1)}</b> : p))}</pre>
      {r && !phoneOk && <p className="muted" style={{ fontSize: 12 }}>Für {r.name} ist keine Telefonnummer eingetragen (Einstellungen → Module → Massage). WhatsApp öffnet dann ohne Empfänger.</p>}
      <div className="row wa-actions">
        <button className="btn" onClick={copy} disabled={!r}><Copy />Text kopieren</button>
        <button className="btn primary" onClick={open} disabled={!r}><Send />In WhatsApp öffnen</button>
      </div>
    </Modal>
  );
}
