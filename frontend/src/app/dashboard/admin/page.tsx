"use client";

import {
  AlertTriangle,
  BarChart3,
  ClipboardCheck,
  Gauge,
  ShieldCheck,
  Users,
  WalletCards,
  Wrench,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboards/dashboard-shell";
import { MetricCard } from "@/components/dashboards/metric-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { adminMetrics, chartData } from "@/lib/data";
import { ProtectedRoute } from "@/components/auth/protected-route";

const icons = [Users, Wrench, Gauge, ClipboardCheck, WalletCards, BarChart3];
const tones = ["blue", "green", "amber", "blue", "green", "red"] as const;

export default function AdminDashboardPage() {
  return (
    <ProtectedRoute allowedRoles={["admin"]}>
      <DashboardShell
      title="Admin Dashboard"
      subtitle="Verify mechanics, manage users and service categories, monitor live requests, revenue, complaints, and operational reports."
      role="Admin"
      icon={ShieldCheck}
    >
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {adminMetrics.map((metric, index) => (
          <MetricCard
            key={metric.label}
            label={metric.label}
            value={metric.value}
            change={metric.change}
            icon={icons[index]}
            tone={tones[index]}
          />
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Revenue Analytics</CardTitle>
              <CardDescription>Bookings and revenue trend across the active week.</CardDescription>
            </div>
            <Badge variant="green">+21.5%</Badge>
          </CardHeader>
          <CardContent>
            <div className="grid h-80 grid-cols-7 items-end gap-3 border-b border-l px-3 pb-3">
              {chartData.map((point) => (
                <div key={point.label} className="flex h-full flex-col justify-end gap-2">
                  <div className="rounded-t-lg bg-accent" style={{ height: `${point.bookings}%` }} title={`${point.bookings} bookings`} />
                  <div className="rounded-t-lg bg-primary" style={{ height: `${point.revenue}%` }} title={`${point.revenue} revenue index`} />
                </div>
              ))}
            </div>
            <div className="mt-3 grid grid-cols-7 gap-3 text-center text-xs text-muted-foreground">
              {chartData.map((point) => (
                <span key={point.label}>{point.label}</span>
              ))}
            </div>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Verification Requests</CardTitle>
              <CardDescription>Document review queue for partner onboarding.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {["Ramesh Auto Care", "Nova EV Diagnostics", "Metro Towline"].map((name, index) => (
                <div key={name} className="flex flex-col gap-3 rounded-lg border bg-background p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="font-semibold text-foreground">{name}</p>
                    <p className="text-sm text-muted-foreground">{index + 2} documents pending review</p>
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline">View</Button>
                    <Button size="sm">Verify</Button>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Complaint Management</CardTitle>
              <CardDescription>Resolve escalations from customers and partners.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {[
                ["Pricing dispute", "RAA-23892", "Medium"],
                ["Delayed arrival", "RAA-23870", "High"],
                ["Invoice correction", "RAA-23788", "Low"],
              ].map(([title, id, priority]) => (
                <div key={id} className="flex items-center justify-between rounded-lg border bg-background p-4">
                  <div className="flex items-center gap-3">
                    <AlertTriangle className={priority === "High" ? "h-5 w-5 text-danger" : "h-5 w-5 text-accent"} aria-hidden="true" />
                    <div>
                      <p className="text-sm font-semibold text-foreground">{title}</p>
                      <p className="text-xs text-muted-foreground">{id}</p>
                    </div>
                  </div>
                  <Badge variant={priority === "High" ? "red" : priority === "Medium" ? "amber" : "green"}>{priority}</Badge>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        {[
          ["Live Requests", "317 active requests across 42 cities", "Manage"],
          ["Service Categories", "9 roadside categories with partner rules", "Edit"],
          ["Reports", "Export weekly operations and finance reports", "Export"],
        ].map(([title, description, action]) => (
          <Card key={title}>
            <CardHeader>
              <CardTitle>{title}</CardTitle>
              <CardDescription>{description}</CardDescription>
            </CardHeader>
            <CardContent>
              <Button variant="outline" className="w-full">{action}</Button>
            </CardContent>
          </Card>
        ))}
      </div>
    </DashboardShell>
    </ProtectedRoute>
  );
}
