"use client"

import { derivePaymentMethods, type PaymentMethodRow, useResolvedLocale } from "@schematichq/schematic-components/elements"
import { usePaymentMethods } from "@schematichq/schematic-react"
import { BillingCard, CardLabel, loadState } from "@/components/billing/section"
import { Badge } from "@/components/ui/badge"

const CLASS = "md:col-span-2"

export function PaymentMethodCard() {
  const locale = useResolvedLocale()
  const methods = usePaymentMethods()

  const pending = loadState(CLASS, methods)
  if (pending) return pending

  const { current, expiryWarning } = derivePaymentMethods(methods.data ?? [], { locale })
  return (
    <BillingCard className={CLASS}>
      <CardLabel>Payment method</CardLabel>
      {current ? (
        <div className="flex items-center gap-3 rounded-lg border p-3">
          <span className="flex h-7 w-10 items-center justify-center rounded border text-[10px] font-semibold uppercase">
            {current.brand.slice(0, 4)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{methodName(current)}</p>
            {current.expiresShort && (
              <p className={expiryWarning === "none" ? "text-xs text-muted-foreground" : "text-xs text-destructive"}>
                {expiryWarning === "expired" ? "Expired" : "Expires"} {current.expiresShort}
              </p>
            )}
          </div>
          <Badge variant="outline">Default</Badge>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">No payment method on file.</p>
      )}
    </BillingCard>
  )
}

function methodName(method: PaymentMethodRow) {
  const name = method.kind === "card" ? capitalize(method.brand) : (method.label.text ?? capitalize(method.type))
  return method.last4 ? `${name} ending ${method.last4}` : name
}

function capitalize(word: string) {
  return word.charAt(0).toUpperCase() + word.slice(1).replace(/_/g, " ")
}
