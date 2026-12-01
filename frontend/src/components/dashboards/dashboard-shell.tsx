import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { usePathname } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { BrandMark } from "@/components/brand/brand-mark";
import type { UserRole } from "@/types";

type DashboardShellProps = {
  title: string;
  subtitle: string;
  role: string;
  icon: LucideIcon;
  ctaHref?: string;
  ctaLabel?: string;
  children: React.ReactNode;
};

import { LogOut } from "lucide-react";
import { useAuth } from "@/lib/auth-context";

const navigationByRole: Record<UserRole, { href: string; label: string }[]> = {
  customer: [
    { href: "/dashboard/customer#book-assistance", label: "Book Assistance" },
    { href: "/dashboard/customer#current-booking", label: "Current Booking" },
    { href: "/dashboard/customer#booking-history", label: "Booking History" },
    { href: "/dashboard/customer#profile", label: "Profile" },
  ],
  mechanic: [
    { href: "/dashboard/mechanic#orders", label: "Orders" },
    { href: "/dashboard/mechanic#earnings", label: "Earnings" },
  ],
  admin: [
    { href: "/dashboard/admin", label: "Overview" },
    { href: "/dashboard/admin#verification", label: "Mechanic verification" },
    { href: "/dashboard/admin#complaints", label: "Complaints" },
    { href: "/dashboard/admin#management", label: "User & service management" },
    { href: "/dashboard/admin#reports", label: "Reports & analytics" },
  ],
};

export function DashboardShell({ title, subtitle, role, icon: Icon, ctaHref, ctaLabel, children }: DashboardShellProps) {
  const { user, logout } = useAuth();
  const pathname = usePathname();

  return (
    <main className="dashboard-enter min-h-screen bg-background">
      <section className="border-b bg-card/55">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-5 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
          <div className="flex items-start gap-3">
            <BrandMark className="h-12 w-12" />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="blue">{role}</Badge>
                <span className="grid h-7 w-7 place-items-center rounded-md bg-blue-50 text-primary">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                {user ? (
                  <span className="text-xs text-muted-foreground">
                    Logged in as <strong className="text-foreground">{user.name}</strong> ({user.email || user.phone})
                  </span>
                ) : null}
              </div>
              <h1 className="mt-2 text-2xl font-semibold tracking-normal text-foreground sm:text-3xl">{title}</h1>
              <p className="mt-1 max-w-2xl text-sm leading-5 text-muted-foreground">{subtitle}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {ctaHref && ctaLabel ? (
              <Button asChild size="lg">
                <Link href={ctaHref}>{ctaLabel}</Link>
              </Button>
            ) : null}
            <Button variant="outline" size="lg" onClick={logout}>
              <LogOut className="mr-2 h-4 w-4" aria-hidden="true" />
              Logout
            </Button>
          </div>
        </div>
      </section>
      {user ? (
        <nav className="border-b border-blue-900 bg-secondary" aria-label={`${role} dashboard navigation`}>
          <div className="mx-auto flex max-w-7xl gap-2 overflow-x-auto px-4 py-2 sm:px-6 lg:px-8">
            {navigationByRole[user.role].map((item) => {
              const isOverview = pathname === item.href.split("#")[0] &&
                (!item.href.includes("#") || (typeof window !== "undefined" && window.location.hash === item.href.slice(item.href.indexOf("#"))));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`shrink-0 rounded-lg px-3 py-2 text-sm font-medium transition ${
                    isOverview
                      ? "bg-white text-secondary"
                      : "text-blue-100 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </div>
        </nav>
      ) : null}
      <section className="mx-auto max-w-7xl px-4 py-5 sm:px-6 lg:px-8">{children}</section>
    </main>
  );
}
