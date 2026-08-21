"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ClipboardList,
  Factory,
  LayoutDashboard,
  LogOut,
  Menu,
  Timer,
  Users,
  X,
} from "lucide-react";

import { BrandLockup } from "@/components/brand-logo";
import type { NavIcon, NavItem } from "@/lib/nav";
import { cn, initialsOf } from "@/lib/utils";
import { ROLE_LABEL, type Profile } from "@/lib/types";

/**
 * Icon name -> component, resolved on the client side of the boundary.
 * Typing it as Record<NavIcon, ...> makes TypeScript fail the build if a new
 * icon name is added to lib/nav without an implementation here.
 */
const NAV_ICONS: Record<
  NavIcon,
  React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>
> = {
  dashboard: LayoutDashboard,
  orders: ClipboardList,
  lines: Factory,
  shifts: Timer,
  users: Users,
};

export type { NavItem };

function isActive(pathname: string, item: NavItem) {
  if (item.exact) return pathname === item.href;
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

function NavList({
  items,
  pathname,
  onNavigate,
}: {
  items: NavItem[];
  pathname: string;
  onNavigate?: () => void;
}) {
  return (
    <nav aria-label="Main" className="flex-1 space-y-0.5 px-3 py-3">
      {items.map((item) => {
        const active = isActive(pathname, item);
        const Icon = NAV_ICONS[item.icon];
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex min-h-11 items-center gap-3 rounded-md px-3 text-sm font-medium transition-colors duration-200",
              active
                ? "bg-brand-600 text-white"
                : "text-brand-100 hover:bg-brand-700 hover:text-white",
            )}
          >
            <Icon
              className={cn("size-4.5 shrink-0", active ? "text-mint-200" : "text-brand-300")}
              aria-hidden
            />
            <span className="truncate">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

function UserFooter({ profile }: { profile: Profile }) {
  return (
    <div className="border-t border-brand-700 p-3">
      <div className="flex items-center gap-2.5 px-1 py-1.5">
        <span
          aria-hidden
          className="flex size-8 shrink-0 items-center justify-center rounded-full bg-sage-300 font-display text-xs font-semibold text-brand-800"
        >
          {initialsOf(profile.full_name || profile.username)}
        </span>
        <span className="min-w-0 leading-tight">
          <span className="block truncate text-[13px] font-medium text-white">
            {profile.full_name || profile.username}
          </span>
          <span className="block truncate text-[11px] text-brand-200">
            {ROLE_LABEL[profile.role]}
          </span>
        </span>
      </div>

      <form action="/auth/signout" method="post">
        <button
          type="submit"
          className="mt-1 flex min-h-11 w-full items-center gap-3 rounded-md px-3 text-sm font-medium text-brand-100 transition-colors duration-200 hover:bg-brand-700 hover:text-white"
        >
          <LogOut className="size-4.5 text-brand-300" aria-hidden />
          Sign out
        </button>
      </form>
    </div>
  );
}

export function AppShell({
  profile,
  items,
  children,
}: {
  profile: Profile;
  items: NavItem[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [open, setOpen] = React.useState(false);

  // Escape closes the drawer; body scroll is locked while it is open.
  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[248px_1fr]">
      {/* ---------------------------------------------- desktop sidebar */}
      <aside className="no-print sticky top-0 hidden h-dvh flex-col bg-brand-800 lg:flex">
        <div className="border-b border-brand-700 px-4 py-4">
          <Link href={items[0]?.href ?? "/"} className="block rounded-md">
            <BrandLockup />
          </Link>
        </div>
        <NavList items={items} pathname={pathname} />
        <UserFooter profile={profile} />
      </aside>

      {/* ------------------------------------------------ mobile drawer */}
      {open && (
        <div className="no-print fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Close navigation"
            onClick={() => setOpen(false)}
            className="absolute inset-0 bg-brand-900/60"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Main navigation"
            className="relative flex h-full w-[276px] max-w-[85vw] flex-col bg-brand-800 shadow-pop"
          >
            <div className="flex items-center justify-between border-b border-brand-700 px-4 py-3">
              <BrandLockup />
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close navigation"
                className="flex size-11 items-center justify-center rounded-md text-brand-100 hover:bg-brand-700 hover:text-white"
              >
                <X className="size-5" aria-hidden />
              </button>
            </div>
            <NavList items={items} pathname={pathname} onNavigate={() => setOpen(false)} />
            <UserFooter profile={profile} />
          </div>
        </div>
      )}

      {/* ------------------------------------------------------- content */}
      <div className="flex min-w-0 flex-col">
        {/* Slim mobile bar: a drawer trigger only - navigation lives in the sidebar. */}
        <div className="no-print sticky top-0 z-30 flex items-center gap-2 border-b border-line bg-surface/95 px-3 py-2 backdrop-blur lg:hidden">
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label="Open navigation"
            aria-expanded={open}
            className="flex size-11 items-center justify-center rounded-md text-ink-soft transition-colors hover:bg-brand-50 hover:text-brand-600"
          >
            <Menu className="size-5" aria-hidden />
          </button>
          <BrandLockup tone="dark" />
        </div>

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-3 py-4 sm:px-5 sm:py-5 lg:px-7 lg:py-6">
          {children}
        </main>
      </div>
    </div>
  );
}
