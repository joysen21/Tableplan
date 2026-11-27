import { expect, test, goView, loginDemo } from './helpers';

/** Wetter fest vorgeben – kein Zugriff auf den echten Wetterdienst im Test */
async function fakeWeather(page: import('@playwright/test').Page) {
  await page.route('https://api.open-meteo.com/**', route => {
    const days = Array.from({ length: 16 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() + i); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; });
    route.fulfill({ json: { daily: { time: days, weather_code: days.map((_, i) => [2, 61, 0, 3][i % 4]), temperature_2m_min: days.map(() => 3.4), temperature_2m_max: days.map(() => 13.6) } } });
  });
}

test('Morgenpost: Tagesausgabe mit Menü, Wetter, QR-Code; für den Tag ändern; Vorlagen; Druck auf einem A4-Blatt', async ({ page }) => {
  await fakeWeather(page);
  await loginDemo(page, 'Eva (Empfang)');
  await goView(page, 'Morgenpost');
  const sheet = page.locator('.mp-sheet');
  await expect(sheet).toContainText('Sonnenhof Tagespost');
  await expect(page.getByText('Tag 1 von 28')).toBeVisible();
  await expect(sheet).toContainText('Zur Leadner Alm');
  await expect(sheet).toContainText('Menü am Abend');
  await expect(sheet).toContainText('Wiener Schnitzel');
  await expect(sheet).toContainText('Sonne und Wolken. Temperaturen von 3° bis 14°.');
  await expect(sheet.locator('.mp-qr svg')).toBeVisible();
  await expect(sheet.locator('.mp-nameday')).toContainText('Namenstag');
  await page.screenshot({ path: 'test-results/morgenpost.png' });

  // nur für heute ändern → Vorlage bleibt
  await page.getByLabel('Titel', { exact: true }).first().fill('Eisenbahnwelt Rabland');
  await page.getByRole('button', { name: 'Speichern' }).click();
  await expect(page.getByText('für diesen Tag geändert')).toBeVisible();
  await expect(sheet).toContainText('Eisenbahnwelt Rabland');
  await page.getByRole('button', { name: 'Nächster Tag' }).click();
  await expect(page.getByText('Tag 2 von 28')).toBeVisible();
  await expect(sheet).toContainText('Gärten von Schloss Trauttmansdorff');

  // Vorlagen: Tag 1 zeigt weiter den ursprünglichen Tipp
  await page.getByRole('tab', { name: /Vorlagen/ }).click();
  await page.getByRole('group', { name: 'Tag im Zyklus' }).getByRole('button', { name: '1', exact: true }).click();
  await expect(page.getByLabel('Titel', { exact: true }).first()).toHaveValue('Zur Leadner Alm');
  await page.getByRole('group', { name: 'Tag im Zyklus' }).getByRole('button', { name: '5', exact: true }).click();
  await page.getByLabel('Titel', { exact: true }).first().fill('Schloss Schenna');
  await page.getByRole('button', { name: 'Vorlage speichern' }).click();
  await expect(page.locator('.toast').filter({ hasText: 'Vorlage gespeichert' })).toBeVisible();

  // Druck: nur das Blatt, oben links, genau eine A4-Seite hoch
  await page.getByRole('tab', { name: 'Tagesausgabe' }).click();
  await page.emulateMedia({ media: 'print' });
  const box = await sheet.boundingBox();
  expect(box!.x).toBeLessThan(2);
  expect(box!.y).toBeLessThan(2);
  expect(Math.round(box!.height)).toBe(1123); // 297 mm
  await expect(page.locator('.mp-form')).toBeHidden();
});
