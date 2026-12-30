"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, CircleUser, House, LayoutList, Link2, NotebookPen, PenLine } from "lucide-react";

const ITEMS = [
  { href: "/", label: "홈", icon: House },
  { href: "/calendar", label: "달력", icon: CalendarDays },
  { href: "/studio", label: "글쓰기", icon: PenLine },
  { href: "/campaigns", label: "협찬", icon: LayoutList },
  { href: "/platforms", label: "사이트", icon: Link2 },
];

export const Logo = () => (
  <span className="flex items-center gap-2 text-[17px] font-bold tracking-tight text-ink">
    <span className="grid size-7 place-items-center bg-main text-white"><NotebookPen size={16} /></span>
    협찬노트
  </span>
);

export function Nav({ email }: { email: string }) {
  const path = usePathname();
  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));
  return (
    <>
      <aside className="fixed inset-y-0 left-0 hidden w-52 flex-col border-r border-line bg-surface md:flex">
        <Link href="/" className="flex h-16 items-center px-5 focus-visible:-outline-offset-4"><Logo /></Link>
        <nav className="mt-2" aria-label="주 메뉴">
          {ITEMS.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              aria-current={active(href) ? "page" : undefined}
              className={`flex h-11 items-center gap-3 px-5 text-[15px] focus-visible:-outline-offset-2 ${active(href) ? "bg-main-soft font-bold text-main-deep" : "font-medium text-sub hover:bg-paper"}`}
            >
              <Icon size={19} className={active(href) ? "" : "text-hint"} /> {label}
            </Link>
          ))}
        </nav>
        <Link href="/account" className="mt-auto flex h-14 items-center gap-2.5 border-t border-line px-5 text-[13px] text-sub hover:bg-paper focus-visible:-outline-offset-2">
          <CircleUser size={18} className="shrink-0 text-hint" /> <span className="truncate">{email}</span>
        </Link>
      </aside>

      <header className="flex h-14 items-center justify-between border-b border-line bg-surface pr-2 pl-4 md:hidden">
        <Link href="/"><Logo /></Link>
        <Link href="/account" className="btn btn-bare btn-icon" aria-label="내 계정"><CircleUser size={22} /></Link>
      </header>
      <nav aria-label="주 메뉴" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden">
        {ITEMS.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            aria-current={active(href) ? "page" : undefined}
            className={`flex h-[63px] flex-col items-center justify-center gap-1 text-[11px] focus-visible:-outline-offset-4 ${active(href) ? "font-bold text-main-deep" : "font-medium text-hint"}`}
          >
            <Icon size={22} strokeWidth={active(href) ? 2.3 : 1.9} />
            {label}
          </Link>
        ))}
      </nav>
    </>
  );
}
