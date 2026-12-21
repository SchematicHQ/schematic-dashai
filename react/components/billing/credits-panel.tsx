"use client"

import {
  type CreditBurndownView,
  deriveCreditBundles,
  deriveCreditBurndown,
  formatCredits,
  useCheckoutLauncher,
  useResolvedLocale,
} from "@schematichq/schematic-components/elements"
import {
  type CreditBalanceEntry,
  type UsageHistoryPeriod,
  useCatalog,
  useCompany,
  useCreditBalances,
  useCreditUsageHistory,
} from "@schematichq/schematic-react"
import { TrendingUp } from "lucide-react"
import { type ReactNode, useMemo, useState } from "react"
import { BurndownChart } from "@/components/billing/burndown-chart"
import { Forecast } from "@/components/billing/credits-card"
import { BillingCard, CardLabel, Segmented, loadState } from "@/components/billing/section"
import { useAutoTopup } from "@/components/billing/use-auto-topup"
import { Button } from "@/components/ui/button"
import { BUY_CREDITS_SKIP, DAY_MS, planCredit, shortDate } from "@/lib/billing"

const CLASS = "md:col-span-5"

const PERIODS: { value: UsageHistoryPeriod; label: string }[] = [
  { value: "billing", label: "This period" },
  { value: "30d", label: "30 days" },
  { value: "7d", label: "7 days" },
]

export function CreditsPanel() {
  const company = useCompany()
  const balances = useCreditBalances()
  const pending = loadState(CLASS, company, balances)
  if (pending) return pending
  const balance = planCredit(balances.data ?? [], company.data)
  return balance ? <Panel balance={balance} /> : null
}

function Panel({ balance }: { balance: CreditBalanceEntry }) {
  const locale = useResolvedLocale()
  const launcher = useCheckoutLauncher()
  const [period, setPeriod] = useState<UsageHistoryPeriod>("billing")
  const history = useCreditUsageHistory(balance.creditId, { period })
  const view = useMemo(
    () => history.data && deriveCreditBurndown(history.data, { balance, locale }),
    [history.data, balance, locale],
  )

  return (
    <BillingCard className={CLASS}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-3">
          <CardLabel>Credits</CardLabel>
          <p className="flex items-baseline gap-2">
            <span className="text-5xl font-semibold tabular-nums">{formatCredits(Math.floor(balance.remaining), locale)}</span>
            <span className="text-muted-foreground">remaining</span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Segmented label="Chart period" options={PERIODS} value={period} onChange={setPeriod} />
          {balance.purchasable && (
            <Button size="sm" onClick={() => launcher.open({ steps: { initial: "credits", skip: BUY_CREDITS_SKIP } })}>
              Buy credits
            </Button>
          )}
        </div>
      </div>
      {view && <Forecast view={view} remaining={balance.remaining} locale={locale} />}
      {view ? (
        <BurndownChart view={view} className="h-56" detailed />
      ) : history.error ? (
        <p className="text-sm text-muted-foreground">Usage history is unavailable.</p>
      ) : (
        <div className="h-56 animate-pulse rounded-md bg-muted/40" />
      )}
      {view && <Outlook view={view} balance={balance} locale={locale} />}
    </BillingCard>
  )
}

function Outlook({ view, balance, locale }: { view: CreditBurndownView; balance: CreditBalanceEntry; locale: string }) {
  const forecast = view.forecast
  if (forecast?.kind !== "runsOut") return null

  const resetsAt = view.resetsAt
  const daysToReset = resetsAt ? Math.max(0, (resetsAt.getTime() - Date.now()) / DAY_MS) : null
  const shortfall =
    daysToReset !== null && forecast.beforeReset
      ? Math.ceil(forecast.ratePerDay * daysToReset - balance.remaining)
      : 0

  return (
    <>
      <div className="grid grid-cols-1 gap-4 border-t pt-4 sm:grid-cols-3 sm:divide-x">
        <Stat value={forecast.rateText} unit="per day" caption="7-day average" />
        <Stat value={shortDate(forecast.zeroAt, locale)} caption={forecast.toLimit ? "Reaches its limit" : "Out of credits"} />
        {shortfall > 0 && <Stat value={formatCredits(shortfall, locale)} unit="credits" caption="Short of renewal" />}
      </div>
      {shortfall > 0 && resetsAt && (
        <Recommendation balance={balance} shortfall={shortfall} resetsAt={resetsAt} locale={locale} />
      )}
    </>
  )
}

function Stat({ value, unit, caption }: { value: ReactNode; unit?: string; caption: string }) {
  return (
    <div className="flex flex-col gap-1 sm:pl-4 sm:first:pl-0">
      <p className="flex items-baseline gap-1.5">
        <span className="text-2xl font-semibold tabular-nums">{value}</span>
        {unit && <span className="text-sm text-muted-foreground">{unit}</span>}
      </p>
      <p className="text-xs text-muted-foreground">{caption}</p>
    </div>
  )
}

function Recommendation({
  balance,
  shortfall,
  resetsAt,
  locale,
}: {
  balance: CreditBalanceEntry
  shortfall: number
  resetsAt: Date
  locale: string
}) {
  const launcher = useCheckoutLauncher()
  const company = useCompany()
  const catalog = useCatalog()
  const autoTopup = useAutoTopup(balance)

  const bundles = useMemo(() => {
    if (catalog.data?.source !== "company") return []
    return deriveCreditBundles(catalog.data.catalog, company.data, { credits: [balance.creditId], locale }).rows
      .filter((row) => row.credits !== null)
      .sort((a, b) => (a.credits ?? 0) - (b.credits ?? 0))
  }, [catalog.data, company.data, balance.creditId, locale])

  const bundle = bundles.find((row) => (row.credits ?? 0) >= shortfall) ?? bundles[bundles.length - 1]
  if (!bundle?.credits) return null

  const spare = bundle.credits - shortfall
  const text =
    spare >= 0
      ? `${bundle.creditsText} credits gets you to ${shortDate(resetsAt, locale)} with about ${formatCredits(spare, locale)} to spare`
      : `${bundle.creditsText} credits covers ${formatCredits(bundle.credits, locale)} of the ${formatCredits(shortfall, locale)} you're short`

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-lg border px-4 py-3 text-sm">
      <TrendingUp aria-hidden className="size-4 text-muted-foreground" />
      <span className="flex-1">{text}</span>
      {autoTopup?.selfService && !autoTopup.enabled && (
        <Button size="sm" variant="ghost" onClick={autoTopup.open}>
          Set up auto top-up
        </Button>
      )}
      <Button
        size="sm"
        variant="outline"
        onClick={() =>
          launcher.open({
            selection: { creditBundles: { [bundle.id]: 1 } },
            steps: { initial: "credits", skip: BUY_CREDITS_SKIP },
          })
        }
      >
        Buy {bundle.creditsText}
        {bundle.priceText ? ` for ${bundle.priceText}` : ""}
      </Button>
    </div>
  )
}
