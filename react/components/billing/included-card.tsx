"use client"

import { deriveIncludedFeatures, useResolvedLocale } from "@schematichq/schematic-components/elements"
import { type FeatureUsage, useCompany, useFeatureUsage } from "@schematichq/schematic-react"
import { Check } from "lucide-react"
import { useMemo } from "react"
import { BillingCard, CardLabel, Meter, loadState } from "@/components/billing/section"
import { percentOf } from "@/lib/billing"

const CLASS = "md:col-span-2"

type IncludedRow = {
  featureId: string
  name: string
  limit: { text: string; percent: number } | null
  unlimited: boolean
}

export function useIncludedRows(features: FeatureUsage[] | undefined): IncludedRow[] {
  const locale = useResolvedLocale()
  return useMemo(() => {
    if (!features) return []
    // Credit-burning features are counted in credits, on the spend card.
    return deriveIncludedFeatures(features, { locale, showCredits: false })
      // `access` is false once a feature is at its limit, though the plan still includes it.
      .filter(
        (row) =>
          row.source.valueType !== "credit" &&
          !row.source.creditId &&
          (row.source.access || (row.source.allocation ?? 0) > 0),
      )
      .map((row) => {
        const summary = row.usageSummary
        return {
          featureId: row.featureId,
          name: row.source.featurePluralName || row.name,
          limit:
            summary?.kind === "limited"
              ? {
                  text: `${summary.amount} of ${summary.allocation}`,
                  percent: percentOf(row.source.usage ?? 0, row.source.allocation ?? 0),
                }
              : null,
          unlimited: summary?.kind === "unlimited" || row.source.valueType === "unlimited",
        }
      })
  }, [features, locale])
}

export function IncludedCard() {
  const company = useCompany()
  const usage = useFeatureUsage()
  const rows = useIncludedRows(usage.data)

  const pending = loadState(CLASS, company, usage)
  if (pending) return pending
  if (rows.length === 0) return null

  const planName = company.data?.plan?.name
  return (
    <BillingCard className={CLASS}>
      <CardLabel>{planName ? `Included in ${planName}` : "Included"}</CardLabel>
      <ul className="flex flex-col gap-4">
        {rows.map((row) => (
          <li key={row.featureId} className="flex flex-col gap-2 text-sm">
            <div className="flex items-center justify-between gap-4">
              <span className="font-medium">{row.name}</span>
              {row.limit ? (
                <span className="tabular-nums text-muted-foreground">{row.limit.text}</span>
              ) : row.unlimited ? (
                <span className="text-muted-foreground">Unlimited</span>
              ) : (
                <Check aria-label="Included" className="size-4 text-[var(--chart-2)]" />
              )}
            </div>
            {row.limit && <Meter percent={row.limit.percent} />}
          </li>
        ))}
      </ul>
    </BillingCard>
  )
}
