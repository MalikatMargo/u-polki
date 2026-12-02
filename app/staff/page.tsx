import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { readStaffStore, staffCookie } from '@/lib/server/sessions';
import { StaffScreen } from './staff-screen';
import './staff.css';

export const metadata: Metadata = { title: 'Панель сотрудника' };

export default async function StaffPage() {
  const store = readStaffStore((await cookies()).get(staffCookie)?.value);
  return (
    <main className="screen screen--staff">
      <StaffScreen initialStoreId={store?.id} />
    </main>
  );
}
