"use client"

import { formatCredits, useResolvedLocale } from "@schematichq/schematic-components/elements"
import { type CreditBalanceEntry, useCompany, useCreditBalances } from "@schematichq/schematic-react"
import { useState } from "react"
import { BillingCard, Meter, loadState } from "@/components/billing/section"
import { Button } from "@/components/ui/button"
import { percentOf, planCredit, shortDate } from "@/lib/billing"
import { cn } from "@/lib/utils"

type Grant = CreditBalanceEntry["grants"][number]

// Postpaid grants are overage bookkeeping, not credits the company holds.
const HIDDEN_REASONS = new Set(["postpaid_overdraft", "postpaid_settlement", "postpaid_forgiven"])
const USED_UP_SHOWN = 3

export function WalletCard({ className }: { className?: string }) {
  const locale = useResolvedLocale()
  const company = useCompany()
  const balances = useCreditBalances()
  const [showAllUsedUp, setShowAllUsedUp] = useState(false)

  const pending = loadState(className, company, balances)
  if (pending) return pending
  const balance = planCredit(balances.data ?? [], company.data)
  const grants = balance?.grants.filter((g) => !HIDDEN_REASONS.has(g.grantReason)) ?? []
  if (grants.length === 0) return null
  const live = grants.filter((g) => g.quantityRemaining > 0).sort((a, b) => endsAt(a) - endsAt(b))
  const usedUp = grants
    .filter((g) => g.quantityRemaining <= 0)
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
  const hiddenUsedUp = showAllUsedUp ? 0 : Math.max(0, usedUp.length - USED_UP_SHOWN)
  const shown = [...live, ...usedUp.slice(0, usedUp.length - hiddenUsedUp)]

  return (
    <BillingCard className={className}>
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="font-semibold">In your wallet</h2>
        {live.length > 1 && <span className="text-sm text-muted-foreground">Soonest to expire first</span>}
      </div>
      <ul className="flex flex-col">
        {shown.map((grant) => {
          const spent = grant.quantityRemaining <= 0
          return (
            <li
              key={grant.id}
              className={cn(
                "grid grid-cols-[minmax(0,1fr)_minmax(0,7rem)_6.5rem_7.5rem] items-center gap-4 border-t py-3 text-sm",
                spent && "text-muted-foreground",
              )}
            >
              <div className="min-w-0">
                <p className="truncate font-medium">{grantName(grant)}</p>
                <p className="truncate text-xs text-muted-foreground">{grantDetail(grant, locale)}</p>
              </div>
              <Meter percent={percentOf(grant.quantityRemaining, grant.quantity)} />
              <p className="text-right tabular-nums">
                <span className="font-medium">{formatCredits(Math.floor(Math.max(0, grant.quantityRemaining)), locale)}</span>
                <span className="text-muted-foreground"> of {formatCredits(grant.quantity, locale)}</span>
              </p>
              <p className="text-right text-xs text-muted-foreground">{grantTiming(grant, locale)}</p>
            </li>
          )
        })}
      </ul>
      {hiddenUsedUp > 0 && (
        <Button variant="ghost" size="sm" className="self-start" onClick={() => setShowAllUsedUp(true)}>
          Show {hiddenUsedUp} more used up
        </Button>
      )}
    </BillingCard>
  )
}

function endsAt(grant: Grant) {
  return (grant.expiresAt ?? grant.resetsAt)?.getTime() ?? Number.MAX_SAFE_INTEGER
}

function grantName(grant: Grant) {
  switch (grant.grantReason) {
    case "plan":
      return "Plan credits"
    case "purchased":
      return grant.bundleName || "Top-up"
    case "billing_credit_auto_topup":
      return "Auto top-up"
    case "free":
      return "Free credits"
    case "rollover":
      return "Rolled over"
    default:
      return "Adjustment"
  }
}

function grantDetail(grant: Grant, locale: string) {
  const granted = shortDate(grant.createdAt, locale)
  switch (grant.grantReason) {
    case "plan":
      return grant.planName ? `${grant.planName}, granted ${granted}` : `Granted ${granted}`
    case "purchased":
    case "billing_credit_auto_topup":
      return `Bought ${granted}`
    case "free":
      return "Promotional"
    default:
      return `Added ${granted}`
  }
}

function grantTiming(grant: Grant, locale: string) {
  if (grant.quantityRemaining <= 0) return "Used up"
  if (grant.resetsAt) return `Resets ${shortDate(grant.resetsAt, locale)}`
  if (grant.expiresAt) return `Expires ${shortDate(grant.expiresAt, locale, { year: true })}`
  return "Never expires"
}
