'use strict';

const { variants, references } = window.productPreview;
const overview = document.querySelector('#overview');
const detail = document.querySelector('#detail');
const research = document.querySelector('#research');
const picker = document.querySelector('#variant-picker');
const device = document.querySelector('#device');
const textSizePicker = document.querySelector('#text-size');
const columns = [...document.querySelectorAll('.figure-preview')];
const taskStates = document.querySelector('#task-states');
const query = new URLSearchParams(location.search);
const singleView = ['desktop', 'phone'].includes(query.get('preview')) ? query.get('preview') : '';
if (singleView) {
  detail.dataset.single = singleView;
  columns.forEach((column) => { column.hidden = column.dataset.view !== singleView; });
}
if ([...device.options].some((option) => option.value === query.get('phone'))) device.value = query.get('phone');
if ([...textSizePicker.options].some((option) => option.value === query.get('text'))) textSizePicker.value = query.get('text');
let activeVariant;

document.querySelector('#concepts').innerHTML = variants.map((variant, index) => `
  <a class="concept${index === 0 ? ' concept--featured' : ''}" href="#${variant.id}" style="--concept:${variant.color}">
    <div class="concept-head">
      <span class="index" aria-hidden="true">${String(index + 1).padStart(2,'0')}</span>
      <div><h2>${variant.name}</h2><p>${variant.summary}</p></div>
      <span class="concept-open" aria-hidden="true">↗</span>
    </div>
    <div class="concept-pair">
      <figure><img src="shots/${variant.id}-desktop.jpg" width="1120" height="760" loading="${index < 2 ? 'eager' : 'lazy'}" alt=""><figcaption>Компьютер</figcaption></figure>
      <figure><img src="shots/${variant.id}-mobile.jpg" width="390" height="844" loading="${index < 2 ? 'eager' : 'lazy'}" alt=""><figcaption>Телефон</figcaption></figure>
    </div>
  </a>
`).join('');

variants.forEach(({ id, name }, index) => picker.add(new Option((index + 1) + '. ' + name, id)));
document.querySelector('#references').innerHTML = references.map(({ store, country, note, use, link }) => `
  <article class="source"><p class="source-country">${country}</p><h2>${store}</h2><p>${note}</p><p><strong>Варианты</strong> · ${use}</p><a href="${link}" target="_blank" rel="noopener">Открыть пример ↗</a></article>
`).join('');

function resizeFrame(column) {
  if (detail.hidden || column.hidden) return;
  const [width, height] = column.dataset.view === 'desktop' ? [1120, 760] : device.value.split('x').map(Number);
  const stage = column.querySelector('.preview-viewport');
  const shell = column.querySelector('.frame-shell');
  const scale = Math.min(1, stage.clientWidth / width);
  shell.style.setProperty('--w', width + 'px');
  shell.style.setProperty('--h', height + 'px');
  shell.style.setProperty('--scale', scale);
  shell.style.width = (width * scale) + 'px';
  shell.style.height = (height * scale) + 'px';
}

function syncFont(frame) {
  const origin = location.protocol === 'file:' ? '*' : location.origin;
  frame.contentWindow?.postMessage({ productPreviewText: textSizePicker.value }, origin);
}

function updatePreviews(reload) {
  const [phoneW, phoneH] = device.value.split('x');
  document.querySelector('#phone-size').textContent = phoneW + ' × ' + phoneH;
  detail.dataset.landscape = String(Number(phoneW) > Number(phoneH));
  columns.forEach((column) => {
    const view = column.dataset.view;
    const frame = column.querySelector('iframe');
    const url = 'card.html?v=' + activeVariant.id + '&text=' + textSizePicker.value;
    const screen = new URLSearchParams({ preview: view, phone: device.value, text: textSizePicker.value });
    column.querySelector('a').href = 'index.html?' + screen.toString() + '#' + activeVariant.id;
    if (reload) frame.src = url;
    else syncFont(frame);
    resizeFrame(column);
  });
}

function route(moveFocus = false) {
  const hash = location.hash.slice(1);
  const selected = variants.find(({id}) => id === (hash === 'u-polki' ? 'vybor' : hash));
  const mode = selected ? 'detail' : hash === 'research' ? 'research' : 'overview';
  overview.hidden = mode !== 'overview';
  detail.hidden = mode !== 'detail';
  research.hidden = mode !== 'research';
  document.querySelector('[data-all]').setAttribute('aria-current', mode === 'overview' ? 'page' : 'false');
  document.querySelector('[data-research]').setAttribute('aria-current', mode === 'research' ? 'page' : 'false');
  if (selected) {
    const reload = activeVariant?.id !== selected.id;
    taskStates.hidden = selected.id !== 'vybor' || !!singleView;
    if (reload && selected.id === 'vybor') {
      taskStates.querySelectorAll('button').forEach((button) => { button.setAttribute('aria-pressed', button.dataset.section === 'home'); });
    }
    activeVariant = selected;
    picker.value = selected.id;
    document.querySelector('#variant-name').textContent = selected.name;
    document.querySelector('#variant-summary').textContent = selected.summary;
    document.querySelector('#variant-test').textContent = selected.test;
    updatePreviews(reload);
  }
  if (moveFocus) {
    const title = document.querySelector({ overview: '#overview-title', detail: '#variant-name', research: '#research-title' }[mode]);
    title.tabIndex = -1;
    title.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
}

columns.forEach((column) => {
  new ResizeObserver(() => resizeFrame(column)).observe(column.querySelector('.preview-viewport'));
  const frame = column.querySelector('iframe');
  frame.addEventListener('load', () => syncFont(frame));
});
taskStates.addEventListener('click', (event) => {
  const button = event.target.closest('[data-section]');
  if (!button) return;
  const { section } = button.dataset;
  const origin = location.protocol === 'file:' ? '*' : location.origin;
  taskStates.querySelectorAll('button').forEach((option) => { option.setAttribute('aria-pressed', option === button); });
  columns.forEach((column) => { column.querySelector('iframe').contentWindow?.postMessage({ productPreviewSection: section }, origin); });
});
picker.addEventListener('change', () => { location.hash = picker.value; });
device.addEventListener('change', () => updatePreviews(false));
textSizePicker.addEventListener('change', () => updatePreviews(false));
window.addEventListener('hashchange', () => route(true));
route();
