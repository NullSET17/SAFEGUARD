import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-background px-4 text-center text-foreground">
      <div className="max-w-md space-y-4 rounded-xl border border-border bg-card p-6 shadow-sm">
        <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
          404 — Page Not Found
        </p>
        <h1 className="text-xl font-semibold tracking-tight">
          Forecast unavailable
        </h1>
        <p className="text-sm text-muted-foreground">
          The requested page could not be found. Return to the main view.
        </p>
        <Link
          href="/"
          className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:opacity-90"
        >
          Return Home
        </Link>
      </div>
    </main>
  );
}
