import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { CityPicker } from './city-picker';
import { SiteBrand } from './site-brand';
import { CallAnnouncements } from './shop/call-announcements';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'У полки', template: '%s · У полки' },
  description: 'Состав товара и вызов сотрудника магазина.',
  other: { 'text-scale': 'scale' },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ru">
      <body>
        <header className="site-header site-header--shared">
          <div className="site-header__inner">
            <SiteBrand />
            <div className="site-header__shelf" aria-hidden="true">
              <div className="site-header__shelf-scene">
                <span className="site-header__shelf-plank" />
                <span className="site-header__shelf-product" data-product="apple" />
                <span className="site-header__shelf-product" data-product="milk" />
                <span className="site-header__shelf-product" data-product="croissant" />
                <span className="site-header__shelf-product" data-product="jam" />
                <span className="site-header__shelf-product" data-product="pear" />
              </div>
            </div>
            <CityPicker />
          </div>
        </header>
        {children}
        <CallAnnouncements />
      </body>
    </html>
  );
}
