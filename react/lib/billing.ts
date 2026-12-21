import type { Company, CreditBalanceEntry } from "@schematichq/schematic-react"
import type { SkippableStep, UsagePeriod } from "@schematichq/schematic-components/elements"

export const BUY_CREDITS_SKIP: readonly SkippableStep[] = ["plan", "autoTopup", "usage", "addOns", "addOnUsage"]
export const AUTO_TOPUP_SKIP: readonly SkippableStep[] = ["plan", "usage", "addOns", "addOnUsage", "credits"]

export const DAY_MS = 86_400_000

export function shortDate(date: Date, locale: string, { year = false } = {}) {
  return new Intl.DateTimeFormat(locale, { month: "short", day: "numeric", year: year ? "numeric" : undefined }).format(date)
}

export function planCredit(balances: CreditBalanceEntry[], company: Company | undefined) {
  const planCreditId = company?.plan?.includedCreditIds[0]
  return balances.find((b) => b.creditId === planCreditId) ?? balances[0]
}

export function daysBetween(from: Date, to: Date) {
  return Math.round((to.getTime() - from.getTime()) / DAY_MS)
}

export function addPeriod(date: Date, period: string | null | undefined) {
  const next = new Date(date)
  if (period === "year") next.setFullYear(next.getFullYear() + 1)
  else if (period === "quarter") next.setMonth(next.getMonth() + 3)
  else next.setMonth(next.getMonth() + 1)
  return next
}

export function percentOf(used: number, limit: number) {
  if (limit <= 0) return 0
  return Math.min(100, Math.max(0, (used / limit) * 100))
}

export const PERIOD_TEXT: Record<UsagePeriod, string> = {
  hour: "per hour",
  day: "per day",
  week: "per week",
  month: "per month",
  billingPeriod: "per billing period",
}
