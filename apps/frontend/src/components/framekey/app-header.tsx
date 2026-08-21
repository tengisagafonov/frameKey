
import { Link } from "react-router";
import { useNavigate } from "react-router";
import { Menu, Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Input } from "@/components/ui/input";
import { Logo } from "./logo";
import { SidebarNav } from "./app-sidebar";
import { signOut, useAuth } from "@/lib/auth";
import { useFrameKey } from "@/lib/store";

/** "Rosa Whitfield" → RW, "ta@bots-n-bones.com" → TA. */
function initialsOf(name: string | undefined, email: string | undefined): string {
  const source = name?.trim() || email?.split("@")[0] || "";
  const words = source.split(/[\s._-]+/).filter(Boolean);
  if (words.length === 0) return "•";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

export function AppHeader({
  search,
  onSearchChange,
}: {
  search?: string;
  onSearchChange?: (value: string) => void;
}) {
  const navigate = useNavigate();
  const resetDemo = useFrameKey((s) => s.resetDemo);
  const { session } = useAuth();
  const user = session?.user;
  const displayName =
    (user?.user_metadata?.full_name as string | undefined) ??
    (user?.user_metadata?.name as string | undefined);
  const initials = initialsOf(displayName, user?.email);

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-hairline bg-canvas/90 px-4 backdrop-blur">
      <Sheet>
        <SheetTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden"
            aria-label="Open navigation"
          >
            <Menu className="size-5" />
          </Button>
        </SheetTrigger>
        <SheetContent side="left" className="w-64 p-0">
          <SheetHeader className="h-14 justify-center border-b border-hairline px-4">
            <SheetTitle className="text-left">
              <Logo />
            </SheetTitle>
          </SheetHeader>
          <div className="p-3">
            <SidebarNav />
          </div>
        </SheetContent>
      </Sheet>

      <Link to="/projects" className="lg:hidden">
        <Logo showMark={false} />
      </Link>

      {onSearchChange ? (
        <div className="relative ml-auto hidden w-full max-w-xs sm:block lg:ml-0">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-muted"
            aria-hidden
          />
          <Input
            value={search ?? ""}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search properties"
            className="h-9 bg-surface pl-9"
            aria-label="Search properties"
          />
        </div>
      ) : (
        <div className="flex-1" />
      )}

      <div className="ml-auto flex items-center gap-2">
        <Button onClick={() => navigate("/projects/new")} className="h-9">
          <Plus className="size-4" aria-hidden />
          <span className="hidden sm:inline">New property</span>
        </Button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              className="flex size-9 items-center justify-center rounded-full border border-hairline bg-surface text-[12px] font-medium focus-visible:ring-2 focus-visible:ring-ink focus-visible:outline-none"
              aria-label="Account menu"
            >
              {initials}
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel className="font-normal">
              {displayName && (
                <span className="block text-[13px] font-medium">
                  {displayName}
                </span>
              )}
              <span className="block truncate text-[12px] text-ink-muted">
                {user?.email}
              </span>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => navigate("/brand-kit")}>
              Brand Kit
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => navigate("/settings")}>
              Settings
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => {
                resetDemo();
                navigate("/projects");
              }}
            >
              Reset prototype data
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => {
                // Leave for the public homepage first, then clear the
                // session — no auth guard ever sees an in-between state.
                navigate("/");
                void signOut();
              }}
            >
              Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
