"use client"

import { useSetupIntent } from "@schematichq/schematic-react"
import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js"
import { loadStripe, type Stripe, type StripeElementLocale } from "@stripe/stripe-js"
import { type FormEvent, useEffect, useState } from "react"
import { Button } from "@/components/ui/button"

type State =
  | { status: "loading" }
  | { status: "failed" }
  | { status: "ready"; stripe: Stripe; clientSecret: string }

export function AddPaymentMethodForm({
  locale,
  onSaved,
  onCancel,
}: {
  locale: string
  onSaved: (paymentMethodId: string) => Promise<void>
  onCancel: () => void
}) {
  const { create } = useSetupIntent()
  const [state, setState] = useState<State>({ status: "loading" })

  useEffect(() => {
    let cancelled = false
    create()
      .then(async (intent) => {
        if (!intent.setupIntentClientSecret) throw new Error("The setup intent has no client secret.")
        // A connected account takes Schematic's key with the account named; otherwise the intent's own key.
        const connected = intent.accountId != null
        const stripe = await loadStripe(
          connected ? intent.schematicPublishableKey : (intent.publishableKey ?? intent.schematicPublishableKey),
          {
            locale: locale as StripeElementLocale,
            ...(connected ? { stripeAccount: intent.accountId as string } : {}),
          },
        )
        if (!stripe) throw new Error("Stripe.js did not load.")
        if (!cancelled) setState({ status: "ready", stripe, clientSecret: intent.setupIntentClientSecret })
      })
      .catch(() => {
        if (!cancelled) setState({ status: "failed" })
      })
    return () => {
      cancelled = true
    }
  }, [create, locale])

  if (state.status === "loading") {
    return <div aria-busy="true" className="h-40 animate-pulse rounded-md bg-muted/40" />
  }
  if (state.status === "failed") {
    return (
      <p role="alert" className="text-sm text-destructive">
        The card form didn't load. Close this and try again.
      </p>
    )
  }
  return (
    <Elements
      stripe={state.stripe}
      options={{ clientSecret: state.clientSecret, appearance: { theme: "night", labels: "floating" } }}
    >
      <CardForm onSaved={onSaved} onCancel={onCancel} />
    </Elements>
  )
}

function CardForm({ onSaved, onCancel }: { onSaved: (id: string) => Promise<void>; onCancel: () => void }) {
  const stripe = useStripe()
  const elements = useElements()
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  // Stripe refuses to confirm a setup intent twice, so a retry after the card saves only sets the default.
  const [savedId, setSavedId] = useState<string | null>(null)

  const makeDefault = async (id: string) => {
    setSavedId(id)
    try {
      await onSaved(id)
    } catch {
      setMessage("Your card is saved, but it isn't your default yet. Try again.")
    }
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!stripe || !elements || saving) return
    setSaving(true)
    setMessage(null)
    try {
      if (savedId) {
        await makeDefault(savedId)
        return
      }
      const result = await stripe.confirmSetup({
        elements,
        confirmParams: { return_url: window.location.href },
        // A method that must redirect comes back to this page, where the list refetches.
        redirect: "if_required",
      })
      const intent = result.error ? result.error.setup_intent : result.setupIntent
      if (result.error && intent?.status !== "succeeded") {
        const { type, message: stripeMessage } = result.error
        setMessage(
          (type === "card_error" || type === "validation_error") && stripeMessage
            ? stripeMessage
            : "That card didn't save. Try again.",
        )
        return
      }
      const method = intent?.payment_method
      const id = typeof method === "string" ? method : method?.id
      if (!id) {
        setMessage("That card didn't save. Try again.")
        return
      }
      await makeDefault(id)
    } catch {
      setMessage("That card didn't save. Try again.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={(event) => void submit(event)} className="flex flex-col gap-4">
      {!savedId && <PaymentElement />}
      {message && (
        <p role="alert" className="text-sm text-destructive">
          {message}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onCancel} disabled={saving}>
          Back
        </Button>
        <Button type="submit" disabled={!stripe || saving}>
          {saving ? "Saving…" : savedId ? "Make default" : "Save card"}
        </Button>
      </div>
    </form>
  )
}
