import type { ErrorComponentProps } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";

export function RouteErrorFallback({ error, reset }: ErrorComponentProps) {
  const message = error instanceof Error ? error.message : String(error ?? "An unexpected error occurred.");

  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4 p-6 text-center">
      <div className="max-w-md space-y-2">
        <h2 className="text-xl font-semibold text-slate-900">Something went wrong</h2>
        <p className="text-sm text-slate-600">{message}</p>
      </div>
      <div className="flex gap-2">
        <Button type="button" variant="outline" onClick={() => reset()}>
          Try again
        </Button>
        <Button type="button" onClick={() => window.location.assign("/")}>
          Return home
        </Button>
      </div>
    </div>
  );
}
