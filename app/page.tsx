'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { db } from '@/lib/firebase';
import { collection, getDocs, query, where } from 'firebase/firestore';
import liff from '@line/liff';
import RebookCard from '@/components/RebookCard';
import SiteHeader from '@/components/SiteHeader';

type Salon = {
  id: string;
  name: string;
  catchCopy: string;
  description: string;
  address: string;
  area: string;
  genres: string[];
  imageUrl: string;
  images?: string[];
  rating: number;
  reviewCount: number;
  openHours: string;
  closedDays: string;
  phone: string;
  order?: number;
  station?: string;
  walkMinutes?: number;
  mensOnly?: boolean;
  points?: { title: string; body: string }[];
};

type Staff = { id: string; nominationFee?: number; name: string; photoUrl: string; title: string; bio: string; order: number };
type Menu = { id: string; name: string; time: string; price: string; description: string; order: number };

const priceValue = (price: string) => Number(String(price ?? '').replace(/,/g, '').match(/\d+/)?.[0] ?? 0);

function Heading({ no, label, title }: { no: string; label: string; title: string }) {
  return (
    <div className="mb-5">
      <p className="text-xs tracking-[0.25em] text-gold">— {label} / {no}</p>
      <h2 className="mt-2 text-xl font-bold md:text-2xl">{title}</h2>
    </div>
  );
}

function Stat({ label, value, unit, note }: { label: string; value: string; unit?: string; note: string }) {
  return (
    <div className="rounded-xl border border-line bg-white px-1 py-4 text-center">
      <p className="text-[10px] tracking-[0.2em] text-gold">{label}</p>
      <p className="mt-1 text-xl font-bold md:text-2xl">
        {value}{unit && <span className="ml-0.5 text-xs text-muted">{unit}</span>}
      </p>
      <p className="mt-0.5 truncate text-[11px] text-muted">{note}</p>
    </div>
  );
}

// 1店舗専用: 店舗情報は公開中の先頭の店舗、スタッフとメニューは共通の一覧を使う
export default function HomePage() {
  const [userName, setUserName] = useState('');
  const [userId, setUserId] = useState('');
  const [salon, setSalon] = useState<Salon | null>(null);
  const [staffList, setStaffList] = useState<Staff[]>([]);
  const [menus, setMenus] = useState<Menu[]>([]);
  const [loading, setLoading] = useState(true);
  const [photoIndex, setPhotoIndex] = useState(0);

  useEffect(() => {
    const init = async () => {
      if (window.location.hostname === 'localhost') return;
      try {
        await liff.init({ liffId: '2010454791-miMuAYxd' });
        if (!liff.isLoggedIn()) { liff.login(); return; }
        const profile = await liff.getProfile();
        setUserName(profile.displayName);
        setUserId(profile.userId);
      } catch (e) {
        console.log('LIFF初期化エラー:', e);
      }
    };
    init();
  }, []);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [salonSnap, staffSnap, menuSnap] = await Promise.all([
          getDocs(query(collection(db, 'salons'), where('isActive', '==', true))),
          getDocs(query(collection(db, 'staff'), where('isActive', '==', true))),
          getDocs(query(collection(db, 'menus'), where('isActive', '==', true))),
        ]);
        const byOrder = <T extends { order?: number }>(a: T, b: T) => (a.order ?? 0) - (b.order ?? 0);
        setSalon(salonSnap.docs.map(d => ({ id: d.id, ...d.data() }) as Salon).sort(byOrder)[0] ?? null);
        setStaffList(staffSnap.docs.map(d => ({ id: d.id, ...d.data() }) as Staff).sort(byOrder));
        setMenus(menuSnap.docs.map(d => ({ id: d.id, ...d.data() }) as Menu).sort(byOrder));
      } catch (e) {
        console.error('データ取得エラー:', e);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  if (loading) return <p className="p-16 text-center text-muted">読み込み中...</p>;

  if (!salon) return (
    <div className="p-16 text-center">
      <p className="text-muted">お店の情報は準備中です</p>
      <Link href="/mypage" className="mt-4 inline-block underline">予約確認・キャンセル</Link>
    </div>
  );

  const photos = [salon.imageUrl, ...(salon.images ?? [])].filter(Boolean);
  const points = (salon.points ?? []).filter(p => p.title || p.body);
  const prices = menus.map(m => priceValue(m.price)).filter(v => v > 0);
  const fromPrice = prices.length ? `¥${Math.min(...prices).toLocaleString()}` : null;
  const access = salon.station && salon.walkMinutes ? `${salon.station}徒歩${salon.walkMinutes}分` : null;
  const reserveHref = '/menu';

  const info = [
    ['住所', salon.address],
    ['アクセス', access],
    ['営業時間', salon.openHours],
    ['定休日', salon.closedDays],
    ['電話番号', salon.phone],
    ['対応メニュー', (salon.genres ?? []).join('、')],
  ].filter((row): row is [string, string] => Boolean(row[1]));

  // 登録内容がある項目だけを表示し、番号を詰める
  const sections = [
    points.length > 0 && { id: 'points', label: "PICK UP", title: '当店のおすすめポイント', nav: 'おすすめポイント' },
    salon.description && { id: 'about', label: 'ABOUT', title: 'お店について', nav: 'お店について' },
    { id: 'menu', label: 'MENU', title: 'メニュー・料金', nav: 'メニュー・料金' },
    { id: 'access', label: 'ACCESS', title: 'アクセス・基本情報', nav: 'アクセス・基本情報' },
    staffList.length > 0 && { id: 'staff', label: 'STYLIST', title: 'スタイリスト', nav: 'スタイリスト' },
  ].filter(Boolean as unknown as <T>(v: T) => v is Exclude<T, false | '' | undefined>)
    .map((s, i) => ({ ...s, no: String(i + 1).padStart(2, '0') }));

  const body = (id: string) => {
    if (id === 'points') return (
      <div className="grid gap-5 md:grid-cols-3 md:gap-4">
        {points.map((p, i) => (
          <div key={i} className="relative rounded-xl border border-line bg-main-light p-5 pt-7">
            <span className="absolute -top-3 left-5 flex h-8 w-8 items-center justify-center rounded-full bg-accent text-sm font-bold text-white">{i + 1}</span>
            <h3 className="font-bold">{p.title}</h3>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-loose text-muted">{p.body}</p>
          </div>
        ))}
      </div>
    );
    if (id === 'about') return <p className="whitespace-pre-wrap text-sm leading-loose">{salon.description}</p>;
    if (id === 'menu') return menus.length === 0 ? (
      <p className="text-sm text-muted">メニューは準備中です</p>
    ) : (
      <ul className="divide-y divide-line rounded-xl border border-line">
        {menus.map(menu => (
          <li key={menu.id} className="flex items-center justify-between gap-3 p-4">
            <div>
              <p className="font-bold">{menu.name}</p>
              {menu.description && <p className="mt-1 text-xs text-muted">{menu.description}</p>}
              <p className="mt-1 text-xs text-muted">{menu.time}</p>
            </div>
            <p className="shrink-0 font-bold">{menu.price}</p>
          </li>
        ))}
      </ul>
    );
    if (id === 'access') return (
      <>
        <dl className="divide-y divide-line border-y border-line">
          {info.map(([label, value]) => (
            <div key={label} className="flex gap-4 py-3 text-sm">
              <dt className="w-24 shrink-0 text-muted">{label}</dt>
              <dd>{label === '電話番号' ? <a href={`tel:${value}`} className="underline">{value}</a> : value}</dd>
            </div>
          ))}
        </dl>
        {salon.address && (
          <a
            href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(salon.address)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 inline-block text-sm font-bold underline"
          >
            地図で開く
          </a>
        )}
      </>
    );
    return (
      <div className="grid gap-3 md:grid-cols-2">
        {staffList.map(staff => (
          <div key={staff.id} className="flex items-center gap-4 rounded-xl border border-line p-4">
            {staff.photoUrl ? (
              <img src={staff.photoUrl} alt={staff.name} className="h-16 w-16 shrink-0 rounded-full object-cover" />
            ) : (
              <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-main text-gold">✂</span>
            )}
            <div>
              <p className="font-bold">{staff.name}</p>
              {staff.title && <p className="text-xs text-muted">{staff.title}</p>}
              {staff.bio && <p className="mt-1 text-sm">{staff.bio}</p>}
            </div>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="bg-white pb-24 lg:pb-0">
      <SiteHeader name={salon.name} userName={userName} />
      <RebookCard userId={userId} menus={menus} staffList={staffList} />

      <div className="bg-main-light">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 py-6 lg:grid-cols-[3fr_2fr] lg:gap-14">
          <div className="min-w-0">
            {photos.length > 0 ? (
              <img src={photos[photoIndex] ?? photos[0]} alt={salon.name} className="aspect-[4/3] w-full rounded-2xl object-cover" />
            ) : (
              <div className="flex aspect-[4/3] w-full items-center justify-center rounded-2xl bg-main text-5xl text-gold">✂</div>
            )}
            {photos.length > 1 && (
              <div className="mt-3 grid grid-cols-4 gap-2 md:gap-3">
                {photos.map((src, i) => (
                  <button
                    key={src}
                    onClick={() => setPhotoIndex(i)}
                    aria-label={`写真${i + 1}を表示`}
                    className={`cursor-pointer overflow-hidden rounded-lg border-2 ${photoIndex === i ? 'border-accent' : 'border-transparent'}`}
                  >
                    <img src={src} alt="" className="aspect-square w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div>
            <div className="flex flex-wrap gap-2 text-xs">
              {access && <span className="rounded-full border border-line bg-white px-3 py-1">{access}</span>}
              {salon.mensOnly && <span className="rounded-full bg-accent px-3 py-1 text-gold-light">メンズ専門</span>}
            </div>
            <h1 className="mt-4 text-2xl font-bold md:text-4xl">{salon.name}</h1>
            {salon.catchCopy && (
              <p className="mt-4 text-sm leading-loose md:text-base">
                <span className="box-decoration-clone bg-[linear-gradient(transparent_65%,var(--color-gold-light)_65%)]">{salon.catchCopy}</span>
              </p>
            )}
            <div className="mt-5 grid grid-cols-3 gap-2 md:gap-3">
              <Stat
                label="RATING"
                value={salon.rating > 0 ? salon.rating.toFixed(2) : '—'}
                unit={salon.rating > 0 ? '/5' : undefined}
                note={salon.reviewCount > 0 ? `口コミ ${salon.reviewCount}件` : '口コミ準備中'}
              />
              <Stat label="FROM" value={fromPrice ?? '—'} note={fromPrice ? 'メニュー最安' : '料金準備中'} />
              <Stat
                label="ACCESS"
                value={access ? String(salon.walkMinutes) : '—'}
                unit={access ? '分' : undefined}
                note={access ? `${salon.station}徒歩` : salon.area || '—'}
              />
            </div>
            <Link href={reserveHref} className="mt-6 block rounded-full bg-accent py-4 text-center font-bold text-gold-light lg:max-w-xs">
              予約する
            </Link>
          </div>
        </div>
      </div>

      <div className="mx-auto grid max-w-6xl gap-12 px-4 py-10 lg:grid-cols-[1fr_20rem] lg:py-14">
        <main className="min-w-0 space-y-14">
          {sections.map(s => (
            <section key={s.id} id={s.id} className="scroll-mt-4">
              <Heading no={s.no} label={s.label} title={s.title} />
              {body(s.id)}
            </section>
          ))}
        </main>

        <aside className="hidden lg:block">
          <div className="sticky top-4 space-y-6">
            <div className="rounded-xl border border-gold bg-main-light p-6">
              <p className="border-b border-line pb-4 font-bold">ご予約<span className="ml-3 text-xs font-normal tracking-[0.2em] text-gold">RESERVE</span></p>
              <div className="mt-4 rounded-lg border border-line bg-white p-4 text-sm leading-loose">
                <p>{fromPrice ? `メニュー ${fromPrice}〜` : salon.name}</p>
                {access && <p>{access}</p>}
              </div>
              <Link href={reserveHref} className="mt-4 block rounded-full bg-accent py-4 text-center text-sm font-bold text-gold-light">
                予約する
              </Link>
            </div>
            <div className="rounded-xl border border-line p-6">
              <p className="border-b border-line pb-4 font-bold">目次<span className="ml-3 text-xs font-normal tracking-[0.2em] text-gold">CONTENTS</span></p>
              {sections.map(s => (
                <a key={s.id} href={`#${s.id}`} className="block border-b border-dashed border-line py-3 text-sm">
                  {s.no}・{s.nav}
                </a>
              ))}
            </div>
          </div>
        </aside>
      </div>

      <footer className="border-t border-line bg-main-light px-4 py-10">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 sm:flex-row">
          <Link href="/mypage" className="flex-1 rounded-full border border-accent bg-white py-3 text-center text-sm font-bold">予約確認・キャンセル</Link>
          <Link href="/coupon" className="flex-1 rounded-full border border-gold bg-white py-3 text-center text-sm font-bold">クーポンを見る</Link>
        </div>
        <p className="mx-auto mt-6 max-w-6xl text-[11px] text-muted">© {new Date().getFullYear()} {salon.name}</p>
      </footer>

      <div className="fixed inset-x-0 bottom-0 border-t border-line bg-white p-3 lg:hidden">
        <Link href={reserveHref} className="block rounded-full bg-accent py-3.5 text-center font-bold text-gold-light">
          予約する
        </Link>
      </div>
    </div>
  );
}
