import { expect, goView, loginDemo, openAllSettings, test } from './helpers';

/** Admin legt Benutzer mit Benutzername + Passwort (ohne E-Mail) an, Firma automatisch; Anmeldung mit Firma + Benutzername, Passwortwechsel, Zurücksetzen */
test('Benutzername: anlegen, anmelden, eigenes Passwort, Admin setzt neu', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  await loginDemo(page);
  await goView(page, 'Einstellungen');
  await openAllSettings(page);

  // Formular sofort da; Firma nur als Vorschau, noch nicht festgelegt
  const firmBox = page.locator('.firm-code');
  await expect(firmBox).toContainText('Firma für die Anmeldung: hotel-sonnenhof-restaurant');
  await expect(firmBox).toContainText('wird beim ersten Anlegen festgelegt');

  // anlegen: Vorschlag aus dem Namen, Passwort generiert
  const form = page.getByRole('group', { name: 'Benutzer mit Benutzername anlegen' });
  await form.getByLabel('Name', { exact: true }).fill('Max Kofler');
  await expect(form.getByLabel('Benutzername', { exact: true })).toHaveValue('max.k');
  await expect(form.getByRole('textbox', { name: /^Passwort/ })).toHaveValue(/^[A-Z][a-z]+-[A-Z][a-z]+-\d{4}$/);
  await form.getByRole('textbox', { name: /^Passwort/ }).fill('kurz');
  await form.getByRole('button', { name: 'Anlegen' }).click();
  await expect(page.locator('.toast').last()).toContainText('mindestens 8 Zeichen');
  await expect(firmBox).toContainText('wird beim ersten Anlegen festgelegt'); // Fehler → Firma noch nicht vergeben
  await form.getByRole('button', { name: 'Generieren' }).click();
  const pw = await form.getByRole('textbox', { name: /^Passwort/ }).inputValue();
  expect(pw).toMatch(/^[A-Z][a-z]+-[A-Z][a-z]+-\d{4}$/);
  await form.getByLabel('Rolle').selectOption('service');
  await form.getByRole('button', { name: 'Anlegen' }).click();
  const slip = page.getByRole('region', { name: 'Zugangsdaten' });
  await expect(slip).toContainText('max.k');
  await expect(slip).toContainText(pw);
  await expect(slip).toContainText('hotel-sonnenhof-restaurant'); // Firma automatisch vergeben
  await expect(firmBox).not.toContainText('wird beim ersten Anlegen festgelegt');
  await expect(page.getByRole('link', { name: /\/login\/hotel-sonnenhof-restaurant$/ })).toBeVisible();
  await page.screenshot({ path: 'test-results/benutzername-angelegt.png' });
  await slip.getByRole('button', { name: 'Fertig' }).click();
  await expect(slip).toHaveCount(0);
  await expect(page.locator('.member-row', { hasText: 'Benutzername: max.k' })).toContainText('Benutzername: max.k');

  // Firma ändern (kürzer)
  await firmBox.getByRole('button', { name: 'Ändern' }).click();
  const firm = firmBox.getByLabel('Firma für die Anmeldung');
  await expect(firm).toHaveValue('hotel-sonnenhof-restaurant');
  await firm.fill('sonnenhof');
  await firmBox.getByRole('button', { name: 'Speichern' }).click();
  await expect(page.locator('.toast').last()).toContainText('Firma gespeichert');
  await expect(page.getByRole('link', { name: /\/login\/sonnenhof$/ })).toBeVisible();

  // gleicher Name → nächster Vorschlag
  await form.getByLabel('Name', { exact: true }).fill('Max Kofler');
  await expect(form.getByLabel('Benutzername', { exact: true })).toHaveValue('max.ko');

  // abmelden, mit Anmeldelink + Benutzername anmelden
  await page.evaluate(() => sessionStorage.clear());
  await page.goto('/login/sonnenhof?demo');
  const login = page.getByRole('form', { name: 'Anmeldung mit Benutzername' });
  await expect(login).toContainText('Firma: Hotel Sonnenhof');
  await login.getByLabel('Benutzername', { exact: true }).fill('max.k');
  await login.getByLabel('Passwort').fill('falsch123');
  await login.getByRole('button', { name: 'Anmelden' }).click();
  await expect(page.locator('.toast').last()).toContainText('Benutzername oder Passwort falsch');
  await login.getByLabel('Passwort').fill(pw);
  await login.getByRole('button', { name: 'Anmelden' }).click();

  // erstes Anmelden: eigenes Passwort wählen
  await expect(page.getByRole('heading', { name: 'Passwort festlegen' })).toBeVisible();
  await expect(page.getByText('Bitte wählen Sie jetzt ein eigenes Passwort')).toBeVisible();
  await page.getByLabel(/Neues Passwort/).fill('MeinGeheim1');
  await page.getByLabel('Wiederholen').fill('MeinGeheim1');
  await page.getByRole('button', { name: 'Speichern' }).click();
  await expect(page.locator('header')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Einstellungen' })).toHaveCount(0); // Service

  // nächstes Mal: Firma gemerkt, neues Passwort gilt, altes nicht mehr
  await page.evaluate(() => sessionStorage.clear());
  await page.goto('/?demo');
  await expect(login).toBeVisible(); // Firma gemerkt → Code-Anmeldung gleich offen
  await expect(login).toContainText('Firma: Hotel Sonnenhof');
  await login.getByLabel('Benutzername', { exact: true }).fill('max.k');
  await login.getByLabel('Passwort').fill(pw);
  await login.getByRole('button', { name: 'Anmelden' }).click();
  await expect(page.locator('.toast').last()).toContainText('falsch');
  await login.getByLabel('Passwort').fill('MeinGeheim1');
  await login.getByRole('button', { name: 'Anmelden' }).click();
  await expect(page.locator('header')).toBeVisible();

  // Admin setzt Passwort neu → Zettel, beim nächsten Anmelden wieder wechseln
  await page.evaluate(() => sessionStorage.clear());
  await page.goto('/?demo');
  await page.getByRole('button', { name: /Anna .Admin./ }).click();
  await goView(page, 'Einstellungen');
  await openAllSettings(page);
  await page.getByRole('button', { name: 'Passwort neu setzen Max Kofler' }).click();
  const dlg = page.getByRole('dialog', { name: /Passwort neu setzen/ });
  await dlg.getByLabel(/Neues Passwort/).fill('Zurueck-2026');
  await dlg.getByRole('button', { name: 'Speichern' }).click();
  await expect(page.getByRole('region', { name: 'Zugangsdaten' })).toContainText('Zurueck-2026');
  // Benutzer ohne E-Mail löschen
  await page.locator('.member-row', { hasText: 'Benutzername: max.k' }).getByRole('button', { name: 'Benutzer entfernen' }).click();
  await page.getByRole('button', { name: 'Löschen', exact: true }).click();
  await expect(page.locator('.member-row', { hasText: 'Benutzername: max.k' })).toHaveCount(0);
  expect(errors).toEqual([]);
});
