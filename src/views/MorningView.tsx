/** Modul Morgenpost: tägliche Hauszeitung für Hotelgäste als ein A4-Blatt.
 *  Reiter „Tagesausgabe“ (Datum wählen, für diesen Tag ändern, drucken) und „Vorlagen“ (Tag 1–28, danach wieder von vorn).
 *  Datum, Menü des Abends (vegetarisch zuletzt), Namenstag, Wetter und QR-Code zur Menüwahl kommen automatisch. */
import { useEffect, useState } from 'react';
import {
  ChevronLeft, ChevronRight, Cloud, CloudDrizzle, CloudFog, CloudLightning, CloudRain, CloudSnow, CloudSun, Newspaper, Plus, Printer, RotateCcw, Sun, Trash2, Upload, X,
  type LucideIcon
} from '../ui/icons';
import { repo } from '../data';
import { newId } from '../domain/demo';
import { guestUrl } from '../domain/guestMenu';
import {
  CYCLE_DAYS, EMPTY_CONTENT, issueContent, longDate, morningMenu, morningSettings, nameday, nextDateOfDay, weatherLook, weatherText, weekdayShort,
  type MenuBlock, type WeatherDay, type WeatherIcon
} from '../domain/morning';
import type { MorningContent, MorningEvent } from '../domain/types';
import { QrSvg } from '../forms/GuestMenuForms';
import { addDays, today } from '../lib/time';
import { useForecast } from '../lib/weather';
import { useApp } from '../store/app';
import { useData } from '../store/hooks';
import { confirmDialog, toast } from '../ui/notify';

type Tab = 'ausgabe' | 'vorlagen';
const WX_ICON: Record<WeatherIcon, LucideIcon> = { sonne: Sun, heiter: CloudSun, wolken: Cloud, nebel: CloudFog, niesel: CloudDrizzle, regen: CloudRain, schnee: CloudSnow, gewitter: CloudLightning };
const MAX_EVENTS = 3;

export function MorningView() {
  const d = useData();
  const [tab, setTab] = useState<Tab>('ausgabe');
  const [date, setDate] = useState(today());
  const ms = morningSettings(d.venue);
  const [tplDay, setTplDay] = useState(() => issueContent(d, today()).day);
  return (
    <div className="mp">
      <div className="row mp-head no-print">
        <div className="seg" role="tablist" aria-label="Morgenpost">
          <button role="tab" className="btn" aria-selected={tab === 'ausgabe'} aria-pressed={tab === 'ausgabe'} onClick={() => setTab('ausgabe')}>Tagesausgabe</button>
          <button role="tab" className="btn" aria-selected={tab === 'vorlagen'} aria-pressed={tab === 'vorlagen'} onClick={() => setTab('vorlagen')}>Vorlagen (Tag 1–{CYCLE_DAYS})</button>
        </div>
        <span className="spacer" />
        <button className="btn primary" onClick={() => window.print()}><Printer />Drucken</button>
      </div>
      {tab === 'ausgabe'
        ? <IssueEditor date={date} setDate={setDate} />
        : <TemplateEditor day={tplDay} setDay={setTplDay} previewDate={nextDateOfDay(tplDay, today(), ms.cycleStart)} />}
    </div>
  );
}

/* ---------------------------------------------------------------- Tagesausgabe */
function IssueEditor({ date, setDate }: { date: string; setDate: (s: string) => void }) {
  const d = useData();
  const store = useApp();
  const { content, day, changed } = issueContent(d, date);
  const tpl = { ...EMPTY_CONTENT, ...(d.morningTemplates.find(t => t.day === day)?.content ?? {}) };
  const issue = d.morningIssues.find(i => i.date === date);
  const [draft, setDraft] = useState<MorningContent>(content);
  const key = JSON.stringify(content);
  useEffect(() => setDraft(JSON.parse(key)), [key, date]);
  const dirty = JSON.stringify(draft) !== key;

  async function save() {
    // nur gespeichert, was von der Vorlage abweicht – spätere Änderungen an der Vorlage kommen sonst trotzdem an
    const patch: Partial<MorningContent> = {};
    for (const k of Object.keys(draft) as (keyof MorningContent)[])
      if (JSON.stringify(draft[k] ?? '') !== JSON.stringify((tpl as MorningContent)[k] ?? '')) (patch as any)[k] = draft[k];
    const ok = Object.keys(patch).length
      ? await store.upsert('morningIssues', [{ id: issue?.id ?? newId(), date, content: patch }], ['Morgenpost geändert', longDate(date)])
      : issue ? await store.remove('morningIssues', [issue.id], ['Morgenpost auf Vorlage zurückgesetzt', longDate(date)]) : true;
    if (ok) toast('Gespeichert');
  }
  async function reset() {
    if (!issue || !(await confirmDialog('Auf Vorlage zurücksetzen?', [`Alle Änderungen für ${longDate(date)} gehen verloren.`], 'Zurücksetzen', true))) return;
    if (await store.remove('morningIssues', [issue.id], ['Morgenpost auf Vorlage zurückgesetzt', longDate(date)])) toast('Vorlage Tag ' + day + ' gilt wieder');
  }
  return (
    <div className="mp-work">
      <section className="panel mp-form no-print" aria-label="Ausgabe bearbeiten">
        <div className="mp-datebar">
          <button className="btn icon" aria-label="Vorheriger Tag" onClick={() => setDate(addDays(date, -1))}><ChevronLeft /></button>
          <input type="date" value={date} aria-label="Datum der Ausgabe" onChange={e => e.target.value && setDate(e.target.value)} />
          <button className="btn icon" aria-label="Nächster Tag" onClick={() => setDate(addDays(date, 1))}><ChevronRight /></button>
          <button className="btn small" onClick={() => setDate(today())}>Heute</button>
          <button className="btn small" onClick={() => setDate(addDays(today(), 1))}>Morgen</button>
        </div>
        <p className="muted mp-dayinfo">{longDate(date)} · <b>Tag {day} von {CYCLE_DAYS}</b>
          {changed.length > 0 ? <span className="badge warn">für diesen Tag geändert</span> : <span className="badge">wie Vorlage</span>}</p>
        <ContentFields value={draft} onChange={setDraft} base={tpl} daily date={date} />
        <div className="row mp-actions">
          {issue && <button className="btn" onClick={reset}><RotateCcw />Auf Vorlage zurücksetzen</button>}
          <span className="spacer" />
          <button className="btn primary" disabled={!dirty} onClick={save}>Speichern</button>
        </div>
        <p className="muted mp-hint">Änderungen hier gelten nur für {longDate(date)}. Für alle {CYCLE_DAYS} Tage später: Reiter „Vorlagen“.</p>
      </section>
      <SheetPreview date={date} c={draft} />
    </div>
  );
}

/* ---------------------------------------------------------------- Vorlagen Tag 1–28 */
function TemplateEditor({ day, setDay, previewDate }: { day: number; setDay: (n: number) => void; previewDate: string }) {
  const d = useData();
  const store = useApp();
  const tpl = d.morningTemplates.find(t => t.day === day);
  const content: MorningContent = { ...EMPTY_CONTENT, ...(tpl?.content ?? {}) };
  const [draft, setDraft] = useState<MorningContent>(content);
  const key = JSON.stringify(content);
  useEffect(() => setDraft(JSON.parse(key)), [key, day]);
  const dirty = JSON.stringify(draft) !== key;
  const filled = new Set(d.morningTemplates.filter(t => t.content.tipTitle || t.content.quote).map(t => t.day));
  async function save() {
    const { nameday: _n, weatherText: _w, ...c } = draft;
    if (await store.upsert('morningTemplates', [{ id: tpl?.id ?? newId(), day, content: c }], ['Morgenpost-Vorlage gespeichert', `Tag ${day}`])) toast('Vorlage gespeichert');
  }
  async function copyFrom(src: number) {
    const s = d.morningTemplates.find(t => t.day === src);
    if (s) setDraft({ ...EMPTY_CONTENT, ...s.content });
  }
  return (
    <div className="mp-work">
      <section className="panel mp-form no-print" aria-label="Vorlage bearbeiten">
        <div className="mp-days" role="group" aria-label="Tag im Zyklus">
          {Array.from({ length: CYCLE_DAYS }, (_, i) => i + 1).map(n => (
            <button key={n} className={'btn small' + (filled.has(n) ? ' filled' : '')} aria-pressed={n === day} title={filled.has(n) ? 'Vorlage ausgefüllt' : 'Noch leer'} onClick={() => setDay(n)}>{n}</button>))}
        </div>
        <p className="muted mp-dayinfo"><b>Vorlage Tag {day}</b> · nächste Ausgabe: {longDate(previewDate)}
          {d.morningTemplates.length > 0 && <select className="mp-copy" value="" aria-label="Inhalt übernehmen von" onChange={e => e.target.value && copyFrom(+e.target.value)}>
            <option value="">Übernehmen von …</option>
            {d.morningTemplates.filter(t => t.day !== day).sort((a, b) => a.day - b.day).map(t => <option key={t.id} value={t.day}>Tag {t.day}{t.content.tipTitle ? ` – ${t.content.tipTitle}` : ''}</option>)}
          </select>}</p>
        <ContentFields value={draft} onChange={setDraft} base={EMPTY_CONTENT} />
        <div className="row mp-actions"><span className="spacer" /><button className="btn primary" disabled={!dirty} onClick={save}>Vorlage speichern</button></div>
      </section>
      <SheetPreview date={previewDate} c={draft} />
    </div>
  );
}

/* ---------------------------------------------------------------- Formularfelder */
function ContentFields({ value: v, onChange, base, daily, date }: { value: MorningContent; onChange: (c: MorningContent) => void; base: MorningContent; daily?: boolean; date?: string }) {
  const upd = (p: Partial<MorningContent>) => onChange({ ...v, ...p });
  const ev = v.events ?? [];
  const setEv = (i: number, p: Partial<MorningEvent>) => upd({ events: ev.map((x, j) => (j === i ? { ...x, ...p } : x)) });
  const ph = (k: keyof MorningContent) => (daily && typeof base[k] === 'string' && base[k] ? String(base[k]) : '');
  return (
    <div className="mp-fields">
      <fieldset><legend>Kopf</legend>
        <ImageField label="Titelbild" url={v.coverUrl} onChange={coverUrl => upd({ coverUrl })} />
        <label>Spruch des Tages<textarea rows={2} value={v.quote} placeholder={ph('quote')} onChange={e => upd({ quote: e.target.value })} /></label>
        <label>Von<input value={v.quoteBy} placeholder={ph('quoteBy') || 'z. B. Albert Schweitzer'} onChange={e => upd({ quoteBy: e.target.value })} /></label>
        {daily && <>
          <label>Namenstag<input value={v.nameday ?? ''} placeholder={`automatisch: ${nameday(date!) || '–'}`} onChange={e => upd({ nameday: e.target.value || undefined })} /></label>
          <label>Wettertext<input value={v.weatherText ?? ''} placeholder="leer = automatisch aus der Vorhersage" onChange={e => upd({ weatherText: e.target.value || undefined })} /></label>
        </>}
      </fieldset>
      <fieldset><legend>Tipp</legend>
        <div className="mp-2">
          <label>Überschrift<input value={v.tipLabel} placeholder="Tipp des Tages" onChange={e => upd({ tipLabel: e.target.value })} /></label>
          <label>Titel<input value={v.tipTitle} placeholder={ph('tipTitle') || 'z. B. Knottnkino Vöran'} onChange={e => upd({ tipTitle: e.target.value })} /></label>
        </div>
        <label>Text<textarea rows={5} value={v.tipText} onChange={e => upd({ tipText: e.target.value })} /></label>
        <label>Eckdaten<input value={v.tipFacts} placeholder="z. B. 1.513 m · 9,2 km · 2 Std. · mittelschwer" onChange={e => upd({ tipFacts: e.target.value })} /></label>
        <ImageField label="Bild zum Tipp" url={v.tipImage} onChange={tipImage => upd({ tipImage })} />
      </fieldset>
      <fieldset><legend>Veranstaltungen</legend>
        {ev.map((x, i) => (
          <div key={i} className="mp-event">
            <div className="mp-2">
              <label>Wann<input value={x.when} placeholder="z. B. Heute, 20 Uhr" onChange={e => setEv(i, { when: e.target.value })} /></label>
              <label>Titel<input value={x.title} onChange={e => setEv(i, { title: e.target.value })} /></label>
            </div>
            <label>Text<textarea rows={2} value={x.text} onChange={e => setEv(i, { text: e.target.value })} /></label>
            <div className="row">
              <ImageField label="Bild" url={x.image} onChange={image => setEv(i, { image })} />
              <span className="spacer" />
              <button className="btn small ghost" aria-label={`Veranstaltung ${i + 1} entfernen`} onClick={() => upd({ events: ev.filter((_, j) => j !== i) })}><Trash2 />Entfernen</button>
            </div>
          </div>
        ))}
        {ev.length < MAX_EVENTS && <button className="btn small" onClick={() => upd({ events: [...ev, { when: '', title: '', text: '', image: '' }] })}><Plus />Veranstaltung</button>}
      </fieldset>
      <fieldset><legend>Wein</legend>
        <label>Weinempfehlung<textarea rows={3} value={v.wine} placeholder={'z. B. Grüner Veltliner, Eisacktal · € 26,–\nVernatsch „Fass Nr. 9“, Girlan · € 25,–'} onChange={e => upd({ wine: e.target.value })} /></label>
      </fieldset>
    </div>
  );
}

function ImageField({ label, url, onChange }: { label: string; url: string; onChange: (url: string) => void }) {
  const d = useData();
  const [busy, setBusy] = useState(false);
  async function upload(f: File) {
    setBusy(true);
    try { onChange(await repo.uploadMorningImage(d.venue.id, f)); } catch (e: any) { toast(e.message, 'err'); }
    setBusy(false);
  }
  return (
    <div className="mp-img">
      {url ? <img src={url} alt="" /> : <span className="mp-img-empty" aria-hidden="true" />}
      <label className="btn small"><Upload />{busy ? 'Lädt …' : url ? `${label} ändern` : label}
        <input type="file" accept="image/*" className="hidden" aria-label={label} onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) upload(f); }} /></label>
      {url && <button className="btn small icon ghost" aria-label={`${label} entfernen`} onClick={() => onChange('')}><X /></button>}
    </div>
  );
}

/* ---------------------------------------------------------------- A4-Blatt */
function SheetPreview({ date, c }: { date: string; c: MorningContent }) {
  const d = useData();
  const ms = morningSettings(d.venue);
  const wx = useForecast(ms.lat, ms.lon, date);
  return (
    <div className="mp-preview" aria-label="Vorschau A4">
      <div className="mp-scale">
        <MorningSheet date={date} c={c} title={ms.title} place={ms.place} menu={morningMenu(d, date)} weather={wx}
          qr={d.venue.qrToken ? guestUrl(location.origin, d.venue.qrToken, repo.mode === 'demo') : ''} />
      </div>
    </div>
  );
}

export function MorningSheet({ date, c, title, place, menu, weather, qr }: {
  date: string; c: MorningContent; title: string; place: string; menu: MenuBlock[]; weather: WeatherDay[] | null; qr: string;
}) {
  const nd = c.nameday || nameday(date);
  const now = weather?.[0];
  const WxNow = now ? WX_ICON[weatherLook(now.code).icon] : Cloud;
  const wxText = c.weatherText || (now ? weatherText(now) : weather === null ? 'Wetter wird geladen …' : 'Die Vorhersage gibt es ab etwa zwei Wochen vor dem Tag.');
  const events = (c.events ?? []).filter(e => e.title || e.text);
  const wine = c.wine.split('\n').map(s => s.trim()).filter(Boolean);
  return (
    <article className="mp-sheet print-area" aria-label={`Morgenpost ${longDate(date)}`}>
      <header className={'mp-top' + (c.coverUrl ? '' : ' no-cover')}>
        <div className="mp-mast">
          <div><h1>{title}</h1><div className="mp-date">{longDate(date)}</div></div>
          <div className="mp-meta">
            {c.quote && <div className="mp-quote">„{c.quote}“{c.quoteBy && <small>– {c.quoteBy}</small>}</div>}
            {nd && <div className="mp-nameday"><div className="mp-kicker">Namenstag</div>{nd}</div>}
          </div>
        </div>
        {c.coverUrl && <img src={c.coverUrl} alt="" className="mp-cover" />}
      </header>

      <section className="mp-wx" aria-label="Wetter">
        <div className="mp-wx-now"><WxNow aria-hidden="true" /><div><b>{now ? `${Math.round(now.min)}° – ${Math.round(now.max)}°` : '–'}</b><span>{place} {date === today() ? 'heute' : weekdayShort(date)}</span></div></div>
        <p>{wxText}</p>
        <div className="mp-wx-days">{(weather ?? []).slice(1, 4).map(w => { const I = WX_ICON[weatherLook(w.code).icon]; return (
          <div key={w.date} className="mp-wx-day"><b>{weekdayShort(w.date)}</b><I aria-label={weatherLook(w.code).label} />{Math.round(w.min)}° / {Math.round(w.max)}°</div>); })}</div>
      </section>

      <section className="mp-mid">
        <div className="mp-tip">
          {(c.tipLabel || c.tipTitle) && <><div className="mp-kicker">{c.tipLabel}</div><h2>{c.tipTitle}</h2></>}
          <div className={c.tipImage ? 'mp-tip-body' : ''}>
            <div>{c.tipText.split(/\n+/).filter(Boolean).map((p, i) => <p key={i}>{p}</p>)}
              {c.tipFacts && <div className="mp-facts">{c.tipFacts}</div>}</div>
            {c.tipImage && <img src={c.tipImage} alt="" />}
          </div>
        </div>
        <div className="mp-events">
          {events.length > 0 && <><div className="mp-kicker">Veranstaltungstipps</div><h2>Heute &amp; morgen</h2></>}
          {events.map((e, i) => (
            <div key={i} className={'mp-ev' + (e.image ? '' : ' no-img')}>
              <div>{e.when && <div className="mp-when">{e.when}</div>}<b>{e.title}</b><p>{e.text}</p></div>
              {e.image && <img src={e.image} alt="" />}
            </div>))}
        </div>
      </section>

      <section className="mp-dinner">
        <div className="mp-qr">
          {qr ? <QrSvg text={qr} size={170} /> : <span className="muted">QR-Code: in den Einstellungen der Gäste-Speisekarte anlegen</span>}
          <b>Menü per Handy wählen</b>
          <span>QR-Code scannen, Zimmernummer eingeben – fertig.</span>
        </div>
        <div className="mp-menu">
          <div>
            <h2>Menü am Abend</h2>
            {menu.length ? menu.map((b, i) => (
              <div key={i} className="mp-course">
                {b.label ? <div className="mp-lbl">{b.label}</div> : i > 0 && <div className="mp-sep" aria-hidden="true">• • •</div>}
                {b.dishes.map((x, j) => <div key={j}>{j > 0 && <div className="mp-or">oder</div>}<p>{x.join(' | ')}</p></div>)}
              </div>)) : <p className="muted">Für diesen Abend ist noch kein Menü angelegt.</p>}
          </div>
          <div className="mp-foot">
            <div>{wine.length > 0 && <><div className="mp-kicker">Weinempfehlung</div>{wine.map((w, i) => <div key={i}>{w}</div>)}</>}</div>
            <div className="mp-room">Ihre Zimmernummer<i /></div>
          </div>
        </div>
      </section>
    </article>
  );
}

/** Einstellungen → Module → Morgenpost: Titel, Tag 1 des Zyklus (Wetter für Schenna) */
export function MorningSettingsFields() {
  const d = useData();
  const store = useApp();
  const cur = morningSettings(d.venue);
  const save = async (p: Partial<typeof cur>) => {
    const next = { ...d.venue.morningSettings, ...p };
    if (JSON.stringify(next) === JSON.stringify(d.venue.morningSettings ?? {})) return;
    if (await store.setMorningSettings(next)) toast('Gespeichert');
  };
  return (
    <div className="mt8 mp-settings">
      <label>Titel der Morgenpost<input defaultValue={cur.title} key={'t' + cur.title} onBlur={e => e.target.value.trim() && e.target.value.trim() !== cur.title && save({ title: e.target.value.trim() })} /></label>
      <label>Tag 1 des 28-Tage-Zyklus<input type="date" defaultValue={cur.cycleStart} key={'c' + cur.cycleStart} onChange={e => e.target.value && save({ cycleStart: e.target.value })} /></label>
      <p className="muted" style={{ fontSize: 12, margin: 0 }}><Newspaper style={{ width: 14, height: 14, verticalAlign: -2 }} /> Heute ist Tag {issueContent(d, today()).day} von {CYCLE_DAYS}. Wetter für {cur.place}.</p>
    </div>
  );
}
