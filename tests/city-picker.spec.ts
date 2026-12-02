import { expect, test } from '@playwright/test';

test('на первом входе Москва предлагается для подтверждения', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto('/');
  const prompt = page.getByRole('heading', { name: 'Ваш город — Москва?' });
  await expect(prompt).toBeVisible();
  await page.getByRole('button', { name: 'Да, Москва' }).click();
  const city = page.getByRole('button', { name: 'Город Москва. Изменить город' });
  await expect(city).toBeFocused();
  const label = city.getByText('Москва', { exact: true });
  expect(await label.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
  const brand = page.locator('.site-header--shared .site-header__brand');
  await page.locator('html').evaluate((html) => { html.style.fontSize = '200%'; });
  await page.setViewportSize({ width: 430, height: 720 });
  const sameRow = (await brand.boundingBox())!;
  const fittedCity = (await city.boundingBox())!;
  expect(fittedCity.y).toBeLessThan(sameRow.y + sameRow.height);
  await page.setViewportSize({ width: 320, height: 720 });
  const firstRow = (await brand.boundingBox())!;
  const wrappedCity = (await city.boundingBox())!;
  expect(wrappedCity.y).toBeGreaterThanOrEqual(firstRow.y + firstRow.height);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await expect(prompt).toBeHidden();
  await page.reload();
  await expect(city).toBeVisible();
  await expect(prompt).toBeHidden();
  await page.getByRole('link', { name: 'Найти товар' }).click();
  await expect(city).toBeVisible();
  await expect(page.getByRole('link', { name: 'Ближайший магазин' })).toHaveCount(0);
});

test('другой город можно найти и выбрать с клавиатуры', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Другой город' }).press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Ваш город' });
  const search = dialog.getByRole('searchbox', { name: 'Найти город' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Определить местоположение' })).toHaveCount(0);
  await expect(dialog.getByRole('heading', { name: 'Популярные города' })).toBeVisible();
  await expect(search).toBeFocused();
  const field = dialog.locator('.catalog-search__field');
  await expect(field).toHaveCSS('outline-style', 'none');
  await expect(field).toHaveCSS('border-top-color', 'rgb(146, 117, 129)');
  await search.fill('санкт п');
  await expect(dialog.getByRole('button', { name: 'Санкт-Петербург' })).toBeVisible();
  await search.press('Enter');
  await expect(dialog).toBeHidden();
  const city = page.getByRole('button', { name: 'Город Санкт-Петербург. Изменить город' });
  await expect(city).toBeFocused();
  await city.click();
  await expect(dialog.getByRole('button', { name: 'Санкт-Петербург' })).toHaveAttribute('aria-pressed', 'true');
  await search.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(city).toBeFocused();
});

