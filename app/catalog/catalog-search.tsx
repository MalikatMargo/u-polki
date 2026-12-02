'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useId, useRef, useState } from 'react';
import { formatPrice, productPath, russianQuantity, searchProducts, type Store } from '@/lib/demo';

export function CatalogSearch({ store, initialQuery, initialZoneId = '', showAssortment = true }: {
  store: Store; initialQuery: string; initialZoneId?: string; showAssortment?: boolean;
}) {
  const [query, setQuery] = useState(initialQuery);
  const [zoneId, setZoneId] = useState(initialZoneId);
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const categoryTrigger = useRef<HTMLButtonElement>(null);
  const fieldId = useId();
  const resultsId = useId();
  const categoriesId = useId();
  const category = store.zones.find((zone) => zone.id === zoneId);
  const results = searchProducts(store, query).filter(({ zone }) => !category || zone.id === category.id);
  const hasQuery = Boolean(query.trim());
  const showResults = showAssortment || hasQuery;
  const empty = hasQuery && results.length === 0;
  const emptyHint = category ? 'Попробуйте более короткий запрос или выберите «Все категории».' : 'Проверьте название или попробуйте более короткий запрос.';
  const count = russianQuantity(results.length, ['товар', 'товара', 'товаров']);
  const summary = results.length === 1 ? `Найден ${count}.` : `Найдено ${count}.`;
  const groups = store.zones.map((zone) => ({
    zone,
    products: results.filter((location) => location.zone.id === zone.id),
  })).filter(({ products }) => products.length > 0);

  function closeCategories() {
    setCategoriesOpen(false);
    categoryTrigger.current?.focus();
  }

  return (
    <>
      <form className="catalog-search" action="/catalog" aria-label="Поиск товаров" role="search"
        onSubmit={(event) => { event.preventDefault(); heading.current?.focus(); }}>
        <input type="hidden" name="store" value={store.id} />
        {zoneId && <input type="hidden" name="zone" value={zoneId} />}
        <label htmlFor={fieldId} className="visually-hidden">Название товара</label>
        <div className="catalog-search__field">
          <span className="catalog-search__icon" aria-hidden="true" />
          <input id={fieldId} ref={field} className="catalog-search-input" type="search" name="q" autoComplete="off"
            enterKeyHint="search" maxLength={100} placeholder="Введите название товара" value={query}
            onChange={(event) => setQuery(event.target.value)} />
          {query && <button type="button" className="catalog-search__clear" aria-label="Очистить поиск" onClick={() => {
            setQuery('');
            field.current?.focus();
          }}><span aria-hidden="true">×</span></button>}
        </div>
      </form>
      {showAssortment && (
        <div className="catalog-filter" onKeyDown={(event) => {
          if (categoriesOpen && event.key === 'Escape') {
            event.preventDefault();
            closeCategories();
          }
        }}>
          <button ref={categoryTrigger} type="button" className="button button--secondary catalog-category-trigger"
            aria-expanded={categoriesOpen} aria-controls={categoriesId} onClick={() => setCategoriesOpen((open) => !open)}>
            <span className="catalog-category-trigger__copy">
              <span>Категория</span>{' '}
              <strong className="catalog-category-trigger__value">
                <span className="catalog-category-check" aria-hidden="true" />
                {category?.name ?? 'Все товары'}
              </strong>
            </span>
          </button>
          <div id={categoriesId} className="catalog-categories" role="group" aria-label="Категории товаров" hidden={!categoriesOpen}>
            {[{ id: '', name: 'Все категории' }, ...store.zones].map((zone) => (
              <button key={zone.id} type="button" className="catalog-category" aria-pressed={zoneId === zone.id}
                onClick={() => {
                  setZoneId(zone.id);
                  closeCategories();
                }}>
                {zoneId === zone.id && <span className="catalog-category-check" aria-hidden="true" />}
                {zone.name}
              </button>
            ))}
          </div>
        </div>
      )}
      <section className="search-results" aria-labelledby={showResults ? resultsId : undefined}>
        {showResults && (
          <h2 id={resultsId} tabIndex={-1} ref={heading} className={category ? 'catalog-section-title' : undefined}>
            {category?.name ?? (hasQuery ? 'Результаты поиска' : 'Все товары')}
          </h2>
        )}
        <div className="search-feedback" data-empty={empty}>
          {empty && <Image src="/search-apple.webp" width={136} height={136} alt="" unoptimized />}
          <div role="status" aria-atomic="true">
            <p className={hasQuery ? 'search-count' : 'visually-hidden'}>
              {showResults && (empty ? 'Товар не найден.' : summary)}
            </p>
            {empty && <p>{emptyHint}</p>}
          </div>
        </div>
        {showResults && groups.map(({ zone, products }) => (
          <div className="catalog-group" key={zone.id}>
            {!category && <h3>{zone.name}</h3>}
            <ul className="catalog-products" role="list">
              {products.map((location) => {
                const { product } = location;
                return (
                  <li key={product.id}>
                    <Link href={productPath(location)} className="catalog-product" prefetch={false}>
                      <span className="catalog-product__picture" aria-hidden="true">
                        {product.image ? <Image className="catalog-product__photo" src={product.image} width={152} height={152} alt="" unoptimized />
                          : <span className="product-picture-placeholder" />}
                      </span>
                      <span className="catalog-product__details">
                        <span className="catalog-product__name">{product.name}</span>
                        <span className="catalog-product__context">
                          <strong>{formatPrice(product.price)}</strong><span>{product.weight}</span>
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </section>
    </>
  );
}
