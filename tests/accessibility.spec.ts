import AxeBuilder from '@axe-core/playwright';
import { devices, expect, test, type Locator, type Page } from '@playwright/test';

const sizes = [320, 390];
const scales = [100, 200];

async function verifyLayout(page: Page, width: number, scale: number, elements: Locator[]) {
  await page.setViewportSize({ width, height: 844 });
  await page.locator('html').evaluate((root, percent) => { root.style.fontSize = `${percent}%`; }, scale);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  for (const element of elements) {
    await expect(element).toBeVisible();
    const box = await element.boundingBox();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(width);
    expect(await element.evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true);
  }
}

async function verifyControl(control: Locator) {
  const { width, height } = await control.evaluate((node: HTMLElement) => ({ width: node.offsetWidth, height: node.offsetHeight }));
  expect(width).toBeGreaterThanOrEqual(56);
  expect(height).toBeGreaterThanOrEqual(56);
}

async function verifyFocus(control: Locator, color = 'rgb(24, 75, 155)') {
  await expect(control).toBeFocused();
  await expect(control).toHaveCSS('outline-color', color);
  await expect(control).toHaveCSS('outline-width', '4px');
}

async function verifyAxe(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(results.violations).toEqual([]);
}

test('подписи отделов разделены и выбирают нужное место встречи', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Позвать сотрудника/ }).click();
  const dialog = page.getByRole('dialog');
  const field = dialog.getByRole('combobox');
  const map = dialog.locator('.meeting-map');
  await expect(field).toBeFocused();
  await expect(field).toHaveValue('entrance');
  await expect(dialog.getByRole('button', { name: 'Позвать сотрудника' })).toHaveAccessibleDescription('Место встречи — У входа.');
  await expect(map.getByRole('button')).toHaveCount(0);
  await expect(field.locator('optgroup[label="Слева от входа"] option')).toHaveText(['У касс', 'Молочные продукты']);
  await expect(field.locator('optgroup[label="Прямо от входа"] option')).toHaveText(['Бакалея', 'Напитки']);
  await expect(field.locator('optgroup[label="Справа от входа"] option')).toHaveText(['Овощи и фрукты', 'Чай и кофе', 'Сладости', 'Хлеб и выпечка']);
  await field.selectOption('tea');
  await expect(map.locator('.meeting-map__direction')).toContainText('справа от входа, между бакалеей и сладостями');
  for (const width of [320, 390, 1100]) {
    await page.setViewportSize({ width, height: 844 });
    for (const button of await map.locator('button').all()) {
      const name = button.locator('.meeting-map__name');
      await name.click();
      await expect(button).toHaveAttribute('aria-pressed', 'true');
      const id = await field.inputValue();
      await expect(button).toHaveAttribute('data-zone', id);
      if (id !== 'entrance' && id !== 'checkouts') {
        await expect(name).toHaveText(await field.locator('option:checked').innerText());
      }
      if (id === 'dairy') await expect(map.locator('.meeting-map__direction')).toContainText('слева от входа, за кассами');
    }
    const collisions = await map.evaluate((figure) => {
      const signs = [...figure.querySelectorAll('.meeting-map__name, .meeting-map__exit')];
      const fixtures = [...figure.querySelectorAll('.meeting-map__unit')];
      function gap(one: Element, two: Element) {
        const a = one.getBoundingClientRect();
        const b = two.getBoundingClientRect();
        return Math.hypot(Math.max(0, b.left - a.right, a.left - b.right), Math.max(0, b.top - a.bottom, a.top - b.bottom));
      }
      return signs.filter((sign, i) => signs.slice(i + 1).some(other => gap(sign, other) < 7)
        || fixtures.some(rack => gap(sign, rack) < 1)).map(sign => sign.textContent);
    });
    expect(collisions).toEqual([]);
  }
  await expect(field).toBeFocused();
});

test('при крупном шрифте выбранная подпись остаётся в видимой части плана', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/');
  await page.getByRole('button', { name: /Позвать сотрудника/ }).click();
  const dialog = page.getByRole('dialog');
  const field = dialog.getByRole('combobox');
  await page.locator('html').evaluate(root => { root.style.fontSize = '200%'; });
  const paper = dialog.locator('.meeting-map__paper');
  await expect(paper).toBeVisible();
  for (const zone of ['bakery', 'dairy']) {
    await field.selectOption(zone);
    const selected = paper.locator('[data-selected="true"]');
    await expect(selected).toHaveAttribute('data-zone', zone);
    await expect(selected.locator('.meeting-map__check')).toBeVisible();
    await expect.poll(() => paper.evaluate(node => {
      const view = node.getBoundingClientRect();
      const name = node.querySelector('[data-selected="true"] .meeting-map__name')!;
      const label = name.getBoundingClientRect();
      return label.left >= view.left && label.right <= view.right && parseFloat(getComputedStyle(name).fontSize) >= 28;
    })).toBe(true);
  }
});

test('узкие экраны, 200% текста, клавиатура и axe', async ({ page, browser, baseURL }) => {
  const context = await browser.newContext({ baseURL });
  try {
    const staff = await context.newPage();
    await staff.goto('/staff');
    await page.goto('/shop');
    const product = page.getByRole('heading', { name: 'Овсяные хлопья' });
    const tasks = page.getByRole('region', { name: 'Действия с товаром' });
    const composition = tasks.getByRole('button', { name: 'Посмотреть состав' });
    const where = tasks.getByRole('button', { name: 'Найти на полке' });
    const ingredients = page.getByRole('region', { name: 'Состав' });
    const location = page.getByRole('region', { name: 'Где найти товар' });
    const call = page.getByRole('button', { name: 'Позвать сотрудника' });
    const loginTitle = staff.getByRole('heading', { name: 'Вход для сотрудников' });
    const staffTitle = staff.getByRole('heading', { name: 'Вызовы покупателей' });
    const code = staff.getByLabel('Код доступа');
    const login = staff.getByRole('button', { name: 'Войти' });
    await expect(call).toBeEnabled();
    await expect(product).toHaveCSS('text-align', 'center');
    await expect(ingredients).toBeVisible();
    await page.setViewportSize({ width: 320, height: 568 });
    await expect(ingredients).toBeHidden();
    await expect.poll(async () => {
      const action = (await call.boundingBox())!;
      return action.y + action.height;
    }).toBeLessThanOrEqual(568);
    await expect(location).toBeHidden();
    await composition.focus();
    await page.keyboard.press('Space');
    await expect(ingredients).toBeVisible();
    await verifyFocus(composition);
    await expect(ingredients.getByRole('link')).toHaveCount(0);
    await expect(ingredients.getByRole('heading', { name: 'Пищевая ценность на 100 г' })).toBeVisible();
    await expect(ingredients.locator('dl dt')).toHaveText(['Калорийность', 'Белки', 'Жиры', 'Углеводы']);
    await verifyLayout(page, 320, 200, [ingredients, ingredients.locator('dl')]);
    await verifyAxe(page);
    await verifyLayout(page, 320, 100, [ingredients]);
    await page.keyboard.press('Tab');
    await verifyFocus(where);
    await page.keyboard.press('Enter');
    await expect(location).toBeVisible();
    await expect(ingredients).toBeHidden();
    await verifyFocus(where);
    await expect(location.locator('.store-plan__department[data-target="true"]')).toHaveText('Бакалея');
    await expect(location.locator('.rack-plan__level[data-target="true"]')).toHaveText('2');
    await expect(location.locator('.store-plan__face[data-target="true"]')).toHaveAttribute('data-side', 'Б');
    await expect(location.locator('.rack-plan__side[data-side="А"] [data-level="2"]')).toHaveAttribute('data-target', 'false');
    await expect(location.locator('.rack-plan__side[data-side="Б"] [data-level="2"] img[src="/catalog/oats.webp"]')).toBeVisible();

    for (const width of sizes) {
      for (const scale of scales) {
        await verifyLayout(page, width, scale, [product, where, location, call]);
        await verifyControl(composition);
        await verifyControl(where);
        await verifyLayout(staff, width, scale, [loginTitle, code, login]);
        await verifyControl(call);
        await verifyControl(code);
        await verifyControl(login);
      }
    }
    await verifyAxe(page);
    await verifyAxe(staff);

    await staff.keyboard.press('Tab');
    await verifyFocus(code);
    await staff.keyboard.type('demonstration-test');
    await staff.keyboard.press('Tab');
    await verifyFocus(login);
    await staff.keyboard.press('Enter');
    await verifyFocus(staffTitle);
    const initialQueue = await (await staff.request.get('/api/staff/calls')).json();
    if (initialQueue.calls.length === 0) await expect(staff.getByText('Новых вызовов нет')).toBeVisible();

    await where.press('Enter');
    await expect(location).toBeHidden();
    await page.keyboard.press('Tab');
    await verifyFocus(call);
    await page.keyboard.press('Space');
    const dialog = page.getByRole('dialog');
    const meetingPoint = dialog.getByRole('combobox', { name: 'Место встречи' });
    const map = dialog.locator('.store-plan[data-mode="meeting-floor"]');
    const send = dialog.getByRole('button', { name: 'Позвать сотрудника', exact: true });
    const dismiss = dialog.getByRole('button', { name: 'Отменить', exact: true });
    const shopStatus = dialog.getByRole('status');
    const cancel = dialog.getByRole('button', { name: 'Отменить вызов' });
    await expect(meetingPoint).toHaveValue('entrance');
    await verifyFocus(meetingPoint);
    await expect(send).toHaveAccessibleDescription('Место встречи — У входа.');
    await expect(map.getByRole('button')).toHaveCount(0);
    for (const width of sizes) {
      for (const scale of scales) {
        await verifyLayout(page, width, scale, [dialog, meetingPoint, map, send, dismiss]);
        await verifyControl(meetingPoint);
        await verifyControl(send);
        await verifyControl(dismiss);
      }
    }
    await page.setViewportSize({ width: 320, height: 568 });
    await expect(send).toBeInViewport({ ratio: 1 });
    await expect(dismiss).toBeInViewport({ ratio: 1 });
    await verifyAxe(page);
    await meetingPoint.selectOption('groceries');
    await expect(send).toHaveAccessibleDescription('Место встречи — Отдел «Бакалея».');
    await page.keyboard.press('Tab');
    await verifyFocus(send);
    await page.keyboard.press('Enter');
    await expect(shopStatus).toHaveText('Запрос отправлен. Ожидаем сотрудника');
    await expect(shopStatus.locator('..')).toHaveClass('call-dialog__progress');
    await verifyFocus(dialog.getByRole('heading', { name: 'Вызов сотрудника' }));
    await expect(dialog.getByRole('heading', { name: 'Место встречи' })).toBeVisible();
    await expect(dialog).toContainText('Отдел «Бакалея»');
    await expect(dialog).toContainText('План магазина');
    await expect(dialog).not.toContainText('Стеллаж 1, полка 2 сверху');
    await expect(map.locator('.store-plan__department--groceries[data-target="true"] .store-plan__label')).toBeVisible();
    await expect(cancel).toBeInViewport({ ratio: 1 });
    const accept = staff.getByRole('button', { name: 'Принять' });
    const card = staff.getByRole('article').filter({ has: accept });

    for (const width of sizes) {
      for (const scale of scales) {
        await verifyLayout(page, width, scale, [dialog, dialog.getByRole('heading', { name: 'Место встречи' }), cancel]);
        await verifyControl(cancel);
        await verifyLayout(staff, width, scale, [staffTitle, card, accept]);
        await verifyControl(accept);
        const details = (await card.locator('.call-card__details').boundingBox())!;
        const action = (await card.locator('.call-card__action').boundingBox())!;
        expect(action.y).toBeGreaterThanOrEqual(details.y + details.height);
      }
    }
    await verifyAxe(page);
    await verifyAxe(staff);

    await staff.keyboard.press('Tab');
    const ticket = staff.getByRole('button', { name: /Нужна помощь с товаром/ }).first();
    await verifyFocus(ticket);
    await staff.keyboard.press('Enter');
    await verifyFocus(card.getByRole('heading', { name: 'Нужна помощь с товаром' }));
    await staff.keyboard.press('Tab');
    await verifyFocus(accept);
    await staff.keyboard.press('Space');
    await expect(shopStatus).toHaveText('Сотрудник принял запрос. Подождите в отделе «Бакалея».');
    await expect(shopStatus.locator('..')).toHaveClass('call-dialog__progress');
    await expect(dialog.getByRole('heading', { name: 'Вызов сотрудника' })).toBeFocused();
    await page.setViewportSize({ width: 320, height: 568 });
    await expect(cancel).toBeInViewport({ ratio: 1 });
    await expect(dialog.getByRole('button', { name: 'Закрыть', exact: true })).toBeInViewport({ ratio: 1 });
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    const callState = page.getByRole('button', { name: 'Сотрудник уже идёт' });
    await verifyFocus(callState);
    await expect(page.getByRole('button', { name: 'Отменить вызов' })).toHaveCount(0);
    await expect(page.getByRole('status')).toHaveClass('visually-hidden');
    for (const width of sizes) {
      for (const scale of scales) {
        await verifyLayout(page, width, scale, [product, composition, where, callState]);
        await verifyLayout(staff, width, scale, [staffTitle, staff.getByText('Вызов принят', { exact: true }).first()]);
      }
    }
    await verifyAxe(page);
    await verifyAxe(staff);
  } finally {
    await context.close();
  }
});

test('касание не подсвечивает кнопку поиска и открывает доступный выбор места встречи', async ({ browser, baseURL }) => {
  const phone = await browser.newContext({ ...devices['Pixel 7'], baseURL, reducedMotion: 'reduce' });
  try {
    const page = await phone.newPage();
    await page.goto('/shop');
    const where = page.getByRole('button', { name: 'Найти на полке' });
    await where.tap();
    await expect(where).toHaveCSS('-webkit-tap-highlight-color', 'rgba(0, 0, 0, 0)');
    await expect(where).toHaveCSS('outline-style', 'none');
    await expect(page.getByRole('region', { name: 'Где найти товар' })).toBeVisible();
    await where.tap();

    await page.getByRole('button', { name: 'Позвать сотрудника' }).tap();
    const dialog = page.getByRole('dialog');
    const field = dialog.getByRole('combobox', { name: 'Место встречи' });
    await expect(field).toBeFocused();
    await expect(field).toHaveCSS('outline-style', 'none');
    await dialog.locator('button.store-plan__cash-sign').tap();
    await expect(field).toHaveValue('checkouts');
    await expect(field).toBeFocused();
    await expect(dialog).toHaveCSS('animation-name', 'none');
    await dialog.getByRole('button', { name: 'Закрыть окно' }).tap();
    await expect(dialog).toBeHidden();

    await page.goto('/catalog');
    const filter = page.getByRole('button', { name: /^Категория / });
    await filter.tap();
    await expect(filter).toHaveCSS('-webkit-tap-highlight-color', 'rgba(0, 0, 0, 0)');
    await expect(filter).toHaveCSS('outline-style', 'none');
    const option = page.getByRole('button', { name: 'Бакалея', exact: true });
    await expect(option).toHaveCSS('-webkit-tap-highlight-color', 'rgba(0, 0, 0, 0)');
    await option.tap();
    await expect(filter).toHaveAccessibleName('Категория Бакалея');
    await expect(filter).toBeFocused();
    await expect(filter).toHaveCSS('outline-style', 'none');
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Tab');
    await verifyFocus(filter);
  } finally {
    await phone.close();
  }
});

test('кнопки, ссылки и поля на всех экранах используют подсветку сайта при касании', async ({ browser, baseURL }) => {
  const phone = await browser.newContext({ ...devices['Pixel 7'], baseURL, reducedMotion: 'reduce' });
  try {
    const page = await phone.newPage();
    const controls = page.locator('a[href]:visible, button:visible, summary:visible, label:visible, input:visible, select:visible');
    for (const route of ['/', '/catalog', '/shop', '/scan', '/staff', '/labels']) {
      await page.goto(route);
      await expect(controls.first()).toBeVisible();
      const nativeHighlights = await controls.evaluateAll((elements) => elements
        .filter((element) => getComputedStyle(element).getPropertyValue('-webkit-tap-highlight-color') !== 'rgba(0, 0, 0, 0)')
        .map((element) => element.textContent?.trim() || element.tagName));
      expect(nativeHighlights, route).toEqual([]);
    }

    await page.goto('/');
    const search = page.getByRole('link', { name: 'Найти товар' });
    await search.hover();
    await page.mouse.down();
    await expect(search).toHaveCSS('filter', 'brightness(0.94)');
    await expect(search).toHaveCSS('outline-style', 'none');
    await page.mouse.up();
    await expect(page).toHaveURL(/\/catalog\?store=/);
  } finally {
    await phone.close();
  }
});

test('на телефоне фото слева от названия, карточка и кнопка поиска полки белые', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/shop/demo-store/groceries/pasta-500');
  const title = page.getByRole('heading', { name: 'Спагетти «Макфа» цельнозерновые' });
  const department = page.getByRole('link', { name: 'Бакалея' });
  const photo = page.locator('.product-identity__photo img');
  const price = page.getByText('109,99 ₽', { exact: true });
  const weight = page.getByText('500 г', { exact: true });
  const findOnShelf = page.getByRole('button', { name: 'Найти на полке' });
  await photo.evaluate((image: HTMLImageElement) => image.decode());
  await expect(page.locator('.product-identity')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  await expect(findOnShelf).toHaveCSS('background-color', 'rgb(255, 255, 255)');

  for (const width of sizes) {
    for (const scale of scales) {
      await verifyLayout(page, width, scale, [title, department, photo, price, weight, findOnShelf]);
      const heading = (await title.boundingBox())!;
      const image = (await photo.boundingBox())!;
      const category = (await department.boundingBox())!;
      const priceBox = (await price.boundingBox())!;
      expect(await department.evaluate((link: HTMLAnchorElement) => link.offsetHeight)).toBeGreaterThanOrEqual(44);
      expect(category.y + category.height).toBeLessThanOrEqual(heading.y);
      expect(priceBox.y).toBeGreaterThanOrEqual(heading.y + heading.height);
      expect((await weight.boundingBox())!.y).toBeGreaterThan(priceBox.y);
      if (scale === 100) {
        expect(image.x + image.width).toBeLessThan(heading.x);
        expect(image.y).toBeLessThan(heading.y + heading.height);
      } else {
        expect(image.y + image.height).toBeLessThan(heading.y);
      }
    }
  }
});

test('понятные названия ссылок и увеличенный текст в каталоге и на этикетках', async ({ page }) => {
  for (const route of ['/', '/catalog', '/catalog?store=demo-north', '/labels', '/labels?format=barcode']) {
    await page.goto(route);
    for (const width of sizes) {
      const scale = route.startsWith('/labels') ? 300 : 200;
      const heading = route === '/' ? page.locator('#home-title') : page.getByRole('heading', { level: 1 });
      await verifyLayout(page, width, scale, [heading]);
      await verifyAxe(page);
    }
  }
});

test('системный размер текста применяется браузером и перестраивает планы', async ({ browserName, context, page }) => {
  test.skip(browserName !== 'chromium', 'Для эмуляции системного масштаба используется Chromium DevTools');
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/');
  const actions = page.locator('.task-button');
  const title = page.locator('#home-title');
  const call = page.getByRole('button', { name: 'Позвать сотрудника' });
  const subtitle = call.getByText('Выбрать место встречи', { exact: true });
  await expect(call).toBeEnabled();
  await expect(actions).toHaveCount(3);
  const buttonStyles = () => actions.evaluateAll((nodes) => nodes.map((node) => {
    const { fontFamily, fontSize, fontWeight, lineHeight } = getComputedStyle(node.querySelector('strong')!);
    const { borderRadius, minHeight, padding } = getComputedStyle(node);
    return { fontFamily, fontSize, fontWeight, lineHeight, borderRadius, minHeight, padding };
  }));
  const defaults = await buttonStyles();
  await expect(title).toHaveCSS('font-size', '24px');
  expect(defaults[0]).toMatchObject({ fontSize: '17px', minHeight: '64px' });
  expect(defaults).toEqual(Array(3).fill(defaults[0]));
  await expect(subtitle).toHaveCSS('font-size', '14px');
  await expect(subtitle).toHaveCSS('font-weight', '500');

  const session = await context.newCDPSession(page);
  await session.send('Emulation.setEmulatedOSTextScale', { scale: 2 });
  const enlarged = await buttonStyles();
  await expect(title).toHaveCSS('font-size', '48px');
  expect(enlarged[0]).toMatchObject({ fontSize: '34px' });
  expect(enlarged).toEqual(Array(3).fill(enlarged[0]));
  await expect(subtitle).toHaveCSS('font-size', '28px');
  await expect(page.locator('.home-visual')).toBeHidden();
  const heading = (await title.boundingBox())!;
  const button = (await actions.first().boundingBox())!;
  expect(heading.x).toBeCloseTo(button.x);
  expect(heading.width).toBeCloseTo(button.width);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);

  await page.goto('/shop');
  await expect(call).toBeEnabled();
  expect(await buttonStyles()).toEqual(enlarged);
  await expect(subtitle).toHaveCSS('font-size', '28px');
  await page.getByRole('button', { name: 'Найти на полке' }).click();
  const location = page.getByRole('region', { name: 'Где найти товар' });
  const plan = location.locator('.store-plan .plan-viewport');
  await expect(location.getByRole('figure')).toHaveCount(0);
  await expect(plan).toHaveAttribute('tabindex', '-1');
  expect(await plan.evaluate((node) => node.scrollWidth > node.clientWidth)).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await session.send('Emulation.setEmulatedOSTextScale', { scale: 1 });
  expect(await buttonStyles()).toEqual(defaults);

  const priceStyle = (selector: string) => page.locator(selector).first().evaluate((node) => {
    const { color, fontSize, fontWeight } = getComputedStyle(node);
    return { color, fontSize, fontWeight };
  });
  const productPrice = await priceStyle('.product-identity__price > strong');
  await page.goto('/catalog');
  const filter = page.getByRole('button', { name: 'Категория Все товары', exact: true });
  await expect(page.getByRole('heading', { name: 'Каталог товаров' })).toHaveCSS('font-size', '22px');
  await expect(filter).toHaveCSS('font-size', '16px');
  await expect(page.getByRole('searchbox')).toHaveCSS('font-size', '16px');
  expect(await priceStyle('.catalog-product__context > strong')).toEqual({ ...productPrice, fontSize: '22px' });
  await session.send('Emulation.setEmulatedOSTextScale', { scale: 2 });
  await filter.press('Enter');
  await expect(filter).toHaveCSS('font-size', '32px');
  await expect(page.getByRole('button', { name: 'Молочные продукты', exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await verifyAxe(page);
  await session.detach();
});

test('три действия на главной доступны с клавиатуры и при увеличенном тексте', async ({ browserName, page }) => {
  await page.goto('/');
  const actions = page.getByRole('navigation', { name: 'Действия в магазине' });
  const search = actions.getByRole('link', { name: 'Найти товар' });
  const scan = actions.getByRole('link', { name: 'Сканировать штрихкод' });
  const call = actions.getByRole('button', { name: 'Позвать сотрудника' });
  await expect(call).toBeEnabled();
  await expect(call).toHaveAccessibleName('Позвать сотрудника');
  await expect(page.getByRole('heading', { name: 'Ваш помощник в магазине' })).toHaveCount(0);
  await expect(page.getByRole('checkbox', { name: 'Голосовые подсказки' })).toHaveCount(0);
  for (const action of [search, scan, call]) {
    await action.hover();
    await expect(action).toHaveCSS('outline-style', 'none');
  }
  for (const width of sizes) {
    await verifyLayout(page, width, 200, [search, scan, call]);
    await verifyAxe(page);
  }
  const nextControl = browserName === 'webkit' && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab';
  await search.focus();
  await page.keyboard.press(nextControl);
  await verifyFocus(scan);
  await page.keyboard.press(nextControl);
  await verifyFocus(call);
});
