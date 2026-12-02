const cityDialog = document.getElementById('city-picker');
const cityButton = document.querySelector('[data-open-city]');
const cityName = cityButton.querySelector('[data-city-name]');
const cityField = document.getElementById('city-search');
const cityChoices = Array.from(cityDialog.querySelectorAll('[data-city]'));
const citiesTitle = cityDialog.querySelector('[data-cities-title]');
const cityStatus = cityDialog.querySelector('[data-city-status]');
const helpDialog = document.getElementById('help-picker');
const previewCityKey = 'u-polki-home-preview-city';

function getPreference(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function setPreference(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // The previews also open directly from disk.
  }
}

function updateCity(name) {
  cityName.textContent = name;
  cityButton.setAttribute('aria-label', `Город ${name}. Изменить город`);
  for (const choice of cityChoices) {
    choice.setAttribute('aria-pressed', String(choice.dataset.city === name));
  }
}

function filterCities() {
  const query = cityField.value.trim().toLocaleLowerCase('ru');
  let matches = 0;
  for (const choice of cityChoices) {
    choice.hidden = !choice.dataset.city.toLocaleLowerCase('ru').includes(query);
    if (!choice.hidden) matches++;
  }
  citiesTitle.textContent = query ? 'Результаты поиска' : 'Популярные города';
  citiesTitle.hidden = matches === 0;
  cityStatus.textContent = matches ? '' : 'Город не найден в списке.';
}

updateCity(getPreference(previewCityKey) || 'Москва');

cityButton.addEventListener('click', () => {
  cityField.value = '';
  filterCities();
  cityDialog.showModal();
  cityField.focus();
});
cityField.addEventListener('input', filterCities);
for (const choice of cityChoices) {
  choice.addEventListener('click', () => {
    updateCity(choice.dataset.city);
    setPreference(previewCityKey, choice.dataset.city);
    cityDialog.close();
  });
}

document.querySelector('[data-open-help]').addEventListener('click', () => helpDialog.showModal());

const video = document.querySelector('.art video');
if (video) {
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const updatePlayback = () => {
    if (motion.matches) {
      video.pause();
      if (video.currentTime > 0) video.currentTime = 0;
    } else if (video.clientWidth > 0) {
      void video.play().catch(() => {});
    }
  };
  updatePlayback();
  motion.addEventListener('change', updatePlayback);
}
