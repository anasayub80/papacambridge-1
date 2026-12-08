import type { ReactNode } from "react";
import { AlertCircle, SearchX } from "lucide-react";
import { Button } from "./button";
import { cn } from "./cn";

export function EmptyState({
  title,
  description,
  action,
  icon,
  className,
}: {
  title: string;
  description: string;
  action?: ReactNode;
  icon?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("state", className)}>
      <div aria-hidden="true">{icon ?? <SearchX className="h-7 w-7" strokeWidth={1.75} />}</div>
      <p className="state__title">{title}</p>
      <p>{description}</p>
      {action ? <div className="ph__ctas">{action}</div> : null}
    </div>
  );
}

export function ErrorState({
  title = "Unable to load this section",
  description,
  onRetry,
  retryLabel = "Try again",
  className,
}: {
  title?: string;
  description: string;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
}) {
  return (
    <div role="alert" className={cn("state", className)}>
      <AlertCircle className="h-7 w-7 text-[var(--danger)]" strokeWidth={1.75} aria-hidden="true" />
      <p className="state__title">{title}</p>
      <p>{description}</p>
      {onRetry ? (
        <div className="ph__ctas">
          <Button variant="outline" size="md" onClick={onRetry}>
            {retryLabel}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
