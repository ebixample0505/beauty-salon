import { NextRequest, NextResponse } from 'next/server';
import { firebaseConfig } from '@/lib/firebase';

// IDトークンをGoogleに照会して、有効ならUIDを返す（サービスアカウントキーは不要）
async function uidOf(token: string): Promise<string | null> {
  const res = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${firebaseConfig.apiKey}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken: token }),
      cache: 'no-store',
    }
  );
  if (!res.ok) return null;
  const user = (await res.json()).users?.[0];
  return user && !user.disabled ? user.localId : null;
}

/**
 * 管理者のリクエストなら null、そうでなければ返すべきエラーレスポンスを返す。
 * 管理者は環境変数 ADMIN_UIDS（Firebase AuthenticationのUID、カンマ区切り）で指定する。
 */
export async function rejectNonAdmin(req: NextRequest): Promise<NextResponse | null> {
  const token = req.headers.get('authorization')?.match(/^Bearer (.+)$/)?.[1];
  if (!token) return NextResponse.json({ error: 'ログインしてください' }, { status: 401 });

  const uid = await uidOf(token);
  if (!uid) return NextResponse.json({ error: 'ログインし直してください' }, { status: 401 });

  const admins = (process.env.ADMIN_UIDS ?? '').split(',').map(s => s.trim()).filter(Boolean);
  return admins.includes(uid)
    ? null
    : NextResponse.json({ error: '管理者権限がありません' }, { status: 403 });
}
