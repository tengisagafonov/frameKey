"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Download,
  Home,
  LayoutTemplate,
  Palette,
  Settings,
  type LucideIcon,
} from "lucide-react";
import { Logo } from "./logo";
import { cn } from "@/lib/utils";

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

const NAV: NavItem[] = [
  { href: "/projects", label: "Projects", icon: Home },
  { href: "/templates", label: "Templates", icon: LayoutTemplate },
  { href: "/brand-kit", label: "Brand Kit", icon: Palette },
  { href: "/exports", label: "Exports", icon: Download },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();

  return (
    <nav className="flex flex-col gap-0.5">
      {NAV.map((item) => {
        const active =
          pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[14px] transition-colors",
              active
                ? "bg-sunken font-medium text-ink"
                : "text-ink-muted hover:bg-sunken/60 hover:text-ink",
            )}
          >
            <item.icon className="size-4 shrink-0" aria-hidden />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function AppSidebar() {
  return (
    <aside className="hidden w-56 shrink-0 flex-col border-r border-hairline bg-surface lg:flex">
      <div className="flex h-14 items-center border-b border-hairline px-4">
        <Link href="/projects" className="focus-visible:outline-none">
          <Logo />
        </Link>
      </div>

      <div className="flex-1 overflow-y-auto p-3">
        <SidebarNav />
      </div>

      <div className="border-t border-hairline p-3">
        <p className="text-[11px] leading-relaxed text-ink-muted">
          Prototype — generation is simulated and no data leaves this browser.
        </p>
      </div>
    </aside>
  );
}
