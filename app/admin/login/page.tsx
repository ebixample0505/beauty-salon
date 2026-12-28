'use client';
import { useState } from 'react';
import { browserSessionPersistence, GoogleAuthProvider, sendPasswordResetEmail, signInWithPopup, setPersistence, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { auth } from '@/lib/firebaseAuth';
import { adminFetch } from '@/lib/adminAuth';

export default function AdminLoginPage() {
  const [email, setEmail] = useState('');
  const [notice, setNotice] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    if (!email || !password) {
      setError('メールアドレスとパスワードを入力してください');
      return;
    }
    await signInAsAdmin(
      () => signInWithEmailAndPassword(auth, email, password),
      'メールアドレスまたはパスワードが正しくありません'
    );
  };

  const handleGoogleLogin = () => {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    return signInAsAdmin(() => signInWithPopup(auth, provider), 'Googleでログインできませんでした');
  };

  const signInAsAdmin = async (signIn: () => Promise<unknown>, failureMessage: string) => {
    setLoading(true);
    setError('');
    setNotice('');

    try {
      // ポップアップがブロックされないよう、awaitせずに設定する（サインインはこの完了後に処理される）
      setPersistence(auth, browserSessionPersistence);
      await signIn();
      const res = await adminFetch('/api/admin-auth', { method: 'POST' });
      if (res.ok) {
        window.location.href = '/admin';
      } else {
        await signOut(auth);
        setError('このアカウントには管理者権限がありません');
      }
    } catch {
      setError(failureMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async () => {
    setError('');
    setNotice('');
    if (!email) {
      setError('再設定するメールアドレスを入力してください');
      return;
    }
    try {
      await sendPasswordResetEmail(auth, email);
      setNotice('登録がある場合は、再設定用のメールを送信しました');
    } catch {
      setError('再設定メールを送信できませんでした');
    }
  };

  return (
    <div className="min-h-screen bg-gray-900 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl p-8 w-full max-w-sm">
        <div className="text-center mb-8">
          <h1 className="text-2xl font-bold text-gray-800">管理画面ログイン</h1>
          <p className="text-gray-500 text-sm mt-2">管理者アカウントでログインしてください</p>
        </div>

        <div className="space-y-4">
          <input
            type="email"
            autoComplete="username"
            placeholder="メールアドレス"
            value={email}
            onChange={e => setEmail(e.target.value)}
            className="w-full border-2 border-gray-200 rounded-xl p-3 text-lg focus:border-blue-500 focus:outline-none"
          />
          <input
            type="password"
            autoComplete="current-password"
            placeholder="パスワード"
            value={password}
            onChange={e => setPassword(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleLogin()}
            className="w-full border-2 border-gray-200 rounded-xl p-3 text-lg focus:border-blue-500 focus:outline-none"
          />

          {error && (
            <p className="text-red-500 text-sm text-center">{error}</p>
          )}

          {notice && <p className="text-green-600 text-sm text-center">{notice}</p>}

          <button
            onClick={handleLogin}
            disabled={loading}
            className="w-full bg-gray-800 text-white rounded-xl py-3 font-bold text-lg disabled:opacity-50"
          >
            {loading ? 'ログイン中...' : 'ログイン'}
          </button>

          <button
            onClick={handleGoogleLogin}
            disabled={loading}
            className="w-full border-2 border-gray-200 text-gray-800 rounded-xl py-3 font-bold disabled:opacity-50"
          >
            Googleでログイン
          </button>

          <button onClick={handleReset} className="w-full text-sm text-gray-500 underline">
            パスワードを忘れた場合
          </button>
        </div>
      </div>
    </div>
  );
}