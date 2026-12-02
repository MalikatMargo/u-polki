import { extraProducts } from './product-samples';

export const demo = {
  store: { id: 'demo-store', name: 'Магазин' },
  zone: { id: 'groceries', name: 'Бакалея', guide: 'От входа идите прямо по центральному проходу между рядами с крупами и макаронами.' },
  product: {
    id: 'oats-400',
    name: 'Овсяные хлопья «Мистраль»',
    weight: '400 г',
    ingredients: 'Овсяные хлопья',
    nutrition: { calories: 370.7, protein: 13.5, fat: 6.1, carbohydrates: 61.2 },
    barcode: '2000000000015',
    price: 124.99,
    image: '/catalog/oats.webp',
    source: 'https://5ka.ru/product/khlopya-ovsyanye-mistral-tselnozernovye-400g--3634076/',
    shelf: { rack: 1, level: 2, side: 'Б' },
    aliases: ['овсянка', 'геркулес'],
  },
  reason: 'Нужна помощь с товаром',
} as const;

export const demoSelection = {
  storeId: demo.store.id,
  zoneId: demo.zone.id,
  productId: demo.product.id,
};

export type ShelfSide = 'А' | 'Б';
export type Shelf = { rack: number; level: 1 | 2 | 3 | 4; side: ShelfSide };
export type Nutrition = {
  calories: number;
  protein: number;
  fat: number;
  carbohydrates: number;
  basis?: 'ml' | 'brewed';
  estimated?: true;
  source?: string;
};
export type Product = {
  id: string;
  name: string;
  weight: string;
  ingredients: string;
  nutrition?: Nutrition;
  barcode: string;
  price: number;
  image?: string;
  source?: string;
  shelf?: Shelf;
  aliases?: readonly string[];
};
export type Zone = { id: string; name: string; guide: string; products: readonly Product[] };
export type Store = { id: string; name: string; zones: readonly Zone[] };
export type Selection = { storeId: string; zoneId: string; productId: string };
export type CallSelection = Selection | { kind: 'general'; storeId: string };
export type ProductLocation = { store: Store; zone: Zone; product: Product };

export const meetingPoint = { id: 'entrance', name: 'У входа' } as const;
export const checkoutMeetingPoint = { id: 'checkouts', name: 'У касс' } as const;
export const commonMeetingPoints = [meetingPoint, checkoutMeetingPoint];

export function findMeetingPoint(store: Store | undefined, id: unknown) {
  return commonMeetingPoints.find((point) => point.id === id) ?? store?.zones.find((zone) => zone.id === id);
}

export function meetingPlace({ zoneId, zone }: Pick<HelpCall, 'zoneId' | 'zone'>) {
  return commonMeetingPoints.some(({ id }) => id === zoneId) ? zone : `Отдел «${zone}»`;
}

export function meetingWaitInstruction({ zoneId, zone }: Pick<HelpCall, 'zoneId' | 'zone'>) {
  if (zoneId === meetingPoint.id) return 'Подождите у входа.';
  if (zoneId === checkoutMeetingPoint.id) return 'Подождите у касс.';
  return `Подождите в отделе «${zone}».`;
}

const pasta: Product = {
  id: 'pasta-500', name: 'Спагетти «Макфа» цельнозерновые', weight: '500 г', price: 109.99,
  ingredients: 'Цельносмолотая мука из твёрдой пшеницы, питьевая вода.',
  nutrition: { calories: 365, protein: 15.5, fat: 1.4, carbohydrates: 72.7 },
  barcode: '2000000001012', shelf: { rack: 1, level: 4, side: 'Б' }, aliases: ['макароны'],
  image: '/catalog/pasta.webp', source: 'https://5ka.ru/product/spagetti-makfa-tselnozernovye-500g--3446523/',
};
const coffee: Product = {
  id: 'coffee-95', name: 'Растворимый кофе Monarch', weight: '95 г', price: 379.99,
  ingredients: 'Натуральный сублимированный растворимый кофе.',
  nutrition: { calories: 135, protein: 15.1, fat: 0.2, carbohydrates: 6.1 },
  barcode: '2000000001029', shelf: { rack: 3, level: 3, side: 'Б' },
  image: '/catalog/coffee.webp', source: 'https://5ka.ru/product/kofe-rastvorimyy-monarch-oridzhinal-naturalnyy-sub--4291296/',
};
const water: Product = {
  id: 'water-500', name: 'Вода «Святой Источник» без газа', weight: '500 мл', price: 47.99,
  ingredients: 'Питьевая негазированная вода с минерализацией 0,05–1 г/л. Минеральный состав (мг/л) — кальций 0,5–130, магний 0,5–50, натрий 0,2–100, калий 0,1–20, гидрокарбонаты 5–350, хлориды 0,5–200 и сульфаты 0,5–200. Общая жёсткость менее 7 мг-экв/л.',
  nutrition: {
    calories: 0, protein: 0, fat: 0, carbohydrates: 0, basis: 'ml',
    source: 'https://www.perekrestok.ru/cat/208/p/voda-pitevaa-svatoj-istocnik-negazirovannaa-500ml-1914',
  },
  barcode: '2000000001036', shelf: { rack: 4, level: 3, side: 'Б' }, aliases: ['негазированная'],
  image: '/catalog/water.webp', source: 'https://5ka.ru/product/voda-svyatoy-istochnik-negazirovannaya-500ml--1914/',
};

const commonZones: readonly Zone[] = [
  {
    id: 'dairy', name: 'Молочные продукты', guide: 'От входа поверните налево и ищите холодильники с молоком.',
    products: [
      {
        id: 'milk-930', name: 'Молоко «Простоквашино» 1,5%', weight: '930 мл', price: 79.99,
        ingredients: 'Нормализованное молоко.',
        nutrition: { calories: 44, protein: 2.9, fat: 1.5, carbohydrates: 4.9 },
        barcode: '2000000001043', shelf: { rack: 5, level: 2, side: 'Б' },
        image: '/catalog/milk.webp', source: 'https://5ka.ru/product/moloko-prostokvashino-1-5-bzmzh-930ml--3432833/',
      },
      {
        id: 'kefir-930', name: 'Кефир «Простоквашино» 3,2%', weight: '930 г', price: 119.99,
        ingredients: 'Нормализованное молоко и закваска на кефирных грибках. Во втором варианте состава также есть молоко, восстановленное из сухого.',
        nutrition: { calories: 57, protein: 3, fat: 3.2, carbohydrates: 4 },
        barcode: '2000000001050', shelf: { rack: 5, level: 3, side: 'А' },
        image: '/catalog/kefir.webp', source: 'https://5ka.ru/product/kefir-prostokvashino-3-2-bzmzh-930g--97452/',
      },
      {
        id: 'curd-200', name: 'Творог «Простоквашино» 5%', weight: '200 г', price: 124.99,
        ingredients: 'Нормализованное молоко и закваска молочнокислых культур. Вариант Б дополнительно содержит молоко, восстановленное из сухого.',
        nutrition: { calories: 117, protein: 15, fat: 5, carbohydrates: 3 },
        barcode: '2000000001067', shelf: { rack: 5, level: 4, side: 'Б' },
        image: '/catalog/curd.webp', source: 'https://5ka.ru/product/tvorog-prostokvashino-5-bzmzh-200g--4121613/',
      },
      ...extraProducts.dairy,
    ],
  },
  {
    id: 'bakery', name: 'Хлеб и выпечка', guide: 'Пройдите за овощные витрины и поверните направо к стеллажам вдоль стены.',
    products: [{
      id: 'bread-240', name: 'Тостовый хлеб «Щёлковохлеб»', weight: '240 г', price: 61.99,
      ingredients: 'Хлебопекарная пшеничная мука высшего сорта, питьевая вода, дезодорированное растительное масло, хлебопекарные дрожжи, поваренная соль, сахар, цельное сухое молоко и хлебопекарный улучшитель (соевая мука, карбонат кальция и аскорбиновая кислота). Возможны следы кунжута и горчицы.',
      nutrition: { calories: 238, protein: 6.6, fat: 4.5, carbohydrates: 42.2 },
      barcode: '2000000001074', shelf: { rack: 6, level: 2, side: 'А' },
      image: '/catalog/bread.webp', source: 'https://5ka.ru/product/khleb-shchelkovokhleb-tostovyy-narezka-240g--3284334/',
    }, ...extraProducts.bakery],
  },
  {
    id: 'sweets', name: 'Сладости', guide: 'За овощными витринами войдите в проход между стеллажами. Сладости будут справа.',
    products: [
      {
        id: 'cookies-403', name: 'Печенье «Юбилейное» традиционное', weight: '403 г', price: 129.99,
        ingredients: 'Пшеничная мука, сахар, рапсовое и пальмовое масла, вода, глюкозно-фруктозный сироп, гидрокарбонат натрия (разрыхлитель), соль, яичный продукт, ароматизатор, соевый лецитин (эмульгатор) и витаминно-минеральный комплекс (витамины B1, B2 и B6, фолиевая кислота, ниацин, железо). Возможны следы молочных продуктов и орехов.',
        nutrition: { calories: 463, protein: 7.5, fat: 18, carbohydrates: 67 },
        barcode: '2000000001081', shelf: { rack: 7, level: 2, side: 'Б' },
        image: '/catalog/cookies.webp', source: 'https://5ka.ru/product/pechene-yubileynoe-traditsionnoe-403g--4193898/',
      },
      {
        id: 'chocolate-90', name: 'Молочный шоколад «Алёнка»', weight: '90 г', price: 119.99,
        ingredients: 'Сахар, сухое цельное молоко, масло какао, тёртое какао, соевый лецитин и Е476 (эмульгаторы), ароматизаторы. Содержит молочный белок. Возможны следы миндаля и фундука.',
        nutrition: { calories: 550, protein: 7, fat: 34, carbohydrates: 53 },
        barcode: '2000000001098', shelf: { rack: 7, level: 3, side: 'А' },
        image: '/catalog/chocolate.webp', source: 'https://5ka.ru/product/shokolad-krasnyy-oktyabr-alyonka-molochnyy-90g--4132825/',
      },
      ...extraProducts.sweets,
    ],
  },
  {
    id: 'produce', name: 'Овощи и фрукты',
    guide: 'Открытые витрины с овощами и фруктами стоят справа от входа.',
    products: extraProducts.produce,
  },
];

const drinks = { id: 'juice', name: 'Напитки', guide: 'Пройдите прямо через бакалею к дальней стене, затем поверните направо к витринам с водой и соками.' };
const tea = { id: 'tea', name: 'Чай и кофе', guide: 'За овощными витринами войдите в проход между стеллажами. Чай и кофе будут слева.' };

export const stores: readonly Store[] = [
  {
    ...demo.store,
    zones: [
      {
        ...demo.zone,
        products: [demo.product, {
          id: 'buckwheat-800', name: 'Гречка ядрица «Селяночка»', weight: '900 г', ingredients: 'Гречневая ядрица',
          nutrition: { calories: 329, protein: 12.6, fat: 2.6, carbohydrates: 68 },
          barcode: '2000000000022', price: 124.99, shelf: { rack: 1, level: 3, side: 'Б' }, aliases: ['гречневая крупа'],
          image: '/catalog/buckwheat.webp', source: 'https://5ka.ru/product/grechka-yadritsa-selyanochka-bystrorazvarivayushch--3667232/',
        }, pasta, ...extraProducts.groceries],
      },
      { ...drinks, products: [water, ...extraProducts.juice] },
      ...commonZones,
      {
        ...tea, products: [{
          id: 'black-tea-50', name: 'Чёрный чай Richard Royal Ceylon',
          weight: '50 г', ingredients: 'Чёрный байховый цейлонский чай',
          nutrition: {
            calories: 1, protein: 0, fat: 0, carbohydrates: 0.3, basis: 'brewed', estimated: true,
            source: 'https://www.ars.usda.gov/ARSUserFiles/80400525/Data/SR27/reports/sr27fg14.pdf',
          },
          barcode: '2000000000039', price: 99.99,
          shelf: { rack: 3, level: 2, side: 'Б' }, image: '/catalog/tea.webp', source: 'https://5ka.ru/product/chay-richard-royal-ceylon-chernyy-25kh2g--3440334/',
        }, coffee, ...extraProducts.tea],
      },
    ],
  },
  {
    id: 'demo-north', name: 'Магазин «Север»',
    zones: [
      {
        ...demo.zone, products: [{ ...demo.product, shelf: { ...demo.product.shelf, rack: 2, side: 'А' } }, {
          id: 'rice-900', name: 'Рис длиннозёрный «Селяночка»', weight: '900 г', ingredients: 'Рис длиннозёрный шлифованный',
          nutrition: { calories: 340, protein: 7, fat: 0.4, carbohydrates: 77 },
          barcode: '2000000000046', price: 134.99, shelf: { rack: 2, level: 3, side: 'А' },
          image: '/catalog/rice.webp', source: 'https://5ka.ru/product/ris-selyanochka-dlinnozernyy-shlifovannyy-900g--3613677/',
        }, { ...pasta, shelf: { rack: 2, level: 4, side: 'Б' } }, ...extraProducts.groceries.map((product) => ({
          ...product, shelf: { ...product.shelf, rack: 2 },
        }))],
      },
      {
        ...drinks, products: [{
          id: 'apple-juice-1l', name: 'Яблочный сок «Добрый»', weight: '1 л', ingredients: 'Сок яблочный осветлённый восстановленный',
          nutrition: {
            calories: 42, protein: 0, fat: 0, carbohydrates: 10.5, basis: 'ml',
            source: 'https://dobry.ru/catalog/juice/apple',
          },
          barcode: '2000000000053', price: 129.99, shelf: { rack: 4, level: 2, side: 'А' },
          image: '/catalog/juice.webp', source: 'https://5ka.ru/product/sok-dobryy-yabloko-1l--58049/',
        }, water, ...extraProducts.juice],
      },
      ...commonZones,
      { ...tea, products: [coffee, ...extraProducts.tea] },
    ],
  },
];

export function findStore(id: unknown) {
  return stores.find((store) => store.id === id);
}

export function storeProducts(store: Store): ProductLocation[] {
  return store.zones.flatMap((zone) => zone.products.map((product) => ({ store, zone, product })));
}

export function findBarcode(store: Store, barcode: string) {
  return storeProducts(store).find(({ product }) => product.barcode === barcode);
}

function searchWords(text: string) {
  return text.toLocaleLowerCase('ru').replaceAll('ё', 'е').match(/[\p{L}\p{N}]+/gu) ?? [];
}

export function searchProducts(store: Store, query: string) {
  const words = searchWords(query);
  const locations = storeProducts(store);
  if (!words.length) return locations;

  return locations.filter(({ product, zone }) => {
    const haystack = searchWords([product.name, product.weight, zone.name, product.barcode, ...(product.aliases ?? [])].join(' '));
    return words.every((word) => haystack.some((entry) => entry.startsWith(word)));
  });
}

const priceFormat = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', minimumFractionDigits: 0 });
const russianPlural = new Intl.PluralRules('ru-RU');

export function russianQuantity(value: number, [one, few, many]: readonly [string, string, string]) {
  const form = russianPlural.select(value);
  const unit = form === 'one' ? one : form === 'many' ? many : few;
  return `${String(value).replace('.', ',')} ${unit}`;
}

export function formatPrice(price: number) {
  return priceFormat.format(price);
}

export function shelfLabel({ rack, level, side }: Shelf) {
  return `Стеллаж ${rack}, полка ${level} сверху, сторона ${side}`;
}

export function toSelection({ store, zone, product }: ProductLocation): Selection {
  return { storeId: store.id, zoneId: zone.id, productId: product.id };
}

export function productPath({ store, zone, product }: ProductLocation) {
  return `/shop/${store.id}/${zone.id}/${product.id}`;
}

export type CallStatus = 'pending' | 'accepted' | 'completed' | 'cancelled';

export function isOpenCall(status: CallStatus | undefined) {
  return status === 'pending' || status === 'accepted';
}

export type HelpCall = {
  id: string;
  storeId: string;
  store: string;
  zoneId: string;
  zone: string;
  productId: string;
  product: string;
  reason: string;
  createdAt: string;
  status: CallStatus;
  acceptedAt: string | null;
  closedAt: string | null;
};
