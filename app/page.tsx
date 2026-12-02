import Link from 'next/link';
import { demo, findStore, stores } from '@/lib/demo';
import { mobileScanUrl } from '@/lib/server/mobile-scan';
import { HomeVideo } from './home-video';
import { ScanLink } from './scan/scan-link';
import { CallButton } from './shop/call-button';
import { TaskIcon } from './task-icon';

export default async function Home({ searchParams }: { searchParams: Promise<{ store?: string | string[] }> }) {
  const { store: storeId } = await searchParams;
  const store = findStore(storeId) ?? stores[0];
  const scanUrl = await mobileScanUrl(store.id);

  return (
    <main className="screen screen--home">
      <div className="home-workspace">
        <header className="page-heading home-heading">
          <h1 id="home-title" aria-hidden="true">Ваш помощник <span>в <span className="home-heading__brand">магазине</span></span></h1>
          {store.id !== demo.store.id && <p className="home-store">{store.name}</p>}
        </header>
        <div className="home-panel">
          <nav className="home-actions" aria-label="Действия в магазине">
            <Link className="task-button task-button--secondary" href={`/catalog?store=${store.id}`}>
              <TaskIcon task="find" />
              <span className="task-button__copy"><strong>Найти товар</strong></span>
              <span className="task-button__arrow" aria-hidden="true" />
            </Link>
            <ScanLink className="task-button task-button--scan" href={scanUrl ?? `/scan?store=${store.id}`}>
              <TaskIcon task="scan" />
              <span className="task-button__copy"><strong>Сканировать штрихкод</strong></span>
              <span className="task-button__arrow" aria-hidden="true" />
            </ScanLink>
            <CallButton key={store.id} selection={{ kind: 'general', storeId: store.id }} />
          </nav>
        </div>
        <HomeVideo />
      </div>
    </main>
  );
}
