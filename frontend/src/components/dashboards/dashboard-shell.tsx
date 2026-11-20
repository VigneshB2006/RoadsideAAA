import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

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

export function DashboardShell({ title, subtitle, role, icon: Icon, ctaHref, ctaLabel, children }: DashboardShellProps) {
  const { user, logout } = useAuth();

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
                    Logged in as <strong className="text-foreground">{user.name}</strong> ({user.email})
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
      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">{children}</section>
    </main>
  );
}
