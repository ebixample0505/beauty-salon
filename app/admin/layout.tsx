'use client';
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '@/lib/firebaseAuth';
import { adminFetch } from '@/lib/adminAuth';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const isLoginPage = usePathname() === '/admin/login';
  const [allowed, setAllowed] = useState(false);

  useEffect(() => {
    if (isLoginPage) return;
    return onAuthStateChanged(auth, async user => {
      try {
        if (user && (await adminFetch('/api/admin-auth', { method: 'POST' })).ok) {
          setAllowed(true);
          return;
        }
      } catch (e) {
        console.error('管理者確認エラー:', e);
      }
      setAllowed(false);
      window.location.href = '/admin/login';
    });
  }, [isLoginPage]);

  if (isLoginPage || allowed) return children;
  return <p className="p-8 text-center text-gray-500">確認中...</p>;
}
