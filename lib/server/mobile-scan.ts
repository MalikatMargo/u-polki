import { headers } from 'next/headers';

export async function mobileScanUrl(storeId: string) {
  const origin = URL.parse(process.env.MOBILE_SCAN_ORIGIN ?? '');
  if (!origin || origin.protocol !== 'https:' || origin.username || origin.password ||
    origin.pathname !== '/' || origin.search || origin.hash) return;

  const requestHeaders = await headers();
  const requestHost = URL.parse(`http://${requestHeaders.get('host') ?? ''}`)?.hostname;
  if (!requestHost || /^(localhost|127\.0\.0\.1|\[::1\])$/i.test(requestHost) ||
    requestHeaders.get('x-forwarded-proto') === 'https') return;

  const target = new URL('/scan', origin);
  target.searchParams.set('store', storeId);
  return target.href;
}
