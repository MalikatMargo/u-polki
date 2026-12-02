'use client';

import type { CSSProperties } from 'react';
import { checkoutMeetingPoint, findMeetingPoint, findStore, meetingPoint, meetingPlace } from '@/lib/demo';
import { departments, meetingDirections, type Frame, type Point } from '@/lib/store-plan';
import { usePlanScrolling } from './plan-viewport';
import './meeting-map.css';

type Sign = { frame: Frame; side: 'above' | 'below' | 'door' };

const signs: Record<string, Sign> = {
  juice: { frame: [26, 0, 64, 22], side: 'above' },
  dairy: { frame: [1, 22, 22, 47], side: 'above' },
  groceries: { frame: [23, 29, 34, 46], side: 'below' },
  tea: { frame: [57, 22, 16, 47], side: 'above' },
  sweets: { frame: [73, 29, 15, 46], side: 'below' },
  bakery: { frame: [88, 20, 12, 49], side: 'above' },
  produce: { frame: [50, 77, 48, 22], side: 'below' },
};

const shopFloor: Frame = [0, 0, 100, 100];
const tills: Frame[] = [[6, 79, 5.5, 11], [14, 79, 5.5, 11], [22, 79, 5.5, 11]];
const places = [
  ...departments.map(({ id, racks }) => ({
    id, ...signs[id],
    // Keep aisle positions and leave a clear band at each rack end for its name.
    fixtures: racks.map(({ frame: [x, y, width, height] }): Frame => {
      if (id === 'juice') return [x, y - 4, width, height - 2];
      if (width < height) return [x, y + 4, width, height - 4];
      return [x, y - 1, width, height - 1];
    }),
  })),
  { id: checkoutMeetingPoint.id, frame: [2, 69, 27, 23] as Frame, side: 'above', fixtures: tills },
  { id: meetingPoint.id, frame: [30, 88, 20, 19] as Frame, side: 'door', fixtures: [] },
];

function position([x, y]: Point, [left, top, width, height]: Frame): CSSProperties {
  return { left: `${100 * (x - left) / width}%`, top: `${100 * (y - top) / height}%` };
}

function bounds([x, y, width, height]: Frame, parent: Frame = shopFloor): CSSProperties {
  return {
    ...position([x, y], parent),
    width: `${100 * width / parent[2]}%`,
    height: `${100 * height / parent[3]}%`,
  };
}

export type MeetingMapProps = {
  zoneId: string;
  target: string;
  storeId: string;
  onSelect?: (id: string) => void;
};

export function MeetingMap({ zoneId, target, storeId, onSelect }: MeetingMapProps) {
  const store = findStore(storeId);
  const direction = meetingDirections[zoneId];
  const { viewportRef: paperRef, canScroll: canPan } = usePlanScrolling(
    storeId + '/' + zoneId, '.meeting-map__point[data-selected="true"] .meeting-map__name',
  );

  return (
    <figure className="meeting-map" aria-hidden="true">
      <figcaption className="meeting-map__caption">
        <strong>{onSelect ? 'Выберите место на плане' : 'План магазина'}</strong>
        <span>{onSelect ? 'Вход внизу' : meetingPlace({ zoneId, zone: target })}</span>
      </figcaption>
      {direction && <p className="meeting-map__direction">
        {direction.text}
      </p>}
      {canPan && <p className="meeting-map__pan-hint">План можно прокручивать влево и вправо.</p>}
      <div className="meeting-map__paper" ref={paperRef} tabIndex={-1}>
        <div className="meeting-map__floor">
          <div className="meeting-map__backroom" aria-hidden="true"><i /></div>
          <span className="meeting-map__doorway meeting-map__doorway--out" aria-hidden="true" />
          <span className="meeting-map__doorway meeting-map__doorway--in" aria-hidden="true" />
          {places.map(({ id, frame, side, fixtures }) => {
            const place = findMeetingPoint(store, id);
            if (!place) return null;
            const selected = zoneId === id;
            const landmark = id === meetingPoint.id ? 'Вход' : id === checkoutMeetingPoint.id ? 'Кассы' : undefined;
            const label = landmark ?? place.name.replaceAll(' и ', ' и\u00a0');
            const first = fixtures[0];
            const last = fixtures[fixtures.length - 1];
            const left = first ? first[0] + first[2] / 2 : 40;
            const right = last ? last[0] + last[2] / 2 : 40;
            const edge = first ? first[1] + (side === 'below' ? first[3] : 0) : 101;
            const anchor: Point = [(left + right) / 2, edge];
            const checkPosition: Point = first ? [left, first[1] + first[3] / 2] : [45, 92];
            const content = (
              <>
                {fixtures.map((fixture) => (
                  <span key={fixture[0]} aria-hidden="true" className="meeting-map__unit" style={bounds(fixture, frame)}>
                    <i /><i /><i /><i />
                  </span>
                ))}
                {fixtures.length > 1 && (
                  <span aria-hidden="true" className="meeting-map__bracket"
                    style={bounds([left, edge, right - left, 0], frame)} />
                )}
                {selected && <span className="meeting-map__check" aria-hidden="true" style={position(checkPosition, frame)} />}
                <span className="meeting-map__sign" style={position(anchor, frame)}>
                  <span className="meeting-map__name">
                    {label}
                  </span>
                </span>
              </>
            );
            const pointProps = {
              className: 'meeting-map__point', 'data-zone': id, 'data-selected': selected, 'data-side': side, style: bounds(frame),
            };
            return onSelect ? (
              <button key={id} type="button" {...pointProps} tabIndex={-1}
                aria-pressed={selected} onMouseDown={(event) => event.preventDefault()} onClick={() => onSelect(id)}>
                {content}
              </button>
            ) : <div key={id} {...pointProps}>{content}</div>;
          })}
          <span className="meeting-map__exit" aria-hidden="true">↓ Выход</span>
        </div>
      </div>
    </figure>
  );
}
