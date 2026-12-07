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
    <div
      className={cn(
        "flex flex-col items-center justify-center text-center px-6 py-10",
        className,
      )}
    >
      <div className="mb-3 text-muted" aria-hidden="true">
        {icon ?? <SearchX className="h-6 w-6" strokeWidth={1.75} />}
      </div>
      <p className="text-[15px] font-semibold text-text">{title}</p>
      <p className="mt-1 max-w-sm text-[14px] leading-relaxed text-muted">
        {description}
      </p>
      {action ? <div className="mt-4">{action}</div> : null}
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
    <div
      role="alert"
      className={cn(
        "flex flex-col items-center justify-center text-center px-6 py-10",
        className,
      )}
    >
      <AlertCircle
        className="mb-3 h-6 w-6 text-[var(--danger)]"
        strokeWidth={1.75}
        aria-hidden="true"
      />
      <p className="text-[15px] font-semibold text-text">{title}</p>
      <p className="mt-1 max-w-sm text-[14px] leading-relaxed text-muted">
        {description}
      </p>
      {onRetry ? (
        <div className="mt-4">
          <Button variant="outline" size="sm" onClick={onRetry}>
            {retryLabel}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
