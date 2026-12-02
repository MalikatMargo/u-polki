import { expect, test } from '@playwright/test';

test('схема зала, переход к новому вызову и сохранённое размещение в каталоге', async ({ page: buyer, browser, baseURL }) => {
  const staffContext = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 } });
  const otherStore = await browser.newContext({ baseURL });
  try {
    const staff = await staffContext.newPage();
    expect((await buyer.request.get('/api/staff/products')).status()).toBe(401);
    expect((await buyer.request.post('/api/staff/products')).status()).toBe(401);
    await staff.goto('/staff');
    await staff.getByLabel('Код доступа').fill('demonstration-north');
    await staff.getByRole('button', { name: 'Войти' }).click();
    await expect(staff.getByRole('heading', { name: 'Вызовы покупателей' })).toBeFocused();
    const nav = staff.getByRole('navigation', { name: 'Разделы панели' });
    await expect(nav.getByRole('button')).toHaveText(['Вызовы', 'Схема зала']);
    await nav.getByRole('button', { name: 'Схема зала' }).click();
    await expect(staff.getByRole('heading', { name: 'Схема зала', exact: true })).toBeFocused();
    const overview = staff.locator('.store-plan[data-mode="overview"]');
    await expect(overview).toBeVisible();
    await expect(overview.locator('.store-plan__entrance')).toBeVisible();
    await expect(overview.locator('.store-plan__department[data-target="true"]')).toHaveCount(0);
    await expect(staff.getByRole('region', { name: 'Отделы и стеллажи' })).toContainText('Стеллажи 1, 2');

    const product = {
      name: 'Крекеры с кунжутом', weight: '180 г', price: '129,50', barcode: '2000000098173',
      ingredients: 'Пшеничная мука, кунжут', zoneId: 'groceries', rack: '2', side: 'Б', level: '3',
    };
    const response = await staff.request.post('/api/staff/products', { data: product });
    expect(response.status()).toBe(201);
    const { productId } = await response.json();
    expect((await staff.request.post('/api/staff/products', { data: product })).status()).toBe(409);

    await buyer.goto(`/catalog?store=demo-north&q=${product.barcode}`);
    await buyer.getByRole('link', { name: new RegExp(product.name) }).click();
    await expect(buyer.getByRole('heading', { name: product.name })).toBeVisible();
    const previousPath = `/shop/demo-north/groceries/${productId}`;
    await expect(buyer).toHaveURL(new RegExp(`${previousPath}$`));
    await buyer.getByRole('button', { name: 'Позвать сотрудника' }).click();
    const dialog = buyer.getByRole('dialog');
    await dialog.locator('button.store-plan__cash-sign').click();
    await expect(dialog.getByRole('combobox', { name: 'Место встречи' })).toHaveValue('checkouts');
    await dialog.getByRole('button', { name: 'Позвать сотрудника', exact: true }).click();
    const buyerStatus = dialog.getByRole('status');
    await expect(buyerStatus).toHaveText('Запрос отправлен. Ожидаем сотрудника');
    const notice = staff.getByRole('complementary', { name: 'Уведомление о вызове' });
    await expect(overview).toBeVisible();
    await expect(notice).toContainText('У касс');
    await expect(staff.getByTestId('staff-call-announcement')).toHaveText('Новый вызов покупателя. У касс.');
    await notice.getByRole('button', { name: 'К заявкам' }).click();
    await expect(overview).toHaveCount(0);
    const call = staff.locator('article').filter({ hasText: product.name });
    await expect(call.locator('.meeting-map [data-zone="checkouts"][data-selected="true"]')).toBeVisible();
    await call.getByRole('button', { name: 'Принять' }).click();
    await expect(buyerStatus).toHaveText('Сотрудник принял запрос. Подождите у касс.');
    await expect(notice).toBeHidden();

    const moved = await staff.request.patch('/api/staff/products', {
      data: { ...product, productId, zoneId: 'bakery', rack: '6', level: '4' },
    });
    expect(moved.status()).toBe(200);
    const updatedPath = `/shop/demo-north/bakery/${productId}`;
    await buyer.goto(previousPath);
    await expect(buyer).toHaveURL(new RegExp(`${updatedPath}$`));
    await buyer.getByRole('button', { name: 'Найти на полке' }).click();
    await expect(buyer.getByRole('region', { name: 'Где найти товар' })).toContainText('Стеллаж 6, полка 4 сверху, сторона Б');
    await buyer.goto('/scan?store=demo-north');
    await buyer.getByText('Ввести штрихкод вручную', { exact: true }).click();
    await buyer.getByLabel('Цифры под штрихкодом').fill(product.barcode);
    await buyer.getByRole('button', { name: 'Проверить' }).click();
    await expect(buyer).toHaveURL(new RegExp(`${updatedPath}\\?from=scan$`));

    expect((await otherStore.request.post('/api/staff/session', { data: { code: 'demonstration-test' } })).ok()).toBe(true);
    expect((await otherStore.request.patch('/api/staff/products', { data: { ...product, productId } })).status()).toBe(404);
    expect((await buyer.request.get(`/shop/demo-store/bakery/${productId}`)).status()).toBe(404);
  } finally {
    await staffContext.close();
    await otherStore.close();
  }
});
