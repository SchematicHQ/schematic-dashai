"use client"

import { derivePaymentMethods, type PaymentMethodRow, useResolvedLocale } from "@schematichq/schematic-components/elements"
import { type PaymentMethodsHandle, usePaymentMethods } from "@schematichq/schematic-react"
import { useState } from "react"
import { AddPaymentMethodForm } from "@/components/billing/add-payment-method-form"
import { BillingCard, CardLabel, loadState } from "@/components/billing/section"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"

const CLASS = "md:col-span-2"

type Mode = "manage" | "add"

export function PaymentMethodCard() {
  const locale = useResolvedLocale()
  const methods = usePaymentMethods()
  const [mode, setMode] = useState<Mode | null>(null)

  const pending = loadState(CLASS, methods)
  if (pending) return pending

  const derived = derivePaymentMethods(methods.data ?? [], { locale })
  const { current, expiryWarning } = derived
  return (
    <BillingCard className={CLASS}>
      <CardLabel>Payment method</CardLabel>
      {current ? (
        <MethodTile method={current} warning={expiryWarning !== "none"} />
      ) : (
        <p className="text-sm text-muted-foreground">
          {derived.rows.length > 0 ? "No default payment method." : "No payment method on file."}
        </p>
      )}
      <div className="mt-auto flex gap-2">
        {derived.rows.length > 0 && (
          <Button size="sm" variant="outline" onClick={() => setMode("manage")}>
            Update
          </Button>
        )}
        <Button size="sm" variant="ghost" onClick={() => setMode("add")}>
          Add method
        </Button>
      </div>
      {mode && (
        <PaymentMethodsDialog
          mode={mode}
          setMode={setMode}
          rows={derived.rows}
          methods={methods}
          locale={locale}
          onClose={() => setMode(null)}
        />
      )}
    </BillingCard>
  )
}

function PaymentMethodsDialog({
  mode,
  setMode,
  rows,
  methods,
  locale,
  onClose,
}: {
  mode: Mode
  setMode: (mode: Mode) => void
  rows: PaymentMethodRow[]
  methods: PaymentMethodsHandle
  locale: string
  onClose: () => void
}) {
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null)
  const [failed, setFailed] = useState<string | null>(null)

  const run = async (write: () => Promise<void>, failure: string) => {
    setFailed(null)
    try {
      await write()
      setConfirmRemove(null)
    } catch {
      setFailed(failure)
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !methods.isMutating && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{mode === "add" ? "Add a payment method" : "Payment methods"}</DialogTitle>
          <DialogDescription>
            {mode === "add"
              ? "It becomes your default for future bills."
              : "The default pays your bills. Make another the default, or remove one you no longer use."}
          </DialogDescription>
        </DialogHeader>
        {mode === "add" ? (
          <AddPaymentMethodForm
            locale={locale}
            onCancel={() => (rows.length > 0 ? setMode("manage") : onClose())}
            onSaved={async (paymentMethodId) => {
              try {
                await methods.setDefault(paymentMethodId)
              } catch (cause) {
                void methods.refetch()
                throw cause
              }
              onClose()
            }}
          />
        ) : (
          <>
            <ul className="flex flex-col gap-2">
              {rows.map((row) => (
                <li key={row.id} className="flex flex-col gap-2">
                  <div className="flex items-center gap-2">
                    <div className="min-w-0 flex-1">
                      <MethodTile
                        method={row}
                        warning={row.monthsToExpiration !== null && row.monthsToExpiration <= 1}
                        showDefault={row.isDefault}
                      />
                    </div>
                    {!row.isDefault && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={methods.isMutating}
                        onClick={() => void run(() => methods.setDefault(row.externalId), "That didn't change the default.")}
                      >
                        Make default
                      </Button>
                    )}
                    {row.canRemove && confirmRemove !== row.id && (
                      <Button size="sm" variant="ghost" disabled={methods.isMutating} onClick={() => setConfirmRemove(row.id)}>
                        Remove
                      </Button>
                    )}
                  </div>
                  {confirmRemove === row.id && (
                    <div className="flex items-center justify-end gap-2 text-sm">
                      <span className="text-muted-foreground">Remove {methodName(row)}?</span>
                      <Button size="sm" variant="ghost" onClick={() => setConfirmRemove(null)}>
                        Keep
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        disabled={methods.isMutating}
                        onClick={() => void run(() => methods.remove(row.id), "That didn't remove.")}
                      >
                        Remove
                      </Button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
            {failed && (
              <p role="alert" className="text-sm text-destructive">
                {failed} Try again.
              </p>
            )}
            <Button variant="outline" className="self-start" onClick={() => setMode("add")}>
              Add method
            </Button>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

function MethodTile({
  method,
  warning,
  showDefault = true,
}: {
  method: PaymentMethodRow
  warning: boolean
  showDefault?: boolean
}) {
  const expired = method.monthsToExpiration !== null && method.monthsToExpiration <= 0
  return (
    <div className="flex items-center gap-3 rounded-lg border p-3">
      <span className="flex h-7 w-10 items-center justify-center rounded border text-[10px] font-semibold uppercase">
        {method.brand.slice(0, 4)}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{methodName(method)}</p>
        {method.expiresShort && (
          <p className={warning ? "text-xs text-destructive" : "text-xs text-muted-foreground"}>
            {expired ? "Expired" : "Expires"} {method.expiresShort}
          </p>
        )}
      </div>
      {showDefault && method.isDefault && <Badge variant="outline">Default</Badge>}
    </div>
  )
}

function methodName(method: PaymentMethodRow) {
  const name = method.kind === "card" ? capitalize(method.brand) : (method.label.text ?? capitalize(method.type))
  return method.last4 ? `${name} ending ${method.last4}` : name
}

function capitalize(word: string) {
  return word.charAt(0).toUpperCase() + word.slice(1).replace(/_/g, " ")
}
