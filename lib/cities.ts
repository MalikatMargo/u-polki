// City centres from GeoNames (CC BY 4.0), with Russian display names.
export const cities = [
  { name: 'Москва', latitude: 55.75204, longitude: 37.61781 },
  { name: 'Санкт-Петербург', latitude: 59.93863, longitude: 30.31413 },
  { name: 'Казань', latitude: 55.78874, longitude: 49.12214 },
  { name: 'Екатеринбург', latitude: 56.85733, longitude: 60.61529 },
  { name: 'Новосибирск', latitude: 55.02259, longitude: 82.93175 },
  { name: 'Краснодар', latitude: 45.04534, longitude: 38.98178 },
  { name: 'Нижний Новгород', latitude: 56.32867, longitude: 44.00205 },
  { name: 'Уфа', latitude: 54.74306, longitude: 55.96779 },
  { name: 'Челябинск', latitude: 55.1611, longitude: 61.42877 },
  { name: 'Самара', latitude: 53.20767, longitude: 50.13553 },
  { name: 'Ростов-на-Дону', latitude: 47.21997, longitude: 39.70769 },
  { name: 'Омск', latitude: 54.99244, longitude: 73.36859 },
  { name: 'Красноярск', latitude: 56.03742, longitude: 92.93136 },
  { name: 'Воронеж', latitude: 51.66833, longitude: 39.19204 },
  { name: 'Пермь', latitude: 58.01046, longitude: 56.25017 },
  { name: 'Волгоград', latitude: 48.71378, longitude: 44.4976 },
  { name: 'Владивосток', latitude: 43.10562, longitude: 131.87353 },
  { name: 'Тюмень', latitude: 57.15222, longitude: 65.52722 },
  { name: 'Саратов', latitude: 51.54048, longitude: 45.9901 },
  { name: 'Сочи', latitude: 43.59699, longitude: 39.72477 },
  { name: 'Иркутск', latitude: 52.29566, longitude: 104.29076 },
  { name: 'Томск', latitude: 56.50049, longitude: 84.98216 },
  { name: 'Тула', latitude: 54.19609, longitude: 37.61822 },
  { name: 'Ярославль', latitude: 57.62987, longitude: 39.87368 },
  { name: 'Хабаровск', latitude: 48.46204, longitude: 135.0971 },
  { name: 'Калининград', latitude: 54.70639, longitude: 20.51102 },
  { name: 'Рязань', latitude: 54.62696, longitude: 39.70415 },
  { name: 'Барнаул', latitude: 53.36199, longitude: 83.72786 },
  { name: 'Ереван', latitude: 40.17765, longitude: 44.5126 },
];

export const suggestedCity = cities[0].name;
export const popularCities = cities.slice(0, 8);

function normalize(text: string) {
  return text.toLocaleLowerCase('ru').replaceAll('ё', 'е').replace(/[\s\p{Pd}]+/gu, ' ').trim();
}

export function findCities(query: string) {
  if (!query) return popularCities;
  const text = normalize(query);
  return text ? cities.filter(({ name }) => normalize(name).includes(text)) : [];
}

