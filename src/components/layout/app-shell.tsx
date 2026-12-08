"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bike,
  Dumbbell,
  LayoutDashboard,
  Wrench,
  Zap,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { SignOutButton } from "@/components/layout/sign-out-button";

const NAV_ITEMS = [
  { href: "/", label: "Hoy", icon: LayoutDashboard },
  { href: "/gym", label: "Gimnasio", icon: Dumbbell },
  { href: "/cycling", label: "Ciclismo", icon: Bike },
  { href: "/garage", label: "Garaje", icon: Wrench },
];

function isActivePath(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

export function AppShell({
  email,
  children,
}: {
  email: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  return (
    <div className="min-h-dvh">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-white/[0.06] bg-zinc-950/70 px-4 py-6 backdrop-blur-xl lg:flex">
        <Link href="/" className="flex items-center gap-3 px-2">
          <span className="flex size-10 items-center justify-center rounded-xl bg-lime-400 text-zinc-950 shadow-[0_0_24px_rgba(163,230,53,0.25)]">
            <Zap className="size-5" strokeWidth={2.5} />
          </span>
          <span className="flex flex-col leading-none">
            <span className="text-sm font-semibold tracking-[0.18em] text-zinc-100">
              HYBRID
            </span>
            <span className="mt-1 text-[10px] font-medium tracking-[0.32em] text-lime-400/80">
              ATHLETE
            </span>
          </span>
        </Link>

        <nav aria-label="Navegación principal" className="mt-10 flex flex-1 flex-col gap-1">
          {NAV_ITEMS.map((item) => {
            const active = isActivePath(pathname, item.href);
            const Icon = item.icon;

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                  active
                    ? "bg-lime-400/10 text-lime-300"
                    : "text-zinc-400 hover:bg-white/5 hover:text-zinc-100",
                )}
              >
                <Icon
                  className={cn(
                    "size-[18px]",
                    active
                      ? "text-lime-400"
                      : "text-zinc-500 group-hover:text-zinc-300",
                  )}
                  strokeWidth={2}
                />
                {item.label}
                {active ? (
                  <span className="ml-auto size-1.5 rounded-full bg-lime-400" />
                ) : null}
              </Link>
            );
          })}
        </nav>

        <div className="mt-6 border-t border-white/[0.06] pt-4">
          <p className="truncate px-2 text-xs text-zinc-500">
            {email || "Atleta"}
          </p>
          <SignOutButton className="mt-2 w-full justify-start" />
        </div>
      </aside>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-white/[0.06] bg-zinc-950/80 px-4 py-3 backdrop-blur-xl lg:hidden">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex size-8 items-center justify-center rounded-lg bg-lime-400 text-zinc-950">
              <Zap className="size-4" strokeWidth={2.5} />
            </span>
            <span className="text-sm font-semibold tracking-[0.16em] text-zinc-100">
              HYBRID
            </span>
            <span className="text-[9px] font-medium tracking-[0.3em] text-lime-400/80">
              ATHLETE
            </span>
          </Link>
          <SignOutButton compact />
        </header>

        <main className="mx-auto w-full max-w-6xl px-4 pb-28 pt-5 sm:px-6 lg:px-8 lg:pb-14 lg:pt-10">
          {children}
        </main>

        <nav
          aria-label="Navegación principal"
          className="fixed inset-x-0 bottom-0 z-40 border-t border-white/[0.06] bg-zinc-950/90 backdrop-blur-xl lg:hidden"
        >
          <div className="safe-bottom mx-auto grid max-w-md grid-cols-4 px-1">
            {NAV_ITEMS.map((item) => {
              const active = isActivePath(pathname, item.href);
              const Icon = item.icon;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex min-h-14 flex-col items-center justify-center gap-1 rounded-lg py-2 text-[10px] font-medium transition-colors",
                    active
                      ? "text-lime-300"
                      : "text-zinc-500 hover:text-zinc-300",
                  )}
                >
                  <span
                    className={cn(
                      "flex h-7 w-10 items-center justify-center rounded-full transition-colors",
                      active ? "bg-lime-400/10" : "bg-transparent",
                    )}
                  >
                    <Icon className="size-5" strokeWidth={active ? 2.3 : 2} />
                  </span>
                  {item.label}
                </Link>
              );
            })}
          </div>
        </nav>
      </div>
    </div>
  );
}
