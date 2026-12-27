'use client';
import { useEffect, useState, useRef } from 'react';
import Link from 'next/link';
import { db } from '@/lib/firebase';
import { collection, getDocs, query, where } from 'firebase/firestore';
import liff from '@line/liff';

type Salon = {
  id: string;
  name: string;
  catchCopy: string;
  address: string;
  area: string;
  genres: string[];
  imageUrl: string;
  rating: number;
  reviewCount: number;
  openHours: string;
  closedDays: string;
  isActive: boolean;
  order: number;
};

const AREA_GROUPS = [
  { name: '北海道・東北', prefs: ['北海道', '青森県', '岩手県', '宮城県', '秋田県', '山形県', '福島県'] },
  { name: '関東', prefs: ['茨城県', '栃木県', '群馬県', '埼玉県', '千葉県', '東京都', '神奈川県'] },
  { name: '信越・北陸', prefs: ['新潟県', '富山県', '石川県', '福井県', '山梨県', '長野県'] },
  { name: '東海', prefs: ['岐阜県', '静岡県', '愛知県', '三重県'] },
  { name: '関西', prefs: ['滋賀県', '京都府', '大阪府', '兵庫県', '奈良県', '和歌山県'] },
  { name: '中国・四国', prefs: ['鳥取県', '島根県', '岡山県', '広島県', '山口県', '徳島県', '香川県', '愛媛県', '高知県'] },
  { name: '九州・沖縄', prefs: ['福岡県', '佐賀県', '長崎県', '熊本県', '大分県', '宮崎県', '鹿児島県', '沖縄県'] },
];

// 管理画面の AREA_OPTIONS はすべて都内なので、住所に都道府県がない場合の判定に使う
const TOKYO_AREAS = ['渋谷', '新宿', '銀座', '表参道', '池袋', '原宿', '恵比寿', '六本木', '上野'];

const prefOf = (s: Salon) =>
  AREA_GROUPS.flatMap(g => g.prefs).find(p => (s.address || '').includes(p)) ??
  (TOKYO_AREAS.includes(s.area) ? '東京都' : null);

type Condition = { icon: string; label: string; match: (s: Salon) => boolean };

const hasGenre = (genre: string) => (s: Salon) => (s.genres || []).includes(genre);

const CONDITIONS: Condition[] = [
  { icon: '★', label: '評価4.5以上', match: s => s.rating >= 4.5 },
  { icon: '声', label: '口コミ10件以上', match: s => s.reviewCount >= 10 },
  { icon: '切', label: 'カットも一緒に', match: hasGenre('カット') },
  { icon: '色', label: 'カラーも一緒に', match: hasGenre('カラー') },
  { icon: '潤', label: 'トリートメント', match: hasGenre('トリートメント') },
  { icon: '癒', label: 'ヘッドスパ', match: hasGenre('ヘッドスパ') },
];

const PRICE_ITEMS = [
  { keyword: '縮毛矯正', title: '縮毛矯正', note: 'くせを伸ばしてまとまりやすくする基本メニュー' },
  { keyword: 'カット', title: 'カットを含むメニュー', note: 'カット単品やカット込みのセット' },
  { keyword: 'トリートメント', title: 'トリートメントを含むメニュー', note: '施術後の手触りを整えるケア' },
];

const ARTICLE_TOPICS = ['髪の悩み', '初心者ガイド', 'セルフケア'];

const FAQ = [
  { q: '男性でも利用しやすいですか？', a: '男性の利用も一般的です。個室の有無や担当者の指名は店舗ごとに異なるため、詳細ページや予約時にご確認ください。' },
  { q: 'どのくらいの頻度でかけ直しますか？', a: '髪の伸び方やくせの強さによりますが、3〜6ヶ月ごとが一つの目安です。' },
  { q: '施術にはどのくらい時間がかかりますか？', a: '一般的には2〜3時間ほどです。髪の長さやメニューで変わります。' },
  { q: '予約の確認やキャンセルはできますか？', a: 'ページ下部の「予約確認・キャンセル」から行えます。' },
];

function Section({ id, label, title, lead, surface, children }: {
  id?: string;
  label: string;
  title: string;
  lead?: string;
  surface?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className={`scroll-mt-16 py-8 md:py-16 ${surface ? 'bg-main-light' : 'bg-white'}`}>
      <div className="mx-auto max-w-5xl px-4">
        <p className="text-[11px] font-bold tracking-[0.2em] text-gold">{label}</p>
        <h2 className="mt-1 font-serif-jp text-xl font-extrabold md:text-2xl">{title}</h2>
        {lead && <p className="mt-2 text-xs leading-relaxed text-muted md:text-sm">{lead}</p>}
        <div className="mt-5">{children}</div>
      </div>
    </section>
  );
}

function Photo({ salon, className }: { salon: Salon; className: string }) {
  return salon.imageUrl ? (
    <img src={salon.imageUrl} alt={salon.name} className={`${className} object-cover`} />
  ) : (
    <div className={`${className} flex items-center justify-center bg-main text-2xl text-gold`}>✂</div>
  );
}

const Rating = ({ salon }: { salon: Salon }) =>
  salon.rating > 0 ? (
    <span className="text-xs font-bold text-gold">
      ★ {salon.rating.toFixed(1)}
      {salon.reviewCount > 0 && <span className="font-normal text-muted">（{salon.reviewCount}）</span>}
    </span>
  ) : null;

const Empty = ({ children }: { children: React.ReactNode }) => (
  <p className="rounded-lg border border-dashed border-line bg-white px-4 py-8 text-center text-sm text-muted">{children}</p>
);

export default function SalonListPage() {
  const listRef = useRef<HTMLDivElement>(null);
  const [userName, setUserName] = useState('');
  const [salons, setSalons] = useState<Salon[]>([]);
  const [loading, setLoading] = useState(true);
  const [pref, setPref] = useState('');
  const [condition, setCondition] = useState<Condition | null>(null);
  const [searchText, setSearchText] = useState('');
  const [showAllRanking, setShowAllRanking] = useState(false);
  const [prices, setPrices] = useState<Record<string, { min: number; max: number }>>({});

  useEffect(() => {
    const init = async () => {
      try {
        const isLocalhost = typeof window !== 'undefined' && window.location.hostname === 'localhost';
        if (!isLocalhost) {
          await liff.init({ liffId: '2010454791-miMuAYxd' });
          if (!liff.isLoggedIn()) { liff.login(); return; }
          const profile = await liff.getProfile();
          setUserName(profile.displayName);
        } else {
          setUserName('テストユーザー');
        }
      } catch { setUserName('ゲスト'); }
    };
    init();
  }, []);

  useEffect(() => {
    const fetchSalons = async () => {
      try {
        const q = query(collection(db, 'salons'), where('isActive', '==', true));
        const snap = await getDocs(q);
        const data = snap.docs
          .map(d => ({ id: d.id, ...d.data() }) as Salon)
          .filter(s => (s.genres || []).includes('縮毛矯正'))
          .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
        setSalons(data);
      } catch (e) {
        console.error('店舗取得エラー:', e);
      } finally {
        setLoading(false);
      }
    };
    fetchSalons();
  }, []);

  // 掲載サロンのメニューから料金の幅を集計する
  useEffect(() => {
    if (salons.length === 0) return;
    const fetchPrices = async () => {
      try {
        const snaps = await Promise.all(salons.map(s =>
          getDocs(query(collection(db, 'salons', s.id, 'menus'), where('isActive', '==', true)))
        ));
        const menus = snaps.flatMap(snap => snap.docs.map(d => d.data()));
        const result: Record<string, { min: number; max: number }> = {};
        PRICE_ITEMS.forEach(({ keyword }) => {
          const values = menus
            .filter(m => String(m.name ?? '').includes(keyword))
            .map(m => Number(String(m.price ?? '').replace(/,/g, '').match(/\d+/)?.[0] ?? 0))
            .filter(v => v > 0);
          if (values.length) result[keyword] = { min: Math.min(...values), max: Math.max(...values) };
        });
        setPrices(result);
      } catch (e) {
        console.error('料金取得エラー:', e);
      }
    };
    fetchPrices();
  }, [salons]);

  const scrollToList = () =>
    setTimeout(() => listRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);

  const selectPref = (value: string) => { setPref(value); scrollToList(); };

  const reset = () => { setPref(''); setCondition(null); setSearchText(''); };

  const filtered = salons.filter(s =>
    (!pref || prefOf(s) === pref) &&
    (!condition || condition.match(s)) &&
    (!searchText || [s.name, s.area, s.address].some(v => (v || '').includes(searchText)))
  );

  const countByPref = (p: string) => salons.filter(s => prefOf(s) === p).length;

  const popularAreas = Object.entries(
    salons.reduce<Record<string, number>>((acc, s) => {
      if (s.area && s.area !== 'その他') acc[s.area] = (acc[s.area] ?? 0) + 1;
      return acc;
    }, {})
  ).sort((a, b) => b[1] - a[1]).slice(0, 6);

  const ranking = salons
    .filter(s => s.rating > 0)
    .sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount)
    .slice(0, 10);

  const cutSalons = salons.filter(hasGenre('カット'));

  return (
    <div className="bg-white">
      {/* ヘッダー */}
      <header className="sticky top-0 z-20 border-b border-line bg-white shadow-sm">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
          <a href="#top" className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded bg-accent font-serif-jp font-extrabold text-gold-light">髪</span>
            <span className="leading-tight">
              <span className="block font-serif-jp text-sm font-extrabold">メンズ縮毛矯正ナビ</span>
              <span className="block text-[9px] tracking-[0.2em] text-muted">MENS STRAIGHT NAVI</span>
            </span>
          </a>
          <nav className="hidden gap-6 text-sm font-bold md:flex">
            <a href="#area">エリアから探す</a>
            <a href="#ranking">ランキング</a>
            <a href="#articles">コラム</a>
          </nav>
          <span className="max-w-28 truncate text-xs text-muted">{userName && `${userName}さん`}</span>
        </div>
      </header>

      {/* メインビジュアル */}
      <section id="top" className="bg-gradient-to-br from-main-light via-main to-line">
        <div className="mx-auto flex min-h-80 max-w-5xl flex-col justify-center px-4 pb-16 pt-10 md:min-h-[440px]">
          <h1 className="font-serif-jp text-3xl font-extrabold leading-snug md:text-5xl">
            髪が整えば、<br />毎朝が軽くなる。
          </h1>
          <p className="mt-4 text-sm leading-relaxed md:text-base">
            メンズ縮毛矯正のサロンを、<br />エリアや条件から探して予約できます。
          </p>
        </div>
      </section>

      {/* 検索パネル */}
      <div className="relative z-10 mx-auto -mt-10 max-w-3xl px-4">
        <div className="rounded-xl border border-line bg-white p-5 shadow-lg">
          <p className="text-[11px] font-bold tracking-[0.2em] text-gold">NATIONWIDE</p>
          <h2 className="font-serif-jp text-lg font-extrabold">都道府県・エリアから探す</h2>
          <form
            className="mt-3 flex flex-col gap-2 md:flex-row"
            onSubmit={e => { e.preventDefault(); scrollToList(); }}
          >
            <select
              aria-label="都道府県"
              value={pref}
              onChange={e => setPref(e.target.value)}
              className="rounded-lg border border-line bg-white px-3 py-2.5 text-sm"
            >
              <option value="">エリアを選択</option>
              {AREA_GROUPS.map(g => (
                <optgroup key={g.name} label={g.name}>
                  {g.prefs.map(p => <option key={p} value={p}>{p}</option>)}
                </optgroup>
              ))}
            </select>
            <input
              aria-label="キーワード"
              placeholder="キーワード検索（サロン名・駅・地名）"
              value={searchText}
              onChange={e => setSearchText(e.target.value)}
              className="flex-1 rounded-lg border border-line px-3 py-2.5 text-sm outline-none focus:border-accent"
            />
            <button type="submit" className="cursor-pointer rounded-lg bg-accent px-6 py-2.5 text-sm font-bold text-white">検索</button>
          </form>
          {popularAreas.length > 0 && (
            <div className="mt-4">
              <p className="text-xs font-bold text-muted">人気のエリア</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {popularAreas.map(([area, count]) => (
                  <button
                    key={area}
                    onClick={() => { setSearchText(area); scrollToList(); }}
                    className="cursor-pointer rounded-full border border-line px-3 py-1 text-xs font-bold"
                  >
                    {area} <span className="text-gold">{count}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <Section label="BY PURPOSE" title="こだわりの条件で探す" lead="優先したいことを選ぶと、合うサロンに絞り込めます。">
        <div className="grid grid-cols-3 gap-2 md:grid-cols-6">
          {CONDITIONS.map(c => (
            <button
              key={c.label}
              aria-pressed={condition?.label === c.label}
              onClick={() => { setCondition(condition?.label === c.label ? null : c); scrollToList(); }}
              className={`cursor-pointer rounded-lg border px-1 py-4 text-center ${
                condition?.label === c.label ? 'border-accent bg-accent text-white' : 'border-line bg-white'
              }`}
            >
              <span className="block font-serif-jp text-xl font-extrabold text-gold">{c.icon}</span>
              <span className="mt-1 block text-[11px] font-bold">{c.label}</span>
            </button>
          ))}
        </div>
      </Section>

      {/* 検索結果・サロン一覧 */}
      <div ref={listRef} className="mx-auto max-w-5xl scroll-mt-16 px-4 pb-8">
        <div className="flex items-center justify-between">
          <h2 className="font-serif-jp text-lg font-extrabold">
            サロン一覧 <span className="text-sm text-muted">{loading ? '' : `${filtered.length}件`}</span>
          </h2>
          {(pref || condition || searchText) && (
            <button onClick={reset} className="cursor-pointer text-xs underline">条件をリセット</button>
          )}
        </div>
        <div className="mt-4">
          {loading ? (
            <Empty>読み込み中...</Empty>
          ) : filtered.length === 0 ? (
            <Empty>条件に合うサロンはまだありません</Empty>
          ) : (
            <div className="grid gap-4 md:grid-cols-3">
              {filtered.map(salon => (
                <div key={salon.id} className="overflow-hidden rounded-xl border border-line bg-white">
                  <Photo salon={salon} className="h-40 w-full" />
                  <div className="p-4">
                    <h3 className="font-bold">{salon.name}</h3>
                    {salon.catchCopy && <p className="mt-1 text-xs text-muted">{salon.catchCopy}</p>}
                    <p className="mt-2"><Rating salon={salon} /></p>
                    <div className="mt-2 space-y-0.5 text-xs text-muted">
                      {salon.address && <p>📍 {salon.address}</p>}
                      {salon.openHours && <p>🕐 {salon.openHours}</p>}
                      {salon.closedDays && <p>🗓 定休日: {salon.closedDays}</p>}
                    </div>
                    <div className="mt-4 flex gap-2 text-center text-sm font-bold">
                      <Link href={`/salon/${salon.id}`} className="flex-1 rounded-lg border border-accent py-2.5">詳細を見る</Link>
                      <Link href={`/menu?salonId=${salon.id}`} className="flex-1 rounded-lg bg-accent py-2.5 text-white">予約する</Link>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <Section id="ranking" surface label="NATIONWIDE OVERALL" title="全国総合ランキング TOP10" lead="掲載サロンの評価と口コミ件数の順に表示しています。">
        {ranking.length === 0 ? (
          <Empty>ランキングは準備中です</Empty>
        ) : (
          <>
            <ol className="space-y-2">
              {ranking.slice(0, showAllRanking ? 10 : 5).map((salon, i) => (
                <li key={salon.id}>
                  <Link href={`/salon/${salon.id}`} className="flex items-center gap-3 rounded-lg border border-line bg-white p-3">
                    <span className={`w-6 text-center font-serif-jp text-xl font-extrabold ${i < 3 ? 'text-gold' : 'text-muted'}`}>{i + 1}</span>
                    <Photo salon={salon} className="h-16 w-16 shrink-0 rounded" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-bold">{salon.name}</span>
                      <span className="block text-xs text-muted">{salon.area}</span>
                      <Rating salon={salon} />
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
            {ranking.length > 5 && (
              <button onClick={() => setShowAllRanking(v => !v)} className="mt-3 w-full cursor-pointer py-2 text-sm font-bold">
                {showAllRanking ? '閉じる ▴' : `6位〜${ranking.length}位を見る ▾`}
              </button>
            )}
          </>
        )}
      </Section>

      <Section label="CUT & STRAIGHT" title="カットも任せられるサロン" lead="縮毛矯正とカットを同じ店舗で予約できます。">
        {cutSalons.length === 0 ? (
          <Empty>掲載準備中です</Empty>
        ) : (
          <div className="flex snap-x gap-3 overflow-x-auto pb-2">
            {cutSalons.map(salon => (
              <Link key={salon.id} href={`/salon/${salon.id}`} className="w-44 shrink-0 snap-start overflow-hidden rounded-lg border border-line">
                <Photo salon={salon} className="h-28 w-full" />
                <span className="block p-3">
                  <span className="block truncate text-sm font-bold">{salon.name}</span>
                  <span className="block text-xs text-muted">{salon.area}</span>
                  <Rating salon={salon} />
                </span>
              </Link>
            ))}
          </div>
        )}
      </Section>

      <Section surface label="REAL VOICE" title="口コミから探す" lead="実際に利用した方の声を紹介します。">
        <Empty>口コミは準備中です</Empty>
      </Section>

      <Section id="area" label="BY PREFECTURE" title="エリアから探す" lead="通いやすいエリアから一店を。">
        <div className="space-y-5">
          {AREA_GROUPS.map(g => (
            <div key={g.name}>
              <h3 className="border-b border-line pb-1 text-sm font-bold">
                {g.name}
                <span className="ml-2 text-xs font-normal text-muted">
                  {g.prefs.length}県 / {g.prefs.reduce((n, p) => n + countByPref(p), 0)}件
                </span>
              </h3>
              <div className="mt-2 grid grid-cols-3 gap-1.5 md:grid-cols-7">
                {g.prefs.map(p => {
                  const count = countByPref(p);
                  return (
                    <button
                      key={p}
                      disabled={count === 0}
                      onClick={() => selectPref(p)}
                      className="flex cursor-pointer justify-between rounded border border-line px-2 py-1.5 text-xs font-bold disabled:cursor-default disabled:text-muted"
                    >
                      {p}<span className="text-gold">{count || '—'}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </Section>

      <Section surface label="PRICE GUIDE" title="料金の目安" lead="掲載サロンのメニュー料金から集計しています。">
        <div className="grid gap-3 md:grid-cols-3">
          {PRICE_ITEMS.map(item => {
            const price = prices[item.keyword];
            return (
              <div key={item.keyword} className="rounded-lg border border-line bg-white p-4">
                <h3 className="text-sm font-bold">{item.title}</h3>
                <p className="mt-1 text-xs text-muted">{item.note}</p>
                <p className="mt-3 font-serif-jp text-lg font-extrabold">
                  {!price ? '準備中'
                    : price.min === price.max ? `¥${price.min.toLocaleString()}`
                    : `¥${price.min.toLocaleString()} 〜 ${price.max.toLocaleString()}`}
                </p>
              </div>
            );
          })}
        </div>
      </Section>

      <Section id="articles" label="READ MORE" title="読みもの" lead="サロン選びやセルフケアに役立つ記事を掲載予定です。">
        <div className="grid gap-3 md:grid-cols-3">
          {ARTICLE_TOPICS.map(topic => (
            <div key={topic} className="rounded-lg border border-line p-4">
              <span className="rounded bg-main px-2 py-0.5 text-[10px] font-bold">{topic}</span>
              <p className="mt-3 text-sm text-muted">記事は準備中です</p>
            </div>
          ))}
        </div>
      </Section>

      <Section surface label="FAQ" title="よくある質問">
        <div className="space-y-2">
          {FAQ.map(item => (
            <details key={item.q} className="rounded-lg border border-line bg-white p-4">
              <summary className="cursor-pointer text-sm font-bold"><span className="mr-2 text-gold">Q.</span>{item.q}</summary>
              <p className="mt-3 text-sm leading-relaxed text-muted">{item.a}</p>
            </details>
          ))}
        </div>
      </Section>

      <section className="bg-accent py-10 text-center text-white">
        <p className="text-[11px] font-bold tracking-[0.2em] text-gold-light">FOR SALON OWNERS</p>
        <h2 className="mt-2 font-serif-jp text-lg font-extrabold">サロン掲載をご希望の方へ</h2>
        <p className="mt-2 px-4 text-xs text-white/70">掲載の受付方法は準備中です。</p>
      </section>

      <footer className="border-t border-line bg-main-light px-4 py-10">
        <div className="mx-auto max-w-5xl">
          <p className="font-serif-jp font-extrabold">メンズ縮毛矯正ナビ</p>
          <p className="mt-2 text-xs text-muted">メンズ縮毛矯正のサロンを探して予約できるサイトです。</p>
          <nav className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-xs font-bold">
            <a href="#ranking">総合ランキング</a>
            <a href="#area">エリアから探す</a>
            <Link href="/mypage">予約確認・キャンセル</Link>
            <Link href="/coupon">クーポンを見る</Link>
          </nav>
          <p className="mt-6 text-[11px] text-muted">© {new Date().getFullYear()} メンズ縮毛矯正ナビ</p>
        </div>
      </footer>
    </div>
  );
}
