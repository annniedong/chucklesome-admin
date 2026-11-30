import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { LucideIcon } from "lucide-react";

interface IOverviewCard {
  title: string;
  content: number;
  // Rows added in the last 7 days; null when it could not be counted.
  newThisWeek?: number | null;
  icon?: LucideIcon | undefined;
  isLoading?: boolean;
}

export default function OverviewCard({
  title,
  content,
  newThisWeek,
  icon: Icon,
  isLoading = false,
}: IOverviewCard) {
  const formattedContent = Number.isFinite(content) ? content.toLocaleString() : "0";

  return (
    <Card className="w-full">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
          {Icon && <Icon className="h-4 w-4 text-primary" aria-hidden />}
        </div>
      </CardHeader>
      <CardContent className="space-y-1">
        {isLoading ? (
          <>
            <Skeleton className="h-9 w-24" />
            <Skeleton className="h-4 w-20" />
          </>
        ) : (
          <>
            <p className="text-3xl font-semibold tracking-tight text-foreground">{formattedContent}</p>
            {typeof newThisWeek === "number" && (
              <p className="text-xs text-muted-foreground">
                {newThisWeek > 0 ? `+${newThisWeek.toLocaleString()} in the last 7 days` : "None added in the last 7 days"}
              </p>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
