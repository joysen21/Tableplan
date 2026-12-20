/**
 * Datenzugriff – Schnittstelle, die von der Supabase-Implementierung
 * und der Demo-Implementierung (Daten im Browser) erfüllt wird.
 */
import type {
  BoardDef, PassSettings, Absence, AuditEntry, Branding, Decor, Department, DiningTable, Dish, Ingredient, Layout, Member, Menu, MenuChoice, ModuleKey, OnDuty, Position, Publication,
  PublicRoster, RequestKind, RosterRequest, Reservation, Role, Room, RosterSettings, Service, Shift, ShiftTemplate, Staff, Station, StatusConfig, QrWindow, Stay, PassCall, Supplier, HotelResource, Therapy, Presence, Booking, DueGroup, DueItem, MorningTemplate, MorningIssue, MorningSettings, SupplierOrder, SupplierProduct, TableBlock, TableCombo, VenueData
} from '../domain/types';
import type { GuestMenuData } from '../domain/guestMenu';

export interface EntityMap {
  rooms: Room; stations: Station; tables: DiningTable; decor: Decor; combos: TableCombo; layouts: Layout; services: Service; blocks: TableBlock;
  ingredients: Ingredient; dishes: Dish; menus: Menu;
  /** Gäste-Auswahl per QR (nicht in ENTITY_KEYS: wird beim Einspielen einer Sicherung nicht übernommen) */
  menuChoices: MenuChoice;
  departments: Department; positions: Position; staff: Staff; shiftTemplates: ShiftTemplate;
  shifts: Shift; absences: Absence; publications: Publication;
  /** Anfragen vom Mitarbeiter-Link (nicht in ENTITY_KEYS: werden beim Einspielen einer Sicherung nicht übernommen) */
  requests: RosterRequest;
  /** Modul Bestellliste */
  suppliers: Supplier; supplierProducts: SupplierProduct; supplierOrders: SupplierOrder;
  /** Modul Pass + Chef (nicht in ENTITY_KEYS: Abrufe werden beim Einspielen einer Sicherung nicht übernommen) */
  passCalls: PassCall;
  /** Module Garage, Massage, Fahrrad */
  hotelResources: HotelResource; therapies: Therapy; presence: Presence; bookings: Booking;
  /** Modul Fälligkeiten */
  dueGroups: DueGroup; dueItems: DueItem;
  /** Modul Morgenpost */
  morningTemplates: MorningTemplate; morningIssues: MorningIssue;
}
export type EntityKey = keyof EntityMap;
export const ENTITY_KEYS: EntityKey[] = ['services', 'rooms', 'stations', 'tables', 'decor', 'combos', 'layouts', 'blocks', 'ingredients', 'dishes', 'menus',
  'departments', 'positions', 'staff', 'shiftTemplates', 'shifts', 'absences', 'publications'];
/** Tabellen des Dienstplan-Moduls (eigene Migrationen – fehlen sie, läuft der Rest der App trotzdem) */
export const ROSTER_BASE_KEYS: EntityKey[] = ['departments', 'positions', 'staff', 'shiftTemplates'];
export const ROSTER_PLAN_KEYS: EntityKey[] = ['shifts', 'absences', 'publications'];
export const ROSTER_KEYS: EntityKey[] = [...ROSTER_BASE_KEYS, ...ROSTER_PLAN_KEYS];
/** Tabellen des Moduls Bestellliste (eigene Migration – fehlt sie, läuft der Rest weiter) */
export const ORDER_KEYS: EntityKey[] = ['suppliers', 'supplierProducts', 'supplierOrders'];
/** Tabellen der Module Garage, Massage, Fahrrad (eigene Migration; Buchungen verweisen auf Aufenthalte) */
export const EXTRA_KEYS: EntityKey[] = ['hotelResources', 'therapies', 'presence', 'bookings'];
/** Tabellen des Moduls Fälligkeiten (eigene Migration) */
export const DUE_KEYS: EntityKey[] = ['dueGroups', 'dueItems'];
/** Tabellen des Moduls Morgenpost (eigene Migration) */
export const MORNING_KEYS: EntityKey[] = ['morningTemplates', 'morningIssues'];

export interface AuthUser { id: string; email: string }
export interface Membership { venueId: string; venueName: string; role: Role; name: string }

export type ChangeEvent =
  | { kind: EntityKey; type: 'upsert'; row: EntityMap[EntityKey] }
  | { kind: EntityKey | 'stays' | 'reservations'; type: 'delete'; id: string }
  | { kind: 'stays'; type: 'upsert'; row: Stay }
  | { kind: 'reservations'; type: 'upsert'; row: Omit<Reservation, 'tableIds'> }
  | { kind: 'reservation_tables'; type: 'link' | 'unlink'; reservationId: string; tableId: string }
  | { kind: 'audit'; type: 'insert'; row: AuditEntry }
  | { kind: 'venue'; type: 'upsert'; name: string; modules?: ModuleKey[]; rosterSettings?: Partial<RosterSettings>; branding?: Branding; statusConfig?: StatusConfig; moduleRoles?: Partial<Record<ModuleKey, Role[]>>; boardConfig?: BoardDef[]; passSettings?: PassSettings; morningSettings?: MorningSettings };

export type LiveState = 'connecting' | 'live' | 'down';

export type RepoErrorCode = 'overlap' | 'conflict' | 'forbidden' | 'network' | 'auth' | 'other';
export class RepoError extends Error {
  constructor(public code: RepoErrorCode, message: string) { super(message); }
}

export interface Repo {
  readonly mode: 'cloud' | 'demo';
  // Anmeldung
  getUser(): Promise<AuthUser | null>;
  signIn(email: string, password: string): Promise<AuthUser>;
  signOut(): Promise<void>;
  resetPassword(email: string): Promise<void>;
  updatePassword(password: string): Promise<void>;
  /** true, wenn die Seite über einen Einladungs-/Passwort-Link geöffnet wurde */
  needsPasswordSetup(): boolean;
  onSignedOut(cb: () => void): void;
  // Betriebe & Mitglieder
  memberships(): Promise<Membership[]>;
  createVenue(name: string): Promise<string>;
  renameVenue(venueId: string, name: string): Promise<void>;
  /** Zusatzmodule ein-/ausschalten (nur Admin) */
  setModules(venueId: string, modules: ModuleKey[]): Promise<void>;
  /** Sichtbarkeit der Module je Rolle (nur Admin) */
  setModuleRoles(venueId: string, roles: Partial<Record<ModuleKey, Role[]>>): Promise<void>;
  /** Prüfregeln des Dienstplans (nur Admin) */
  setRosterSettings(venueId: string, settings: Partial<RosterSettings>): Promise<void>;
  /** Lesezugang ohne Anmeldung (Mitarbeiter-Link); null = Link ungültig */
  publicRoster(token: string): Promise<PublicRoster | null>;
  // Anfragen über den Mitarbeiter-Link (ohne Anmeldung, nur mit dem persönlichen Schlüssel)
  requestCreate(token: string, kind: Exclude<RequestKind, 'tausch'>, from: string, to: string, note: string): Promise<void>;
  /** eigene offene Anfrage / eigenes Tauschangebot zurücknehmen */
  requestCancel(token: string, id: string): Promise<void>;
  /** eigenen (veröffentlichten, künftigen) Dienst zum Tausch anbieten */
  swapOffer(token: string, shiftId: string, note: string): Promise<void>;
  /** Tauschangebot übernehmen (take) oder wieder zurückgeben */
  swapTake(token: string, id: string, take: boolean): Promise<void>;
  /** Leitung: genehmigen/ablehnen – Abwesenheit bzw. Umtragung passiert in der DB atomar */
  decideRequest(venueId: string, id: string, approve: boolean, answer: string): Promise<void>;
  /** Veröffentlichte Dienste eines Tages */
  onDuty(venueId: string, date: string): Promise<OnDuty[]>;
  members(venueId: string): Promise<Member[]>;
  addMember(venueId: string, email: string, role: Role, name: string): Promise<void>;
  updateMember(venueId: string, userId: string, patch: Partial<Pick<Member, 'role' | 'name'>>): Promise<void>;
  removeMember(venueId: string, userId: string): Promise<void>;
  // Benutzer mit Benutzername ohne E-Mail (Anlegen/Passwort/Löschen über die Edge Function „benutzer“)
  /** Anmeldemaske: Firma (Kürzel) → Betrieb */
  venueByLoginCode(code: string): Promise<{ id: string; name: string } | null>;
  setVenueLoginCode(venueId: string, code: string | null): Promise<void>;
  createCodeUser(venueId: string, u: { code: string; name: string; role: Role; password: string }): Promise<void>;
  setCodeUserPassword(venueId: string, userId: string, password: string): Promise<void>;
  deleteCodeUser(venueId: string, userId: string): Promise<void>;
  /** Code-Benutzer muss nach erster Anmeldung bzw. nach Zurücksetzen ein eigenes Passwort wählen */
  mustChangePassword(): Promise<boolean>;
  // Laden
  loadVenue(venueId: string, venueName: string, historyDays: number): Promise<VenueData>;
  // Schreiben
  saveReservations(venueId: string, items: Reservation[], deleteIds?: string[]): Promise<Reservation[]>;
  /** Nur den Status ändern; liefert den neuen Bearbeitungsstand (updatedAt) */
  setStatus(venueId: string, id: string, patch: Pick<Reservation, 'status' | 'subStatus' | 'seatedAt' | 'finishedAt'>): Promise<string | undefined>;
  saveStay(venueId: string, stay: Stay, items: Reservation[], deleteIds: string[]): Promise<{ stay: Stay; reservations: Reservation[] }>;
  deleteStay(venueId: string, stayId: string, deleteReservationIds: string[]): Promise<void>;
  upsert<K extends EntityKey>(venueId: string, kind: K, rows: EntityMap[K][]): Promise<void>;
  remove(venueId: string, kind: EntityKey, ids: string[]): Promise<void>;
  log(venueId: string, entry: Omit<AuditEntry, 'id' | 'ts'>): Promise<void>;
  /** Kompletten Datenstand ersetzen (Einrichtung, Demo-Daten, Sicherung einspielen) */
  replaceAll(venueId: string, data: VenueData): Promise<void>;
  uploadBackground(venueId: string, file: File): Promise<string>;
  /** Erscheinungsbild der Gäste-Speisekarte (nur Admin) */
  setBranding(venueId: string, branding: Branding): Promise<void>;
  /** Eigene Reservierungs-Status (nur Admin) */
  setStatusConfig(venueId: string, cfg: StatusConfig): Promise<void>;
  /** Verpflegungsarten (nur Admin) */
  setBoardConfig(venueId: string, cfg: BoardDef[]): Promise<void>;
  setPassSettings(venueId: string, s: PassSettings): Promise<void>;
  setMorningSettings(venueId: string, s: MorningSettings): Promise<void>;
  /** Bild für die Morgenpost hochladen (auch ohne Admin-Rechte, mit Zugriff aufs Modul) */
  uploadMorningImage(venueId: string, file: File): Promise<string>;
  /** QR-Code der Gäste-Speisekarte erneuern (nur Admin) – der alte Code gilt danach nicht mehr */
  setQrToken(venueId: string, token: string): Promise<void>;
  /** Zeitfenster der automatischen QR-Menüwahl (nur Admin) */
  setQrWindow(venueId: string, w: QrWindow): Promise<void>;
  // Gäste-Speisekarte per QR – ohne Anmeldung, nur mit dem Tisch-Schlüssel
  guestMenu(token: string): Promise<GuestMenuData | null>;
  /** Mitarbeitende zur Auswahl als Verantwortliche (Modul Fälligkeiten) */
  dueStaff(venueId: string): Promise<{ id: string; name: string }[]>;
  /** Name zum eingegebenen Zimmer (nur dieses Zimmer, nur Gäste heute/morgen im Haus) – zur Bestätigung auf der QR-Speisekarte */
  guestRoomName(token: string, stayId: string): Promise<string | null>;
  /** party = Hotelzimmer (stayId) oder externe Reservierung am Tisch (resId) */
  guestSave(token: string, menuId: string, party: { stayId: string | null; resId?: string | null }, counts: Record<string, number>, note?: string): Promise<void>;
  // Live-Aktualisierung
  subscribe(venueId: string, onEvent: (e: ChangeEvent) => void, onState: (s: LiveState) => void): () => void;
}
