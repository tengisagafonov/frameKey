"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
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
import { useFrameKey } from "@/lib/store";

export function AppHeader({
  search,
  onSearchChange,
}: {
  search?: string;
  onSearchChange?: (value: string) => void;
}) {
  const router = useRouter();
  const brandKit = useFrameKey((s) => s.brandKit);
  const resetDemo = useFrameKey((s) => s.resetDemo);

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

      <Link href="/projects" className="lg:hidden">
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
        <Button onClick={() => router.push("/projects/new")} className="h-9">
          <Plus className="size-4" aria-hidden />
          <span className="hidden sm:inline">New property</span>
        </Button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              className="flex size-9 items-center justify-center rounded-full border border-hairline bg-surface text-[12px] font-medium focus-visible:ring-2 focus-visible:ring-ink focus-visible:outline-none"
              aria-label="Account menu"
            >
              {brandKit.agentInitials}
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel className="font-normal">
              <span className="block text-[13px] font-medium">
                {brandKit.agentName}
              </span>
              <span className="block text-[12px] text-ink-muted">
                {brandKit.companyName}
              </span>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => router.push("/brand-kit")}>
              Brand Kit
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => router.push("/settings")}>
              Settings
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => {
                resetDemo();
                router.push("/projects");
              }}
            >
              Reset prototype data
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => router.push("/login")}>
              Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
