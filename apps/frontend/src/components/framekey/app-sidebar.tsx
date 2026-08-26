
import { useEffect } from "react";
import { Link } from "react-router";
import { useLocation, useNavigate } from "react-router";
import {
  CreditCard,
  Download,
  GitBranch,
  Home,
  LayoutTemplate,
  LogOut,
  Palette,
  Settings,
  type LucideIcon,
} from "lucide-react";
import { signOut, useAuth } from "@/lib/auth";
import { fetchBilling } from "@/lib/billing";
import { useFrameKey } from "@/lib/store";
import { Logo } from "./logo";
import { cn } from "@/lib/utils";

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

const NAV: NavItem[] = [
  { href: "/projects", label: "Projects", icon: Home },
  { href: "/flow", label: "Nodes", icon: GitBranch },
  { href: "/templates", label: "Templates", icon: LayoutTemplate },
  { href: "/brand-kit", label: "Brand Kit", icon: Palette },
  { href: "/exports", label: "Exports", icon: Download },
  { href: "/billing", label: "Billing", icon: CreditCard },
  { href: "/settings", label: "Settings", icon: Settings },
];

function CreditsBadge() {
  const location = useLocation();
  const credits = useFrameKey((s) => s.credits);
  const setCredits = useFrameKey((s) => s.setCredits);
  useEffect(() => {
    let live = true;
    fetchBilling()
      .then((b) => live && setCredits(b.credits))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [location.pathname, setCredits]);
  if (credits === null) return null;
  return (
    <span className="ml-auto rounded-full bg-sunken px-2 py-0.5 text-[11px] text-ink-muted">
      {credits}
    </span>
  );
}

export function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  const { pathname } = useLocation();

  return (
    <nav className="flex flex-col gap-0.5">
      {NAV.map((item) => {
        const active =
          pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            to={item.href}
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
            {item.href === "/billing" && <CreditsBadge />}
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
        <Link to="/projects" className="focus-visible:outline-none">
          <Logo />
        </Link>
      </div>

      <div className="flex-1 overflow-y-auto p-3">
        <SidebarNav />
      </div>

      <SidebarUser />
    </aside>
  );
}

export function SidebarUser() {
  const navigate = useNavigate();
  const { session } = useAuth();
  const email = session?.user.email;

  return (
    <div className="flex items-center justify-between gap-2 border-t border-hairline p-3">
      <p className="min-w-0 truncate text-[12px] text-ink-muted" title={email}>
        {email}
      </p>
      <button
        type="button"
        onClick={() => {
          navigate("/");
          void signOut();
        }}
        className="flex shrink-0 items-center gap-1.5 rounded-md px-2 py-1.5 text-[12px] text-ink-muted transition-colors hover:bg-sunken/60 hover:text-ink"
        aria-label="Sign out"
      >
        <LogOut className="size-3.5" aria-hidden />
        Sign out
      </button>
    </div>
  );
}
