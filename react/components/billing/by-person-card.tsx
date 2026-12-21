"use client"

import { formatNumber, useResolvedLocale } from "@schematichq/schematic-components/elements"
import { type CreditBalanceEntry, useCompany, useCreditBalances, useCreditUserUsage } from "@schematichq/schematic-react"
import { BillingCard, Meter, loadState } from "@/components/billing/section"
import { planCredit, shortDate } from "@/lib/billing"

const SHOWN = 5

export function ByPersonCard({ className }: { className?: string }) {
  const company = useCompany()
  const balances = useCreditBalances()
  const pending = loadState(className, company, balances)
  if (pending) return pending
  const balance = planCredit(balances.data ?? [], company.data)
  return balance ? <ByPerson balance={balance} className={className} /> : null
}

function ByPerson({ balance, className }: { balance: CreditBalanceEntry; className?: string }) {
  const locale = useResolvedLocale()
  const usage = useCreditUserUsage(balance.creditId)

  const pending = loadState(className, usage)
  if (pending || !usage.data) return pending
  const users = usage.data.users.filter((u) => u.used > 0).sort((a, b) => b.used - a.used).slice(0, SHOWN)
  if (users.length === 0) return null
  const top = users[0].used

  return (
    <BillingCard className={className}>
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="font-semibold">By person</h2>
        {usage.data.startTime && (
          <span className="text-sm text-muted-foreground">since {shortDate(usage.data.startTime, locale)}</span>
        )}
      </div>
      <ul className="flex flex-col gap-3">
        {users.map((user) => {
          const name = user.name || "Unknown user"
          return (
            <li key={user.userId} className="flex items-center gap-3 text-sm">
              <span
                aria-hidden
                className="flex size-7 shrink-0 items-center justify-center rounded-full bg-accent text-[10px] font-semibold text-accent-foreground"
              >
                {initials(name)}
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <div className="flex justify-between gap-4">
                  <span className="truncate">{name}</span>
                  <span className="text-muted-foreground tabular-nums">{formatNumber(Math.round(user.used), locale)}</span>
                </div>
                <Meter percent={top > 0 ? (user.used / top) * 100 : 0} className="h-1 [&>div]:bg-muted-foreground" />
              </div>
            </li>
          )
        })}
      </ul>
      {usage.data.count > users.length && (
        <p className="text-xs text-muted-foreground">
          and {formatNumber(usage.data.count - users.length, locale)} more
        </p>
      )}
    </BillingCard>
  )
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("")
}
