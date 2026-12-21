"use client"

import {
  derivePlanManager,
  type PlanCreditRow,
  type PlanPrice,
  useResolvedLocale,
} from "@schematichq/schematic-components/elements"
import { useCompany, useCreditBalances, useFeatureUsage } from "@schematichq/schematic-react"
import Link from "next/link"
import { useIncludedRows } from "@/components/billing/included-card"
import { BillingCard, CardLabel, DetailRow, loadState } from "@/components/billing/section"
import { Button } from "@/components/ui/button"
import { shortDate } from "@/lib/billing"

const CLASS = "md:col-span-2"

export function PlanCard() {
  const locale = useResolvedLocale()
  const company = useCompany()
  const usage = useFeatureUsage()
  const balances = useCreditBalances()
  const included = useIncludedRows(usage.data)

  const pending = loadState(CLASS, company, usage, balances)
  if (pending || !company.data || !usage.data || !balances.data) return pending

  const view = derivePlanManager(
    { company: company.data, featureUsage: usage.data, creditBalances: balances.data },
    { locale },
  )
  const subscription = company.data.subscription
  const periodEnd = subscription?.cancelAt ?? subscription?.periodEnd
  const ending = subscription?.cancelAtPeriodEnd || subscription?.cancelAt

  return (
    <BillingCard className={CLASS}>
      <CardLabel>Plan</CardLabel>
      {view.plan ? (
        <p className="flex items-baseline gap-2">
          <span className="text-2xl font-semibold">{view.plan.name}</span>
          {view.plan.price && <span className="text-sm text-muted-foreground">{priceText(view.plan.price)}</span>}
        </p>
      ) : (
        <p className="text-sm text-muted-foreground">You are not on a plan.</p>
      )}
      <div className="border-t">
        {periodEnd && <DetailRow label={ending ? "Ends" : "Renews"}>{shortDate(periodEnd, locale, { year: true })}</DetailRow>}
        {view.planCredits.map((row) => (
          <DetailRow key={row.creditId} label="Credits">
            {creditText(row)}
          </DetailRow>
        ))}
        {included
          .filter((row) => row.limit)
          .map((row) => (
            <DetailRow key={row.featureId} label={row.name}>
              {row.limit?.text}
            </DetailRow>
          ))}
      </div>
      {view.canChangePlan && (
        <Button asChild size="sm" variant="outline" className="mt-auto self-start">
          <Link href="/pricing">{view.plan ? "Change plan" : "Choose a plan"}</Link>
        </Button>
      )}
    </BillingCard>
  )
}

function priceText(price: PlanPrice) {
  if (price.kind === "free") return "Free"
  if (price.kind === "usageBased") return "Usage-based"
  return price.period ? `${price.amount} / ${price.period}` : price.amount
}

function creditText({ text }: PlanCreditRow) {
  if (text.kind === "total") return text.period ? `${text.amount} each ${text.period}` : text.amount
  return `${text.amount} per ${text.licenseName}`
}
