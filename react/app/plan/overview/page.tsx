"use client"

import { CreditSpendCard } from "@/components/billing/credit-spend-card"
import { CreditsCard } from "@/components/billing/credits-card"
import { IncludedCard } from "@/components/billing/included-card"
import { InvoicesPreviewCard } from "@/components/billing/invoices-preview-card"
import { PaymentMethodCard } from "@/components/billing/payment-method-card"
import { PlanCard } from "@/components/billing/plan-card"
import { UpcomingBillCard } from "@/components/billing/upcoming-bill-card"

export default function OverviewPage() {
  return (
    <div className="grid gap-4 md:grid-cols-5">
      <CreditsCard />
      <PlanCard />
      <UpcomingBillCard />
      <PaymentMethodCard />
      <CreditSpendCard />
      <IncludedCard />
      <InvoicesPreviewCard />
    </div>
  )
}
