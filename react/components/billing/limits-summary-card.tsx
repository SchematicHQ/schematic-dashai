"use client"

import {
  deriveUsageControls,
  formatResetExact,
  httpStatus,
  type UsageControlRow,
  useResolvedLocale,
} from "@schematichq/schematic-components/elements"
import { useCompany, useCreditBalances, useCreditSpendPolicies } from "@schematichq/schematic-react"
import { BillingCard, Meter, loadState } from "@/components/billing/section"
import { PERIOD_TEXT, planCredit } from "@/lib/billing"
import Link from "next/link"
import { cn } from "@/lib/utils"

export function LimitsSummaryCard({ className }: { className?: string }) {
  const locale = useResolvedLocale()
  const company = useCompany()
  const balances = useCreditBalances()
  const policies = useCreditSpendPolicies()

  // Spend policies 404 when the account has them turned off; the card just stays away.
  if (httpStatus(policies.error) === 404 && !policies.data) return null
  const pending = loadState(className, company, balances, policies)
  if (pending) return pending

  const balance = planCredit(balances.data ?? [], company.data)
  if (!balance) return null
  const { rows } = deriveUsageControls(policies.data ?? [], balances.data, { credits: [balance.creditId], locale })
  if (rows.length === 0) return null

  const now = new Date()
  return (
    <BillingCard className={className}>
      <div className="flex items-center justify-between gap-4">
        <h2 className="font-semibold">Limits</h2>
        <Link href="/plan/limits" className="text-sm text-accent hover:underline">
          Manage
        </Link>
      </div>
      <ul className="flex flex-col">
        {rows.map((row) => (
          <li key={row.id} className="flex flex-col gap-2 border-t py-3 text-sm first:border-t-0 first:pt-0">
            <div className="flex justify-between gap-4">
              <span className="font-medium">{row.userId === null ? "Everyone" : (row.userName ?? "A member")}</span>
              <span className="text-muted-foreground tabular-nums">
                {row.limitText} {row.kind === "perUse" ? "per use" : row.period ? PERIOD_TEXT[row.period] : ""}
              </span>
            </div>
            {row.kind === "window" && (
              <>
                <Meter
                  percent={row.percent}
                  className={cn(
                    row.status === "near" && "[&>div]:bg-[var(--chart-3)]",
                    row.status === "reached" && "[&>div]:bg-destructive",
                  )}
                />
                <div className="flex justify-between gap-4 text-xs text-muted-foreground">
                  <span>{usedText(row)}</span>
                  {row.resetsAt && <span>Resets {formatResetExact(row.resetsAt, now, locale)}</span>}
                </div>
              </>
            )}
          </li>
        ))}
      </ul>
    </BillingCard>
  )
}

function usedText(row: UsageControlRow) {
  if (row.consumedText === null) return "Not counted yet"
  if (row.status === "reached") return `Limit reached, ${row.consumedText} of ${row.limitText}`
  if (row.status === "near") return `Near limit, ${row.consumedText} of ${row.limitText}`
  return `${row.consumedText} used`
}
