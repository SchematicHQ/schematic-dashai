"use client"

import { deriveInvoiceList, useResolvedLocale } from "@schematichq/schematic-components/elements"
import { useInvoices } from "@schematichq/schematic-react"
import { Download } from "lucide-react"
import Link from "next/link"
import { BillingCard, loadState } from "@/components/billing/section"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { shortDate } from "@/lib/billing"
import { cn } from "@/lib/utils"

const STATUS_TONE: Record<string, string> = {
  paid: "border-[var(--chart-2)]/30 bg-[var(--chart-2)]/10 text-[var(--chart-2)]",
  open: "border-[var(--chart-3)]/30 bg-[var(--chart-3)]/10 text-[var(--chart-3)]",
  uncollectible: "border-destructive/30 bg-destructive/10 text-destructive",
}

export function InvoicesCard({ className, preview }: { className?: string; preview?: number }) {
  const locale = useResolvedLocale()
  const invoices = useInvoices()

  const pending = loadState(className, invoices)
  if (pending || !invoices.data) return pending

  const list = deriveInvoiceList(invoices.data, { locale })
  const rows = (preview === undefined ? list.rows : list.rows.slice(0, preview)).map((row) => ({
    ...row,
    dateText: row.date ? shortDate(row.date, locale, { year: true }) : row.dateText,
  }))

  // The listed URL can expire, so a click asks for a fresh one. The tab opens first so no popup blocker stops it.
  const open = (id: string) => {
    const tab = window.open("", "_blank")
    invoices
      .fetchLink(id)
      .then((url) => {
        if (tab) tab.location.href = url
      })
      .catch(() => tab?.close())
  }

  return (
    <BillingCard className={className}>
      <div className="flex items-center justify-between gap-4">
        <h2 className="font-semibold">Invoices</h2>
        {preview !== undefined && list.count > 0 && (
          <Link href="/plan/invoices" className="text-sm text-accent hover:underline">
            See all
          </Link>
        )}
      </div>
      {rows.length === 0 ? (
        <p className="border-t pt-3 text-sm text-muted-foreground">No invoices yet.</p>
      ) : (
        <ul className="flex flex-col">
          {rows.map((row) => (
            <li key={row.id} className="flex items-center gap-4 border-t py-3 text-sm">
              <span className="flex-1">{row.dateText}</span>
              <span className={cn("font-medium tabular-nums", row.isCredit && "text-muted-foreground")}>
                {row.isCredit ? `(${row.amountText})` : row.amountText}
              </span>
              {row.status && (
                <Badge variant="outline" className={cn("capitalize", STATUS_TONE[row.status])}>
                  {row.status}
                </Badge>
              )}
              {row.url !== null ? (
                <Button
                  size="icon-sm"
                  variant="ghost"
                  aria-label={`Open the ${row.dateText} invoice`}
                  onClick={() => open(row.id)}
                >
                  <Download />
                </Button>
              ) : (
                <span className="size-8" />
              )}
            </li>
          ))}
        </ul>
      )}
      {preview === undefined && list.hasMore && (
        <Button
          variant="ghost"
          size="sm"
          className="self-start"
          disabled={invoices.isPending}
          onClick={() => void invoices.loadMore()}
        >
          {invoices.isPending ? "Loading…" : `Show more (${list.count - list.rows.length} left)`}
        </Button>
      )}
    </BillingCard>
  )
}
