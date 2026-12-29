import Link from 'next/link';

const NAV = [
  { href: '/#menu', label: 'メニュー', path: 'M5 4h14v16H5Zm3 5h8M8 13h8' },
  { href: '/#access', label: 'アクセス', path: 'M12 21s-7-6.2-7-11a7 7 0 1 1 14 0c0 4.8-7 11-7 11Zm0-8.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z' },
  { href: '/mypage', label: '予約確認', path: 'M4 6h16v14H4Zm0 4h16M8 3v5m8-5v5m-7 7 2 2 4-4' },
];

export default function SiteHeader({ name, userName }: { name: string; userName?: string }) {
  return (
    <header className="border-b border-line bg-white">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4 md:h-20">
        <Link href="/" className="min-w-0 truncate font-serif-jp text-base font-extrabold md:text-xl">{name}</Link>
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
