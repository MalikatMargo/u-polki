import { expect, test, type Page } from '@playwright/test';
import { demo, demoSelection, type HelpCall } from '../lib/demo';

const correctCode = 'demonstration-test';
const acceptedMessage = (place: string) => `Сотрудник принял запрос. Подождите ${place}.`;
const pendingMessage = 'Запрос отправлен. Ожидаем сотрудника';

test('ошибка загрузки вызова и повторная проверка доступны в окне', async ({ page }) => {
  await page.route('**/api/shop/session', (route) => route.abort(), { times: 1 });
  await page.goto('/');
  const open = page.getByRole('button', { name: 'Открыть вызов' });
  await expect(open).toBeVisible();
  await expect(page.getByRole('status')).toHaveClass('visually-hidden');
  await open.click();
  const dialog = page.getByRole('dialog', { name: 'Вызов сотрудника' });
  await expect(dialog.getByRole('status')).toHaveText('Не удалось загрузить вызов. Попробуйте ещё раз.');
  await dialog.getByRole('button', { name: 'Повторить проверку' }).click();
  await expect(dialog.getByRole('combobox', { name: 'Место встречи' })).toHaveValue('entrance');
  await expect(dialog.getByRole('button', { name: 'Позвать сотрудника' })).toBeEnabled();
});

async function signIn(page: Page, checkWrongCode = false) {
  await page.goto('/staff');
  const field = page.getByLabel('Код доступа');
  if (checkWrongCode) {
    await field.fill('wrong-code');
    await page.getByRole('button', { name: 'Войти' }).click();
    await expect(page.getByRole('status')).toHaveText('Неверный код доступа. Попробуйте ещё раз.');
  }
  await field.fill(correctCode);
  await page.getByRole('button', { name: 'Войти' }).click();
  await expect(page.getByRole('heading', { name: 'Вызовы покупателей' })).toBeVisible();
}

test('вызов и принятие в двух сеансах без перезагрузки @flow', async ({ page, browser, baseURL }) => {
  const staffContext = await browser.newContext({ baseURL });
  try {
    const staff = await staffContext.newPage();
    expect((await staff.request.get('/api/staff/calls')).status()).toBe(401);
    expect((await staff.request.post('/api/staff/calls/unknown/accept')).status()).toBe(401);
    await signIn(staff, true);
    const baseline: { calls: HelpCall[] } = await (await staff.request.get('/api/staff/calls')).json();
    if (baseline.calls.length === 0) await expect(staff.getByText('Новых вызовов нет')).toBeVisible();

    await page.goto('/shop');
    const action = page.getByRole('button', { name: 'Позвать сотрудника' });
    await expect(action).toBeEnabled();
    await expect(page.getByRole('button', { name: 'Посмотреть состав' })).toHaveAttribute('aria-expanded', 'true');
    await expect(page.getByRole('region', { name: 'Состав' })).toContainText(demo.product.ingredients);

    const dialog = page.getByRole('dialog');
    const status = page.locator('.call-dialog__status');
    const mutations = await status.evaluateHandle((node) => {
      const values: string[] = [];
      new MutationObserver(() => values.push(node.textContent ?? '')).observe(node, {
        childList: true, characterData: true, subtree: true,
      });
      return values;
    });
    let submissions = 0;
    let continueSending!: () => void;
    const sendGate = new Promise<void>((resolve) => { continueSending = resolve; });
    await page.route('**/api/shop/calls', async (route) => {
      if (route.request().method() !== 'POST') return route.continue();
      submissions += 1;
      await sendGate;
      return route.continue();
    });

    await action.focus();
    await expect(action).toBeFocused();
    await page.keyboard.press('Enter');
    const meeting = dialog.getByRole('combobox', { name: 'Место встречи' });
    await expect(meeting).toBeFocused();
    await expect(meeting).toHaveValue('entrance');
    expect(submissions).toBe(0);
    await page.keyboard.press('Tab');
    await expect(dialog.getByRole('button', { name: 'Позвать сотрудника', exact: true })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(status).toHaveText('Отправляем запрос');
    await expect(dialog.getByRole('heading', { name: 'Вызов сотрудника' })).toBeFocused();
    continueSending();
    await expect(status).toHaveText(pendingMessage);
    expect(submissions).toBe(1);

    const { calls }: { calls: HelpCall[] } = await (await staff.request.get('/api/staff/calls')).json();
    const newCalls = calls.filter((call) => !baseline.calls.some((item) => item.id === call.id));
    expect(newCalls).toHaveLength(1);
    const card = staff.locator(`article[aria-labelledby="call-${newCalls[0].id}"]`);
    const accept = card.getByRole('button', { name: 'Принять' });
    await expect(card).toContainText('У входа');
    await expect(card).toContainText(demo.product.name);
    await expect(card).not.toContainText('Стеллаж 1, полка 2 сверху');
    await expect(card).toContainText('Ожидает ответа');

    await accept.focus();
    await staff.keyboard.press('Enter');
    await expect(staff.locator(':focus')).toHaveText('Вызов принят');
    await expect(status).toHaveText(acceptedMessage('у входа'));
    await expect(dialog.getByRole('heading', { name: 'Вызов сотрудника' })).toBeFocused();

    await page.waitForResponse((response) => response.ok() && response.url().includes('/api/shop/calls?id='));
    const repeat = await staff.request.post(`/api/staff/calls/${newCalls[0].id}/accept`);
    const first = await (await page.request.get('/api/shop/calls')).json();
    expect(first.call.acceptedAt).toBeTruthy();
    expect(await repeat.json()).toEqual(first);
    expect(await mutations.jsonValue()).toEqual(['Отправляем запрос', pendingMessage, acceptedMessage('у входа')]);

    await dialog.getByRole('button', { name: 'Закрыть', exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('button', { name: 'Сотрудник уже идёт' })).toBeFocused();
    await page.reload();
    await expect(page.getByRole('status')).toHaveText(acceptedMessage('у входа'));
    await staff.reload();
    await staff.locator(`[data-call-id="${newCalls[0].id}"]`).click();
    await expect(card.getByText('Вызов принят', { exact: true })).toBeVisible();
  } finally {
    await staffContext.close();
  }
});

test('потеря ответа, повтор, восстановление и изоляция покупателя @flow', async ({ page, browser, baseURL }) => {
  const staffContext = await browser.newContext({ baseURL });
  const stranger = await browser.newContext({ baseURL });
  try {
    const staff = await staffContext.newPage();
    await signIn(staff);
    const path = '/api/shop/calls';
    expect((await page.request.post(path, { data: demoSelection })).status()).toBe(401);
    await page.goto('/shop');
    const action = page.getByRole('button', { name: 'Позвать сотрудника' });
    await expect(action).toBeEnabled();

    for (const field of Object.keys(demoSelection)) {
      const invalid = await page.request.post(path, { data: { ...demoSelection, [field]: 'invalid' } });
      expect(invalid.status()).toBe(400);
    }
    for (const data of [demoSelection, { kind: 'general', storeId: demoSelection.storeId }]) {
      const invalid = await page.request.post(path, { data: { ...data, meetingZoneId: 'invalid' } });
      expect(invalid.status()).toBe(400);
    }
    expect(await (await page.request.get(path)).json()).toEqual({ call: null });

    let created!: HelpCall;
    await page.route('**/api/shop/calls', async (route) => {
      const response = await route.fetch();
      ({ call: created } = await response.json());
      await route.abort();
    }, { times: 1 });
    await action.click();

    const dialog = page.getByRole('dialog');
    await dialog.getByRole('combobox', { name: 'Место встречи' }).selectOption('dairy');
    await dialog.getByRole('button', { name: 'Позвать сотрудника', exact: true }).click();
    const status = dialog.getByRole('status');
    await expect(status).toHaveText('Не удалось отправить запрос. Попробуйте ещё раз.');
    expect(created).toMatchObject({ status: 'pending', zoneId: 'dairy', productId: demoSelection.productId });
    const retryResponse = page.waitForResponse((response) => response.url().endsWith(path) && response.request().method() === 'POST');
    await dialog.getByRole('button', { name: 'Повторить', exact: true }).click();
    const retried = await retryResponse;
    expect(retried.request().postDataJSON()).toMatchObject({ ...demoSelection, meetingZoneId: 'dairy' });
    expect(await retried.json()).toEqual({ call: created });
    await expect(status).toHaveText(pendingMessage);

    const duplicates = await Promise.all(Array.from({ length: 3 }, () => page.request.post(path, { data: demoSelection })));
    for (const response of duplicates) expect(await response.json()).toEqual({ call: created });

    expect((await stranger.request.get(path)).status()).toBe(401);
    await stranger.request.post('/api/shop/session');
    expect(await (await stranger.request.get(`${path}?id=${created.id}`)).json()).toEqual({ call: null });
    expect((await stranger.request.post(`/api/staff/calls/${created.id}/accept`)).status()).toBe(401);

    await page.reload();
    const restoredStatus = page.getByRole('status');
    await expect(restoredStatus).toHaveText(pendingMessage);
    await expect(page.getByRole('button', { name: 'Ждём сотрудника' })).toBeVisible();
    await page.route(/\/api\/shop\/calls\?id=/, (route) => route.abort(), { times: 1 });
    await expect(restoredStatus).toHaveText('Пока не удалось обновить статус запроса. Проверим ещё раз.');
    const card = staff.locator(`article[aria-labelledby="call-${created.id}"]`);
    await card.getByRole('button', { name: 'Принять' }).click();
    await expect(restoredStatus).toHaveText(acceptedMessage('в отделе «Молочные продукты»'));
    expect((await stranger.request.post(`${path}/${created.id}/cancel`)).status()).toBe(404);
    await page.goto('/');
    const activeCall = page.getByRole('button', { name: 'Сотрудник уже идёт' });
    await expect(activeCall).toBeVisible();
    await expect(page.getByRole('button', { name: 'Отменить вызов' })).toHaveCount(0);
    await activeCall.press('Enter');
    await expect(dialog.getByRole('status')).toHaveText(acceptedMessage('в отделе «Молочные продукты»'));
    await dialog.getByRole('button', { name: 'Отменить вызов' }).press('Enter');
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('status')).toHaveText('Запрос отменён');
    await expect(page.getByRole('button', { name: 'Позвать сотрудника' })).toBeFocused();
    await expect(card.getByText('Вызов отменён покупателем')).toBeVisible();
  } finally {
    await stranger.close();
    await staffContext.close();
  }
});
