import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { usePathname } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
    { href: "/dashboard/customer", label: "Overview" },
    { href: "/booking", label: "Book assistance" },
    { href: "/dashboard/customer#vehicles", label: "My vehicles" },
    { href: "/dashboard/customer#bookings", label: "My bookings" },
    { href: "/tracking", label: "Live tracking" },
  ],
  mechanic: [
    { href: "/dashboard/mechanic", label: "Overview" },
    { href: "/dashboard/mechanic#requests", label: "Incoming requests" },
    { href: "/dashboard/mechanic#jobs", label: "Current jobs" },
    { href: "/dashboard/mechanic#availability", label: "Availability" },
    { href: "/dashboard/mechanic#earnings", label: "Earnings" },
    { href: "/dashboard/mechanic#history", label: "Job history" },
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
    <main className="min-h-screen bg-background">
      <section className="border-b bg-card/55">
        <div className="mx-auto flex max-w-7xl flex-col gap-5 px-4 py-8 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
          <div className="flex items-start gap-4">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-lg bg-primary text-white shadow-lg shadow-blue-500/20">
              <Icon className="h-6 w-6" aria-hidden="true" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="blue">{role}</Badge>
                {user ? (
                  <span className="text-xs text-muted-foreground">
                    Logged in as <strong className="text-foreground">{user.name}</strong> ({user.email || user.phone})
                  </span>
                ) : null}
              </div>
              <h1 className="mt-3 text-3xl font-semibold tracking-normal text-foreground">{title}</h1>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">{subtitle}</p>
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
        <nav className="border-b bg-card/35" aria-label={`${role} dashboard navigation`}>
          <div className="mx-auto flex max-w-7xl gap-2 overflow-x-auto px-4 py-2 sm:px-6 lg:px-8">
            {navigationByRole[user.role].map((item) => {
              const isOverview = !item.href.includes("#") && pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`shrink-0 rounded-lg px-3 py-2 text-sm font-medium transition ${
                    isOverview
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </div>
        </nav>
      ) : null}
      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">{children}</section>
    </main>
  );
}
