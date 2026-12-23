"use client"

import { ActivityCard } from "@/components/billing/activity-card"
import { AutoTopupCard } from "@/components/billing/auto-topup-card"
import { ByPersonCard } from "@/components/billing/by-person-card"
import { CreditValueCard } from "@/components/billing/credit-value-card"
import { CreditsPanel } from "@/components/billing/credits-panel"
import { LimitsSummaryCard } from "@/components/billing/limits-summary-card"
import { WalletCard } from "@/components/billing/wallet-card"

export default function CreditsPage() {
  return (
    <div className="grid items-start gap-4 md:grid-cols-5">
      <CreditsPanel />
      <div className="flex flex-col gap-4 md:col-span-3">
        <WalletCard />
        <CreditValueCard />
        <ActivityCard />
      </div>
      <div className="flex flex-col gap-4 md:col-span-2">
        <AutoTopupCard />
        <LimitsSummaryCard />
        <ByPersonCard />
      </div>
    </div>
  )
}
