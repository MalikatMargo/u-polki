import type { Shelf, ShelfSide } from './demo';

export type Point = readonly [x: number, y: number];
export type Frame = readonly [x: number, y: number, width: number, height: number];
type Approach = { points: readonly Point[]; guide: string };
type Rack = { number: number; frame: Frame; approaches: Record<ShelfSide, Approach> };
type Department = {
  id: string;
  label: string;
  sign: Point;
  kind: 'chilled' | 'gondola' | 'bakery' | 'islands';
  racks: readonly Rack[];
};

export const shelfSides = ['А', 'Б'] as const;
export const shelfLevels = [1, 2, 3, 4] as const;
export const entrancePoint: Point = [40, 96];
const frontAisle: Point = [40, 71];

export const hallSides = ['Слева от входа', 'Прямо от входа', 'Справа от входа'] as const;
type MeetingDirection = { side?: typeof hallSides[number]; text: string };

// Left and right always refer to someone at the entrance facing into the store.
export const meetingDirections: Readonly<Partial<Record<string, MeetingDirection>>> = {
  entrance: { text: 'Если стоять у входа лицом в зал, слева будут кассы, а справа — овощи и фрукты.' },
  checkouts: { side: 'Слева от входа', text: 'Кассы сразу слева от входа. За ними — выход.' },
  dairy: { side: 'Слева от входа', text: 'Холодильники с молоком — слева от входа, за кассами.' },
  groceries: { side: 'Прямо от входа', text: 'Бакалея — прямо от входа, по обе стороны центрального прохода.' },
  juice: { side: 'Прямо от входа', text: 'Витрины с напитками — у дальней стены, за бакалеей.' },
  produce: { side: 'Справа от входа', text: 'Овощи и фрукты сразу справа от входа, напротив касс.' },
  tea: { side: 'Справа от входа', text: 'Чай и кофе справа от входа, между бакалеей и сладостями.' },
  sweets: { side: 'Справа от входа', text: 'Сладости справа от входа, между чаем и выпечкой.' },
  bakery: { side: 'Справа от входа', text: 'Хлеб и выпечка — у правой стены, рядом со сладостями.' },
};

function verticalRack(number: number, frame: Frame, aisles: readonly [number, number], guides: readonly [string, string]): Rack {
  const [x, y, width, height] = frame;
  const middle = y + height / 2;
  const [left, right] = aisles;

  return {
    number,
    frame,
    approaches: {
      А: { points: [frontAisle, [left, 71], [left, middle], [x - 1.2, middle]], guide: guides[0] },
      Б: { points: [frontAisle, [right, 71], [right, middle], [x + width + 1.2, middle]], guide: guides[1] },
    },
  };
}

export const departments: readonly Department[] = [
  { id: 'juice', label: 'Напитки', sign: [59, 7], kind: 'chilled', racks: [{
    number: 4, frame: [30, 17, 55, 8],
    approaches: {
      А: { points: [frontAisle, [40, 29], [24, 29], [24, 12], [59, 12], [59, 15.8]], guide: 'Пройдите через бакалею и обойдите витрины с напитками слева. Подойдите к ним со стороны дальней стены.' },
      Б: { points: [frontAisle, [40, 29], [59, 29], [59, 26.2]], guide: 'Пройдите прямо через бакалею к витринам с водой и соками. Нужная сторона обращена к бакалее.' },
    },
  }] },
  { id: 'dairy', label: 'Молочное', sign: [13, 27], kind: 'chilled', racks: [
    verticalRack(5, [9, 33, 10, 32], [5, 22], [
      'За кассами войдите в проход между левой стеной и молочными витринами. Стеллаж будет справа.',
      'Из поперечного прохода за кассами поверните в проход между молочными витринами и бакалеей. Стеллаж будет слева.',
    ]),
  ] },
  { id: 'groceries', label: 'Бакалея', sign: [36, 27], kind: 'gondola', racks: [
    verticalRack(1, [27, 33, 9, 32], [22, 40], [
      'За кассами войдите в проход между молочными витринами и бакалеей. Стеллаж 1 будет справа.',
      'От входа идите прямо в проход между стеллажами бакалеи. Стеллаж 1 будет слева.',
    ]),
    verticalRack(2, [45, 33, 9, 32], [40, 58], [
      'От входа идите прямо в проход между стеллажами бакалеи. Стеллаж 2 будет справа.',
      'За овощными витринами войдите в проход между бакалеей и чаем. Стеллаж 2 будет слева.',
    ]),
  ] },
  { id: 'tea', label: 'Чай', sign: [65, 30], kind: 'gondola', racks: [
    verticalRack(3, [62, 33, 8, 32], [58, 74], [
      'За овощными витринами войдите в проход между бакалеей и чаем. Стеллаж с чаем будет справа.',
      'За овощными витринами войдите в проход между чаем и сладостями. Стеллаж с чаем будет слева.',
    ]),
  ] },
  { id: 'sweets', label: 'Сладости', sign: [81, 30], kind: 'gondola', racks: [
    verticalRack(7, [78, 33, 7, 32], [74, 88], [
      'За овощными витринами войдите в проход между чаем и сладостями. Стеллаж со сладостями будет справа.',
      'За овощными витринами войдите в проход между сладостями и хлебом. Стеллаж со сладостями будет слева.',
    ]),
  ] },
  { id: 'bakery', label: 'Хлеб', sign: [92, 25], kind: 'bakery', racks: [
    verticalRack(6, [91, 33, 6, 32], [88, 99], [
      'За овощными витринами войдите в проход между сладостями и хлебом. Стеллаж с хлебом будет справа.',
      'За овощными витринами пройдите к правой стене и поверните вдоль неё. Стеллаж с хлебом будет слева.',
    ]),
  ] },
  { id: 'produce', label: 'Овощи и фрукты', sign: [68, 95], kind: 'islands', racks: [{
    number: 8, frame: [51, 78, 34, 10],
    approaches: {
      А: { points: [frontAisle, [68, 71], [68, 76.8]], guide: 'Пройдите прямо от входа до поперечного прохода и поверните направо. Овощные витрины будут справа.' },
      Б: { points: [[40, 91], [68, 91], [68, 89.2]], guide: 'Сразу после входа поверните направо перед овощными витринами. Подойдите к ним со стороны входа.' },
    },
  }] },
];

export function findApproach(zoneId: string, shelf?: Shelf) {
  return shelf && departments.find(({ id }) => id === zoneId)?.racks
    .find(({ number }) => number === shelf.rack)?.approaches[shelf.side];
}

export function racksForZone(zoneId: string) {
  return departments.find(({ id }) => id === zoneId)?.racks.map(({ number }) => number) ?? [];
}
