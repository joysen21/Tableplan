/** Raumplan als SVG – gemeinsam für Live-Plan, Hotel-Zuweisung, Editor und Druck */
import type { PointerEvent as RPE, Ref } from 'react';
import { hasAllergy } from '../domain/menu';
import { byId, persons, planGroups, type TableStatus } from '../domain/logic';
import { PLAN_BASES, pickableStatuses, tableLook, type TableLook } from '../domain/statuses';
import { roomNosAt } from '../domain/guestMenu';
import { useData } from '../store/hooks';
import { StatusIcon } from './StatusIcon';
import type { Decor, DiningTable, Room, VenueData } from '../domain/types';

interface Props {
  data: VenueData; room: Room; mode: 'live' | 'edit' | 'assign';
  status?: (tb: DiningTable) => TableStatus;
  /** eigene Einfärbung statt des Reservierungs-Status (z. B. Gang-Stand im Pass-Plan) */
  look?: (tb: DiningTable) => TableLook;
  /** nur Name und Zimmernummer (Pass) – ohne Uhrzeit und Personenzahl */
  nameOnly?: boolean;
  sel?: string | null; highlight?: Set<string>; showStations?: boolean;
  onTableDown?: (e: RPE, tb: DiningTable) => void;
  onDecorDown?: (e: RPE, d: Decor) => void;
  onBackgroundDown?: (e: RPE) => void;
  onResizeDown?: (e: RPE, tb: DiningTable) => void;
  svgRef?: Ref<SVGSVGElement>;
}

function Chairs({ tb }: { tb: DiningTable }) {
  const n = tb.maxPersons, w = tb.width, h = tb.height, pts: [number, number][] = [];
  let bench: JSX.Element | null = null;
  if (tb.shape === 'round') {
    const rx = w / 2 + 10, ry = h / 2 + 10;
    for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (i * 2 * Math.PI) / n; pts.push([Math.cos(a) * rx, Math.sin(a) * ry]); }
  } else if (tb.shape === 'square' && n > 2 && n <= 4) {
    pts.push(...([[0, -h / 2 - 10], [w / 2 + 10, 0], [0, h / 2 + 10], [-w / 2 - 10, 0]] as [number, number][]).slice(0, n));
  } else {
    const horiz = w >= h, len = horiz ? w : h, other = (horiz ? h : w) / 2 + 10;
    const sides = tb.shape === 'bench' ? [n, 0] : [Math.ceil(n / 2), Math.floor(n / 2)];
    sides.forEach((k, s) => { for (let i = 0; i < k; i++) { const pos = -len / 2 + (len * (i + 0.5)) / k, off = s ? other : -other; pts.push(horiz ? [pos, off] : [off, pos]); } });
    if (tb.shape === 'bench') bench = horiz ? <rect x={-w / 2} y={h / 2 + 2} width={w} height={12} rx={4} className="benchseat" />
      : <rect x={w / 2 + 2} y={-h / 2} width={12} height={h} rx={4} className="benchseat" />;
  }
  return <g className="chairs">{pts.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={7} className="chair" />)}{bench}</g>;
}

function DecorShape({ d, sel, onDown }: { d: Decor; sel: boolean; onDown?: (e: RPE) => void }) {
  const w = d.width, h = d.height;
  const body: Record<string, JSX.Element | null> = {
    wall: <rect x={-w / 2} y={-h / 2} width={w} height={h} fill="var(--decor)" />,
    door: <rect x={-w / 2} y={-h / 2} width={w} height={h} fill="none" stroke="var(--hl)" strokeWidth={3} strokeDasharray="6 4" />,
    bar: <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={8} fill="var(--decor)" />,
    buffet: <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={6} fill="var(--decor)" opacity={0.7} />,
    column: <rect x={-w / 2} y={-h / 2} width={w} height={h} fill="var(--decor)" />,
    plant: <circle r={w / 2} fill="#2da44e" opacity={0.35} />,
    label: <rect x={-w / 2} y={-h / 2} width={w} height={h} fill="transparent" />
  };
  return (
    <g data-decor-id={d.id} transform={`translate(${d.x} ${d.y}) rotate(${d.rotation || 0})`} onPointerDown={onDown} style={onDown ? { cursor: 'move' } : undefined}>
      {body[d.kind]}
      {d.label && <text textAnchor="middle" dy={4} fontSize={13} fill="var(--muted)" pointerEvents="none">{d.label}</text>}
      {sel && <rect x={-w / 2 - 4} y={-h / 2 - 4} width={w + 8} height={h + 8} fill="none" stroke="var(--hl)" strokeDasharray="4 3" />}
    </g>
  );
}

export function FloorPlan(p: Props) {
  const { data, room, mode } = p;
  const tables = data.tables.filter(x => x.roomId === room.id);
  const decor = data.decor.filter(x => x.roomId === room.id);
  const st = (tb: DiningTable): TableStatus => (p.status ? p.status(tb) : { st: 'frei' });
  // zusammengelegte Tische: violetter Rahmen um die Gruppe (oder Linie, wenn die Tische auseinander stehen) + Personen/Plätze
  const lines: JSX.Element[] = [], labels: JSX.Element[] = [];
  if (p.status && mode !== 'edit') {
    for (const g of planGroups(data, tables, st)) {
      const pts = g.tableIds.map(id => byId(data.tables, id)).filter(x => x && x.roomId === room.id) as DiningTable[];
      if (!pts.length) continue;
      const key = g.tableIds.join('-'), b = pts.map(tableBox);
      const box = { x1: Math.min(...b.map(x => x.x1)), y1: Math.min(...b.map(x => x.y1)), x2: Math.max(...b.map(x => x.x2)), y2: Math.max(...b.map(x => x.y2)) };
      // nah beieinander = jeder Tisch höchstens 70 px vom nächsten Gruppentisch entfernt
      const near = pts.length > 1 && b.every((x, i) => b.some((y, j) => j !== i && gap(x, y) <= 70));
      const on = !!p.sel && g.tableIds.includes(p.sel);
      const pad = 18;
      if (near) lines.push(<rect key={key} className="plan-group" x={box.x1 - pad} y={box.y1 - pad} width={box.x2 - box.x1 + 2 * pad} height={box.y2 - box.y1 + 2 * pad} rx={16}
        fill="var(--link-soft)" stroke="var(--link)" strokeWidth={on ? 4 : 2.5} strokeDasharray={on ? undefined : '8 6'} />);
      // Brücke (nah) bzw. Linie (auseinander) zwischen den Tischen – liegt unter den Tischen, sichtbar nur dazwischen
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1], c = pts.slice(0, i).reduce((m, x) => (dist(x, pts[i]) < dist(m, pts[i]) ? x : m), a);
        lines.push(<line key={key + i} x1={c.x} y1={c.y} x2={pts[i].x} y2={pts[i].y} stroke="var(--link)" strokeLinecap="round"
          strokeWidth={near ? 9 : on ? 5 : 4} strokeDasharray={near ? undefined : '10 7'} />);
      }
      const lx = (box.x1 + box.x2) / 2, ly = Math.max(14, box.y1 - pad), txt = `${g.persons} / ${g.max} P`, lw = 30 + txt.length * 7;
      labels.push(<g key={key} className="plan-group-label" transform={`translate(${lx} ${ly})`} pointerEvents="none" aria-label={`Zusammengelegt, ${txt}`}>
        <rect x={-lw / 2} y={-11} width={lw} height={22} rx={11} fill={g.persons > g.max ? 'var(--danger)' : 'var(--link)'} />
        <g transform={`translate(${-lw / 2 + 8} -6)`}><path d={LINK_PATH} fill="none" stroke="#fff" strokeWidth={2.4} strokeLinecap="round" transform="scale(.5)" /></g>
        <text x={9} y={4} textAnchor="middle" fill="#fff" fontSize={12} fontWeight={700}>{txt}</text>
      </g>);
    }
  }
  return (
    <svg className={'plan mode-' + mode} viewBox={`0 0 ${room.width} ${room.height}`} ref={p.svgRef} onPointerDown={e => { if (e.target === e.currentTarget || (e.target as Element).classList.contains('plan-bg')) p.onBackgroundDown?.(e); }}>
      <style>{'.chair{fill:var(--panel);stroke:var(--muted);stroke-width:1.5}.benchseat{fill:var(--decor)}.tbody{stroke:rgba(0,0,0,.25);stroke-width:1.5}.tbody.alert{stroke:var(--danger);stroke-width:4}'}</style>
      <defs><pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" stroke="var(--plan-grid)" strokeWidth={1} /></pattern></defs>
      <rect className="plan-bg" width={room.width} height={room.height} fill="url(#grid)" />
      {room.backgroundUrl && <image className="plan-bg" href={room.backgroundUrl} x={0} y={0} width={room.width} height={room.height} preserveAspectRatio="xMidYMid meet" opacity={mode === 'edit' ? 0.55 : 0.35} />}
      {decor.map(d => <DecorShape key={d.id} d={d} sel={mode === 'edit' && p.sel === d.id} onDown={p.onDecorDown ? e => p.onDecorDown!(e, d) : undefined} />)}
      {lines}
      {tables.map(tb => {
        const s = st(tb);
        // Farbe und Bezeichnung = Reservierungs-Status aus den Einstellungen (wie in der Legende)
        const look = p.look ? p.look(tb) : tableLook(data.venue, s);
        const fill = look.fill, light = s.st === 'frei' || look.faded;
        const station = byId(data.stations, tb.stationId);
        const sel = p.sel === tb.id, hl = p.highlight?.has(tb.id);
        const w = tb.width, h = tb.height, col = light ? 'var(--text)' : '#fff';
        const lineEls: JSX.Element[] = [<tspan key="n" x={0} fontWeight={700} fontSize={14}>{tb.name} {look.mark}</tspan>];
        const small = Math.min(w, h) < 66, maxLen = small ? 7 : 12;
        const r = s.r || (mode === 'assign' ? s.next : undefined);
        if (mode !== 'edit' && r && s.r) {
          const nm = r.name.split(' · ')[0], more = s.more ? ` +${s.more}` : '', len = maxLen - more.length;
          lineEls.push(<tspan key="a" x={0} dy={14} fontSize={11}>{nm.length > len ? nm.slice(0, len - 1) + '…' : nm}{more}</tspan>);
          // Zimmernummern der Hotelgäste am Tisch (zusätzlich zum Namen)
          const nos = mode === 'live' ? roomNosAt(data, tb.id, r) : [];
          if (nos.length) lineEls.push(<tspan key="z" x={0} dy={13} fontSize={small ? 10 : 11} fontWeight={700}>Zi. {nos.join('/')}{p.nameOnly && hasAllergy(r) ? ' ⚠' : ''}</tspan>);
          if (!p.nameOnly) lineEls.push(small
            ? <tspan key="b" x={0} dy={13} fontSize={10}>{persons(r)}P{r.stayId ? '⌂' : ''}{hasAllergy(r) ? '⚠' : ''}</tspan>
            : <tspan key="b" x={0} dy={13} fontSize={11}>{r.time} · {persons(r)}P{r.stayId ? ' ⌂' : ''}{hasAllergy(r) ? ' ⚠' : ''}{r.vip ? ' ★' : ''}</tspan>);
        } else if (mode !== 'edit' && s.next) {
          lineEls.push(<tspan key="a" x={0} dy={14} fontSize={11} opacity={0.8}>ab {s.next.time}</tspan>);
        } else if (!p.nameOnly) lineEls.push(<tspan key="a" x={0} dy={14} fontSize={11} opacity={0.7}>{tb.minPersons}–{tb.maxPersons} P</tspan>);
        const dy = -((lineEls.length - 1) * 13) / 2 + 4;
        const outline = p.showStations && station ? (tb.shape === 'round'
          ? <ellipse rx={w / 2 + 3} ry={h / 2 + 3} fill="none" stroke={station.color} strokeWidth={4} />
          : <rect x={-w / 2 - 3} y={-h / 2 - 3} width={w + 6} height={h + 6} rx={9} fill="none" stroke={station.color} strokeWidth={4} />) : null;
        return (
          <g key={tb.id} className="tb" data-table-id={tb.id} transform={`translate(${tb.x} ${tb.y}) rotate(${tb.rotation || 0})`}
            style={{ cursor: mode === 'edit' ? 'move' : 'pointer' }} onPointerDown={p.onTableDown ? e => p.onTableDown!(e, tb) : undefined}
            aria-label={`Tisch ${tb.name}, ${look.label}`}>
            {(sel || hl) && <rect x={-w / 2 - 16} y={-h / 2 - 16} width={w + 32} height={h + 32} rx={12} fill="none" stroke={hl ? 'var(--hotel)' : 'var(--hl)'} strokeWidth={3} strokeDasharray="6 4" />}
            {tb.chairs !== false && <Chairs tb={tb} />}
            {outline}
            {tb.shape === 'round'
              ? <ellipse rx={w / 2} ry={h / 2} fill={fill} fillOpacity={look.faded ? 0.4 : 1} className={'tbody' + (look.alert ? ' alert' : '')} />
              : <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={7} fill={fill} fillOpacity={look.faded ? 0.4 : 1} className={'tbody' + (look.alert ? ' alert' : '')} />}
            <text textAnchor="middle" y={dy} fill={col} transform={`rotate(${-(tb.rotation || 0)})`} pointerEvents="none">{lineEls}</text>
            {mode === 'edit' && sel && p.onResizeDown && <rect x={w / 2 - 6} y={h / 2 - 6} width={14} height={14} fill="var(--hl)" style={{ cursor: 'nwse-resize' }} onPointerDown={e => { e.stopPropagation(); p.onResizeDown!(e, tb); }} />}
          </g>
        );
      })}
      {labels}
    </svg>
  );
}

/** Ketten-Symbol (lucide „link-2“, 24er Raster) für das Gruppen-Etikett im Plan */
const LINK_PATH = 'M9 17H7A5 5 0 0 1 7 7h2M15 7h2a5 5 0 1 1 0 10h-2M8 12h8';
const dist = (a: DiningTable, b: DiningTable) => Math.hypot(a.x - b.x, a.y - b.y);
/** Umriss eines (gedrehten) Tisches als achsenparalleles Rechteck, Stühle mitgerechnet */
function tableBox(tb: DiningTable) {
  const a = ((tb.rotation || 0) * Math.PI) / 180, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a));
  const hw = (tb.width / 2) * c + (tb.height / 2) * s + 8, hh = (tb.width / 2) * s + (tb.height / 2) * c + 8;
  return { x1: tb.x - hw, y1: tb.y - hh, x2: tb.x + hw, y2: tb.y + hh };
}
const gap = (a: ReturnType<typeof tableBox>, b: ReturnType<typeof tableBox>) =>
  Math.hypot(Math.max(0, a.x1 - b.x2, b.x1 - a.x2), Math.max(0, a.y1 - b.y2, b.y1 - a.y2));

/** Legende = die Reservierungs-Status aus den Einstellungen (Bezeichnung, Farbe, Symbol), dazu Frei/Gesperrt und Hinweise */
export function Legend() {
  const d = useData();
  const list = pickableStatuses(d.venue.statusConfig).filter(o => PLAN_BASES.includes(o.base) && !o.hidden);
  return (
    <div className="legend">
      <span><i style={{ background: 'var(--st-frei)' }} />Frei</span>
      {list.map(o => <span key={o.key}><i style={{ background: o.color }} /><StatusIcon icon={o.icon} />{o.label}</span>)}
      <span><i style={{ background: 'var(--st-gesperrt)' }} />✕ Gesperrt</span>
      <span><i className="faded" />⏳ kommt bald</span>
      <span><i className="alert" />! überfällig · ⌛ Zeit überzogen</span>
      <span>⌂ Hotelgast</span><span>⚠ Allergie</span><span>★ VIP</span>
    </div>
  );
}
