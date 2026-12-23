"use client"

import Link from "next/link"
import {
  type BalanceBadgeTone,
  deriveBalanceBadge,
  formatCredits,
  useResolvedLocale,
} from "@schematichq/schematic-components/elements"
import {
  type CreditSpendPolicy,
  useCompany,
  useCreditBalances,
  useCreditSpendPolicies,
} from "@schematichq/schematic-react"
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card"
import { Countdown, SpendPolicyList } from "@/components/spend-limits"
import { usePromptCredits, useRefetchWhenWindowEnds, useRefreshWhenWindowEnds } from "@/hooks/use-prompt-credits"
import { planCredit } from "@/lib/billing"
import { cn } from "@/lib/utils"

export function CreditsBadge() {
  const locale = useResolvedLocale()
  const { policies: livePolicies, blockingPolicy } = usePromptCredits()
  const company = useCompany()
  const balances = useCreditBalances()
  const policies = useCreditSpendPolicies()

  // The header renders this badge on every page, so it owns both refreshes.
  useRefreshWhenWindowEnds(blockingPolicy?.resetsAt)
  useRefetchWhenWindowEnds((policies.data ?? []).map((policy) => policy.resetsAt))

  const balance = balances.data && planCredit(balances.data, company.data)
  if (!balances.data || !balance) return null
  const view = deriveBalanceBadge(balances.data, { locale, creditId: balance.creditId, policies: policies.data })
  if (!view) return null

  // Without the viewer's Schematic user id the derived tone counts only company caps; the live stream also sees the viewer's own.
  if (blockingPolicy) {
    return (
      <PolicyHoverCard policies={livePolicies}>
        <BadgePill className="border-amber-500/40 bg-amber-500/10 font-medium text-amber-600 dark:text-amber-400 data-[state]:hover:bg-amber-500/20">
          <span className="mr-1 h-2 w-2 rounded-full bg-amber-500" />
          {blockingPolicy.resetsAt ? (
            <Countdown to={blockingPolicy.resetsAt} prefix="Spend limit resets in " ended="Spend limit resetting…" />
          ) : (
            <span>Spend limit reached</span>
          )}
        </BadgePill>
      </PolicyHoverCard>
    )
  }

  if (view.tone === "blocked" && view.constraint.kind !== "cap") {
    return (
      <Link
        href="/plan/credits"
        className="inline-flex items-center rounded-full border border-amber-500/40 bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-600 transition-colors hover:bg-amber-500/20 dark:text-amber-400"
      >
        <span className="mr-1 h-2 w-2 rounded-full bg-amber-500" />
        <span>Buy more credits</span>
      </Link>
    )
  }

  return (
    <PolicyHoverCard policies={livePolicies}>
      <Link
        href="/plan/credits"
        className={cn(
          "inline-flex items-center rounded-full border px-3 py-1 text-xs transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
          TONE[view.tone],
        )}
      >
        <span className={cn("mr-1 h-2 w-2 rounded-full", DOT[view.tone])} />
        <span>
          {formatCredits(Math.floor(Math.max(0, view.source.remaining)), locale)} {view.remaining.units.toLowerCase()} remaining
        </span>
      </Link>
    </PolicyHoverCard>
  )
}

const TONE: Record<BalanceBadgeTone, string> = {
  ok: "bg-muted/40 text-muted-foreground hover:bg-muted/70 hover:text-foreground",
  warning: "border-amber-500/40 bg-amber-500/10 text-amber-600 hover:bg-amber-500/20 dark:text-amber-400",
  blocked: "border-destructive/40 bg-destructive/10 text-destructive hover:bg-destructive/20",
}

const DOT: Record<BalanceBadgeTone, string> = {
  ok: "bg-emerald-500",
  warning: "bg-amber-500",
  blocked: "bg-destructive",
}

// Hover styles key on data-state, which only the hover card trigger sets.
function BadgePill({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "inline-flex cursor-default items-center rounded-full border px-3 py-1 text-xs transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
        className,
      )}
      {...props}
    />
  )
}

/** Shows the spend policies on hover, or renders the badge alone when there are none. */
function PolicyHoverCard({ policies, children }: { policies: CreditSpendPolicy[]; children: React.ReactElement }) {
  if (policies.length === 0) {
    return children
  }

  return (
    <HoverCard openDelay={100} closeDelay={150}>
      <HoverCardTrigger asChild tabIndex={0}>
        {children}
      </HoverCardTrigger>
      <HoverCardContent align="end" className="w-80 p-0">
        <SpendPolicyList policies={policies} />
      </HoverCardContent>
    </HoverCard>
  )
}
