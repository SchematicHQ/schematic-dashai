"use client"

import {
  checkoutSelectionFor,
  derivePricingTable,
  formatCredits,
  formatCurrency,
  type PricingCard,
  useCheckoutLauncher,
  useResolvedLocale,
} from "@schematichq/schematic-components/elements"
import { type Catalog, useCatalog, useCompany, useCreditLedger } from "@schematichq/schematic-react"
import { Check, Minus, Plus } from "lucide-react"
import { useMemo, useState } from "react"
import { BillingCard, loadState } from "@/components/billing/section"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { percentOf } from "@/lib/billing"
import { cn } from "@/lib/utils"

const DAYS_A_MONTH = 30
// Roughly one dashboard generation on the default model, for a company with no draws yet.
const DEFAULT_PROMPT_CREDITS = 40

type Plan = Catalog["plans"][number]

type Estimate = {
  card: PricingCard
  included: number
  topUp: number
  totalMinor: number | null
  fits: boolean
  seatLimit: number | null
  paidSeatFeatureId: string | null
}

export function PricingEstimator() {
  const locale = useResolvedLocale()
  const launcher = useCheckoutLauncher()
  const company = useCompany()
  const catalog = useCatalog()
  const [people, setPeople] = useState(3)
  const [prompts, setPrompts] = useState(15)

  const companyCatalog = catalog.data?.source === "company" ? catalog.data.catalog : undefined
  const creditId = companyCatalog?.plans.flatMap((p) => p.includedCreditGrants)[0]?.creditId
  const draws = useCreditLedger({ credits: creditId ? [creditId] : [] })
  const averageCost = useMemo(() => {
    // Prompts are priced by token; validations share the credit at a flat rate.
    const tokenPriced = new Set(
      companyCatalog?.plans
        .flatMap((p) => p.entitlements)
        .filter((e) => e.creditId === creditId && !e.consumptionRate)
        .map((e) => e.featureId),
    )
    let total = 0
    let count = 0
    for (const entry of draws.data?.entries ?? []) {
      if (entry.kind !== "drawdown" || !entry.feature || !tokenPriced.has(entry.feature.id)) continue
      total += Math.abs(entry.amount)
      count += 1
    }
    return count > 0 ? total / count : null
  }, [draws.data, companyCatalog, creditId])
  const promptCost = averageCost ?? DEFAULT_PROMPT_CREDITS

  const view = useMemo(
    () => catalog.data && derivePricingTable(catalog.data, { locale, period: "month", company: company.data }),
    [catalog.data, locale, company.data],
  )

  const pending = loadState(undefined, catalog)
  if (pending || !view || !catalog.data) return pending

  const monthly = Math.round((people * prompts * DAYS_A_MONTH * promptCost) / 10) * 10
  const perCredit = cheapestCreditPrice(catalog.data.catalog.creditBundles, creditId, view.currency)
  const estimates = view.plans
    .filter((card) => card.custom === null)
    .map((card) => estimate(card, monthly, people, perCredit))
  const bestFit = estimates
    .filter((e) => e.fits && e.totalMinor !== null)
    .sort((a, b) => (a.totalMinor ?? 0) - (b.totalMinor ?? 0))[0]

  return (
    <div className="flex flex-col gap-4">
      <BillingCard className="md:flex-row md:items-center md:justify-between">
        <div className="flex flex-col gap-4">
          <h2 className="font-semibold">What will you use?</h2>
          <div className="flex flex-wrap gap-4">
            <Stepper label="People" value={people} onChange={setPeople} min={1} />
            <Stepper label="Prompts each, per day" value={prompts} onChange={setPrompts} min={0} />
          </div>
        </div>
        <div className="flex flex-col gap-1 md:border-l md:pl-6">
          <span className="text-xs text-muted-foreground">About</span>
          <p className="flex items-baseline gap-2">
            <span className="text-4xl font-semibold tabular-nums">{formatCredits(monthly, locale)}</span>
            <span className="text-sm text-muted-foreground">credits a month</span>
          </p>
          <span className="text-xs text-muted-foreground">
            At about {formatCredits(Math.round(promptCost * 10) / 10, locale)} credits a prompt
            {averageCost === null ? "" : ", your team's average"}
          </span>
        </div>
      </BillingCard>
      <div className="grid gap-4 md:grid-cols-3">
        {estimates.map((e) => (
          <PlanCard
            key={e.card.id}
            estimate={e}
            best={bestFit?.card.id === e.card.id}
            monthly={monthly}
            people={people}
            currency={view.currency}
            locale={locale}
            onChoose={() => {
              const selection = checkoutSelectionFor(view, e.card, "plan")
              launcher.open({
                selection: e.paidSeatFeatureId
                  ? { ...selection, quantities: { ...selection.quantities, [e.paidSeatFeatureId]: people } }
                  : selection,
              })
            }}
          />
        ))}
      </div>
    </div>
  )
}

function PlanCard({
  estimate: e,
  best,
  monthly,
  people,
  currency,
  locale,
  onChoose,
}: {
  estimate: Estimate
  best: boolean
  monthly: number
  people: number
  currency: string
  locale: string
  onChoose: () => void
}) {
  const { card } = e
  const action = card.action
  const current = action?.kind === "current"
  const disabled = !e.fits || current || action === null || (action.kind !== "choose")
  const covered = Math.min(monthly, e.included)

  return (
    <BillingCard className={cn(best && "border-foreground", !e.fits && "opacity-60")}>
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-semibold">{card.name}</h3>
        {best && (
          <Badge variant="outline" className="border-[var(--chart-2)]/40 bg-[var(--chart-2)]/10 text-[var(--chart-2)]">
            Best fit
          </Badge>
        )}
      </div>
      <p className="flex items-baseline gap-1.5">
        <span className="text-4xl font-semibold tabular-nums">{priceText(card)}</span>
        {card.price.kind === "amount" && card.price.period && (
          <span className="text-sm text-muted-foreground">/ {card.price.period}</span>
        )}
      </p>
      <ul className="flex flex-col gap-1.5 text-sm">
        {card.credits.map((line) => (
          <li key={line.creditId} className="font-medium">
            {line.amount} {line.creditName}
            {line.perLicense ? ` per ${line.perLicense}` : ""}
            {line.period ? ` each ${line.period}` : ""}
          </li>
        ))}
        {card.entitlements.map((row) => (
          <li key={row.featureId} className="flex items-center gap-2 text-muted-foreground">
            <Check aria-hidden className="size-3.5" />
            {entitlementText(row)}
          </li>
        ))}
      </ul>
      <div className="mt-auto flex flex-col gap-2 border-t pt-4 text-sm">
        <span className="text-xs text-muted-foreground">For your usage</span>
        {!e.fits ? (
          <p className="text-muted-foreground">
            Fits up to {e.seatLimit} {e.seatLimit === 1 ? "person" : "people"}; you plan {people}
          </p>
        ) : (
          <>
            <div className="flex h-1.5 overflow-hidden rounded-full bg-muted">
              <div className="bg-accent" style={{ width: `${percentOf(covered, Math.max(monthly, e.included))}%` }} />
              <div className="bg-[var(--chart-3)]" style={{ width: `${percentOf(e.topUp, Math.max(monthly, e.included))}%` }} />
            </div>
            <p className="flex items-baseline gap-1.5">
              <span className="text-lg font-semibold tabular-nums">
                {e.totalMinor === null
                  ? priceText(card)
                  : `${e.topUp > 0 ? "About " : ""}${formatCurrency(e.totalMinor, currency, locale)}`}
              </span>
              <span className="text-xs text-muted-foreground">a month</span>
            </p>
            <p className="text-xs text-muted-foreground">
              {e.topUp > 0
                ? `${formatCredits(e.included, locale)} included, about ${formatCredits(e.topUp, locale)} in top-ups`
                : `Covers ${formatCredits(monthly, locale)} with ${formatCredits(e.included - monthly, locale)} to spare`}
            </p>
          </>
        )}
      </div>
      <Button variant={best && !disabled ? "default" : "outline"} disabled={disabled} onClick={onChoose}>
        {current ? "Current plan" : "Choose plan"}
      </Button>
    </BillingCard>
  )
}

function Stepper({
  label,
  value,
  onChange,
  min,
}: {
  label: string
  value: number
  onChange: (value: number) => void
  min: number
}) {
  const id = label.toLowerCase().replace(/\W+/g, "-")
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-xs text-muted-foreground">
        {label}
      </label>
      <div className="flex h-8 items-center rounded-md border">
        <button
          type="button"
          aria-label={`Fewer ${label.toLowerCase()}`}
          className="px-2 text-muted-foreground hover:text-foreground"
          onClick={() => onChange(Math.max(min, value - 1))}
        >
          <Minus className="size-3.5" />
        </button>
        <input
          id={id}
          inputMode="numeric"
          className="w-14 border-x bg-transparent text-center text-sm tabular-nums outline-none"
          value={value}
          onChange={(event) => {
            const next = Number(event.target.value.replace(/\D/g, ""))
            onChange(Math.max(min, Number.isFinite(next) ? next : min))
          }}
        />
        <button
          type="button"
          aria-label={`More ${label.toLowerCase()}`}
          className="px-2 text-muted-foreground hover:text-foreground"
          onClick={() => onChange(value + 1)}
        >
          <Plus className="size-3.5" />
        </button>
      </div>
    </div>
  )
}

function estimate(card: PricingCard, monthly: number, people: number, perCredit: number | null): Estimate {
  const plan = card.source as Plan
  const seat = plan.entitlements.find((e) => /seat/i.test(e.featureName))
  const seatLimit = seat?.priceBehavior === "pay_in_advance" ? null : (seat?.valueNumeric ?? null)
  const included = plan.includedCreditGrants
    .filter((g) => !g.resetCadence || g.resetCadence === "monthly")
    .reduce((sum, g) => sum + (g.licenseId ? g.creditAmount * people + (g.companyCreditAmount ?? 0) : g.creditAmount), 0)
  const topUp = Math.max(0, monthly - included)
  const seatPrice =
    seat?.priceBehavior === "pay_in_advance" && seat.meteredMonthlyPrice
      ? Number(seat.meteredMonthlyPrice.priceDecimal ?? seat.meteredMonthlyPrice.price) * people
      : 0
  const priceMinor = plan.monthlyPrice ? plan.monthlyPrice.price + Math.round(seatPrice) : null
  const totalMinor =
    priceMinor === null ? null : topUp > 0 && perCredit === null ? null : priceMinor + Math.round(topUp * (perCredit ?? 0))
  return {
    card,
    included,
    topUp,
    totalMinor,
    fits: seatLimit === null || people <= seatLimit,
    seatLimit,
    paidSeatFeatureId: seat?.priceBehavior === "pay_in_advance" ? seat.featureId : null,
  }
}

function cheapestCreditPrice(bundles: Catalog["creditBundles"], creditId: string | undefined, currency: string) {
  let best: number | null = null
  for (const bundle of bundles) {
    if (creditId && bundle.creditId !== creditId) continue
    const price =
      bundle.currencyPrices.find((p) => p.currency.toLowerCase() === currency.toLowerCase())?.price ?? bundle.price
    if (!price || !bundle.quantity) continue
    const perCredit = Number(price.priceDecimal ?? price.price) / bundle.quantity
    if (best === null || perCredit < best) best = perCredit
  }
  return best
}

function priceText(card: PricingCard) {
  switch (card.price.kind) {
    case "amount":
      return card.price.amount
    case "free":
      return "Free"
    case "usageBased":
      return "Usage-based"
    case "custom":
      return card.price.text ?? "Custom price"
  }
}

function entitlementText({ text, source }: PricingCard["entitlements"][number]) {
  switch (text.kind) {
    case "name":
      return text.name
    case "unlimited":
      return `Unlimited ${text.item}`
    case "units":
      return `${text.amount} ${text.units}${text.period ? ` per ${text.period}` : ""}`
    case "perUnit":
      return `${text.cost} per ${text.size ? `${text.size} ` : ""}${text.units}`
    case "perUse":
      // A zero rate means the feature is priced by token, not free.
      if (source.consumptionRate === 0) return `${source.featurePluralName || source.featureName} priced by token`
      return `${text.amount} ${text.credits} per ${text.unit}`
    case "upTo":
      return `Up to ${text.amount} ${text.units}${text.period ? ` per ${text.period}` : ""}`
  }
}
