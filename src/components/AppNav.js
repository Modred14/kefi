"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChartNoAxesColumn, CircleCheck, House, ListTodo, Settings } from "lucide-react";

const ITEMS = [
  { href: "/", label: "Home", icon: House },
  { href: "/routine", label: "Routine", icon: ListTodo },
  { href: "/habits", label: "Habits", icon: CircleCheck },
  { href: "/insights", label: "Insights", icon: ChartNoAxesColumn },
  { href: "/settings", label: "Settings", icon: Settings },
];

/** Bottom bar on phones, side bar on wider screens. */
export default function AppNav() {
  const path = usePathname();
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:sticky md:top-0 md:h-dvh md:w-52 md:shrink-0 md:border-r md:border-t-0"
    >
      <ul className="flex md:flex-col md:gap-1 md:p-3">
        {ITEMS.map(({ href, label, icon: Icon }) => {
          const active = href === "/" ? path === "/" : path.startsWith(href);
          return (
            <li key={href} className="flex-1 md:flex-none">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-16 flex-col items-center justify-center gap-1 text-xs md:min-h-11 md:flex-row md:justify-start md:gap-3 md:rounded-xl md:px-3 md:text-sm ${
                  active ? "text-accent-text md:bg-raised" : "text-muted"
                }`}
              >
                <Icon size={22} aria-hidden="true" />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
