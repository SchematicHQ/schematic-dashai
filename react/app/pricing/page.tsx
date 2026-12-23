"use client"

import { PricingEstimator } from "@/components/billing/pricing-estimator"

export default function PricingPage() {
  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto max-w-5xl px-6 py-8">
        <h1 className="mb-6 text-2xl font-bold">Pricing</h1>
        <PricingEstimator />
      </div>
    </div>
  )
}
