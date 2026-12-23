"use client"

import { useCallback, useEffect, useMemo } from "react"
import {
  useSchematic,
  useSchematicCreditSpendPolicies,
  useSchematicEntitlement,
  useSchematicIsPending,
  useInvalidateBillingData,
} from "@schematichq/schematic-react"
import { findBlockingPolicy } from "@/lib/spend-policies"
import { FLAG_KEYS } from "@/lib/models"

// Wait a little past the window end, so the server's clock has rolled over too.
const RESET_GRACE_MS = 1000
const RESET_RETRY_MS = 30_000
const RESET_MAX_ATTEMPTS = 5
// setTimeout fires at once past this delay, about 24 days.
const MAX_TIMEOUT_MS = 2 ** 31 - 1

/** The dashboard prompt's credit entitlement, the spend policies on its credit, and the policy blocking it, if any. */
export function usePromptCredits() {
  const isPending = useSchematicIsPending()
  const { value, creditId, creditRemaining } = useSchematicEntitlement(FLAG_KEYS.dashboardPrompt)
  const { policies } = useSchematicCreditSpendPolicies()

  // Older payloads omit creditId; show every policy rather than none.
  const creditPolicies = useMemo(
    () => (creditId ? policies.filter((policy) => policy.creditId === creditId) : policies),
    [policies, creditId],
  )

  const blockingPolicy =
    !value && creditRemaining != null ? findBlockingPolicy(creditPolicies, creditRemaining) : undefined

  return { isPending, value, creditRemaining, policies: creditPolicies, blockingPolicy }
}

/**
 * The server does not push an update when a spend window ends, so a flag the window turned off
 * stays off. Reconnect once the window ends, so the server checks the flag again.
 */
export function useRefreshWhenWindowEnds(resetsAt: Date | undefined) {
  const { client } = useSchematic()
  useRunAfter(
    resetsAt,
    useCallback(() => void client.forceReconnect(), [client]),
  )
}

/** Billing data is not pushed either, so refetch it once the first of these windows ends. */
export function useRefetchWhenWindowEnds(resets: (Date | null | undefined)[]) {
  const times = resets.filter((date) => date != null).map((date) => date.getTime())
  const next = times.length > 0 ? Math.min(...times) : undefined
  useRunAfter(next === undefined ? undefined : new Date(next), useInvalidateBillingData())
}

function useRunAfter(resetsAt: Date | undefined, refresh: () => void) {
  const resetsAtMs = resetsAt?.getTime()

  useEffect(() => {
    if (resetsAtMs == null || !Number.isFinite(resetsAtMs)) return
    const firstDelay = Math.max(resetsAtMs - Date.now(), 0) + RESET_GRACE_MS
    if (firstDelay > MAX_TIMEOUT_MS) return

    let attempts = 0
    let timer: ReturnType<typeof setTimeout>
    const schedule = (delay: number) => {
      timer = setTimeout(() => {
        attempts++
        refresh()
        // A successful refresh changes resetsAt or clears the block, which cancels this timer.
        if (attempts < RESET_MAX_ATTEMPTS) schedule(RESET_RETRY_MS)
      }, delay)
    }
    schedule(firstDelay)

    return () => clearTimeout(timer)
  }, [refresh, resetsAtMs])
}
