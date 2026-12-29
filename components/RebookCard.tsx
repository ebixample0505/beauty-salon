'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';

type Menu = { name: string; time: string; price: string };
type Staff = { id: string; name: string; nominationFee?: number };
type Past = { menu: string; staffId?: string; date: string; status: string };

/** 前回の予約と同じメニュー・担当で、日時選択から始めるためのカード */
export default function RebookCard({ userId, menus, staffList }: { userId: string; menus: Menu[]; staffList: Staff[] }) {
  const [last, setLast] = useState<Past | null>(null);

  useEffect(() => {
    if (!userId) return;
    getDocs(query(collection(db, 'bookings'), where('lineUserId', '==', userId)))
      .then(snap => {
        const past = snap.docs
          .map(d => d.data() as Past)
          .filter(b => b.status === 'confirmed')
          .sort((a, b) => b.date.localeCompare(a.date));
        setLast(past[0] ?? null);
      })
      .catch(e => console.log('前回の予約の取得に失敗:', e));
  }, [userId]);

  // メニューがなくなっていたら出さない。料金と指名料は現在の値を使う
  const menu = menus.find(m => m.name === last?.menu);
  if (!last || !menu) return null;

  const staff = staffList.find(s => s.id === last.staffId);
  const fee = staff?.nominationFee || 0;
  const total = Number(menu.price.replace(/[^0-9]/g, '')) + fee;
  const params = new URLSearchParams({
    menu: menu.name,
    time: menu.time,
    price: `¥${total.toLocaleString()}`,
    staffId: staff?.id ?? '',
    staffName: staff?.name ?? 'お任せ',
    nominationFee: String(fee),
  });

  return (
    <div className="mx-auto max-w-6xl px-4 py-3">
      <div className="rounded-xl border border-gold bg-main-light p-4">
        <p className="text-xs font-bold tracking-[0.2em] text-gold">前回と同じ内容で予約</p>
        <p className="mt-2 font-bold">{menu.name}</p>
        <p className="mt-1 text-sm text-muted">担当：{staff?.name ?? 'お任せ'} ／ ¥{total.toLocaleString()} ／ {menu.time}</p>
        <Link href={`/booking?${params}`} className="mt-3 block rounded-full bg-accent py-3 text-center text-sm font-bold text-gold-light">
          日時を選ぶ
        </Link>
      </div>
    </div>
  );
}
