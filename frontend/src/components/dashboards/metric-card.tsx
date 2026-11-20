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
  blue: "bg-blue-50 text-blue-700 dark:bg-blue-400/10 dark:text-blue-200",
  amber: "bg-amber-50 text-amber-700 dark:bg-amber-400/10 dark:text-amber-200",
  green: "bg-green-50 text-green-700 dark:bg-green-400/10 dark:text-green-200",
  red: "bg-red-50 text-red-700 dark:bg-red-400/10 dark:text-red-200",
};

export function MetricCard({ label, value, change, icon: Icon, tone = "blue" }: MetricCardProps) {
  return (
    <Card>
      <CardContent className="flex items-center justify-between gap-4 p-5">
        <div>
          <p className="text-sm text-muted-foreground">{label}</p>
          <p className="mt-2 text-2xl font-semibold tracking-normal text-foreground">{value}</p>
          {change ? (
            <Badge variant={tone === "red" ? "red" : "green"} className="mt-3">
              {change}
            </Badge>
          ) : null}
        </div>
        <span className={cn("grid h-12 w-12 place-items-center rounded-lg", tones[tone])}>
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
      </CardContent>
    </Card>
  );
}
