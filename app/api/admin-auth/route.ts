import { NextRequest, NextResponse } from 'next/server';
import { rejectNonAdmin } from '@/lib/adminServer';

export async function POST(req: NextRequest) {
  return (await rejectNonAdmin(req)) ?? NextResponse.json({ success: true });
}
