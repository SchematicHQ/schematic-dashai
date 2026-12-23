"use client"

import {
  type CreditBurndownView,
  deriveCreditBurndown,
  formatCredits,
  plural,
  useCheckoutLauncher,
  useResolvedLocale,
} from "@schematichq/schematic-components/elements"
import {
  type CreditBalanceEntry,
  useCompany,
  useCreditBalances,
  useCreditUsageHistory,
} from "@schematichq/schematic-react"
import { ArrowRight } from "lucide-react"
import Link from "next/link"
import { useMemo } from "react"
import { BurndownChart } from "@/components/billing/burndown-chart"
import { BillingCard, CardLabel, loadState } from "@/components/billing/section"
import { Button } from "@/components/ui/button"
import { useAutoTopup } from "@/components/billing/use-auto-topup"
import { BUY_CREDITS_SKIP, daysBetween, planCredit } from "@/lib/billing"
import { cn } from "@/lib/utils"

const CLASS = "md:col-span-3"

export function CreditsCard() {
  const company = useCompany()
  const balances = useCreditBalances()
  const pending = loadState(CLASS, company, balances)
  if (pending) return pending
  const balance = planCredit(balances.data ?? [], company.data)
  return balance ? <CreditsBody balance={balance} /> : null
}

function CreditsBody({ balance }: { balance: CreditBalanceEntry }) {
  const locale = useResolvedLocale()
  const launcher = useCheckoutLauncher()
  const history = useCreditUsageHistory(balance.creditId)
  const view = useMemo(
    () => history.data && deriveCreditBurndown(history.data, { balance, locale }),
    [history.data, balance, locale],
  )

  const autoTopup = useAutoTopup(balance)
  return (
    <BillingCard className={CLASS}>
      <div className="flex items-center justify-between gap-4">
        <CardLabel>Credits</CardLabel>
        <Link href="/plan/credits" className="flex items-center gap-1 text-sm text-accent hover:underline">
          Open wallet <ArrowRight aria-hidden className="size-3.5" />
        </Link>
      </div>
      <p className="flex items-baseline gap-2">
        <span className="text-4xl font-semibold tabular-nums">{formatCredits(Math.floor(Math.max(0, balance.remaining)), locale)}</span>
        <span className="text-sm text-muted-foreground">remaining</span>
      </p>
      {view && <Forecast view={view} remaining={balance.remaining} locale={locale} />}
      {view ? (
        <BurndownChart view={view} />
      ) : history.error ? (
        <p className="text-sm text-muted-foreground">Usage history is unavailable.</p>
      ) : (
        <div className="h-28 animate-pulse rounded-md bg-muted/40" />
      )}
      <div className="mt-auto flex flex-wrap gap-2">
        {balance.purchasable && (
          <Button
            size="sm"
            onClick={() => launcher.open({ steps: { initial: "credits", skip: BUY_CREDITS_SKIP } })}
          >
            Buy credits
          </Button>
        )}
        {autoTopup?.selfService && (
          <Button
            size="sm"
            variant="outline"
            onClick={autoTopup.open}
          >
            {autoTopup.enabled ? "Edit auto top-up" : "Set up auto top-up"}
          </Button>
        )}
      </div>
    </BillingCard>
  )
}

export function Forecast({ view, remaining, locale }: { view: CreditBurndownView; remaining: number; locale: string }) {
  const forecast = view.forecast
  if (!forecast) return null
  // Usage history can disagree with the live balance, so the balance decides "out".
  if (forecast.kind === "depleted") {
    return remaining <= 0 ? <Caption tone="danger" text="Out of credits" /> : null
  }
  if (!forecast.warn) {
    return <Caption text={`At this rate, credits last until about ${forecast.zeroText}`} />
  }
  const days = view.resetsAt && forecast.beforeReset ? daysBetween(forecast.zeroAt, view.resetsAt) : 0
  const detail = days > 0 ? `${plural(locale, days, { one: "1 day", other: `${days} days` })} before your plan renews` : null
  return <Caption tone="warning" text={`Out of credits around ${forecast.zeroText}`} detail={detail} />
}

function Caption({ tone, text, detail }: { tone?: "warning" | "danger"; text: string; detail?: string | null }) {
  return (
    <p className="flex flex-wrap items-center gap-x-2 text-sm">
      {tone && (
        <span
          aria-hidden
          className={cn("size-2 rounded-full", tone === "warning" ? "bg-[var(--chart-3)]" : "bg-destructive")}
        />
      )}
      <span className={tone ? "font-medium" : "text-muted-foreground"}>{text}</span>
      {detail && <span className="text-muted-foreground">{detail}</span>}
    </p>
  )
}
