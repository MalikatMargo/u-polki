const locations = [
  { id: 'entrance', label: 'У входа', short: 'Вход', point: [40, 88], frames: [] },
  { id: 'checkouts', label: 'У касс', short: 'Кассы', point: [16, 72], frames: [[7, 77, 5, 10], [14, 77, 5, 10], [21, 77, 5, 10]] },
  { id: 'groceries', label: 'Бакалея', short: 'Бакалея', point: [40, 29], frames: [[28, 39, 8, 27], [45, 39, 9, 27]] },
  { id: 'juice', label: 'Напитки', short: 'Напитки', point: [58, 13], frames: [[30, 16, 55, 9]] },
  { id: 'dairy', label: 'Молочные продукты', short: 'Молочное', point: [13, 29], frames: [[9, 39, 9, 27]] },
  { id: 'bakery', label: 'Хлеб и выпечка', short: 'Хлеб', point: [91, 29], frames: [[89, 39, 7, 27]] },
  { id: 'sweets', label: 'Сладости', short: 'Сладкое', point: [78, 29], frames: [[76, 39, 8, 27]] },
  { id: 'produce', label: 'Овощи и фрукты', short: 'Овощи', point: [70, 88], frames: [[51, 76, 35, 9]] },
  { id: 'tea', label: 'Чай и кофе', short: 'Чай', point: [62, 29], frames: [[59, 39, 10, 27]] },
];

const usual = locations.slice(0, 2);
const departments = locations.slice(2);
const example = document.querySelector('#example');
const links = [...document.querySelectorAll('[data-variant]')];
let variant;
let selected;
let step;
let drawerView;
let stage;

function plan({ interactive = false, minimal = false } = {}) {
  const shelves = locations.flatMap(({ id, frames }) => frames.map(([x, y, w, h]) =>
    `<span class="plan__shelf" data-shelf="${id}" style="--x:${x}%;--y:${y}%;--w:${w}%;--h:${h}%"></span>`,
  )).join('');
  const dots = locations.map(({ id, label, short, point: [x, y] }) => {
    const position = `style="--x:${x}%;--y:${y}%"`;
    const accessibleName = label.startsWith(short) ? label : `${short}. ${label}`;
    return interactive
      ? `<button type="button" class="plan__label" ${position} data-place="${id}" aria-label="${accessibleName}" aria-pressed="false">${short}</button>`
      : `<span class="plan__label" ${position} data-marker="${id}">${short}</span>`;
  }).join('');
  const semantics = interactive ? 'role="group"' : 'role="img" data-plan-caption';
  return `<div class="plan ${interactive ? 'plan--interactive' : ''} ${minimal ? 'plan--small' : ''}" ${semantics} aria-label="План магазина">
    <div class="plan__shelves" aria-hidden="true">${shelves}</div>
    <div class="plan__labels" ${interactive ? 'role="group" aria-label="Выбор места на плане"' : 'aria-hidden="true"'}>${dots}</div>
  </div>`;
}

function choices(points, kind = 'rows', caption = 'Место встречи') {
  return `<div class="choices choices--${kind}" role="group" aria-label="${caption}">${points.map(({ id, label }) =>
    `<button type="button" data-place="${id}" aria-pressed="false">
      <span class="choice-dot" aria-hidden="true"></span><span>${label}</span>
    </button>`,
  ).join('')}</div>`;
}

function disclosure(label, content, className = '') {
  return `<details class="disclosure ${className}"><summary>${label}</summary><div class="disclosure__body">${content}</div></details>`;
}

function heading(title, helper = '', extra = '') {
  return `<header class="panel__header"><div>${extra}<h2 id="panel-title" tabindex="-1">${title}</h2>
    ${helper ? `<p>${helper}</p>` : ''}</div>
    <button type="button" class="close" data-action="close" aria-label="Закрыть окно">×</button></header>`;
}

function primary(label = 'Позвать сотрудника', action = 'send') {
  return `<button type="button" class="primary" data-action="${action}">${label}</button>`;
}

const selectedName = '<strong data-current-name></strong>';

const concepts = {
  quick: () => `
    ${heading('Вызов сотрудника', 'Где вам удобнее встретиться?')}
    ${choices(usual, 'short')}
    ${disclosure('<span data-quick-department>Выбрать отдел</span>', choices(departments, 'rows', 'Отделы'))}
    ${primary()}
    ${disclosure('Показать план магазина', plan({ minimal: true }), 'disclosure--light')}`,
  map: () => `
    ${heading('Выберите место встречи', 'Нажмите на нужное место на плане.')}
    ${plan({ interactive: true })}
    ${disclosure('Выбрать из списка', choices(locations, 'chips'), 'disclosure--light')}
    <footer class="map-footer"><div class="selection"><span>Место встречи</span>${selectedName}</div>${primary()}</footer>`,
  drawer: () => `
    ${heading('Вызов сотрудника')}
    <div class="segments" role="group" aria-label="Вид выбора">
      <button type="button" data-action="drawer-list" aria-pressed="${drawerView === 'list'}">Список мест</button>
      <button type="button" data-action="drawer-plan" aria-pressed="${drawerView === 'plan'}">План магазина</button>
    </div>
    ${drawerView === 'list'
      ? `<div class="drawer-content"><h3>Ориентиры</h3>${choices(usual, 'rows', 'Ориентиры')}
          <h3>Отделы</h3>${choices(departments, 'rows', 'Отделы')}</div>`
      : `<div class="drawer-content">${plan({ interactive: true })}</div>`}
    <footer class="drawer-footer"><div class="selection"><span>Место встречи</span>${selectedName}</div>${primary()}</footer>`,
  sheet: () => `
    ${heading('Куда подойти сотруднику?')}
    <div class="sheet-layout">
      ${choices(locations, 'chips')}
      <div class="sheet-map">${plan({ minimal: true })}</div>
    </div>
    <footer class="sheet-footer"><div class="selection"><span>Место встречи</span>${selectedName}</div>${primary()}</footer>`,
  steps: () => `
    ${heading(step === 1 ? 'Где вам удобно встретиться?' : 'Проверьте место встречи', '',
      `<div class="steps" aria-label="Шаги вызова"><span ${step === 1 ? 'aria-current="step"' : ''}>Место</span>
        <span aria-hidden="true">→</span><span ${step === 2 ? 'aria-current="step"' : ''}>Подтверждение</span></div>`)}
    ${step === 1
      ? `${choices(locations, 'step')}${primary('Далее', 'next')}`
      : `<div class="confirm-place">${selectedName}${plan()}</div>
          <div class="confirm-actions"><button type="button" class="secondary" data-action="back">Назад</button>${primary()}</div>`}`,
};

function syncSelection() {
  example.querySelectorAll('[data-place]').forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.place === selected.id));
  });
  example.querySelectorAll('[data-marker], [data-shelf]').forEach((element) => {
    element.toggleAttribute('data-active', (element.dataset.marker ?? element.dataset.shelf) === selected.id);
  });
  example.querySelectorAll('[data-current-name]').forEach((element) => { element.textContent = selected.label; });
  example.querySelectorAll('[data-plan-caption]').forEach((element) => {
    element.setAttribute('aria-label', `План магазина. Место встречи: ${selected.label}`);
  });
  const quickDepartment = example.querySelector('[data-quick-department]');
  if (quickDepartment) quickDepartment.textContent = usual.includes(selected) ? 'Выбрать отдел' : selected.label;
}

function render(focus) {
  if (stage === 'closed') {
    example.innerHTML = `<div class="reopen">${primary('Открыть окно вызова', 'reopen')}</div>`;
  } else {
    const content = stage === 'sent' ? `
      ${heading('Демонстрационный вызов', 'Место встречи выбрано.')}
      <div class="sent-place" role="status"><span class="sent-check" aria-hidden="true">✓</span>${selectedName}</div>
      ${primary('Вернуться к выбору', 'reopen')}` : concepts[variant]();
    example.innerHTML = `<section class="panel panel--${stage === 'sent' ? 'sent' : variant}" aria-labelledby="panel-title">${content}</section>`;
  }
  syncSelection();
  if (focus) example.querySelector(focus)?.focus({ preventScroll: true });
}

function reset() {
  selected = locations[0];
  step = 1;
  drawerView = 'list';
  stage = 'open';
}

function showVariant() {
  const requested = location.hash.slice(1);
  variant = Object.hasOwn(concepts, requested) ? requested : 'quick';
  links.forEach((link) => {
    if (link.dataset.variant === variant) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  reset();
  render();
}

example.addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (!button) return;
  if (button.dataset.place) {
    selected = locations.find(({ id }) => id === button.dataset.place);
    syncSelection();
    return;
  }
  switch (button.dataset.action) {
    case 'close': stage = 'closed'; render('[data-action="reopen"]'); break;
    case 'reopen': reset(); render('#panel-title'); break;
    case 'send': stage = 'sent'; render('#panel-title'); break;
    case 'next': step = 2; render('#panel-title'); break;
    case 'back': step = 1; render('#panel-title'); break;
    case 'drawer-list': drawerView = 'list'; render('[data-action="drawer-list"]'); break;
    case 'drawer-plan': drawerView = 'plan'; render('[data-action="drawer-plan"]'); break;
  }
});

example.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape' || stage === 'closed') return;
  stage = 'closed';
  render('[data-action="reopen"]');
});

window.addEventListener('hashchange', showVariant);
showVariant();
