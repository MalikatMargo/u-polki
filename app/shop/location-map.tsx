import Image from 'next/image';
import type { CSSProperties } from 'react';
import { checkoutMeetingPoint, findMeetingPoint, findStore, meetingPlace, meetingPoint, shelfLabel, type Product, type ProductLocation, type Shelf } from '@/lib/demo';
import { departments, entrancePoint, findApproach, meetingDirections, shelfLevels, shelfSides, type Point } from '@/lib/store-plan';
import { MeetingMap, type MeetingMapProps } from './meeting-map';
import { PlanViewport } from './plan-viewport';
import './location-map.css';

function position([x, y]: Point): CSSProperties {
  return { left: `${x}%`, top: `${y}%` };
}

function StoreRoute({ path, side }: { path: readonly Point[]; side: Shelf['side'] }) {
  const points = [entrancePoint, ...path];
  const end = points[points.length - 1];

  return (
    <div className="store-plan__route">
      {points.slice(1).map(([x, y], index) => {
        const [previousX, previousY] = points[index];
        if (x === previousX && y === previousY) return null;
        const vertical = x === previousX;
        return (
          <span key={index} className="store-plan__route-line" data-vertical={vertical} style={{
            ...position([Math.min(x, previousX), Math.min(y, previousY)]),
            ...(vertical
              ? { height: `calc(${Math.abs(y - previousY)}% + var(--route-width))` }
              : { width: `calc(${Math.abs(x - previousX)}% + var(--route-width))` }),
          }} />
        );
      })}
      <span className="store-plan__start" style={position(entrancePoint)} />
      <span className="store-plan__arrival" style={position(end)}>{side}</span>
    </div>
  );
}

type StorePlanProps =
  | { mode: 'overview'; zoneId?: never; target?: never; shelf?: never }
  | { mode?: 'product'; zoneId: string; target: string; shelf?: Shelf }
  | ({ mode: 'meeting' | 'meeting-floor'; shelf?: never } & MeetingMapProps);

export function StorePlan(props: StorePlanProps) {
  if (props.mode === 'meeting') {
    return <MeetingMap zoneId={props.zoneId} target={props.target} storeId={props.storeId} onSelect={props.onSelect} />;
  }
  const { zoneId, target, shelf, mode = 'product' } = props;
  const overview = mode === 'overview';
  const entrance = zoneId === meetingPoint.id;
  const checkouts = zoneId === checkoutMeetingPoint.id;
  const department = departments.find(({ id }) => id === zoneId);
  const approach = mode === 'product' && zoneId ? findApproach(zoneId, shelf) : undefined;
  const meeting = props.mode === 'meeting-floor' ? props : undefined;
  const store = meeting && findStore(meeting.storeId);
  const onSelect = meeting?.onSelect;
  const direction = meeting && meetingDirections[meeting.zoneId];

  function marker(id: string, label: string, className: string, style?: CSSProperties, landmark = false) {
    const selected = id === zoneId;
    const place = onSelect && findMeetingPoint(store, id);
    const attributes = { className, style, 'data-target': landmark ? selected : undefined };
    if (onSelect && place) {
      return (
        <button type="button" {...attributes} tabIndex={-1} aria-pressed={selected}
          onMouseDown={(event) => event.preventDefault()} onClick={() => onSelect(id)}>{label}</button>
      );
    }
    return <span {...attributes}>{label}</span>;
  }

  return (
    <figure className="store-plan" data-mode={mode} aria-hidden="true">
      <figcaption className={overview ? 'visually-hidden' : 'store-plan__caption'}>
        <strong>{overview ? 'План магазина с входом, выходом, кассами и отделами'
          : onSelect ? 'Выберите место на плане' : 'План магазина'}</strong>
        {target && <span className="store-plan__key">
          <span className="store-plan__key-dot" aria-hidden="true" />
          {meeting ? meetingPlace({ zoneId: meeting.zoneId, zone: meeting.target })
            : shelf && approach ? `Стеллаж ${shelf.rack} · сторона ${shelf.side}` : entrance || checkouts ? target : `«${target}»`}
        </span>}
      </figcaption>
      {direction && <p className="store-plan__direction">
        {direction.text}
      </p>}
      {(overview || department || entrance || checkouts) && (
        <PlanViewport selectedPlace={onSelect ? zoneId : undefined}>
          <div className="store-plan__floor">
            {departments.map(({ id, label, sign, kind, racks }) => (
              <div key={id} className={`store-plan__department store-plan__department--${id}`} data-target={id === zoneId}>
                {racks.map(({ number, frame: [x, y, width, height] }) => {
                  const highlighted = Boolean(approach && number === shelf?.rack);
                  return (
                    <span key={number} className="store-plan__rack" data-kind={kind} data-number={number}
                      data-target={highlighted} data-orientation={width > height ? 'horizontal' : 'vertical'}
                      style={{ ...position([x, y]), width: `${width}%`, height: `${height}%` }}>
                      {shelfSides.map((side) => (
                        <i key={side} className="store-plan__face" data-side={side} data-target={highlighted && side === shelf?.side} />
                      ))}
                    </span>
                  );
                })}
                {marker(id, label, 'store-plan__label',
                  position(approach && zoneId === 'juice' && id === 'groceries' ? [31, 69] : sign))}
              </div>
            ))}
            <div className="store-plan__checkouts" data-target={checkouts}><i /><i /><i /></div>
            {marker(checkoutMeetingPoint.id, 'Кассы', 'store-plan__label store-plan__cash-sign', undefined, true)}
            <span className="store-plan__door store-plan__exit">Выход</span>
            {marker(meetingPoint.id, 'Вход', 'store-plan__door store-plan__entrance', undefined, true)}
            {shelf && approach && <StoreRoute path={approach.points} side={shelf.side} />}
          </div>
        </PlanViewport>
      )}
    </figure>
  );
}

const shelfStock = ['milk-carton', 'grain-bag', 'tin', 'preserve-jar', 'juice-carton', 'cracker-box'] as const;
const productSlots = [0, 1, 2, 3] as const;

function RackPlan({ shelf, product, products }: { shelf: Shelf; product: Product; products: readonly Product[] }) {
  return (
    <figure className="rack-plan" aria-hidden="true">
      <figcaption className="rack-plan__caption">
        <strong>Стеллаж {shelf.rack} с двух сторон</strong>
        <span>Сторона {shelf.side} · полка {shelf.level} сверху</span>
      </figcaption>
      <PlanViewport>
        <div className="rack-plan__display">
          {shelfSides.map((side, sideIndex) => (
            <div className="rack-plan__side" data-target={side === shelf.side} data-side={side} key={side}>
              <div className="rack-plan__side-label">Сторона <b>{side}</b></div>
              <div className="rack-plan__unit">
                {shelfLevels.map((level) => {
                  const selected = side === shelf.side && level === shelf.level;
                  const neighbors = products.filter(({ id, shelf: position }) =>
                    id !== product.id && position?.rack === shelf.rack && position.side === side && position.level === level,
                  );
                  const stock = selected ? [neighbors[0], product, ...neighbors.slice(1)] : neighbors;
  
                  return (
                    <div className="rack-plan__level" key={level} data-level={level} data-target={selected}>
                      <span className="rack-plan__number">{level}</span>
                      <span className="rack-plan__packages">
                        {productSlots.map((index) => {
                          const item = stock[index];
                          return item ? (
                            <span key={index} className="rack-plan__product" data-target={item.id === product.id}>
                              {item.image ? <Image src={item.image} width={64} height={64} alt="" loading="lazy" unoptimized />
                                : <i className="product-picture-placeholder" />}
                            </span>
                          ) : (
                            <Image key={index} className="rack-plan__pack"
                              src={`/shelf-stock/${shelfStock[(index + level * 2 + sideIndex * 3) % shelfStock.length]}.webp`}
                              width={88} height={112} alt="" loading="lazy" unoptimized />
                          );
                        })}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </PlanViewport>
    </figure>
  );
}

export function ProductLocationPanel({ location }: { location: ProductLocation }) {
  const { store, zone, product } = location;
  const approach = findApproach(zone.id, product.shelf);

  return (
    <section className="product-task-panel" aria-labelledby="product-location-title">
      <header className="product-task-panel__header">
        <h3 id="product-location-title">Где найти товар</h3>
        <p className="shelf-address">Отдел «{zone.name}»{product.shelf && <span> · {shelfLabel(product.shelf)}</span>}</p>
        {store.name !== 'Магазин' && <p>{store.name}</p>}
      </header>
      <StorePlan zoneId={zone.id} target={zone.name} shelf={product.shelf} />
      <p className="product-task-panel__guide">{approach?.guide ?? zone.guide}</p>
      {product.shelf && <RackPlan shelf={product.shelf} product={product} products={zone.products} />}
    </section>
  );
}
