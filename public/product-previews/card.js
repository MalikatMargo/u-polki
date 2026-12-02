'use strict';

const { variants, products, appBase, directions } = window.productPreview;
const params = new URLSearchParams(location.search);
const variant = variants.find(({ id }) => id === params.get('v')) ?? variants[0];
const textSizes = ['100', '150', '200'];
const main = document.querySelector('#card');
const dialog = document.querySelector('#tool-dialog');
const oats = products.oats;
const money = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB' });
const decimal = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 });
const nutrients = [['Энергия', 370.7, 'ккал'], ['Белки', 13.5, 'г'], ['Жиры', 6.1, 'г'], ['Углеводы', 61.2, 'г']];
const reasons = ['Прочитать этикетку', 'Найти товар', 'Уточнить цену'];
const steps = [
  ['От входа', 'Идите прямо до ряда с крупами и макаронами.'],
  ['Ряд с крупами', 'В отделе «Бакалея» найдите стеллаж 1.'],
  ['Нужная полка', 'На второй полке сверху ищите голубую упаковку.'],
];
const recipes = [
  { name: 'С грушей', additions: [[1, 'груша', 'груши'], [30, 'г ягод', 'г ягод']], tip: 'Сварите хлопья по инструкции на упаковке. Нарежьте грушу, выложите на кашу и добавьте ягоды.' },
  { name: 'С бананом', additions: [[1, 'банан', 'банана'], [15, 'г орехов', 'г орехов']], tip: 'Сварите хлопья по инструкции на упаковке. Добавьте нарезанный банан и рубленые орехи по вкусу.' },
];
const state = {
  section: '', previous: '', mapStep: 0, grams: 100, rival: 'groats',
  photoMode: 0, zoom: 0, recipe: 0, servings: 1,
  request: { phase: 'idle', reason: '', context: '', item: oats },
};
let requestTimer;

document.title = variant.name + ' · У полки';
document.body.dataset.variant = variant.id;
document.documentElement.dataset.text = textSizes.includes(params.get('text')) ? params.get('text') : '100';
window.addEventListener('message', (event) => {
  const origin = location.protocol === 'file:' ? 'null' : location.origin;
  if (event.source !== window.parent || event.origin !== origin) return;
  const size = event.data?.productPreviewText;
  if (textSizes.includes(size)) document.documentElement.dataset.text = size;
  const section = event.data?.productPreviewSection;
  if (variant.id === 'vybor' && ['home','ingredients','shelf','help'].includes(section)) {
    taskPanel(section === 'home' ? '' : section, false);
    if (section !== 'home' && matchMedia('(max-width: 700px)').matches) main.querySelector('#task-detail').scrollIntoView({ block: 'start' });
    else window.scrollTo(0, 0);
  }
});

const price = (item) => money.format(item.price);
const unitPrice = (item) => money.format(item.price / item.weight * 100);
const shelf = (item = oats) => 'Стеллаж 1, полка ' + item.shelf + ' сверху';
const department = 'Отдел «Бакалея»';
const locationText = (item = oats) => department + ', ' + shelf(item).toLowerCase();
const announce = (message) => { document.querySelector('#announcement').textContent = message; };

function pack(item = oats, className = '', decorative = false) {
  return `<img class="pack ${className}" src="../catalog/${item.image}" alt="${decorative ? '' : 'Упаковка: ' + item.name}" width="400" height="400">`;
}

function cta(label, action, tone = 'plain', extra = '') {
  return `<button class="cta cta--${tone}" type="button" data-action="${action}" ${extra}>${label}</button>`;
}

function topLink(label, action) {
  return `<button type="button" class="text-control" data-action="${action}">${label}</button>`;
}

function jump(label, id, tone = 'plain') {
  return `<a class="cta cta--${tone}" href="#${id}" data-jump="${id}">${label}</a>`;
}

function shelfText(item = oats) {
  return `<p><strong>Отдел «Бакалея»</strong><br>${shelf(item)}</p><p>${directions}</p>`;
}

function plainFacts(item = oats) {
  return `<p><strong>Состав</strong><br>${item.ingredients}</p><p><strong>Вес</strong><br>${item.weight} г</p>`;
}

function nutritionTable(grams = 100) {
  return `<table class="nutrition"><caption class="screen-reader">Пищевая ценность на ${grams} г</caption><tbody>${nutrients.map(([label, amount, unit]) => `
    <tr><th scope="row">${label}</th><td>${decimal.format(amount * grams / 100)} ${unit}</td></tr>`).join('')}</tbody></table>`;
}

function helpArt(file) {
  return `<img class="task-art" src="../icons/action-${file}.webp" alt="" width="52" height="52">`;
}

function identity(item = oats, tag = 'h1') {
  return `<div class="identity">${pack(item, 'mini-pack', true)}<div><${tag}>${item.name}</${tag}><p><b>${price(item)}</b> <span>· ${item.weight} г</span></p></div></div>`;
}

const navLabel = { vybor: 'Карточка товара', vitrina: 'Бакалея', put: 'В магазине', etiketka: 'Характеристики', scan: 'Сканер', sravnenie: 'Бакалея', otdel: 'Каталог', upakovka: 'Фотографии товара', recept: 'Идея для завтрака', pomoshch: 'Помощь в магазине' };
document.querySelector('#card-header').innerHTML = `
  <div class="card-bar"><a class="brand" href="${appBase}" target="_blank" rel="noopener" aria-label="У полки, главная проекта"><span class="brand-mark" aria-hidden="true"></span><span>У полки</span></a>
    <span class="bar-context">${navLabel[variant.id]}</span>
    <a class="catalog-link" href="${appBase}/catalog?store=demo-store" target="_blank" rel="noopener">Каталог <span aria-hidden="true">↗</span></a></div>`;

function taskChooser() {
  return `<div class="task-screen">
    <section class="task-identity"><div class="task-pack">${pack(oats, 'cut-pack')}</div>
      <div class="task-product"><p class="context">Бакалея · ${oats.weight} г</p><h1>${oats.name}</h1><p class="task-price">${price(oats)}</p></div>
    </section>
    <section class="task-workspace" aria-label="Действия с товаром">
      <div id="task-home">${taskMenu()}</div>
      <div class="task-detail" id="task-detail" hidden></div>
    </section>
  </div>`;
}

function taskMenu() {
  const actions = [
    ['ingredients', 'Посмотреть состав', 'Ингредиенты и пищевая ценность', 'scan', 'light'],
    ['shelf', 'Найти на полке', 'Бакалея · стеллаж 1, полка 2', 'find', 'red'],
    ['help', state.request.context === 'task' && ['pending','accepted'].includes(state.request.phase) ? 'Статус вызова' : 'Позвать сотрудника', 'Причина вызова и место встречи', 'help', 'green'],
  ];
  return `<h2>Что хотите сделать?</h2><div class="task-menu">${actions.map(([id, label, sub, icon, tone]) => `
    <button type="button" class="task-choice task-choice--${tone}" data-action="task-${id}">${helpArt(icon)}<span><strong>${label}</strong><small>${sub}</small></span><i aria-hidden="true">›</i></button>`).join('')}</div>`;
}

function taskPanel(section, moveFocus = true) {
  const menu = main.querySelector('#task-home');
  const panel = main.querySelector('#task-detail');
  state.section = section;
  menu.hidden = !!section;
  panel.hidden = !section;
  if (!section) {
    menu.innerHTML = taskMenu();
    if (moveFocus) menu.querySelector('[data-action="task-' + state.previous + '"]')?.focus();
    return;
  }

  state.previous = section;
  const back = topLink('← К выбору', 'task-back');
  if (section === 'ingredients') {
    panel.innerHTML = `${back}<h2 tabindex="-1">Состав</h2><p class="read-copy">${oats.ingredients}</p>`;
  } else if (section === 'shelf') {
    panel.innerHTML = `${back}<h2 tabindex="-1">Где найти товар</h2><div class="task-locator">${shelfText()}</div>
      <div class="small-shelf" aria-label="Вторая полка сверху">${[1,2,3,4].map((level) => `<span data-match="${level === oats.shelf}">${level}</span>`).join('')}</div>${cta('Нужна помощь', 'task-help', 'green')}`;
  } else {
    const showStatus = state.request.context === 'task' && ['pending','accepted','cancelled'].includes(state.request.phase);
    panel.innerHTML = `${back}<h2 tabindex="-1">Позвать сотрудника</h2><div id="task-help-content">${showStatus ? requestMarkup(state.request) : taskMeetingPrompt()}</div>`;
  }
  if (moveFocus) panel.querySelector('h2').focus();
}

function taskMeetingPrompt() {
  return `<p class="meet-note"><strong>Место встречи</strong><br>${department}</p>${cta('Позвать сотрудника','send-task-help','green')}`;
}

function poster() {
  return `<div class="poster-screen">
    <section class="poster-hero">
      <div class="poster-copy"><p class="context">Крупы и хлопья</p><h1>Овсяные<br>хлопья<br><span>«Мистраль»</span></h1>
        <div class="poster-meta"><b>${price(oats)}</b><span>${oats.weight} г</span></div>
        <div class="poster-actions">${jump('Где найти', 'poster-shelf', 'ink')}${jump('Состав', 'poster-facts', 'outline')}</div>
      </div>
      <figure class="poster-photo">${pack(oats, 'cut-pack')}<figcaption>Фото упаковки</figcaption></figure>
    </section>
    <div class="poster-basics"><section id="poster-facts" tabindex="-1"><h2>Состав</h2><p>${oats.ingredients}</p></section>
      <section id="poster-shelf" tabindex="-1"><h2>В магазине</h2>${shelfText()}${topLink('Позвать сотрудника', 'help-oats')}</section></div>
  </div>`;
}

function mapCard() {
  return `<div class="map-screen">
    <section class="map-stage" aria-labelledby="map-title">
      <header class="map-heading"><p class="context">План магазина</p><h1 id="map-title">Где лежит товар</h1></header>
      <div class="map-grid" id="map-grid" data-step="0" aria-hidden="true">
        <div class="map-zone map-zone--a"></div><div class="map-zone map-zone--b"></div>
        <div class="map-zone map-zone--c"></div><div class="map-zone map-zone--d"></div>
        <div class="map-aisle"><i></i><i></i><i></i><i></i></div>
        <div class="map-track"></div><span class="map-marker marker-start">Вход</span><span class="map-marker marker-aisle">Бакалея</span>
        <span class="map-marker marker-end">Полка 2</span>
      </div>
      <div class="map-steps" aria-label="Шаги маршрута">${['От входа','Ряд','Полка'].map((step,index) => `<button type="button" data-action="map-${index}" aria-pressed="${index === 0}"><b>${index + 1}</b><span>${step}</span></button>`).join('')}</div>
    </section>
    <aside class="map-aside"><div id="map-step" aria-live="polite">${mapStepMarkup()}</div>
      <div class="map-item">${identity(oats,'h2')}<p>Стеллаж 1 · полка 2 сверху</p></div>
      <div class="map-tools">${cta('Состав', 'facts-oats')}${cta('Позвать сотрудника', 'help-oats', 'green')}</div>
    </aside>
  </div>`;
}

function mapStepMarkup() {
  const [title, text] = steps[state.mapStep];
  return `<p class="context">Шаг ${state.mapStep + 1} из ${steps.length}</p><h2>${title}</h2><p>${text}</p>`;
}

function dossier() {
  return `<div class="dossier-screen">
    <header class="dossier-head"><div><p class="context">Паспорт продукта</p><h1>${oats.name}</h1><p class="dossier-value">${oats.weight} г <span>·</span> ${price(oats)}</p></div>${pack(oats)}</header>
    <div class="dossier-body">
      <section class="ingredients-side"><p class="context">Ингредиенты</p><h2>${oats.ingredients}</h2><div><h3>Хранение</h3><p>В сухом месте.<br>Срок хранения 12 месяцев.</p></div></section>
      <section class="nutrition-side"><div class="nutrition-heading"><h2>Пищевая ценность</h2><label for="grams" class="screen-reader">Основа расчёта</label><select id="grams"><option value="100">На 100 г</option><option value="400">На 400 г</option></select></div><div id="nutrients">${nutritionTable()}</div></section>
    </div>
    <div class="dossier-bottom">${topLink('Где найти товар →','where-oats')}${topLink('Позвать сотрудника','help-oats')}</div>
  </div>`;
}

function scanReceipt() {
  return `<div class="scan-screen">
    <article class="scan-slip">
      <header><p class="scan-live"><span aria-hidden="true">✓</span> Товар распознан</p><span class="barcode-mark" aria-hidden="true"></span></header>
      ${identity(oats)}
      <div class="scan-totals"><span>За упаковку</span><strong>${price(oats)}</strong><p>${unitPrice(oats)} за 100 г</p></div>
      <div class="scan-shelf"><span>Бакалея · ${shelf().toLowerCase()}</span>${topLink('Состав →','facts-oats')}</div>
      <div class="scan-sub">${cta('К полке','where-oats')}${cta('Позвать сотрудника','help-oats')}</div>
    </article>
    <div class="scan-action">${cta('Сканировать снова', 'rescan', 'cream')}<a href="${appBase}/scan?store=demo-store" target="_blank" rel="noopener">Сканер проекта ↗</a></div>
  </div>`;
}

function comparisons() {
  return `<div class="comparison-screen">
    <header class="comparison-head"><div><p class="context">Бакалея</p><h1>Сравнить товары</h1></div><label for="rival">Второй товар
      <select id="rival">${Object.entries(products).filter(([id]) => id !== 'oats').map(([id,item]) => `<option value="${id}">${item.name}</option>`).join('')}</select></label></header>
    <div class="matrix" id="matrix" aria-label="Сравнение товаров">${comparisonRows()}</div>
  </div>`;
}

function comparisonRows() {
  return ['oats', state.rival].map((id) => {
    const item = products[id];
    return `<article class="matrix-item">
      <div class="matrix-top">${pack(item, '', true)}<h2>${item.name}</h2></div>
      <dl><div><dt>Вес</dt><dd>${item.weight} г</dd></div><div><dt>За упаковку</dt><dd>${price(item)}</dd></div>
        <div class="matrix-unit"><dt>За 100 г</dt><dd>${unitPrice(item)}</dd></div><div><dt>Состав</dt><dd>${item.ingredients}</dd></div></dl>
      ${cta('Где найти', 'where-' + id, id === 'oats' ? 'green' : 'plain')}
    </article>`;
  }).join('');
}

function aisleCatalog() {
  return `<div class="catalog-screen">
    <header><a href="${appBase}/catalog?store=demo-store" target="_blank" rel="noopener">Все отделы ↗</a><h1>Бакалея</h1><p>Крупы и хлопья · 4 товара</p></header>
    <div class="shelf-catalog">${Object.entries(products).map(([id, item]) => `<button class="catalog-item" type="button" data-action="product-${id}" aria-haspopup="dialog">
      ${pack(item, '', true)}<strong>${item.name}</strong><span>${item.weight} г</span><b>${price(item)}</b><i aria-hidden="true">↗</i></button>`).join('')}</div>
  </div>`;
}

function inspectPackage() {
  return `<div class="package-screen">
    <header class="package-heading"><h1>${oats.name}</h1><p>${oats.weight} г · ${price(oats)}</p></header>
    <div class="package-gallery">
      <div class="photo-tools" aria-label="Части упаковки">${['Упаковка','Название','Низ упаковки'].map((name,index) => `<button type="button" data-action="photo-${index}" data-fragment="${index}" aria-pressed="${index === 0}"><span>${pack(oats, '', true)}</span>${name}</button>`).join('')}</div>
      <figure id="loupe" class="loupe" data-fragment="0">${pack(oats, 'loupe-image')}<figcaption id="zoom-caption">Вся упаковка</figcaption></figure>
      <div class="lens-zoom"><button type="button" data-action="zoom-out" aria-label="Уменьшить" disabled>−</button><output id="zoom-value">100%</output><button type="button" data-action="zoom-in" aria-label="Увеличить">+</button></div>
    </div>
    <div class="package-links">${topLink('Состав','facts-oats')}${topLink('Где найти','where-oats')}${topLink('Позвать сотрудника','help-oats')}</div>
  </div>`;
}

function recipeCard() {
  return `<div class="recipe-screen">
    <section class="recipe-feature">
      <div class="recipe-lead"><p class="context">Идея для завтрака</p><h1>Овсянка<br> с фруктами</h1><p>На основе хлопьев «Мистраль»</p>${jump('К рецепту ↓','recipe-steps','ink')}</div>
      <figure class="recipe-photo"><img src="breakfast.jpg" width="1500" height="1000" alt="Овсянка с грушей и ягодами"><figcaption>Пример подачи</figcaption></figure>
    </section>
    <div class="recipe-content">
      <section id="recipe-steps" tabindex="-1"><div class="recipe-options" aria-label="Варианты подачи">
        ${recipes.map((recipe,index) => cta(recipe.name, 'recipe-' + index, 'outline', 'aria-pressed="' + (index === 0) + '"')).join('')}</div>
        <div class="recipe-servings"><label for="servings">Порций</label><select id="servings"><option value="1">1</option><option value="2">2</option><option value="3">3</option><option value="4">4</option></select></div>
        <div id="recipe-amounts">${recipeMarkup()}</div></section>
      <aside class="recipe-product">${identity(oats,'h2')}${cta('Найти хлопья', 'where-oats','red')}${topLink('Состав','facts-oats')}${topLink('Позвать сотрудника','help-oats')}</aside>
    </div>
  </div>`;
}

function recipeMarkup() {
  const active = recipes[state.recipe];
  const servings = state.servings;
  const items = [[40,'г хлопьев','г хлопьев'], [200,'мл воды или молока','мл воды или молока'], ...active.additions];
  return `<h2>Ингредиенты</h2><ul>${items.map(([amount,single,plural]) => `<li>${amount * servings} ${servings === 1 ? single : plural}</li>`).join('')}</ul><p>${active.tip}</p>`;
}

function chatCard() {
  return `<div class="chat-screen">
    <aside class="chat-aside">${helpArt('help')}<h1>Помощник<br> в магазине</h1>${identity(oats,'h2')}
      <div class="chat-aside-links">${topLink('Состав','facts-oats')}${topLink('Где найти','where-oats')}</div>
    </aside>
    <section class="chat-main" aria-label="Диалог с помощником"><header><span class="chat-dot" aria-hidden="true"></span><strong>Помощь у полки</strong><small>Деморежим</small></header><div id="chat-stream">${chatMarkup()}</div></section>
  </div>`;
}

function chatMarkup() {
  const request = state.request;
  const phase = request.context === 'chat' ? request.phase : 'idle';
  const answers = reasons.map((reason,index) => cta(reason, 'chat-' + index)).join('');
  const transcript = `<p class="chat-bubble chat-bubble--bot">Здравствуйте! С чем вам помочь?</p>`;
  if (phase === 'idle') return transcript + `<div class="chat-replies">${answers}</div>`;
  const reply = `<p class="chat-bubble chat-bubble--you">${request.reason}</p>`;
  if (phase === 'confirm') return transcript + reply + `<p class="chat-bubble chat-bubble--bot">Место встречи — отдел «Бакалея». Позвать сотрудника сюда?</p><div class="chat-replies">${cta('Да, позвать','chat-send','green')}${cta('Изменить ответ','chat-reset')}</div>`;
  const statuses = { pending: 'Запрос отправлен. Ожидаем ответа.', accepted: 'Сотрудник принял запрос. Оставайтесь в отделе.', cancelled: 'Запрос отменён.' };
  return transcript + reply + `<p class="chat-bubble chat-bubble--bot" id="chat-feedback" tabindex="-1">${statuses[phase]}</p><div class="chat-replies">${phase === 'pending' ? cta('Отменить запрос','request-cancel') : cta('К началу диалога','chat-reset')}</div>`;
}

const render = { vybor: taskChooser, vitrina: poster, put: mapCard, etiketka: dossier, scan: scanReceipt, sravnenie: comparisons, otdel: aisleCatalog, upakovka: inspectPackage, recept: recipeCard, pomoshch: chatCard };
main.innerHTML = render[variant.id]();

function openDialog(title, body, theme = '') {
  dialog.className = theme;
  dialog.innerHTML = `<div class="dialog-head"><h2 id="dialog-title" tabindex="-1">${title}</h2><button type="button" class="dialog-close" data-action="dialog-close" aria-label="Закрыть окно">×</button></div>${body}`;
  if (!dialog.open) dialog.showModal();
  dialog.querySelector('.dialog-close').focus();
}

function quickView(id) {
  const item = products[id];
  openDialog('Товар в отделе', `<div class="drawer-photo">${pack(item)}</div>
    <div class="drawer-product"><h3>${item.name}</h3><p><b>${price(item)}</b> · ${item.weight} г</p></div>
    <details><summary>Состав и полка</summary><p>${item.ingredients}</p><p>${locationText(item)}</p></details>
    ${cta('Позвать сотрудника','help-' + id,'green')}${topLink('← К списку товаров','dialog-close')}`, 'drawer');
}
if (variant.id === 'otdel') {
  main.querySelector('[data-action="product-oats"]').focus({ preventScroll: true });
  quickView('oats');
}

function requestMarkup(request) {
  const statuses = { pending: 'Ищем сотрудника', accepted: 'Сотрудник принял запрос', cancelled: 'Запрос отменён' };
  const action = request.phase === 'pending' ? cta('Отменить запрос','request-cancel') : cta('Готово','request-reset');
  return `<div class="request-status" data-phase="${request.phase}"><h3 tabindex="-1">${statuses[request.phase]}</h3><p>${request.reason ? request.reason + '<br>' : ''}${department}</p><p class="demo-label">Деморежим</p>${action}</div>`;
}

function rerenderRequest() {
  const request = state.request;
  if (request.context === 'task' && state.section === 'help') {
    const area = main.querySelector('#task-help-content');
    area.innerHTML = request.phase === 'idle' ? taskMeetingPrompt() : requestMarkup(request);
    area.querySelector('h3, button').focus({ preventScroll: true });
  } else if (request.context === 'chat') {
    const stream = main.querySelector('#chat-stream');
    stream.innerHTML = chatMarkup();
    stream.querySelector('#chat-feedback, button')?.focus({ preventScroll: true });
  } else if (dialog.open && request.context === 'dialog') {
    if (request.phase === 'idle') dialog.close();
    else openDialog('Статус вызова', requestMarkup(request));
  } else if (request.context === 'task' && !state.section) {
    const status = main.querySelector('[data-action="task-help"] strong');
    if (status) status.textContent = ['pending','accepted'].includes(request.phase) ? 'Статус вызова' : 'Позвать сотрудника';
  }

  if (request.phase === 'accepted') announce('Сотрудник принял запрос.');
  if (request.phase === 'cancelled') announce('Запрос отменён.');
}

function startRequest(context, reason, item = oats) {
  clearTimeout(requestTimer);
  state.request = { phase: 'pending', context, reason, item };
  rerenderRequest();
  requestTimer = setTimeout(() => {
    state.request.phase = 'accepted';
    rerenderRequest();
  }, 3300);
}

function showLocation(id) {
  const item = products[id];
  const action = variant.id === 'pomoshch'
    ? cta('Вернуться к помощнику', 'dialog-close', 'green')
    : cta('Позвать сотрудника', 'help-' + id, 'green');
  openDialog('Где найти товар', `<p><strong>${item.name}</strong></p>${shelfText(item)}${action}`);
}

function showHelp(id) {
  state.request = { phase: 'idle', reason: '', context: 'dialog', item: products[id] };
  openDialog('Позвать сотрудника', `<p><strong>Место встречи</strong><br>${department}</p><p class="demo-label">Демонстрация вызова</p>${cta('Отправить демозапрос','send-help','green')}`);
}

function redrawPhoto() {
  const figure = main.querySelector('#loupe');
  const scale = [1, 2.25, 2.45][state.photoMode] + state.zoom / 100;
  figure.dataset.fragment = state.photoMode;
  figure.style.setProperty('--zoom', scale);
  main.querySelector('#zoom-caption').textContent = ['Вся упаковка','Фрагмент с названием','Нижняя часть упаковки'][state.photoMode];
  main.querySelector('#zoom-value').value = Math.round(scale * 100) + '%';
  main.querySelector('[data-action="zoom-out"]').disabled = state.zoom === 0;
  main.querySelector('[data-action="zoom-in"]').disabled = state.zoom === 100;
  main.querySelectorAll('.photo-tools button').forEach((button,index) => button.setAttribute('aria-pressed', state.photoMode === index));
}

function updateRecipe() {
  main.querySelector('#recipe-amounts').innerHTML = recipeMarkup();
  main.querySelectorAll('.recipe-options button').forEach((button,index) => button.setAttribute('aria-pressed', state.recipe === index));
}

main.addEventListener('change', (event) => {
  const control = event.target;
  switch (control.id) {
    case 'grams':
      state.grams = Number(control.value);
      main.querySelector('#nutrients').innerHTML = nutritionTable(state.grams);
      announce('Пересчитано на ' + state.grams + ' граммов.');
      break;
    case 'rival':
      state.rival = control.value;
      main.querySelector('#matrix').innerHTML = comparisonRows();
      announce('Второй товар: ' + products[state.rival].name);
      break;
    case 'servings':
      state.servings = Number(control.value);
      updateRecipe();
      announce('Количество ингредиентов пересчитано.');
      break;
  }
});

dialog.addEventListener('close', () => {
  if (state.request.context !== 'dialog' || dialog.open) return;
  clearTimeout(requestTimer);
  state.request.phase = 'idle';
});

document.addEventListener('click', (event) => {
  const link = event.target.closest('[data-jump]');
  if (link) {
    event.preventDefault();
    const section = document.getElementById(link.dataset.jump);
    section.focus({ preventScroll: true });
    section.scrollIntoView({ block: 'start' });
    return;
  }
  const control = event.target.closest('[data-action]');
  if (!control) return;
  const { action } = control.dataset;
  const [prefix, value] = action.split('-');
  if (prefix === 'task') {
    taskPanel(value === 'back' ? '' : value);
    if (value === 'help' && !['pending', 'accepted'].includes(state.request.phase)) startRequest('task', '');
    return;
  }
  if (prefix === 'where') return showLocation(value);
  if (prefix === 'help') return showHelp(value);
  if (prefix === 'facts') return openDialog('О товаре', plainFacts(products[value]));
  if (prefix === 'product') return quickView(value);
  if (prefix === 'map') {
    state.mapStep = Number(value);
    main.querySelector('#map-grid').dataset.step = value;
    main.querySelector('#map-step').innerHTML = mapStepMarkup();
    main.querySelectorAll('.map-steps button').forEach((button,index) => button.setAttribute('aria-pressed', index === state.mapStep));
    return;
  }
  if (prefix === 'photo') {
    state.photoMode = Number(value);
    state.zoom = 0;
    return redrawPhoto();
  }
  if (prefix === 'recipe') {
    state.recipe = Number(value);
    return updateRecipe();
  }
  if (prefix === 'chat' && /^\d$/.test(value)) {
    state.request = { phase: 'confirm', context: 'chat', reason: reasons[Number(value)], item: oats };
    return rerenderRequest();
  }

  switch (action) {
    case 'speak': speak(control); break;
    case 'zoom-in': state.zoom += 25; redrawPhoto(); break;
    case 'zoom-out': state.zoom -= 25; redrawPhoto(); break;
    case 'dialog-close': dialog.close(); break;
    case 'rescan':
      openDialog('Сканировать штрихкод', `<span class="barcode-mark demo-code" aria-hidden="true"></span><p>Демонстрационный штрихкод хлопьев «Мистраль».</p>${cta('Распознать образец','recognize','red')}`);
      break;
    case 'recognize': {
      dialog.close();
      announce('Товар распознан. ' + oats.name + '. ' + price(oats));
      const receipt = main.querySelector('.scan-slip');
      receipt.classList.remove('reappear');
      requestAnimationFrame(() => requestAnimationFrame(() => receipt.classList.add('reappear')));
      break;
    }
    case 'send-help': startRequest('dialog', '', state.request.item); break;
    case 'send-task-help': startRequest('task', ''); break;
    case 'chat-send': startRequest('chat', state.request.reason); break;
    case 'request-cancel': clearTimeout(requestTimer); state.request.phase = 'cancelled'; rerenderRequest(); break;
    case 'request-reset':
    case 'chat-reset': clearTimeout(requestTimer); state.request.phase = 'idle'; rerenderRequest(); break;
  }
});
