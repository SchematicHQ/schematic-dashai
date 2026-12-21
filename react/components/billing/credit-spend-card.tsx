"use client"

import {
  deriveCreditBurndown,
  formatConsumptionRate,
  formatNumber,
  plural,
  useResolvedLocale,
} from "@schematichq/schematic-components/elements"
import {
  type CreditBalanceEntry,
  type FeatureUsage,
  useCompany,
  useCreditBalances,
  useCreditUsageHistory,
  useFeatureUsage,
} from "@schematichq/schematic-react"
import { useMemo } from "react"
import { BillingCard, Meter, loadState } from "@/components/billing/section"
import { percentOf, planCredit } from "@/lib/billing"

const CLASS = "md:col-span-3"

export function CreditSpendCard() {
  const company = useCompany()
  const balances = useCreditBalances()
  const usage = useFeatureUsage()
  const pending = loadState(CLASS, company, balances, usage)
  if (pending) return pending
  const balance = planCredit(balances.data ?? [], company.data)
  return balance ? <CreditSpend balance={balance} features={usage.data ?? []} /> : null
}

function CreditSpend({ balance, features }: { balance: CreditBalanceEntry; features: FeatureUsage[] }) {
  const locale = useResolvedLocale()
  const history = useCreditUsageHistory(balance.creditId)
  const view = useMemo(
    () => history.data && deriveCreditBurndown(history.data, { balance, locale, groupBy: "feature" }),
    [history.data, balance, locale],
  )
  const rows = useMemo(() => {
    if (!view) return []
    const totals = new Map<string, number>()
    for (const day of view.days) {
      for (const segment of day.segments) {
        totals.set(segment.seriesKey, (totals.get(segment.seriesKey) ?? 0) + segment.amount)
      }
    }
    return view.series
      .map((series) => ({ series, amount: totals.get(series.key) ?? 0 }))
      .filter((row) => row.amount > 0)
      .sort((a, b) => b.amount - a.amount)
  }, [view])

  const pending = loadState(CLASS, history)
  if (pending) return pending
  if (!view) return null

  const total = rows.reduce((sum, row) => sum + row.amount, 0)
  return (
    <BillingCard className={CLASS}>
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="flex items-baseline gap-2 font-semibold">
          Where credits went
          <span className="text-sm font-normal text-muted-foreground">since {view.rangeStartText}</span>
        </h2>
        <span className="text-sm font-medium tabular-nums">{formatNumber(Math.round(total), locale)} used</span>
      </div>
      {rows.length === 0 ? (
        <p className="border-t pt-3 text-sm text-muted-foreground">No credits used yet this period.</p>
      ) : (
        <ul className="flex flex-col">
          {rows.map(({ series, amount }) => {
            const feature = features.find((f) => f.featureId === series.key)
            return (
              <li
                key={series.key}
                className="grid grid-cols-[minmax(0,1fr)_minmax(0,9rem)_6rem_4rem] items-center gap-4 border-t py-3 text-sm"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium">{series.name ?? "Other"}</p>
                  {!!feature?.consumptionRate && feature.consumptionRate > 0 && (
                    <p className="truncate text-xs text-muted-foreground">
                      {formatConsumptionRate(feature.consumptionRate, locale)} credits each
                    </p>
                  )}
                </div>
                <Meter percent={percentOf(amount, total)} />
                <span className="text-right text-muted-foreground tabular-nums">
                  {feature?.usage ? countText(feature, feature.usage, locale) : null}
                </span>
                <span className="text-right font-medium tabular-nums">{formatNumber(Math.round(amount), locale)}</span>
              </li>
            )
          })}
        </ul>
      )}
    </BillingCard>
  )
}

function countText(feature: FeatureUsage, count: number, locale: string) {
  const one = feature.featureSingularName || "use"
  const other = feature.featurePluralName || "uses"
  return `${formatNumber(count, locale)} ${plural(locale, count, { one, other })}`
}
