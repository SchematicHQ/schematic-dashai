"use client"

import { deriveUpcomingInvoice, useResolvedLocale } from "@schematichq/schematic-components/elements"
import { useCompany, useUpcomingInvoice } from "@schematichq/schematic-react"
import { BillingCard, CardLabel, DetailRow, loadState } from "@/components/billing/section"
import { addPeriod, shortDate } from "@/lib/billing"

const CLASS = "md:col-span-3"

export function UpcomingBillCard() {
  const locale = useResolvedLocale()
  const company = useCompany()
  const invoice = useUpcomingInvoice()

  const pending = loadState(CLASS, company, invoice)
  if (pending) return pending

  const bill = invoice.data ? deriveUpcomingInvoice(invoice.data, { locale }) : null
  const plan = company.data?.plan
  const subscription = company.data?.subscription
  // The invoice carries no line items, so the plan line is rebuilt from the subscription.
  const start = subscription?.periodEnd
  const planLine =
    plan && start
      ? `${plan.name}, ${shortDate(start, locale)} to ${shortDate(addPeriod(start, subscription?.period ?? plan.period), locale)}`
      : plan?.name

  return (
    <BillingCard className={CLASS}>
      <CardLabel>Upcoming bill</CardLabel>
      {bill ? (
        <>
          <p className="flex items-baseline gap-2">
            <span className="text-2xl font-semibold tabular-nums">{bill.amountDueText}</span>
            {bill.dueAt && (
              <span className="text-sm text-muted-foreground">on {shortDate(bill.dueAt.date, locale)}</span>
            )}
          </p>
          <div className="border-t">
            {planLine && <DetailRow label={planLine}>{bill.subtotalText}</DetailRow>}
            {bill.discounts.map((discount, i) => (
              <DetailRow key={`${discount.couponName}-${i}`} label={discount.code ?? discount.couponName}>
                {discount.valueText} off
              </DetailRow>
            ))}
            {bill.balanceApplied && (
              <DetailRow label="Account balance applied">{bill.balanceApplied.amountText}</DetailRow>
            )}
          </div>
        </>
      ) : (
        <p className="text-sm text-muted-foreground">Nothing to bill yet.</p>
      )}
    </BillingCard>
  )
}
