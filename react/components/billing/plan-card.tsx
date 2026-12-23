"use client"

import {
  derivePlanManager,
  deriveUnsubscribe,
  type PlanCreditRow,
  type PlanPrice,
  useResolvedLocale,
} from "@schematichq/schematic-components/elements"
import { type Company, type FeatureUsage, useCompany, useCreditBalances, useFeatureUsage, useUnsubscribe } from "@schematichq/schematic-react"
import Link from "next/link"
import { useState } from "react"
import { useIncludedRows } from "@/components/billing/included-card"
import { BillingCard, CardLabel, DetailRow, loadState } from "@/components/billing/section"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { shortDate } from "@/lib/billing"

const CLASS = "md:col-span-2"

export function PlanCard() {
  const locale = useResolvedLocale()
  const company = useCompany()
  const usage = useFeatureUsage()
  const balances = useCreditBalances()
  const included = useIncludedRows(usage.data)
  const [cancelling, setCancelling] = useState(false)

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
      <div className="mt-auto flex items-center justify-between gap-2">
        {view.canChangePlan && (
          <Button asChild size="sm" variant="outline">
            <Link href="/pricing">{view.plan ? "Change plan" : "Choose a plan"}</Link>
          </Button>
        )}
        {subscription && !ending && (
          <Button size="sm" variant="ghost" className="text-muted-foreground" onClick={() => setCancelling(true)}>
            Cancel plan
          </Button>
        )}
      </div>
      {cancelling && (
        <CancelPlanDialog
          company={company.data}
          features={usage.data}
          locale={locale}
          onClose={() => setCancelling(false)}
        />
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

function CancelPlanDialog({
  company,
  features,
  locale,
  onClose,
}: {
  company: Company
  features: FeatureUsage[]
  locale: string
  onClose: () => void
}) {
  const { unsubscribe, isMutating } = useUnsubscribe()
  const [failed, setFailed] = useState(false)
  const view = deriveUnsubscribe(company, features, { locale })

  return (
    <Dialog open onOpenChange={(open) => !open && !isMutating && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Cancel {view.plan?.name ?? "your plan"}?</DialogTitle>
          <DialogDescription>
            You keep everything until {view.accessEndsOn}. After that you stop paying {view.total} a {view.period}
            {view.addOns.length > 0 ? ", add-ons included" : ""}, and the plan's credits stop renewing.
          </DialogDescription>
        </DialogHeader>
        {failed && (
          <p role="alert" className="text-sm text-destructive">
            That didn't cancel. Try again.
          </p>
        )}
        <DialogFooter>
          <Button variant="ghost" onClick={onClose} disabled={isMutating}>
            Keep plan
          </Button>
          <Button
            variant="destructive"
            disabled={isMutating || !view.canUnsubscribe}
            onClick={async () => {
              setFailed(false)
              try {
                await unsubscribe()
                onClose()
              } catch {
                setFailed(true)
              }
            }}
          >
            {isMutating ? "Cancelling…" : "Cancel plan"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
