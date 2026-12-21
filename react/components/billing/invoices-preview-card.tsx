"use client"

import { deriveInvoiceList, useResolvedLocale } from "@schematichq/schematic-components/elements"
import { useInvoices } from "@schematichq/schematic-react"
import { BillingCard, loadState } from "@/components/billing/section"
import { Badge } from "@/components/ui/badge"
import { shortDate } from "@/lib/billing"
import { cn } from "@/lib/utils"

const CLASS = "md:col-span-5"
const PREVIEW_ROWS = 3

const STATUS_TONE: Record<string, string> = {
  paid: "border-[var(--chart-2)]/30 bg-[var(--chart-2)]/10 text-[var(--chart-2)]",
  open: "border-[var(--chart-3)]/30 bg-[var(--chart-3)]/10 text-[var(--chart-3)]",
  uncollectible: "border-destructive/30 bg-destructive/10 text-destructive",
}

export function InvoicesPreviewCard() {
  const locale = useResolvedLocale()
  const invoices = useInvoices()

  const pending = loadState(CLASS, invoices)
  if (pending || !invoices.data) return pending

  const rows = deriveInvoiceList(invoices.data, { locale })
    .rows.slice(0, PREVIEW_ROWS)
    .map((row) => ({ ...row, dateText: row.date ? shortDate(row.date, locale, { year: true }) : row.dateText }))
  return (
    <BillingCard className={CLASS}>
      <h2 className="font-semibold">Invoices</h2>
      {rows.length === 0 ? (
        <p className="border-t pt-3 text-sm text-muted-foreground">No invoices yet.</p>
      ) : (
        <ul className="flex flex-col">
          {rows.map((row) => (
            <li key={row.id} className="flex items-center gap-4 border-t py-3 text-sm">
              {row.url ? (
                <a href={row.url} target="_blank" rel="noreferrer" className="flex-1 hover:underline">
                  {row.dateText || "View invoice"}
                </a>
              ) : (
                <span className="flex-1">{row.dateText}</span>
              )}
              <span className={cn("font-medium tabular-nums", row.isCredit && "text-muted-foreground")}>
                {row.isCredit ? `(${row.amountText})` : row.amountText}
              </span>
              {row.status && (
                <Badge variant="outline" className={cn("capitalize", STATUS_TONE[row.status])}>
                  {row.status}
                </Badge>
              )}
            </li>
          ))}
        </ul>
      )}
    </BillingCard>
  )
}
