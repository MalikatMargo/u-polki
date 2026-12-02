import type { NextRequest } from 'next/server';
import { staffAction } from '@/lib/server/staff-action';

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return staffAction(request, id, 'completed');
}
