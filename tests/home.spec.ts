import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import type { HelpCall } from '../lib/demo';

declare global {
  interface Window {
    speechCallsForTest: number;
    videoTracksForTest: MediaStreamTrack[];
    mediaRequestForTest: MediaStreamConstraints | undefined;
  }
}

async function captureSpeech(context: BrowserContext) {
  await context.addInitScript(() => {
    window.speechCallsForTest = 0;
    const synthesis = SpeechSynthesis.prototype;
    synthesis.cancel = synthesis.speak = () => { window.speechCallsForTest += 1; };
  });
}

function barcodeImage(page: Page, productName: string) {
  const productLink = page.getByRole('link', { name: productName });
  return page.locator('.qr-label').filter({ has: productLink }).first().locator('img');
}

async function fakeCamera(context: BrowserContext, source?: string, sideways = false) {
  await context.addInitScript(({ source, sideways }) => {
    window.videoTracksForTest = [];
    MediaDevices.prototype.getUserMedia = async (constraints) => {
      window.mediaRequestForTest = constraints;
      const image = source ? new Image() : undefined;
      if (image && source) {
        image.src = source;
        await image.decode();
      }
      const canvas = document.createElement('canvas');
      canvas.width = 640;
      canvas.height = 480;
      const drawing = canvas.getContext('2d')!;
      const draw = () => {
        drawing.fillStyle = '#ffffff';
        drawing.fillRect(0, 0, 640, 480);
        if (image) {
          drawing.save();
          drawing.translate(sideways ? image.height / 2 + 8 : canvas.width / 2, canvas.height / 2);
          if (sideways) drawing.rotate(Math.PI / 2);
          drawing.drawImage(image, -image.width / 2, -image.height / 2);
          drawing.restore();
        }
      };
      const stream = canvas.captureStream(12);
      const track = stream.getVideoTracks()[0];
      window.videoTracksForTest.push(track);
      draw();
      const timer = window.setInterval(() => {
        if (track.readyState === 'ended') window.clearInterval(timer);
        else draw();
      }, 70);
      return stream;
    };
  }, { source, sideways });
}

const scanAction = 'Сканировать штрихкод';
const homeTitle = 'Ваш помощник в магазине';

test('анимации запускаются при входе, повторяются и учитывают уменьшение движения', async ({ page }) => {
  await page.goto('/');
  const video = page.locator('.home-visual video');
  await expect.poll(() => video.evaluate((element: HTMLVideoElement) => element.currentTime)).toBeGreaterThan(0);
  const playback = await video.evaluate((element: HTMLVideoElement) => ({
    loop: element.loop, muted: element.muted, controls: element.controls,
  }));
  expect(playback).toEqual({ loop: true, muted: true, controls: false });
  await expect(page.locator('.home-visual button')).toHaveCount(0);
  await video.evaluate((element: HTMLVideoElement) => { element.currentTime = element.duration - 0.15; });
  await expect.poll(() => video.evaluate((element: HTMLVideoElement) => element.currentTime)).toBeLessThan(1.5);
  const apple = page.locator('.site-header__shelf-product').first();
  await expect(apple).toHaveCSS('animation-iteration-count', 'infinite');

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload();
  await expect.poll(() => video.evaluate((element: HTMLVideoElement) => element.readyState)).toBeGreaterThanOrEqual(2);
  expect(await video.evaluate((element: HTMLVideoElement) => element.paused)).toBe(true);
  await expect(apple).toHaveCSS('animation-name', 'none');
});

test('после сканирования фокус получает товар с доступным описанием веса, цены и полки', async ({ page, context }) => {
  await page.goto('/labels?format=barcode');
  const label = barcodeImage(page, 'Гречка ядрица «Селяночка»');
  const source = await label.getAttribute('src');
  expect(source).toMatch(/^data:image\/png;base64,/);
  await captureSpeech(context);
  await fakeCamera(context, source!);

  await page.goto('/');
  await expect(page.locator('#home-title')).toHaveText(homeTitle);
  const actions = page.getByRole('navigation', { name: 'Действия в магазине' });
  await expect(actions.getByRole('link')).toHaveText(['Найти товар', scanAction]);
  await expect(actions.getByRole('button', { name: 'Позвать сотрудника' })).toBeVisible();
  const scan = actions.getByRole('link', { name: scanAction });
  const red = 'rgb(206, 32, 32)';
  await expect(page.getByText('магазине', { exact: true })).toHaveCSS('color', red);
  await expect(scan).toHaveCSS('background-color', red);
  await scan.hover();
  await expect(scan).not.toHaveCSS('background-color', red);
  await actions.getByRole('link', { name: 'Найти товар', exact: true }).hover();
  await expect(scan).toHaveCSS('background-color', red);
  await expect.poll(() => actions.locator('.task-icon img').evaluateAll((images) => (
    images.map((node) => (node as HTMLImageElement).naturalWidth > 0)
  ))).toEqual([true, true, true]);
  await scan.click();
  const result = page.getByRole('heading', { name: 'Гречка ядрица «Селяночка»' });
  await expect(page).toHaveURL(/\/shop\/demo-store\/groceries\/buckwheat-800\?from=scan$/);
  await expect(result).toBeFocused();
  await expect(result).toHaveCSS('outline-style', 'none');
  await expect(result).toHaveAccessibleDescription(/900\sг.*124,99\s₽.*Бакалея.*Стеллаж 1, полка 3 сверху, сторона Б/);
  await expect(page.getByText('124,99 ₽', { exact: true })).toBeVisible();
  await expect(page.getByText('Стеллаж 1, полка 3 сверху, сторона Б', { exact: true })).toBeVisible();
  await page.keyboard.press('Tab');
  const ingredients = page.getByRole('button', { name: 'Посмотреть состав' });
  await expect(ingredients).toBeFocused();
  await expect(ingredients).toHaveCSS('outline-style', 'solid');
  await page.getByRole('button', { name: 'Найти на полке' }).click();
  await expect(page.getByText('От входа идите прямо в проход между стеллажами бакалеи. Стеллаж 1 будет слева.', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => window.mediaRequestForTest)).toEqual({
    audio: false,
    video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
  });
  expect(await page.evaluate(() => window.videoTracksForTest.map((track) => track.readyState))).toEqual(['ended']);
  expect(await page.evaluate(() => window.speechCallsForTest)).toBe(0);
  await expect(page.getByRole('region', { name: 'Действия с товаром' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Сканировать ещё' })).toHaveAttribute('href', '/scan?store=demo-store');
  expect(await page.evaluate(() => window.speechCallsForTest)).toBe(0);
  await page.goBack();
  await expect(page.locator('#home-title')).toBeVisible();
});

test('поиск показывает фото, стоимость и вес и сообщает об изменениях выдачи', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Найти товар', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Все товары' }).getByRole('link')).toHaveCount(55);
  await expect(page.getByRole('link', { name: /Пробные штрихкоды|QR-этикетки для печати/ })).toHaveCount(0);
  const search = page.getByRole('searchbox', { name: 'Название товара' });
  await expect(search).toHaveAttribute('placeholder', 'Введите название товара');
  const field = page.getByRole('search', { name: 'Поиск товаров' }).locator('.catalog-search__field');
  await search.hover();
  await expect(field).toHaveCSS('outline-style', 'none');
  await search.click();
  await expect(field).toHaveCSS('outline-color', 'rgb(146, 117, 129)');
  await expect(field).toHaveCSS('outline-width', '4px');
  await search.fill('черный ч');
  const status = page.getByRole('status');
  await expect(status).toHaveAttribute('aria-atomic', 'true');
  await expect(status).toHaveText('Найден 1 товар.');
  const tea = page.getByRole('link', { name: /Чёрный чай.*99,99.*50\sг$/ });
  await expect(tea).toBeVisible();
  await expect(tea).not.toContainText(/Чай и кофе|стеллаж|полка/i);
  await expect.poll(() => tea.locator('img').evaluate((node) => (node as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  await search.fill('планшет');
  await expect(status).toContainText('Товар не найден.');
  await expect(status.getByText('Проверьте название или попробуйте более короткий запрос.')).toBeVisible();
  await page.getByRole('button', { name: 'Очистить поиск' }).click();
  await expect(search).toHaveValue('');
  await expect(search).toBeFocused();
  await expect(status).toHaveText('Найдено 55 товаров.');
  await expect(page.getByRole('region', { name: 'Все товары' }).getByRole('link')).toHaveCount(55);
  await search.fill('молоко');
  await expect(page.getByRole('link', { name: /^Молоко «Простоквашино» 1,5%/ })).toBeVisible();

  await page.goto('/catalog?store=demo-north');
  await page.getByRole('searchbox').fill('сок');
  await page.getByRole('link', { name: /Яблочный сок/ }).click();
  await expect(page.getByRole('heading', { name: /Яблочный сок/ })).toBeVisible();
});

test('каталог группирует товары по отделам и применяет фильтр вместе с поиском', async ({ page }) => {
  await page.goto('/catalog');
  const categories = page.getByRole('group', { name: 'Категории товаров' });
  const all = categories.getByRole('button', { name: 'Все категории' });
  const dairy = categories.getByRole('button', { name: 'Молочные продукты' });
  const filter = page.getByRole('button', { name: /^Категория / });
  await expect(filter).toHaveAccessibleName('Категория Все товары');
  await expect(filter).toHaveAttribute('aria-expanded', 'false');
  await expect(categories).toBeHidden();
  await filter.press('Enter');
  await expect(filter).toHaveAttribute('aria-expanded', 'true');
  await expect(all).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Tab');
  await expect(all).toBeFocused();
  await expect(page.getByRole('heading', { name: 'Овощи и фрукты', level: 3 })).toBeVisible();
  await dairy.press('Space');
  await expect(filter).toHaveAccessibleName('Категория Молочные продукты');
  await expect(filter.locator('.catalog-category-trigger__value')).toHaveText('Молочные продукты');
  await expect(filter).toHaveAttribute('aria-expanded', 'false');
  await expect(filter).toBeFocused();
  await expect(categories).toBeHidden();
  await filter.press('Space');
  await expect(dairy).toHaveAttribute('aria-pressed', 'true');
  await dairy.press('Escape');
  await expect(filter).toBeFocused();
  await expect(filter).toHaveAttribute('aria-expanded', 'false');
  await expect(page.getByRole('status')).toHaveText('Найдено 10 товаров.');
  await expect(page.getByRole('region', { name: 'Молочные продукты' }).getByRole('link')).toHaveCount(10);

  await page.getByRole('searchbox').fill('томатный сок');
  await expect(page.getByRole('status')).toContainText('Товар не найден.');
  await filter.click();
  await all.click();
  await expect(page.getByRole('status')).toHaveText('Найден 1 товар.');
  await expect(page.getByRole('link', { name: /^Томатный сок/ })).toBeVisible();
});

test('ручной ввод приостанавливает камеру, а отмена возвращает назад', async ({ page, context }) => {
  await fakeCamera(context);
  await page.goto('/?store=demo-north');
  await page.getByRole('link', { name: scanAction }).click();
  await expect(page.getByText('Поместите штрихкод в рамку.')).toBeVisible();
  await expect(page.locator('.scan-camera__guide')).toBeVisible();
  const announcements = await page.getByRole('status').first().ariaSnapshot();
  expect(announcements).toContain('Камера включена.');
  expect(announcements).not.toContain('Поместите штрихкод в рамку.');
  await expect.poll(() => page.evaluate(() => window.videoTracksForTest.at(-1)?.readyState)).toBe('live');
  await expect(page.getByRole('link', { name: 'Найти товар по названию' })).toBeVisible();
  await page.getByText('Ввести штрихкод вручную', { exact: true }).click();
  await expect(page.getByLabel('Цифры под штрихкодом')).toBeFocused();
  await expect(page.getByText('Камера на паузе.')).toBeVisible();
  expect(await page.evaluate(() => window.videoTracksForTest.at(-1)?.readyState)).toBe('ended');
  await expect(page.locator('.scan-camera')).toBeHidden();
  await page.getByRole('button', { name: 'Продолжить сканирование' }).click();
  await expect(page.getByText('Поместите штрихкод в рамку.')).toBeVisible();
  await page.getByRole('button', { name: 'Отменить сканирование' }).click();
  await expect(page).toHaveURL(/\/?\?store=demo-north$/);
  await expect(page.locator('#home-title')).toBeVisible();
  expect(await page.evaluate(() => window.videoTracksForTest.at(-1)?.readyState)).toBe('ended');
});

test('видеопоток распознаёт повёрнутый штрихкод Gorilla у края кадра', async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/labels?format=barcode');
  const name = 'Энергетик Gorilla Zero Sugar';
  const label = barcodeImage(page, name);
  const source = await label.getAttribute('src');
  expect(source).toMatch(/^data:image\/png;base64,/);
  await fakeCamera(context, source!, true);

  await page.goto('/scan');
  await expect(page.getByRole('heading', { name })).toBeFocused();
  await expect(page).toHaveURL(/\/shop\/demo-store\/juice\/gorilla-zero-sugar-250\?from=scan$/);
});

test('сканирование этикетки EAN-8 сразу открывает карточку напитка в выбранном магазине', async ({ page, context }) => {
  await page.goto('/labels?format=barcode');
  const label = barcodeImage(page, 'Fanta Апельсин');
  const source = await label.getAttribute('src');
  expect(source).toMatch(/^data:image\/png;base64,/);
  await fakeCamera(context, source!);

  await page.goto('/scan?store=demo-north');
  await expect(page.getByRole('heading', { name: 'Fanta Апельсин' })).toBeFocused();
  await expect(page).toHaveURL(/\/shop\/demo-north\/juice\/fanta-orange-500\?from=scan$/);
  const again = page.getByRole('link', { name: 'Сканировать ещё' });
  await expect(again).toHaveAttribute('href', '/scan?store=demo-north');
  await again.click();
  await expect.poll(() => page.evaluate(() => window.videoTracksForTest.map(({ readyState }) => readyState))).toEqual(['ended', 'ended']);
  await expect(page.getByRole('heading', { name: 'Fanta Апельсин' })).toBeFocused();
});

test('на незащищённом адресе сканер объясняет, как открыть камеру, и оставляет ручной ввод', async ({ page, context }) => {
  await context.addInitScript(() => {
    Object.defineProperty(window, 'isSecureContext', { value: false });
  });
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/scan');
  const heading = page.getByRole('heading', { name: 'Сканировать штрихкод' });
  const manual = page.locator('.manual-scan > summary');
  await expect(heading).toHaveCSS('font-size', '24px');
  await expect(manual).toHaveCSS('font-size', '17px');
  await expect(manual).toHaveCSS('border-radius', '20px');
  await expect(page.getByRole('status')).toHaveText('Для камеры нужен защищённый адрес.');
  await expect(page.getByText('Откройте сайт по HTTPS или введите штрихкод вручную.')).toBeVisible();
  await expect(page.locator('input[type=file]')).toHaveCount(0);
  await page.getByText('Ввести штрихкод вручную', { exact: true }).click();
  await page.locator('html').evaluate((root) => { root.style.fontSize = '200%'; });
  await expect(heading).toHaveCSS('font-size', '48px');
  await expect(manual).toHaveCSS('font-size', '34px');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await page.getByLabel('Цифры под штрихкодом').fill('4870022004074');
  await page.getByRole('button', { name: 'Проверить' }).click();
  await expect(page.getByRole('heading', { name: 'Энергетик Gorilla Zero Sugar' })).toBeFocused();
  await expect(page).toHaveURL(/\/shop\/demo-store\/juice\/gorilla-zero-sugar-250\?from=scan$/);
});

test('камера выключается при уходе со вкладки и ждёт действия для возобновления', async ({ page, context }) => {
  await fakeCamera(context);
  await page.goto('/scan');
  await expect(page.getByText('Поместите штрихкод в рамку.')).toBeVisible();
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(page.getByText('Камера на паузе.')).toBeVisible();
  expect(await page.evaluate(() => window.videoTracksForTest.map(({ readyState }) => readyState))).toEqual(['ended']);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(page.getByText('Камера на паузе.')).toBeVisible();
  await page.getByRole('button', { name: 'Продолжить сканирование' }).click();
  await expect(page.getByText('Поместите штрихкод в рамку.')).toBeVisible();
  expect(await page.evaluate(() => window.videoTracksForTest.map(({ readyState }) => readyState))).toEqual(['ended', 'live']);
});

test('неизвестный штрихкод ведёт на отдельный экран с поиском и возвратом на главную', async ({ page, context }) => {
  await context.addInitScript(() => {
    MediaDevices.prototype.getUserMedia = async () => { throw new DOMException('Denied', 'NotAllowedError'); };
  });
  await page.goto('/');
  await page.getByRole('link', { name: scanAction }).click();
  await expect(page.getByRole('status')).toHaveText('Доступ к камере не разрешён.');
  const scanner = page.getByRole('main');
  await expect(scanner.getByRole('link')).toHaveText(['Найти товар по названию', 'На главную']);
  await expect(scanner.getByRole('link', { name: 'Найти товар по названию' })).toHaveAttribute('href', '/catalog?store=demo-store');
  await expect(scanner.getByRole('button', { name: 'Повторить сканирование' })).toBeVisible();
  await expect(scanner.getByText('Разрешите доступ в настройках сайта и повторите попытку.')).toBeVisible();
  await expect(scanner.getByRole('checkbox')).toHaveCount(0);
  await page.getByText('Ввести штрихкод вручную', { exact: true }).click();
  const barcode = page.getByLabel('Цифры под штрихкодом');
  const check = page.getByRole('button', { name: 'Проверить' });
  await barcode.fill('123');
  await check.click();
  await expect(barcode).toHaveAttribute('aria-invalid', 'true');
  await expect(barcode).toHaveAccessibleDescription('Введите от 8 до 14 цифр со штрихкода.');
  await barcode.fill('1234567890');
  await check.click();
  const failure = page.getByRole('heading', { name: 'Скан не прошёл' });
  await expect(failure).toBeFocused();
  await expect(failure).toHaveAccessibleDescription('Товар с таким штрихкодом не найден.');
  await expect(page.getByText('Товар с таким штрихкодом не найден.')).toBeVisible();
  await expect(page.getByRole('searchbox')).toHaveCount(0);

  await page.getByRole('button', { name: 'Найти через поиск' }).click();
  const inlineSearch = page.getByRole('searchbox');
  await expect(inlineSearch).toBeFocused();
  await inlineSearch.fill('гречка');
  await expect(page.getByRole('link', { name: /^Гречка ядрица/ })).toBeVisible();
  await expect(page.getByRole('status')).toHaveText('Найден 1 товар.');
  await page.getByRole('link', { name: 'На главную' }).click();
  await expect(page.locator('#home-title')).toBeVisible();
});

test('временный сбой камеры позволяет повторить сканирование', async ({ page, context }) => {
  await context.addInitScript(() => {
    let attempts = 0;
    MediaDevices.prototype.getUserMedia = async () => {
      const name = attempts++ === 0 ? 'NotReadableError' : 'NotFoundError';
      throw new DOMException('Camera unavailable', name);
    };
  });
  await page.goto('/scan');
  const retry = page.getByRole('button', { name: 'Повторить сканирование' });
  await expect(page.getByRole('status')).toHaveText('Не удалось включить камеру.');
  await retry.click();
  await expect(page.getByRole('status')).toHaveText('Камера не найдена.');
  await expect(retry).toHaveCount(0);
});

test('при долгом распознавании камера остаётся включённой и показывает подсказку', async ({ page, context }) => {
  await fakeCamera(context);
  await page.clock.install();
  await page.goto('/scan');
  await expect(page.getByText('Поместите штрихкод в рамку.')).toBeVisible();
  await page.clock.fastForward(20_100);
  await expect(page.getByText('Если штрихкод размыт, чуть отодвиньте товар.')).toBeVisible();
  await expect(page.getByText('Поместите штрихкод в рамку.')).toBeVisible();
  expect(await page.evaluate(() => window.videoTracksForTest.at(-1)?.readyState)).toBe('live');
  await page.getByRole('button', { name: 'Отменить сканирование' }).click();
  await expect(page.locator('#home-title')).toBeVisible();
  expect(await page.evaluate(() => window.videoTracksForTest.at(-1)?.readyState)).toBe('ended');
});

test('вызов с главной открывает диалог и сохраняет статус после его закрытия', async ({ browser, page, baseURL }) => {
  const staffContext = await browser.newContext({ baseURL });
  try {
    const staff = await staffContext.newPage();
    await staff.goto('/staff');
    await staff.getByLabel('Код доступа').fill('demonstration-test');
    await staff.getByRole('button', { name: 'Войти' }).click();

    await page.goto('/');
    const trigger = page.getByRole('button', { name: 'Позвать сотрудника' });
    const dialog = page.getByRole('dialog', { name: 'Вызов сотрудника' });
    const heading = dialog.getByRole('heading', { name: 'Вызов сотрудника' });
    const meetingPoint = dialog.getByRole('combobox', { name: 'Место встречи' });
    const send = dialog.getByRole('button', { name: 'Позвать сотрудника', exact: true });
    const dialogStatus = dialog.getByRole('status');
    const status = page.getByRole('status');
    let sends = 0;
    page.on('request', (request) => {
      if (request.method() === 'POST' && new URL(request.url()).pathname === '/api/shop/calls') sends += 1;
    });
    let released!: () => void;
    const gate = new Promise<void>((resolve) => { released = resolve; });
    let firstCall: HelpCall | undefined;
    await page.route('**/api/shop/calls', async (route) => {
      if (route.request().method() !== 'POST') return route.continue();
      const response = await route.fetch();
      ({ call: firstCall } = await response.json());
      await gate;
      await route.fulfill({ response });
    }, { times: 1 });
    try {
      await expect(trigger).toHaveAttribute('aria-haspopup', 'dialog');
      await expect(trigger).toHaveCSS('background-color', 'rgb(0, 107, 55)');
      await trigger.click();
      await expect(meetingPoint).toBeFocused();
      await expect(meetingPoint).toHaveCSS('outline-style', 'none');
      await expect(send).toHaveCSS('background-color', 'rgb(0, 107, 55)');
      await meetingPoint.selectOption('bakery');
      await dialog.getByRole('button', { name: 'Отменить', exact: true }).click();
      await expect(dialog).toBeHidden();
      await expect(trigger).toBeFocused();
      expect(sends).toBe(0);
      await trigger.click();
      await expect(meetingPoint).toHaveValue('entrance');
      await meetingPoint.selectOption('checkouts');
      await expect(dialog.locator('button[data-zone="checkouts"]')).toHaveAttribute('aria-pressed', 'true');
      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
      expect(sends).toBe(0);
      await expect(trigger).toBeFocused();
      await trigger.click();
      await expect(meetingPoint).toHaveValue('entrance');
      await send.click();
      await expect(dialogStatus).toHaveText('Отправляем запрос');
      await expect(dialog.getByRole('heading', { name: 'Место встречи' })).toBeVisible();
      await expect(dialog.locator('.call-meeting__address')).toContainText('У входа');
      await expect(dialog.locator('.meeting-map [data-zone="entrance"][data-selected="true"]')).toBeVisible();
      await expect.poll(() => firstCall?.status).toBe('pending');

      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
      const sending = page.getByRole('button', { name: 'Зовём сотрудника' });
      await expect(sending).toBeFocused();
      await expect(status).toHaveText('Отправляем запрос');
      await expect(status).toHaveClass('visually-hidden');
      await expect(page.getByRole('link', { name: 'Найти товар', exact: true })).toBeVisible();
      await sending.press('Enter');
      await expect(heading).toBeFocused();
      await expect(dialogStatus).toHaveText('Отправляем запрос');
      expect(sends).toBe(1);
      await dialog.getByRole('button', { name: 'Отменить вызов' }).press('Enter');
      await expect(dialogStatus).toHaveText('Отменяем запрос');
    } finally {
      released();
    }

    await expect(dialog).toBeHidden();
    await expect(status).toHaveText('Запрос отменён');
    await expect(status).toHaveClass('visually-hidden');
    await expect(trigger).toBeFocused();
    const first = await (await page.request.get('/api/shop/calls')).json() as { call: HelpCall };
    expect(first.call).toMatchObject({ id: firstCall?.id, status: 'cancelled' });

    await page.reload();
    await expect(trigger).toBeEnabled();
    await expect(status).toBeEmpty();
    await trigger.click();
    await dialog.locator('button[data-zone="dairy"]').click();
    await expect(meetingPoint).toHaveValue('dairy');
    await send.click();
    await expect(dialogStatus).toHaveText('Запрос отправлен. Ожидаем сотрудника');
    const next = await (await page.request.get('/api/shop/calls')).json() as { call: HelpCall };
    expect(next.call.id).not.toBe(first.call.id);
    expect(next.call).toMatchObject({ zoneId: 'dairy', zone: 'Молочные продукты', productId: '' });
    await page.reload();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('button', { name: 'Ждём сотрудника' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Отменить вызов' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Ждём сотрудника' }).click();
    await expect(dialogStatus).toHaveText('Запрос отправлен. Ожидаем сотрудника');
    await expect(dialog.getByRole('button', { name: 'Отменить вызов' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    const active = staff.getByRole('article', { name: 'Нужна помощь покупателю' })
      .filter({ has: staff.getByRole('button', { name: 'Принять' }) });
    await expect(active).toContainText('Отдел «Молочные продукты»');
    await expect(active.locator('.meeting-map [data-zone="dairy"][data-selected="true"]')).toBeVisible();
    await expect(active.locator('.meeting-map__direction')).toContainText('слева от входа, за кассами');
    await active.getByRole('button', { name: 'Принять' }).click();
    await expect(status).toHaveText('Сотрудник принял запрос. Подождите в отделе «Молочные продукты».');
    await expect(status).toHaveClass('visually-hidden');
    const accepted = page.getByRole('button', { name: 'Сотрудник уже идёт' });
    await accepted.click();
    await expect(dialogStatus).toContainText('Сотрудник принял запрос');
    await expect(dialog.locator('.call-meeting__address')).toContainText('Отдел «Молочные продукты»');
    await dialog.getByRole('button', { name: 'Закрыть', exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(accepted).toBeFocused();
    await page.getByRole('link', { name: 'Найти товар', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Каталог товаров' })).toBeVisible();
    await staff.getByRole('article', { name: 'Нужна помощь покупателю' }).getByRole('button', { name: 'Завершить' }).click();
    await expect(page.locator('p[aria-live="polite"][aria-atomic="true"]')).toHaveText('Сотрудник завершил вызов.');
    await page.getByRole('link', { name: 'На главную' }).click();
    await expect(trigger).toBeEnabled();
    await expect(status).toHaveText('Сотрудник завершил вызов');
    await expect(dialog).toBeHidden();
  } finally {
    await staffContext.close();
  }
});
