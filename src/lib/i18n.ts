/** Oberflächentexte – zentral abgelegt, vorbereitet für IT/EN */
const DE: Record<string, string> = {
  // Unterzeile unter dem Tilia-Logo (Anmeldung)
  byline: 'von JK Smart Solutions',
  live: 'Live-Plan', zeit: 'Zeitleiste', res: 'Reservierungen', hotel: 'Hotelgäste', berichte: 'Berichte',
  editor: 'Raumplan-Editor', settings: 'Einstellungen', menue: 'Menü', dienst: 'Dienstplan', pass: 'Pass', chef: 'Chef', garage: 'Garage', massage: 'Massage', fahrrad: 'Fahrrad', faellig: 'Fälligkeiten', morgenpost: 'Morgenpost', bestell: 'Bestellliste',
  // Gruppen im Seitenmenü
  'gruppe.restaurant': 'Restaurant', 'gruppe.hotel': 'Hotel', 'gruppe.kueche': 'Küche', 'gruppe.buero': 'Büro', 'gruppe.verwaltung': 'Verwaltung',
  // Kurzformen für die Navigationsleiste am Handy
  'kurz.live': 'Live', 'kurz.zeit': 'Zeitleiste', 'kurz.res': 'Reserv.', 'kurz.hotel': 'Hotel', 'kurz.berichte': 'Berichte',
  'kurz.editor': 'Editor', 'kurz.settings': 'Einstellungen', 'kurz.menue': 'Menü', 'kurz.dienst': 'Dienste', 'kurz.pass': 'Pass', 'kurz.chef': 'Chef', 'kurz.garage': 'Garage', 'kurz.massage': 'Massage', 'kurz.fahrrad': 'Rad', 'kurz.faellig': 'Fällig', 'kurz.morgenpost': 'Post', 'kurz.bestell': 'Bestellen',
  // Dienstplan: Vertragsarten
  urlaub: 'Urlaub', krank: 'Krank',
  unbefristet: 'Unbefristet', befristet: 'Befristet', saison: 'Saisonvertrag', lehrling: 'Lehrling', aushilfe: 'Aushilfe (Extra)',
  // Allergene (LMIV Anhang II)
  gluten: 'Gluten', krebstiere: 'Krebstiere', eier: 'Eier', fisch: 'Fisch', erdnuesse: 'Erdnüsse', soja: 'Soja', milch: 'Milch/Laktose',
  schalenfruechte: 'Schalenfrüchte (Nüsse)', sellerie: 'Sellerie', senf: 'Senf', sesam: 'Sesam', sulfite: 'Sulfite', lupinen: 'Lupinen', weichtiere: 'Weichtiere',
  // Gänge, Einheiten, Ernährung
  vorspeise: 'Vorspeise', suppe: 'Suppe', zwischengang: 'Zwischengang', hauptgang: 'Hauptgang', beilage: 'Beilage', dessert: 'Dessert', sonstiges: 'Sonstiges',
  g: 'g', ml: 'ml', stk: 'Stück', vegetarisch: 'vegetarisch', vegan: 'vegan',
  angefragt: 'Angefragt', bestaetigt: 'Bestätigt', eingetroffen: 'Eingetroffen', platziert: 'Platziert',
  rechnung: 'Rechnung', abgeschlossen: 'Abgeschlossen', storniert: 'Storniert', noshow: 'No-Show',
  frei: 'Frei', reserviert: 'Reserviert', bald: 'Bald fällig', ueberfaellig: 'Überfällig', gesperrt: 'Gesperrt', ueberzogen: 'Zeit überzogen',
  admin: 'Admin / Betriebsleitung', empfang: 'Empfang / Host', service: 'Service', kueche: 'Küche',
  UF: 'Übernachtung/Frühstück', HP: 'Halbpension', VP: 'Vollpension', AI: 'All-Inclusive',
  fenster: 'Fensterplatz', rollstuhl: 'Rollstuhlgerecht', hund: 'Hundeplatz', kinder: 'Kinderecke', ruhig: 'Ruhig',
  fruehstueck: 'Frühstück', mittag: 'Mittag', abend: 'Abend',
  round: 'Rund', square: 'Quadratisch', rect: 'Rechteckig', bench: 'Bank/Sitzgruppe',
  wall: 'Wand', door: 'Tür', bar: 'Bar/Theke', buffet: 'Buffet', column: 'Säule', plant: 'Pflanze', label: 'Text'
};
export const t = (k: string): string => DE[k] ?? k;
