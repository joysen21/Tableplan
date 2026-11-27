/** Tisch-Popup, Reservierungs-Info (Service), Walk-in, Tischsperre */
import { useState, type ReactNode } from 'react';
import { allergyText, hasAllergy } from '../domain/menu';
import { chosenDishes, menuChoiceFor, tableGroup } from '../domain/guestMenu';
import { Link2, Minus, Plus, PersonStanding, X } from '../ui/icons';
import { newId } from '../domain/demo';
import { boardLabel } from '../domain/boards';
import { canEdit, canStatus, SEATED_STATES } from '../domain/constants';
import { pickableStatuses, statusInfo, statusKey, statusOptions, tableLook } from '../domain/statuses';
import { StatusIcon } from '../ui/StatusIcon';
import { byId, capacity, compareTableNames, freeMinutes, isBlocked, linkedTables, occupies, persons, resEnd, resStart, suggestTables, tableBusy, tableConflicts, tableNames, tableStatusAt, untilEnd } from '../domain/logic';
import type { Reservation, ResStatus } from '../domain/types';
import { t } from '../lib/i18n';
import { fmtDate, fmtShort, fromMin, nowMin, today, toMin } from '../lib/time';
import { useApp } from '../store/app';
import { useData, useRoomId, useServiceId } from '../store/hooks';
import { useUi } from '../store/ui';
import { closeDialog, openDialog } from '../store/dialogs';
import { toast } from '../ui/notify';
import { Modal } from '../ui/Modal';
import { saveChecked } from './actions';

const STATUS_BUTTONS: ResStatus[] = ['eingetroffen', 'platziert', 'rechnung', 'abgeschlossen', 'noshow', 'storniert'];

function StatusButtons({ r }: { r: Reservation }) {
  const setStatus = useApp(s => s.setStatus);
  const cfg = useData().venue.statusConfig;
  const cur = statusKey(cfg, r);
  // Standard-Status ab „Eingetroffen“ plus eigene Status dazu, ausgeblendete nicht
  const opts = pickableStatuses(cfg, cur).filter(o => STATUS_BUTTONS.includes(o.base));
  // Gast sitzt (Eingetroffen/Platziert/Rechnung): zurück auf „Bestätigt“, Tisch bleibt reserviert
  const back = SEATED_STATES.includes(r.status) ? statusOptions(cfg).find(o => o.key === 'bestaetigt') : undefined;
  return (
    <div className="stbtns">
      {back && <button className="btn" style={{ borderLeft: `5px solid ${back.color}` }} title={`Zurück auf „${back.label}“ – der Tisch bleibt reserviert`}
        onClick={async () => { if (await setStatus(r, back.key)) closeDialog(); }}><StatusIcon icon={back.icon} size={16} />Nicht platziert</button>}
      {opts.map(o => (
      <button key={o.key} className="btn" aria-pressed={cur === o.key} style={{ borderLeft: `5px solid ${o.color}` }}
        onClick={async () => { if (await setStatus(r, o.key)) closeDialog(); }}><StatusIcon icon={o.icon} size={16} />{o.label}</button>
    ))}</div>
  );
}

/** Zusammengelegte Tische: Gesamtübersicht (Tische, Reservierungen/Zimmer, Personen, Menü summiert) – immer, auch ohne Menü */
export interface GroupEdit { add: ReactNode; detach: (tableId: string) => void; dissolve: () => void }
export function GroupSummary({ r, edit }: { r: Reservation; edit?: GroupEdit }) {
  const d = useData();
  const g = tableGroup(d, r);
  if (g.tableIds.length < 2 && g.reservations.length < 2) return null;
  const max = capacity(d, g.tableIds).max;
  const tables = g.tableIds.map(id => byId(d.tables, id)).filter((x): x is NonNullable<typeof x> => !!x).sort((a, b) => compareTableNames(a.name, b.name));
  return (
    <div className="group-summary" aria-label="Zusammengelegte Tische">
      <div className="gs-head"><Link2 /><b>Zusammengelegt: {tableNames(d, g.tableIds)}</b>
        <span className={'gs-cap' + (g.persons > max ? ' over' : '')}>{g.persons} von {max} Plätzen</span></div>
      <div className="gs-tables">
        {tables.map(x => <span key={x.id} className="gs-table">{x.name} · {x.maxPersons} P
          {edit && r.tableIds.includes(x.id) && r.tableIds.length > 1 && <button type="button" aria-label={`${x.name} abtrennen`} title={`${x.name} abtrennen`} onClick={() => edit.detach(x.id)}><X /></button>}</span>)}
        {edit?.add}
      </div>
      <div className="gs-kpis"><span><b>{g.persons}</b> Personen</span><span><b>{g.reservations.length}</b> {g.reservations.length === 1 ? 'Reservierung' : 'Reservierungen'}</span>
        <span><b>{g.rooms}</b> {g.rooms === 1 ? 'Zimmer/Gast' : 'Zimmer/Gäste'}</span></div>
      <div className="muted" style={{ fontSize: 12 }}>{g.reservations.map(x => x.name).join(' · ')}</div>
      {g.dishes.length > 0 ? <div className="menu-lines" aria-label="Menü summiert">
        <div className="ml-title">🍽 Menü gesamt</div>
        {g.dishes.map((x, i) => <div key={i}>
          {(i === 0 || g.dishes[i - 1].course !== x.course) && <div className="ml-course">{t(x.course)}</div>}
          <div className="ml-dish"><b>{x.n}×</b><span>{x.name}</span></div></div>)}
      </div> : <div className="muted" style={{ fontSize: 12 }}>🍽 Noch kein Menü gewählt</div>}
      {edit && r.tableIds.length > 1 && <button type="button" className="btn small mt8" onClick={edit.dissolve}>Gruppe auflösen</button>}
    </div>
  );
}

function ResDetails({ r }: { r: Reservation }) {
  const d = useData();
  const stay = byId(d.stays, r.stayId);
  const menu = chosenDishes(d, r);
  const menuNote = menuChoiceFor(d, r).choice?.note;
  return (
    <div className="infobox">
      <b>{r.vip ? '★ ' : ''}{r.name}</b> · {persons(r)} P · {r.time}–{fromMin(resEnd(r))}
      {stay && <><br />Hotelgast Zi. {stay.roomNo} · {boardLabel(d.venue, stay.board)} · bis {fmtShort(stay.departure)}</>}
      {hasAllergy(r) && <><br />⚠ <b>{allergyText(r)}</b></>}
      {/* gewähltes Menü: je Gericht eine Zeile mit Menge, nach Gängen – auch am Handy gut lesbar */}
      {menu.length > 0 && <div className="menu-lines" aria-label="Gewähltes Menü">
        <div className="ml-title">🍽 Menü</div>
        {menu.map((x, i) => <div key={i}>
          {(i === 0 || menu[i - 1].course !== x.course) && <div className="ml-course">{t(x.course)}</div>}
          <div className="ml-dish"><b>{x.n}×</b><span>{x.name}</span></div>
        </div>)}
        {menuNote && <div className="ml-note">📝 {menuNote}</div>}
      </div>}
      {!menu.length && menuNote && <><br />📝 Notiz zum Menü: <b>{menuNote}</b></>}
      {!menu.length && d.menus.some(m => m.date === r.date && m.serviceId === r.serviceId && m.ordering && m.ordering !== 'aus') && <><br /><span className="muted">🍽 Noch kein Menü gewählt</span></>}
      {r.occasion && <><br />🎉 {r.occasion}</>}
      {r.highchair && <><br />Kinderstuhl</>}
      {r.notes && <><br />📝 {r.notes}</>}
      <br />Status: <b>{statusInfo(d.venue, r).label}</b> · Tisch(e): {tableNames(d, r.tableIds) || '–'}
    </div>
  );
}

export function TablePopup({ tableId }: { tableId: string }) {
  const d = useData();
  const role = useApp(s => s.user!.role);
  const store = useApp();
  const ui = useUi();
  const serviceId = useServiceId();
  const tb = byId(d.tables, tableId);
  if (!tb) return null;
  const s = tableStatusAt(d, tb, ui.date, serviceId, ui.time);
  const r = s.r;
  const dayRes = d.reservations.filter(x => x.date === ui.date && x.tableIds.includes(tb.id) && x.status !== 'storniert').sort((a, b) => resStart(a) - resStart(b));
  const block = d.blocks.find(b => b.tableId === tb.id && b.date === ui.date && (!b.serviceId || b.serviceId === serviceId));
  const station = byId(d.stations, tb.stationId);
  const edit = canEdit(role);
  const freeT = r ? d.tables.filter(x => x.id !== tb.id && !r.tableIds.includes(x.id) && !tableConflicts(d, x.id, r.date, resStart(r), resEnd(r), r).length) : [];
  // Tisch dazunehmen: alle Tische desselben Raums; belegte (auch geteilte Hotel-Tische) und gesperrte grau mit Grund, nicht wählbar
  const addT = r ? d.tables.filter(x => x.roomId === tb.roomId && !r.tableIds.includes(x.id))
    .sort((a, b) => a.name.localeCompare(b.name, 'de', { numeric: true }))
    .map(x => {
      const busy = tableBusy(d, x.id, r.date, resStart(r), resEnd(r), r.id);
      const why = isBlocked(d, x.id, r.date, r.serviceId) ? 'gesperrt' : busy.length ? `belegt: ${busy.map(o => o.name).join(', ')}` : '';
      return { x, why };
    }) : [];
  // Reservierungen dieses Service ohne Tisch – lassen sich per Antippen hier platzieren (Alternative zum Ziehen)
  const waiting = !r && !block && edit ? d.reservations.filter(x => x.date === ui.date && x.serviceId === serviceId && occupies(x) && !x.tableIds.length)
    .sort((a, b) => resStart(a) - resStart(b)) : [];
  const run = (p: Promise<boolean>) => p.then(ok => ok && closeDialog());
  // zusammengelegt (mehrere Tische oder geteilter Tisch): Tische als Chips im Gruppen-Kasten, sonst Auswahl in der Zeile
  const grouped = !!r && (() => { const g = linkedTables(d, r); return g.tableIds.length > 1 || g.reservations.length > 1; })();
  const addSelect = (chip: boolean) => r && (
    <select className={chip ? 'gs-add' : undefined} style={chip ? undefined : { width: 'auto' }} value="" aria-label="Tisch dazunehmen"
      onChange={e => e.target.value && run(saveChecked({ ...r, tableIds: [...r.tableIds, e.target.value] }, r, ['Tische zusammengelegt', `${r.name} + ${byId(d.tables, e.target.value)?.name}`]))}>
      <option value="">{chip ? '+ Tisch dazunehmen' : 'Tisch dazunehmen…'}</option>
      {addT.map(({ x, why }) => <option key={x.id} value={x.id} disabled={!!why}>{x.name} ({x.maxPersons}P){why ? ` – ${why}` : ''}</option>)}
    </select>
  );

  return (
    <Modal title={'Tisch ' + tb.name} onClose={closeDialog} footer={<>
      {edit && (block
        ? <button className="btn" onClick={async () => { if (await store.remove('blocks', [block.id], ['Tischsperre aufgehoben', tb.name])) closeDialog(); }}>Sperre aufheben</button>
        : <button className="btn" onClick={() => openDialog({ type: 'block', tableId: tb.id })}>Tisch sperren</button>)}
      <span className="spacer" />
      {r && edit && <button className="btn primary" onClick={() => openDialog({ type: 'reservation', r })}>Reservierung bearbeiten</button>}
      <button className="btn" onClick={closeDialog}>Schließen</button></>}>
      <p className="muted" style={{ marginTop: 0 }}>{tb.minPersons}–{tb.maxPersons} Personen · {byId(d.rooms, tb.roomId)?.name}{station ? ' · ' + station.name : ''}
        {tb.features.length > 0 && <><br />{tb.features.map(t).join(', ')}</>} · Status: <b>{tableLook(d.venue, s).label}</b></p>
      {r && <GroupSummary r={r} edit={edit && grouped ? {
        add: addSelect(true),
        detach: id => { const p = saveChecked({ ...r, tableIds: r.tableIds.filter(x => x !== id) }, r, ['Tisch abgetrennt', `${r.name} – ${byId(d.tables, id)?.name}`]); if (id === tb.id) run(p); },
        dissolve: () => run(saveChecked({ ...r, tableIds: [tb.id] }, r, ['Gruppe aufgelöst', `${r.name} → ${tb.name}`]))
      } : undefined} />}
      {r && <ResDetails r={r} />}
      {r && canStatus(role) && <StatusButtons r={r} />}
      {r && edit && (
        <div className="row mt12">
          <select style={{ width: 'auto' }} value="" aria-label="Umsetzen an" onChange={e => { const to = e.target.value; if (to) run(saveChecked({ ...r, tableIds: r.tableIds.map(x => (x === tb.id ? to : x)) }, r, ['Tisch gewechselt', `${r.name} → ${byId(d.tables, to)?.name}`])); }}>
            <option value="">Umsetzen an…</option>
            {freeT.map(x => <option key={x.id} value={x.id}>{x.name} ({x.maxPersons}P, {byId(d.rooms, x.roomId)?.name})</option>)}
          </select>
          {!grouped && addSelect(false)}
        </div>
      )}
      {!r && !block && edit && (
        <div className="row">
          <button className="btn primary" onClick={() => openDialog({ type: 'walkin', tableId: tb.id })}><PersonStanding />Walk-in hier platzieren</button>
          <button className="btn" onClick={() => {
            const svc = byId(d.services, serviceId);
            openDialog({ type: 'reservation', preset: { tableIds: [tb.id], serviceId, time: fromMin(Math.max(toMin(svc?.start), Math.ceil(ui.time / 15) * 15)) } });
          }}><Plus />Reservierung für diesen Tisch</button>
        </div>
      )}
      {waiting.length > 0 && <>
        <h4 style={{ margin: '16px 0 6px' }}>Ohne Tisch – hier platzieren</h4>
        <div className="sugg">{waiting.map(x => (
          <button key={x.id} className="btn" onClick={() => run(saveChecked({ ...x, tableIds: [tb.id] }, x, ['Tisch zugewiesen', `${x.name} → ${tb.name}`]))}>
            {x.time} · {x.name} · {persons(x)}P{persons(x) > tb.maxPersons ? ' ⚠' : ''}</button>))}</div>
      </>}
      {block && <div className="warnbox">Gesperrt: {block.reason || '–'}</div>}
      <h4 style={{ margin: '16px 0 6px' }}>{ui.date === today() ? 'Heute' : fmtDate(ui.date)} an diesem Tisch</h4>
      {dayRes.length ? dayRes.map(x => (
        <div key={x.id} className="row" style={{ fontSize: 13, padding: '3px 0' }}>
          <b>{x.time}–{fromMin(resEnd(x))}</b> {x.name} · {persons(x)}P <span className="badge st" style={{ background: statusInfo(d.venue, x).color }}><StatusIcon icon={statusInfo(d.venue, x).icon} />{statusInfo(d.venue, x).label}</span>
        </div>)) : <p className="muted">Keine Reservierungen.</p>}
    </Modal>
  );
}

export function ResInfo({ id }: { id: string }) {
  const d = useData();
  const role = useApp(s => s.user!.role);
  const r = byId(d.reservations, id);
  if (!r) return null;
  return (
    <Modal title={r.name} onClose={closeDialog} footer={<button className="btn" onClick={closeDialog}>Schließen</button>}>
      <p style={{ marginTop: 0 }}>{fmtDate(r.date)}</p>
      <ResDetails r={r} />
      {canStatus(role) && <StatusButtons r={r} />}
    </Modal>
  );
}

export function WalkIn({ tableId }: { tableId?: string }) {
  const d = useData();
  const ui = useUi();
  const serviceId = useServiceId();
  const roomId = useRoomId();
  const store = useApp();
  const [p, setP] = useState(2);
  const [name, setName] = useState('');
  const fixed = byId(d.tables, tableId);
  const start = Math.round((ui.date === today() ? nowMin() : ui.time) / 5) * 5;
  const draft: Reservation = {
    id: newId(), date: ui.date, serviceId, time: fromMin(start), duration: untilEnd(d, serviceId, fromMin(start)), adults: p, children: 0, name: '',
    phone: '', email: '', occasion: '', allergies: '', allergens: [], notes: '', highchair: false, vip: false, source: 'Walk-in', status: 'platziert', wishes: [],
    stayId: null, manualTable: false, seriesId: null, seatedAt: nowMin(), finishedAt: null, tableIds: []
  };
  // Walk-ins dürfen auch Tische nutzen, die später reserviert sind – die Dauer wird dann gekürzt (min. 30 Min.)
  const options = (fixed ? [{ ids: [fixed.id] }] : suggestTables(d, { ...draft, duration: 30 }, roomId, 8)).map(s => {
    const free = freeMinutes(d, s.ids, draft.date, start);
    return { ids: s.ids, duration: Math.min(draft.duration, free), free };
  }).filter(o => o.duration >= 30 && !o.ids.some(id => isBlocked(d, id, draft.date, serviceId)));

  async function place(o: { ids: string[]; duration: number }) {
    const r = { ...draft, name: name.trim() || 'Walk-in', tableIds: o.ids, duration: o.duration };
    if (await saveChecked(r, undefined, ['Walk-in platziert', `${r.name} ${p}P → ${tableNames(d, o.ids)}`], 'Trotzdem platzieren')) closeDialog();
  }
  return (
    <Modal title={'Walk-in' + (fixed ? ' an ' + fixed.name : '')} onClose={closeDialog} footer={<button className="btn" onClick={closeDialog}>Abbrechen</button>}>
      <div className="row" style={{ justifyContent: 'center', gap: 16 }}>
        <button className="btn" style={{ minWidth: 60 }} onClick={() => setP(Math.max(1, p - 1))} aria-label="weniger"><Minus /></button>
        <b style={{ fontSize: 36, minWidth: 50, textAlign: 'center' }}>{p}</b>
        <button className="btn" style={{ minWidth: 60 }} onClick={() => setP(Math.min(40, p + 1))} aria-label="mehr"><Plus /></button>
        <span className="muted">Personen</span>
      </div>
      <label className="mt12">Name (optional)<input value={name} placeholder="Walk-in" onChange={e => setName(e.target.value)} /></label>
      <h4 style={{ margin: '14px 0 6px' }}>{fixed ? 'Tisch' : 'Freie Tische (beste Passung zuerst)'}</h4>
      <div className="sugg">{options.length ? options.map((o, i) => (
        <button key={o.ids.join()} className={'btn' + (i === 0 ? ' primary' : '')} onClick={() => place(o)} disabled={store.saving > 0}>
          {tableNames(d, o.ids)} ({capacity(d, o.ids).max}P){o.free < Infinity && o.free < draft.duration ? ` · frei bis ${fromMin(start + o.free)}` : ''}
        </button>)) : <span className="warnbox">Aktuell kein passender Tisch frei.</span>}</div>
    </Modal>
  );
}

export function BlockDialog({ tableId }: { tableId: string }) {
  const d = useData();
  const ui = useUi();
  const serviceId = useServiceId();
  const store = useApp();
  const tb = byId(d.tables, tableId);
  const [date, setDate] = useState(ui.date);
  const [svc, setSvc] = useState<string>(serviceId);
  const [reason, setReason] = useState('');
  if (!tb) return null;
  return (
    <Modal title={`Tisch ${tb.name} sperren`} onClose={closeDialog} width={520} footer={<>
      <button className="btn" onClick={closeDialog}>Abbrechen</button>
      <button className="btn primary" onClick={async () => {
        const busy = d.reservations.filter(r => r.date === date && r.tableIds.includes(tb.id) && (!svc || r.serviceId === svc) && !SEATED_STATES.includes(r.status) && r.status !== 'abgeschlossen' && r.status !== 'storniert');
        if (await store.upsert('blocks', [{ id: newId(), tableId: tb.id, date, serviceId: svc || null, reason }], ['Tisch gesperrt', `${tb.name} ${date}`])) {
          if (busy.length) toast(`Hinweis: ${busy.length} Reservierung(en) an diesem Tisch – bitte umsetzen`, 'err'); else toast('Gesperrt');
          closeDialog();
        }
      }}>Sperren</button></>}>
      <div className="grid2">
        <label>Datum<input type="date" value={date} onChange={e => setDate(e.target.value)} /></label>
        <label>Service<select value={svc} onChange={e => setSvc(e.target.value)}><option value="">ganzer Tag</option>{d.services.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
      </div>
      <label className="mt8">Grund<input value={reason} placeholder="z. B. defekt, Event, Personal" onChange={e => setReason(e.target.value)} /></label>
    </Modal>
  );
}
