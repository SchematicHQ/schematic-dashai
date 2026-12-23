"use client"

import { formatCredits, formatCurrency, useCheckoutLauncher, useResolvedLocale } from "@schematichq/schematic-components/elements"
import { type CreditBalanceEntry, useCatalog, useCompany } from "@schematichq/schematic-react"
import { AUTO_TOPUP_SKIP } from "@/lib/billing"

export type AutoTopup = {
  enabled: boolean
  selfService: boolean
  thresholdText: string | null
  amountText: string | null
  priceText: string | null
  open: () => void
}

export function useAutoTopup(balance: CreditBalanceEntry): AutoTopup | null {
  const locale = useResolvedLocale()
  const launcher = useCheckoutLauncher()
  const company = useCompany()
  const catalog = useCatalog()

  const current = balance.autoTopup
  const plans = catalog.data?.source === "company" ? catalog.data.catalog.plans : []
  const offer = plans.find((plan) => plan.current)?.autoTopups.find((t) => t.creditId === balance.creditId)
  if (!current && !offer) return null

  const threshold = current?.thresholdCredits ?? offer?.companyThresholdCredits ?? offer?.thresholdCredits ?? null
  const amount = current?.amount ?? offer?.companyAmount ?? offer?.amount ?? null
  const currency = company.data?.subscription?.currency ?? "usd"
  const unitPrice =
    offer?.currencyPrices.find((p) => p.currency.toLowerCase() === currency.toLowerCase())?.unitPrice ??
    offer?.unitPrice
  const perCredit = unitPrice ? Number(unitPrice.priceDecimal ?? unitPrice.price) : null

  return {
    enabled: current?.enabled ?? false,
    selfService: current?.selfService ?? offer?.availability === "user_controlled",
    thresholdText: threshold === null ? null : formatCredits(threshold, locale),
    amountText: amount === null ? null : formatCredits(amount, locale),
    priceText:
      amount === null || perCredit === null
        ? null
        : formatCurrency(Math.round(amount * perCredit), unitPrice?.currency ?? currency, locale),
    open: () =>
      launcher.open({
        selection: offer
          ? {
              autoTopup: {
                [offer.planCreditGrantId]: {
                  enabled: true,
                  ...(threshold === null ? {} : { thresholdCredits: threshold }),
                  ...(amount === null ? {} : { amount }),
                },
              },
            }
          : undefined,
        steps: { initial: "autoTopup", skip: AUTO_TOPUP_SKIP },
      }),
  }
}
