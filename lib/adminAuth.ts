import { signOut } from 'firebase/auth';
import { auth } from '@/lib/firebaseAuth';

/** ログイン中の管理者のIDトークンを付けて fetch する */
export async function adminFetch(input: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  const token = await auth.currentUser?.getIdToken();
  if (token) headers.set('Authorization', `Bearer ${token}`);
  return fetch(input, { ...init, headers });
}

export const adminLogout = async () => {
  await signOut(auth);
  window.location.href = '/admin/login';
};
