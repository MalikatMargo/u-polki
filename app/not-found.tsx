import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="screen screen--reading">
      <header className="page-heading">
        <h1>Страница не найдена</h1>
        <p className="page-heading__context">Откройте нужную карточку в каталоге товаров.</p>
      </header>
      <Link className="text-link" href="/catalog">Каталог товаров</Link>
    </main>
  );
}
