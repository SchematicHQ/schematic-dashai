import type { ReactNode } from "react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

type Handle = { data: unknown; error: Error | undefined; refetch: () => void }

export function BillingCard({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <section className={cn("flex flex-col gap-4 rounded-xl border bg-card p-5 text-card-foreground", className)}>
      {children}
    </section>
  )
}

export function CardLabel({ children }: { children: ReactNode }) {
  return <h2 className="text-sm text-muted-foreground">{children}</h2>
}

export function Meter({ percent, className }: { percent: number; className?: string }) {
  return (
    <div className={cn("h-1.5 overflow-hidden rounded-full bg-muted", className)}>
      <div className="h-full rounded-full bg-accent" style={{ width: `${percent}%` }} />
    </div>
  )
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
  label: string
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex self-start rounded-lg border p-0.5">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className={cn(
            "rounded-md px-2.5 py-1 text-xs transition-colors",
            option.value === value ? "bg-secondary text-foreground" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

export function DetailRow({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 border-t py-2.5 text-sm first:border-t-0">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium tabular-nums">{children}</span>
    </div>
  )
}

// Data is kept across a failed refetch, so only a card with nothing to show waits or retries.
export function loadState(className: string | undefined, ...handles: Handle[]) {
  const missing = handles.filter((h) => h.data === undefined)
  if (missing.length === 0) return null
  const failed = missing.filter((h) => h.error !== undefined)
  if (failed.length > 0) {
    return (
      <BillingCard className={className}>
        <p role="alert" className="text-sm text-destructive">
          Something went wrong loading this.
        </p>
        <Button variant="outline" size="sm" className="self-start" onClick={() => failed.forEach((h) => h.refetch())}>
          Try again
        </Button>
      </BillingCard>
    )
  }
  return (
    <BillingCard className={cn("animate-pulse", className)}>
      <div aria-busy="true" role="status" className="space-y-3">
        <div className="h-4 w-24 rounded bg-muted" />
        <div className="h-8 w-40 rounded bg-muted" />
        <div className="h-4 w-56 rounded bg-muted" />
      </div>
    </BillingCard>
  )
}
