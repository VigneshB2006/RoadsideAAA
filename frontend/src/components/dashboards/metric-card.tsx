import type { LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type MetricCardProps = {
  label: string;
  value: string;
  change?: string;
  icon: LucideIcon;
  tone?: "blue" | "amber" | "green" | "red";
};

const tones = {
  blue: "bg-blue-100/70 text-blue-800",
  amber: "bg-amber-50 text-amber-700",
  green: "bg-emerald-50 text-emerald-700",
  red: "bg-rose-50 text-rose-700",
};

export function MetricCard({ label, value, change, icon: Icon, tone = "blue" }: MetricCardProps) {
  return (
    <Card>
      <CardContent className="flex items-center justify-between gap-3 p-4 sm:p-4">
        <div>
          <p className="text-sm text-muted-foreground">{label}</p>
          <p className="mt-1.5 text-xl font-semibold tracking-normal text-foreground">{value}</p>
          {change ? (
            <Badge variant={tone === "red" ? "red" : "green"} className="mt-3">
              {change}
            </Badge>
          ) : null}
        </div>
        <span className={cn("grid h-10 w-10 place-items-center rounded-xl", tones[tone])}>
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
      </CardContent>
    </Card>
  );
}
