"use client"

import {
  type CreditLogRow,
  deriveCreditLog,
  formatNumber,
  useResolvedLocale,
} from "@schematichq/schematic-components/elements"
import { type CreditBalanceEntry, useCompany, useCreditBalances, useCreditLedger } from "@schematichq/schematic-react"
import { useMemo, useState } from "react"
import { BillingCard, Segmented, loadState } from "@/components/billing/section"
import { Button } from "@/components/ui/button"
import { planCredit, shortDate } from "@/lib/billing"
import { cn } from "@/lib/utils"

type Filter = "all" | "usage" | "added"

const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "usage", label: "Usage" },
  { value: "added", label: "Added" },
]

const PAGE_ROWS = 8

export function ActivityCard({ className }: { className?: string }) {
  const company = useCompany()
  const balances = useCreditBalances()
  const pending = loadState(className, company, balances)
  if (pending) return pending
  const balance = planCredit(balances.data ?? [], company.data)
  return balance ? <Activity balance={balance} className={className} /> : null
}

function Activity({ balance, className }: { balance: CreditBalanceEntry; className?: string }) {
  const locale = useResolvedLocale()
  const [filter, setFilter] = useState<Filter>("all")
  const [shown, setShown] = useState(PAGE_ROWS)
  const ledger = useCreditLedger({ credits: [balance.creditId], includeGrants: true })
  const rows = useMemo(() => {
    if (!ledger.data) return []
    return deriveCreditLog(ledger.data, { locale }).rows.filter((row) => matches(row, filter))
  }, [ledger.data, locale, filter])

  const pending = loadState(className, ledger)
  if (pending) return pending

  const visible = rows.slice(0, shown)
  const canShowMore = rows.length > shown || ledger.data?.nextCursor !== undefined

  return (
    <BillingCard className={className}>
      <div className="flex items-center justify-between gap-4">
        <h2 className="font-semibold">Activity</h2>
        <Segmented
          label="Filter activity"
          options={FILTERS}
          value={filter}
          onChange={(value) => {
            setFilter(value)
            setShown(PAGE_ROWS)
          }}
        />
      </div>
      {visible.length === 0 ? (
        <p className="border-t pt-3 text-sm text-muted-foreground">Nothing here yet.</p>
      ) : (
        <ul className="flex flex-col">
          {visible.map((row) => (
            <li
              key={row.id}
              className="grid grid-cols-[6.5rem_minmax(0,1fr)_minmax(0,8rem)_4.5rem] items-center gap-3 border-t py-2.5 text-sm"
            >
              <span className="text-xs text-muted-foreground">{whenText(row, locale)}</span>
              <span className="truncate font-medium">{label(row)}</span>
              <span className="truncate text-muted-foreground">{row.who?.kind === "user" ? row.who.name : ""}</span>
              <span className={cn("text-right font-mono tabular-nums", row.positive && "text-[var(--chart-2)]")}>
                {row.positive ? "+" : "−"}
                {formatNumber(Math.abs(row.amount), locale, { maximumFractionDigits: 1 })}
              </span>
            </li>
          ))}
        </ul>
      )}
      {canShowMore && (
        <Button
          variant="ghost"
          size="sm"
          className="self-start"
          disabled={ledger.isPending}
          onClick={() => {
            if (rows.length <= shown && ledger.data?.nextCursor !== undefined) void ledger.loadMore()
            setShown((n) => n + PAGE_ROWS)
          }}
        >
          Show more
        </Button>
      )}
    </BillingCard>
  )
}

function matches(row: CreditLogRow, filter: Filter) {
  if (filter === "usage") return row.kind === "draw" || row.kind === "reversal"
  if (filter === "added") return row.kind === "grant" || row.kind === "topup"
  return true
}

function whenText(row: CreditLogRow, locale: string) {
  if (row.day === "today") return `Today, ${row.timeText}`
  if (row.day === "yesterday") return "Yesterday"
  return row.at ? shortDate(row.at, locale) : ""
}

function label(row: CreditLogRow) {
  switch (row.action) {
    case "usage":
      return row.subject ?? "Usage"
    case "refund":
      return row.subject ? `${row.subject} refunded` : "Refund"
    case "usageAdjustment":
      return "Usage adjusted"
    case "autoTopup":
      return "Auto top-up"
    case "purchase":
      return "Top-up bought"
    case "planGrant":
      return row.subject ? `Plan credits, ${row.subject}` : "Plan credits"
    case "freeGrant":
      return "Free credits"
    case "adjustmentGrant":
      return "Credits adjusted"
    case "rollover":
      return "Credits rolled over"
    case "expired":
      return "Credits expired"
    case "reset":
      return "Unused plan credits expired"
    case "planChange":
      return "Plan changed"
    case "licenseRetired":
      return "Seat credits removed"
    case "removed":
      return "Credits removed"
  }
}
