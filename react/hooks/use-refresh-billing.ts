"use client"

import { useInvalidateBillingData } from "@schematichq/schematic-react"
import { useCallback } from "react"

// The API routes send usage after the response goes out, and Schematic takes a moment
// to draw it down, so one refresh right away would read the old balance.
const REFRESH_DELAYS_MS = [2_000, 8_000]

export function useRefreshBillingSoon() {
  const invalidate = useInvalidateBillingData()
  return useCallback(() => {
    for (const delay of REFRESH_DELAYS_MS) setTimeout(invalidate, delay)
  }, [invalidate])
}
