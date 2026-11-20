"use client";

import * as React from "react";
import * as Toast from "@radix-ui/react-toast";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { CheckCircle2 } from "lucide-react";

import { AuthProvider } from "@/lib/auth-context";

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [queryClient] = React.useState(() => new QueryClient());
  const [open, setOpen] = React.useState(false);

  React.useEffect(() => {
    const saved = window.localStorage.getItem("roadside-theme");
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    document.documentElement.classList.toggle("dark", saved ? saved === "dark" : prefersDark);
    const timer = window.setTimeout(() => setOpen(true), 900);

    return () => window.clearTimeout(timer);
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <Toast.Provider swipeDirection="right">
          {children}
        <Toast.Root
          open={open}
          onOpenChange={setOpen}
          className="fixed bottom-5 right-5 z-50 flex max-w-sm items-start gap-3 rounded-lg border bg-card p-4 text-card-foreground shadow-2xl"
        >
          <CheckCircle2 className="mt-0.5 h-5 w-5 text-success" aria-hidden="true" />
          <div>
            <Toast.Title className="text-sm font-semibold">Roadside AAA is ready</Toast.Title>
            <Toast.Description className="mt-1 text-sm text-muted-foreground">
              Demo dashboards and booking flows loaded successfully.
            </Toast.Description>
          </div>
        </Toast.Root>
        <Toast.Viewport />
      </Toast.Provider>
    </AuthProvider>
  </QueryClientProvider>
  );
}
