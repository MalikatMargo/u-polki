import Image from 'next/image';
import Link from 'next/link';
import { Suspense } from 'react';
import { formatPrice, shelfLabel, stores, toSelection, type ProductLocation } from '@/lib/demo';
import { SiteBrand } from '../site-brand';
import { CallButton } from './call-button';
import { ProductLocationPanel } from './location-map';
import { ProductDisclosures } from './product-disclosures';
import { ScanFollowup } from './scan-followup';
import './product-detail.css';

const nutritionNumber = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 3 });
const nutritionPortions = { g: '100 г', ml: '100 мл', brewed: '100 мл заваренного чая' };

export function ProductPage({ location }: { location: ProductLocation }) {
  const { store, zone, product } = location;
  const { nutrition } = product;
  const catalog = `/catalog?store=${store.id}`;
  const department = `${catalog}&zone=${zone.id}`;
  const price = formatPrice(product.price);
  const shelf = product.shelf ? shelfLabel(product.shelf) : undefined;

  return (
    <>
      <header className="site-header product-header">
        <div className="site-header__inner">
          <SiteBrand href={`/?store=${store.id}`} />
          <nav className="product-nav" aria-label="Разделы каталога">
            <ol role="list">
              <li><Link href={catalog} className="product-nav__catalog"><span aria-hidden="true" />Каталог</Link></li>
              <li className="product-nav__department"><Link href={department}>{zone.name}</Link></li>
            </ol>
          </nav>
          {store.id !== stores[0].id && <span className="product-header__store">{store.name}</span>}
        </div>
      </header>

      <main className="screen screen--product">
        <div className="product-workspace">
          <header className="product-identity" data-has-photo={Boolean(product.image)}>
            {product.image && <div className="product-identity__photo">
              <Image src={product.image} width={256} height={256} alt="" unoptimized />
            </div>}
            <div className="product-identity__info">
              <Link href={department} className="product-identity__department">{zone.name}</Link>
              <h1 id="product-title" tabIndex={-1} aria-describedby="product-title-context">{product.name}</h1>
              <span id="product-title-context" hidden>{[product.weight, price, zone.name, shelf].filter(Boolean).join('. ')}</span>
              <p className="product-identity__price">
                <strong>{price}</strong>
                <span>{product.weight}</span>
              </p>
            </div>
          </header>

          <section className="product-tasks" aria-label="Действия с товаром">
            <h2 aria-hidden="true">Что хотите сделать?</h2>
            <div className="product-tasks__actions">
              <ProductDisclosures
                shelf={shelf ?? zone.name}
                ingredients={(
                  <section className="product-task-panel" aria-labelledby="product-ingredients-title">
                    <h3 id="product-ingredients-title">Состав</h3>
                    <p>{product.ingredients || 'Состав пока не указан.'}</p>
                    {nutrition && <div className="product-nutrition">
                      <h4>Пищевая ценность на {nutritionPortions[nutrition.basis ?? 'g']}</h4>
                      {nutrition.estimated && <p className="product-nutrition__note">Примерные значения</p>}
                      <dl className="product-nutrition__values">
                        <div><dt>Калорийность</dt><dd>{nutritionNumber.format(nutrition.calories)} ккал</dd></div>
                        <div><dt>Белки</dt><dd>{nutritionNumber.format(nutrition.protein)} г</dd></div>
                        <div><dt>Жиры</dt><dd>{nutritionNumber.format(nutrition.fat)} г</dd></div>
                        <div><dt>Углеводы</dt><dd>{nutritionNumber.format(nutrition.carbohydrates)} г</dd></div>
                      </dl>
                    </div>}
                  </section>
                )}
                location={<ProductLocationPanel location={location} />}
              />

              <CallButton key={`${store.id}/${zone.id}/${product.id}`} selection={toSelection(location)} />
              <Suspense fallback={null}><ScanFollowup storeId={store.id} /></Suspense>
            </div>
          </section>
        </div>
      </main>
    </>
  );
}
