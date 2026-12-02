import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import type { HelpCall } from '../lib/demo';

const northRice = { storeId: 'demo-north', zoneId: 'groceries', productId: 'rice-900' };
const ricePath = '/shop/demo-north/groceries/rice-900';
const shopperCalls = '/api/shop/calls';

async function staffLogin(page: Page, code: string) {
  await page.goto('/staff');
  await page.getByLabel('Код доступа').fill(code);
  await page.getByRole('button', { name: 'Войти' }).click();
  await expect(page.getByRole('heading', { name: 'Вызовы покупателей' })).toBeVisible();
}

test('QR-этикетки, навигация в каталоге и карточка товара', async ({ page, baseURL }) => {
  await page.goto('/labels');
  const print = page.getByRole('button', { name: 'Распечатать этикетки' });
  await expect(print).toBeVisible();
  const image = page.locator('.qr-label').filter({ has: page.getByRole('link', { name: /Рис длиннозёрный/ }) }).locator('img');
  await expect(image).toHaveAttribute('src', /^data:image\/png;base64,/);
  await expect.poll(() => image.evaluate((node) => (node as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  await page.emulateMedia({ media: 'print' });
  await expect(print).toBeHidden();
  await expect(page.getByText(`${baseURL}${ricePath}`, { exact: true })).toBeVisible();
  await page.emulateMedia({ media: 'screen' });

  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 844 });
    await page.locator('html').evaluate((node) => { node.style.fontSize = '200%'; });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }
  await page.getByRole('link', { name: 'Каталог товаров' }).click();
  await expect(page.getByRole('heading', { name: 'Каталог товаров' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Все товары' }).getByRole('link')).toHaveCount(55);
  await expect(page.getByRole('link', { name: /Рис длиннозёрный/ })).toHaveCount(0);
  await page.locator('html').evaluate((node) => { node.style.fontSize = '200%'; });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await expect(page.getByRole('button', { name: 'Выбрать город' })).toBeVisible();
  await page.goto('/catalog?store=demo-north');
  await expect(page).toHaveURL(/\/catalog\?store=demo-north/);
  await expect(page.getByRole('heading', { name: 'Каталог товаров' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Все товары' }).getByRole('link')).toHaveCount(55);
  await page.getByRole('link', { name: /^Рис длиннозёрный/ }).click();
  await expect(page).toHaveURL(new RegExp(`${ricePath}$`));
  await page.getByRole('button', { name: 'Посмотреть состав' }).click();
  await expect(page.getByRole('region', { name: 'Состав' })).toContainText('Рис длиннозёрный шлифованный');
  await page.getByRole('button', { name: 'Найти на полке' }).click();
  const location = page.getByRole('region', { name: 'Где найти товар' });
  await expect(location).toContainText('Стеллаж 2, полка 3 сверху, сторона А');
  await expect(location).not.toContainText('Маршрут от входа к стороне');
  await expect(location.locator('.store-plan__route-line').first()).toBeVisible();
  await expect(location.locator('.store-plan__arrival')).toHaveText('А');
  await expect(location).toContainText('Магазин «Север»');
  await expect(page.getByRole('main').getByRole('link', { name: /Все товары|На главную/ })).toHaveCount(0);
  const header = page.getByRole('banner');
  await expect(header.getByRole('link', { name: 'У полки — на главную' })).toHaveAttribute('href', '/?store=demo-north');
  await page.setViewportSize({ width: 1140, height: 840 });
  await header.getByRole('link', { name: 'Бакалея' }).click();
  await expect(page).toHaveURL(/\/catalog\?store=demo-north&zone=groceries$/);
  const category = page.getByRole('button', { name: 'Категория Бакалея', exact: true });
  await expect(category).toHaveAttribute('aria-expanded', 'false');
  await category.click();
  await expect(page.getByRole('button', { name: 'Бакалея', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.goBack();
  await page.setViewportSize({ width: 390, height: 844 });
  await header.getByRole('link', { name: 'Каталог' }).click();
  await expect(page).toHaveURL(/\/catalog\?store=demo-north(?:#catalog-title)?$/);
  await expect(page.getByText('Магазин «Север»', { exact: true })).toBeVisible();
  const missing = await page.goto('/shop/demo-north/tea/black-tea-50');
  expect(missing?.status()).toBe(404);
  await expect(page.getByRole('link', { name: 'Каталог товаров' })).toBeVisible();
});

test('доступ по магазинам, завершение, отмена и повторный вызов', async ({ browser, page, baseURL }) => {
  test.setTimeout(45_000);
  const mainContext = await browser.newContext({ baseURL });
  const northContext = await browser.newContext({ baseURL });
  try {
    const main = await mainContext.newPage();
    const north = await northContext.newPage();
    await Promise.all([staffLogin(main, 'demonstration-test'), staffLogin(north, 'demonstration-north')]);
    await expect(north.getByText('Магазин «Север»', { exact: true })).toBeVisible();

    await page.goto(ricePath);
    const action = page.getByRole('button', { name: 'Позвать сотрудника' });
    const send = page.getByRole('dialog').getByRole('button', { name: 'Позвать сотрудника', exact: true });
    const status = page.getByRole('status');
    const sendAnswer = () => page.waitForResponse((response) => (
      response.url().endsWith(shopperCalls) && response.request().method() === 'POST'
    ));
    const firstResponse = sendAnswer();
    await action.click();
    await page.getByRole('dialog').getByRole('combobox', { name: 'Место встречи' }).selectOption('groceries');
    await send.click();
    const { call: first }: { call: HelpCall } = await (await firstResponse).json();
    expect(first).toMatchObject({ ...northRice, status: 'pending' });

    const alternateKey = randomUUID();
    const alias = await page.request.post(shopperCalls, { data: { ...northRice, requestKey: alternateKey } });
    expect(await alias.json()).toEqual({ call: first });
    expect((await main.request.post(`/api/staff/calls/${first.id}/accept`)).status()).toBe(404);
    expect((await main.request.post(`/api/staff/calls/${first.id}/complete`)).status()).toBe(404);
    const mainList = await (await main.request.get('/api/staff/calls')).json();
    expect(mainList.storeId).toBe('demo-store');
    expect(mainList.calls.map((call: HelpCall) => call.id)).not.toContain(first.id);
    expect((await north.request.post(`/api/staff/calls/${first.id}/complete`)).status()).toBe(409);

    await page.goto('/shop');
    await expect(page.getByText(/Вызов по товару/)).toHaveCount(0);
    await page.getByRole('button', { name: 'Ждём сотрудника' }).click();
    const meeting = page.getByRole('dialog');
    await expect(meeting).toContainText('Магазин «Север»');
    await expect(meeting).toContainText('Отдел «Бакалея»');
    await expect(meeting).not.toContainText('Стеллаж 2, полка 3 сверху');
    await page.keyboard.press('Escape');
    await expect(meeting).toBeHidden();
    expect((await (await page.request.get(shopperCalls)).json()).call.id).toBe(first.id);
    await page.goto(ricePath);
    await north.getByRole('button', { name: 'Принять' }).click();
    await expect(status).toHaveText('Сотрудник принял запрос. Подождите в отделе «Бакалея».');
    await north.getByRole('button', { name: 'Завершить' }).click();
    await expect(status).toHaveText('Сотрудник завершил вызов');
    expect((await page.request.post(`${shopperCalls}/${first.id}/cancel`)).status()).toBe(409);
    await expect(north.getByText('Вызов завершён', { exact: true })).toBeVisible();
    await page.reload();
    await expect(status).toHaveText('Сотрудник завершил вызов');
    await expect(action).toBeEnabled();

    const secondResponse = sendAnswer();
    await action.click();
    await send.click();
    const { call: second }: { call: HelpCall } = await (await secondResponse).json();
    expect(second.id).not.toBe(first.id);
    const oldRetry = await page.request.post(shopperCalls, { data: { ...northRice, requestKey: alternateKey } });
    const saved = await oldRetry.json();
    expect(saved.call).toMatchObject({ id: first.id, status: 'completed' });
    expect(saved.call.closedAt).toBeTruthy();
    expect(await (await north.request.post(`/api/staff/calls/${first.id}/complete`)).json()).toEqual(saved);

    const accepted = await north.request.post(`/api/staff/calls/${second.id}/accept`);
    expect(accepted.ok()).toBe(true);
    const { call: acceptedCall } = await accepted.json();
    await expect(meeting.getByRole('status')).toHaveText('Сотрудник принял запрос. Подождите у входа.');
    await meeting.getByRole('button', { name: 'Отменить вызов' }).click();
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(status).toHaveText('Запрос отменён');
    await expect(status).toHaveClass('visually-hidden');
    await expect(action).toBeFocused();
    const secondTicket = north.locator(`[data-call-id="${second.id}"]`);
    await expect(secondTicket).toContainText('Отменён');
    await expect(secondTicket).toHaveAttribute('aria-pressed', 'false');
    await secondTicket.click();
    await expect(north.getByRole('article').getByText('Вызов отменён покупателем')).toBeVisible();
    expect((await north.request.post(`/api/staff/calls/${second.id}/accept`)).status()).toBe(409);
    expect((await north.request.post(`/api/staff/calls/${second.id}/complete`)).status()).toBe(409);
    const repeatCancel = await page.request.post(`${shopperCalls}/${second.id}/cancel`);
    expect(await repeatCancel.json()).toMatchObject({ call: { id: second.id, status: 'cancelled', acceptedAt: acceptedCall.acceptedAt } });

    const concurrentRequest = await page.request.post(shopperCalls, { data: { ...northRice, requestKey: randomUUID() } });
    const { call: concurrent }: { call: HelpCall } = await concurrentRequest.json();
    const responses = await Promise.all([
      page.request.post(`${shopperCalls}/${concurrent.id}/cancel`),
      north.request.post(`/api/staff/calls/${concurrent.id}/accept`),
    ]);
    expect(responses[0].status()).toBe(200);
    expect([200, 409]).toContain(responses[1].status());
    expect(await (await page.request.get(shopperCalls)).json()).toMatchObject({ call: { id: concurrent.id, status: 'cancelled' } });

    await north.getByRole('button', { name: 'Выйти' }).click();
    await expect(north.getByLabel('Код доступа')).toBeFocused();
    expect((await north.request.get('/api/staff/calls')).status()).toBe(401);
  } finally {
    await mainContext.close();
    await northContext.close();
  }
});
