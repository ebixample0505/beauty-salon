import Link from 'next/link';

const NAV = [
  { href: '/#area', label: 'エリアから探す', path: 'M12 21s-7-6.2-7-11a7 7 0 1 1 14 0c0 4.8-7 11-7 11Zm0-8.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z' },
  { href: '/#ranking', label: 'ランキング', path: 'M4 20v-7h4v7Zm6 0V4h4v16Zm6 0V9h4v11Z' },
  { href: '/#articles', label: 'コラム', path: 'M12 6C10 4.5 7 4 4 5v14c3-1 6-.5 8 1 2-1.5 5-2 8-1V5c-3-1-6-.5-8 1Zm0 0v14' },
];

export default function SiteHeader({ userName }: { userName?: string }) {
  return (
    <header className="border-b border-line bg-white">
      <p className="bg-accent px-4 py-1.5 text-center text-[11px] font-bold text-gold-light">
        メンズ縮毛矯正サロンの検索・予約サイト
      </p>
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4 md:h-20">
        <Link href="/" className="flex min-w-0 items-center gap-2">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded bg-accent font-serif-jp text-lg font-extrabold text-gold-light">髪</span>
          <span className="min-w-0 leading-tight">
            <span className="block truncate font-serif-jp text-sm font-extrabold md:text-lg">メンズ縮毛矯正ナビ</span>
            <span className="block truncate text-[9px] font-bold tracking-[0.2em] text-muted">MENS STRAIGHT NAVI</span>
          </span>
        </Link>
        <div className="flex shrink-0 items-center gap-3 md:gap-10">
          {userName && <span className="hidden max-w-32 truncate text-xs text-muted md:block">{userName}さん</span>}
          {NAV.map(item => (
            <Link key={item.href} href={item.href} className="flex flex-col items-center gap-1 text-muted">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                <path d={item.path} />
              </svg>
              <span className="text-[9px] font-bold md:text-xs">{item.label}</span>
            </Link>
          ))}
        </div>
      </div>
    </header>
  );
}
