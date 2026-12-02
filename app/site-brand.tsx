import Link from 'next/link';

export function SiteBrand({ href }: { href?: string }) {
  const mark = (
    <>
      <span className="site-header__mark" aria-hidden="true" />
      <strong>У полки</strong>
    </>
  );

  return href
    ? <Link href={href} className="site-header__brand" aria-label="У полки — на главную">{mark}</Link>
    : <div className="site-header__brand" aria-hidden="true">{mark}</div>;
}
