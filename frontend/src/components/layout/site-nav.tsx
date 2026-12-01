"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, Menu, User as UserIcon, X } from "lucide-react";
import * as React from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useAuth } from "@/lib/auth-context";
import { Badge } from "@/components/ui/badge";
import { BrandMark } from "@/components/brand/brand-mark";
import type { UserRole } from "@/types";

const guestNavItems = [
  { href: "/", label: "Home" },
  { href: "/booking", label: "Book" },
  { href: "/tracking", label: "Track" },
];

const navigationByRole: Record<UserRole, { href: string; label: string }[]> = {
  customer: [
    ...guestNavItems,
    { href: "/dashboard/customer", label: "Customer dashboard" },
  ],
  mechanic: [
    { href: "/", label: "Home" },
    { href: "/dashboard/mechanic", label: "Mechanic dashboard" },
  ],
  admin: [
    { href: "/", label: "Home" },
    { href: "/dashboard/admin", label: "Admin dashboard" },
  ],
};

export function SiteNav() {
  const pathname = usePathname();
  const [open, setOpen] = React.useState(false);
  const { user, logout } = useAuth();
  const navItems = user ? navigationByRole[user.role] : pathname === "/" ? [] : guestNavItems;
  const canBookAssistance = !user || user.role === "customer";

  React.useEffect(() => {
    setOpen(false);
  }, [pathname]);

  return (
    <header className="sticky top-0 z-40 h-16 border-b border-blue-900 bg-secondary text-secondary-foreground shadow-sm">
      <div className="mx-auto flex h-full max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-2 font-semibold" aria-label="Roadside AAA home">
          <BrandMark className="h-10 w-10" />
          <span className="text-base tracking-normal text-white">Roadside AAA</span>
        </Link>

        <nav className="hidden items-center gap-1 lg:flex" aria-label="Primary navigation">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "rounded-lg px-3 py-2 text-sm font-medium text-blue-100 transition hover:bg-white/10 hover:text-white",
                pathname === item.href && "bg-white/15 text-white",
              )}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
          {user ? (
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white">
                <UserIcon className="h-3.5 w-3.5 text-blue-200" />
                <span>{user.name}</span>
                <Badge variant="blue" className="ml-1 text-[10px] uppercase">
                  {user.role}
                </Badge>
              </div>
              <Button variant="outline" size="sm" onClick={logout} title="Logout">
                <LogOut className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                Logout
              </Button>
            </div>
          ) : (
            <>
              <Button asChild variant="ghost" size="sm" className="text-white hover:bg-white/10 hover:text-white">
                <Link href="/auth?tab=login">Login</Link>
              </Button>
              <Button asChild variant="outline" size="sm">
                <Link href="/auth?tab=register">Register</Link>
              </Button>
            </>
          )}
          {canBookAssistance ? (
            <Button asChild>
              <Link href="/booking">Get Assistance</Link>
            </Button>
          ) : null}
        </div>

        <div className="flex items-center gap-1 lg:hidden">
          <Button className="text-white hover:bg-white/10 hover:text-white" variant="ghost" size="icon" aria-label="Open navigation" title="Open navigation" onClick={() => setOpen((value) => !value)}>
            {open ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
          </Button>
        </div>
      </div>

      {open ? (
        <div className="border-t border-blue-900 bg-secondary px-4 py-4 text-secondary-foreground lg:hidden">
          <div className="grid gap-1">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "rounded-lg px-3 py-3 text-sm font-medium text-blue-100 hover:bg-white/10 hover:text-white",
                  pathname === item.href && "bg-white/15 text-white",
                )}
              >
                {item.label}
              </Link>
            ))}
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            {user ? (
              <Button className="col-span-2" variant="outline" onClick={logout}>
                <LogOut className="mr-1 h-4 w-4" aria-hidden="true" />
                Logout
              </Button>
            ) : (
              <>
                <Button asChild variant="outline">
                  <Link href="/auth?tab=login">Login</Link>
                </Button>
                <Button asChild variant="outline">
                  <Link href="/auth?tab=register">Register</Link>
                </Button>
              </>
            )}
          </div>
          {canBookAssistance ? (
            <Button asChild className="mt-2 w-full">
              <Link href="/booking">Get Assistance</Link>
            </Button>
          ) : null}
        </div>
      ) : null}
    </header>
  );
}
