import { NextRequest, NextResponse } from 'next/server';
import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

// IDトークンの検証はプロジェクトIDだけで行える（サービスアカウントキーは不要）
const APP_NAME = 'admin-auth';
const app =
  getApps().find(a => a.name === APP_NAME) ??
  initializeApp({ projectId: 'dental-clinic-app-433f7' }, APP_NAME);

/**
 * 管理者のリクエストなら null、そうでなければ返すべきエラーレスポンスを返す。
 * 管理者は環境変数 ADMIN_UIDS（Firebase AuthenticationのUID、カンマ区切り）で指定する。
 */
export async function rejectNonAdmin(req: NextRequest): Promise<NextResponse | null> {
  const token = req.headers.get('authorization')?.match(/^Bearer (.+)$/)?.[1];
  if (!token) return NextResponse.json({ error: 'ログインしてください' }, { status: 401 });

  let uid: string;
  try {
    uid = (await getAuth(app).verifyIdToken(token)).uid;
  } catch {
    return NextResponse.json({ error: 'ログインし直してください' }, { status: 401 });
  }

  const admins = (process.env.ADMIN_UIDS ?? '').split(',').map(s => s.trim()).filter(Boolean);
  return admins.includes(uid)
    ? null
    : NextResponse.json({ error: '管理者権限がありません' }, { status: 403 });
}
