"use client"

import { CreditSpendCard } from "@/components/billing/credit-spend-card"
import { CreditsCard } from "@/components/billing/credits-card"
import { IncludedCard } from "@/components/billing/included-card"
import { InvoicesCard } from "@/components/billing/invoices-card"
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
      <InvoicesCard className="md:col-span-5" preview={3} />
    </div>
  )
}
