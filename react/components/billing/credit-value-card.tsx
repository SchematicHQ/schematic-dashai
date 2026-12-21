"use client"

import {
  deriveCreditBurndown,
  formatCredits,
  formatNumber,
  plural,
  useResolvedLocale,
} from "@schematichq/schematic-components/elements"
import {
  type CreditBalanceEntry,
  type FeatureUsage,
  useCompany,
  useCreditBalances,
  useCreditLedger,
  useCreditUsageHistory,
  useFeatureUsage,
} from "@schematichq/schematic-react"
import Link from "next/link"
import { Fragment, useMemo } from "react"
import { BillingCard, loadState } from "@/components/billing/section"
import { planCredit } from "@/lib/billing"

export function CreditValueCard({ className }: { className?: string }) {
  const company = useCompany()
  const balances = useCreditBalances()
  const usage = useFeatureUsage()
  const pending = loadState(className, company, balances, usage)
  if (pending) return pending
  const balance = planCredit(balances.data ?? [], company.data)
  return balance ? <CreditValue balance={balance} features={usage.data ?? []} className={className} /> : null
}

function CreditValue({
  balance,
  features,
  className,
}: {
  balance: CreditBalanceEntry
  features: FeatureUsage[]
  className?: string
}) {
  const locale = useResolvedLocale()
  const history = useCreditUsageHistory(balance.creditId)
  const draws = useCreditLedger({ credits: [balance.creditId] })
  const view = useMemo(
    () => history.data && deriveCreditBurndown(history.data, { balance, locale, groupBy: "feature" }),
    [history.data, balance, locale],
  )

  const options = useMemo(() => {
    const drawn = new Map<string, { total: number; count: number }>()
    for (const entry of draws.data?.entries ?? []) {
      if (entry.kind !== "drawdown" || !entry.feature) continue
      const sum = drawn.get(entry.feature.id) ?? { total: 0, count: 0 }
      drawn.set(entry.feature.id, { total: sum.total + Math.abs(entry.amount), count: sum.count + 1 })
    }
    return features
      .filter((f) => f.creditId === balance.creditId && f.access)
      .map((feature) => {
        // Token-priced features have no flat rate, so they cost what the company's recent uses averaged.
        const flat = feature.consumptionRate && feature.consumptionRate > 0 ? feature.consumptionRate : null
        const sum = drawn.get(feature.featureId)
        const averaged = sum && sum.count > 0 ? sum.total / sum.count : null
        const cost = flat ?? (averaged && averaged > 0 ? averaged : null)
        return cost ? { feature, cost, flat: flat !== null } : null
      })
      .filter((option) => option !== null)
  }, [features, balance.creditId, draws.data])

  const pending = loadState(className, history, draws)
  if (pending) return pending
  if (options.length === 0) return null

  const remaining = Math.max(0, balance.remaining)
  const rate = view?.forecast?.kind === "runsOut" ? view.forecast.ratePerDay : null
  const days = rate ? Math.floor(remaining / rate) : null

  return (
    <BillingCard className={className}>
      <h2 className="font-semibold">What {formatCredits(Math.floor(remaining), locale)} credits gets you</h2>
      <div className="flex flex-wrap items-stretch gap-4">
        {options.map(({ feature, cost, flat }, i) => {
          const count = Math.floor(remaining / cost)
          return (
            <Fragment key={feature.featureId}>
              {i > 0 && <span className="self-center text-xs text-muted-foreground">or</span>}
              <div className="flex min-w-28 flex-1 flex-col gap-1">
                <p className="flex items-baseline gap-1.5">
                  <span className="text-2xl font-semibold tabular-nums">{formatNumber(count, locale)}</span>
                  <span className="text-sm text-muted-foreground">
                    {plural(locale, count, {
                      one: feature.featureSingularName || feature.featureName,
                      other: feature.featurePluralName || feature.featureName,
                    }).toLowerCase()}
                  </span>
                </p>
                <p className="text-xs text-muted-foreground">
                  {flat ? "" : "About "}
                  {formatNumber(cost, locale, { maximumFractionDigits: 1 })} credits each
                </p>
              </div>
            </Fragment>
          )
        })}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-sm">
        <span className="text-muted-foreground">
          {days !== null
            ? `At your team's pace, about ${plural(locale, days, { one: "1 day", other: `${formatNumber(days, locale)} days` })} of work`
            : "No recent usage to estimate from"}
        </span>
        <Link href="/pricing" className="text-accent hover:underline">
          Estimate what you need
        </Link>
      </div>
    </BillingCard>
  )
}
