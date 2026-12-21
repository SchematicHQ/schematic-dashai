"use client"

import { type CreditBalanceEntry, useCompany, useCreditBalances } from "@schematichq/schematic-react"
import { BillingCard, loadState } from "@/components/billing/section"
import { useAutoTopup } from "@/components/billing/use-auto-topup"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { planCredit } from "@/lib/billing"

export function AutoTopupCard({ className }: { className?: string }) {
  const company = useCompany()
  const balances = useCreditBalances()
  const pending = loadState(className, company, balances)
  if (pending) return pending
  const balance = planCredit(balances.data ?? [], company.data)
  return balance ? <AutoTopupBody balance={balance} className={className} /> : null
}

function AutoTopupBody({ balance, className }: { balance: CreditBalanceEntry; className?: string }) {
  const autoTopup = useAutoTopup(balance)
  if (!autoTopup || (!autoTopup.selfService && !autoTopup.enabled)) return null
  const hasTerms = autoTopup.thresholdText !== null || autoTopup.amountText !== null

  return (
    <BillingCard className={className}>
      <div className="flex items-center justify-between gap-4">
        <h2 className="font-semibold">Auto top-up</h2>
        <Badge variant="outline">{autoTopup.enabled ? "On" : "Off"}</Badge>
      </div>
      {hasTerms && (
        <dl className="rounded-lg border text-sm">
          {autoTopup.thresholdText && (
            <div className="flex justify-between gap-4 px-3 py-2.5">
              <dt className="text-muted-foreground">When balance falls below</dt>
              <dd className="font-medium tabular-nums">{autoTopup.thresholdText}</dd>
            </div>
          )}
          {autoTopup.amountText && (
            <div className="flex justify-between gap-4 border-t px-3 py-2.5 first:border-t-0">
              <dt className="text-muted-foreground">Add</dt>
              <dd className="font-medium tabular-nums">
                {autoTopup.amountText} credits{autoTopup.priceText ? `, ${autoTopup.priceText}` : ""}
              </dd>
            </div>
          )}
        </dl>
      )}
      {autoTopup.selfService ? (
        <Button size="sm" variant={autoTopup.enabled ? "outline" : "default"} className="self-start" onClick={autoTopup.open}>
          {autoTopup.enabled ? "Change" : "Turn on"}
        </Button>
      ) : (
        <p className="text-xs text-muted-foreground">Set by your plan.</p>
      )}
    </BillingCard>
  )
}
