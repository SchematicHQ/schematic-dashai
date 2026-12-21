"use client"

import {
  deriveUsageControls,
  formatCredits,
  formatResetExact,
  httpStatus,
  takenCaps,
  type UsageControlRow,
  type UsageControlsView,
  type UsagePeriod,
  useResolvedLocale,
  windowUnitFor,
} from "@schematichq/schematic-components/elements"
import {
  type CreditSpendPoliciesHandle,
  useCompany,
  useCreditBalances,
  useCreditSpendPolicies,
  useCreditUserUsage,
} from "@schematichq/schematic-react"
import { Pencil, Trash2 } from "lucide-react"
import { type FormEvent, useMemo, useState } from "react"
import { BillingCard, Meter, Segmented, loadState } from "@/components/billing/section"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { PERIOD_TEXT, planCredit } from "@/lib/billing"
import { cn } from "@/lib/utils"

const PERIODS: UsagePeriod[] = ["hour", "day", "week", "month", "billingPeriod"]

type Editing = { mode: "add" } | { mode: "edit"; row: UsageControlRow } | { mode: "remove"; row: UsageControlRow }

export function LimitsCard() {
  const locale = useResolvedLocale()
  const company = useCompany()
  const balances = useCreditBalances()
  const policies = useCreditSpendPolicies()
  const [editing, setEditing] = useState<Editing | null>(null)

  if (httpStatus(policies.error) === 404 && !policies.data) {
    return (
      <BillingCard>
        <h2 className="font-semibold">Usage controls</h2>
        <p className="text-sm text-muted-foreground">Spend limits aren't turned on for this account.</p>
      </BillingCard>
    )
  }
  const pending = loadState(undefined, company, balances, policies)
  if (pending) return pending

  const balance = planCredit(balances.data ?? [], company.data)
  if (!balance) return null
  const view = deriveUsageControls(policies.data ?? [], balances.data, { credits: [balance.creditId], locale })
  const now = new Date()

  return (
    <BillingCard>
      <div className="flex items-center justify-between gap-4">
        <h2 className="font-semibold">Usage controls</h2>
        <Button size="sm" onClick={() => setEditing({ mode: "add" })}>
          Add a limit
        </Button>
      </div>
      {view.rows.length === 0 ? (
        <p className="border-t pt-3 text-sm text-muted-foreground">
          No limits yet. Add one to cap what the company, or one person, can spend.
        </p>
      ) : (
        <ul className="flex flex-col">
          {view.rows.map((row) => (
            <li
              key={row.id}
              className="grid grid-cols-[minmax(0,10rem)_minmax(0,1fr)_minmax(0,8rem)_minmax(0,11rem)_auto] items-center gap-4 border-t py-3 text-sm"
            >
              <div className="min-w-0">
                <p className="truncate font-medium">{row.userId === null ? "Everyone" : (row.userName ?? "A member")}</p>
                <p className="text-xs text-muted-foreground">{row.userId === null ? "The whole company" : "One person"}</p>
              </div>
              <div className="min-w-0">
                <p className="font-medium tabular-nums">{capText(row)}</p>
                {row.resetsAt && (
                  <p className="text-xs text-muted-foreground">Resets {formatResetExact(row.resetsAt, now, locale)}</p>
                )}
              </div>
              {row.kind === "window" ? (
                <Meter
                  percent={row.percent}
                  className={cn(
                    row.status === "near" && "[&>div]:bg-[var(--chart-3)]",
                    row.status === "reached" && "[&>div]:bg-destructive",
                  )}
                />
              ) : (
                <span />
              )}
              <div className="text-right">
                {row.status === "ok" ? (
                  <span className="text-muted-foreground tabular-nums">
                    {row.consumedText === null ? "" : `${row.consumedText} used`}
                  </span>
                ) : (
                  <Badge
                    variant="outline"
                    className={
                      row.status === "near"
                        ? "border-[var(--chart-3)]/40 bg-[var(--chart-3)]/10 text-[var(--chart-3)]"
                        : "border-destructive/40 bg-destructive/10 text-destructive"
                    }
                  >
                    {row.status === "near" ? "Near limit" : "Limit reached"} · {row.consumedText} of {row.limitText}
                  </Badge>
                )}
              </div>
              <div className="flex gap-1">
                <Button
                  size="icon-sm"
                  variant="ghost"
                  aria-label={`Edit ${capText(row)} limit`}
                  onClick={() => setEditing({ mode: "edit", row })}
                >
                  <Pencil />
                </Button>
                <Button
                  size="icon-sm"
                  variant="ghost"
                  aria-label={`Remove ${capText(row)} limit`}
                  onClick={() => setEditing({ mode: "remove", row })}
                >
                  <Trash2 />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {editing?.mode === "remove" && (
        <RemoveDialog row={editing.row} remove={policies.remove} onClose={() => setEditing(null)} />
      )}
      {(editing?.mode === "add" || editing?.mode === "edit") && (
        <LimitDialog
          creditId={balance.creditId}
          row={editing.mode === "edit" ? editing.row : undefined}
          view={view}
          policies={policies}
          locale={locale}
          onClose={() => setEditing(null)}
        />
      )}
    </BillingCard>
  )
}

function capText(row: UsageControlRow) {
  if (row.kind === "perUse") return `${row.limitText} per use`
  return row.period ? `${row.limitText} ${PERIOD_TEXT[row.period]}` : row.limitText
}

function errorText(cause: unknown) {
  const status = httpStatus(cause instanceof Error ? cause : undefined)
  return status === 409 ? "A limit like this already exists." : "That didn't save. Try again."
}

function LimitDialog({
  creditId,
  row,
  view,
  policies,
  locale,
  onClose,
}: {
  creditId: string
  row: UsageControlRow | undefined
  view: UsageControlsView
  policies: CreditSpendPoliciesHandle
  locale: string
  onClose: () => void
}) {
  const [person, setPerson] = useState(row ? row.userId !== null : false)
  const [userId, setUserId] = useState<string | null>(row?.userId ?? null)
  const [kind, setKind] = useState<UsageControlRow["kind"]>(row?.kind ?? "window")
  const taken =
    person && userId === null
      ? { periods: new Set<UsagePeriod>(), perUse: false }
      : takenCaps(view.rows, { creditId, userId: person ? userId : null }, row?.id)
  // The API keeps billing-period caps to the whole company.
  const periods = person ? PERIODS.filter((p) => p !== "billingPeriod") : PERIODS
  const [period, setPeriod] = useState<UsagePeriod>(
    row?.period ?? periods.find((p) => !taken.periods.has(p)) ?? "day",
  )
  const [amount, setAmount] = useState(row ? String(row.limit) : "")
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)

  const users = useCreditUserUsage(creditId)
  const people = useMemo(
    () =>
      (users.data?.users ?? [])
        .map((u) => ({ id: u.userId, label: u.name || u.userId }))
        .sort((a, b) => a.label.localeCompare(b.label, locale)),
    [users.data, locale],
  )

  const value = Number(amount)
  const validAmount = amount.trim() !== "" && Number.isFinite(value) && value > 0
  const blocked = kind === "window" ? taken.periods.has(period) : taken.perUse
  const canSave = !busy && validAmount && (!person || userId !== null) && (row !== undefined || !blocked)

  const save = async (event: FormEvent) => {
    event.preventDefault()
    if (!canSave) return
    setBusy(true)
    setFailure(null)
    try {
      if (row) {
        await policies.update(row.id, row.kind === "perUse" ? { maxPerDraw: value } : { windowAmount: value })
      } else {
        await policies.create({
          creditId,
          ...(person && userId ? { userId } : {}),
          ...(kind === "perUse" ? { maxPerDraw: value } : { windowAmount: value, windowUnit: windowUnitFor(period) }),
        })
      }
      onClose()
    } catch (cause) {
      setFailure(errorText(cause))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent>
        <form onSubmit={(event) => void save(event)} className="flex flex-col gap-5">
          <DialogHeader>
            <DialogTitle>{row ? "Edit limit" : "Add a limit"}</DialogTitle>
            <DialogDescription>
              {row
                ? `${row.userId === null ? "Everyone" : (row.userName ?? "A member")}, ${capText(row)}. Only the amount can change.`
                : "Spending stops at the cap until it resets."}
            </DialogDescription>
          </DialogHeader>
          {!row && (
            <>
              <Field label="Who">
                <Segmented
                  label="Who the limit applies to"
                  options={[
                    { value: "company", label: "Everyone" },
                    { value: "person", label: "One person" },
                  ]}
                  value={person ? "person" : "company"}
                  onChange={(next) => {
                    setPerson(next === "person")
                    setUserId(null)
                    if (next === "person" && period === "billingPeriod") setPeriod("day")
                  }}
                />
              </Field>
              {person && (
                <Field label="Person" htmlFor="limit-person">
                  <select
                    id="limit-person"
                    className="h-9 rounded-md border bg-transparent px-3 text-sm"
                    value={userId ?? ""}
                    onChange={(event) => setUserId(event.target.value || null)}
                  >
                    <option value="">{users.data ? "Choose someone" : "Loading people…"}</option>
                    {people.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </Field>
              )}
              <Field label="Cap">
                <Segmented
                  label="Kind of cap"
                  options={[
                    { value: "window", label: "Per period" },
                    { value: "perUse", label: "Per use" },
                  ]}
                  value={kind}
                  onChange={setKind}
                />
              </Field>
              {kind === "window" && (
                <Field label="Period" htmlFor="limit-period">
                  <select
                    id="limit-period"
                    className="h-9 rounded-md border bg-transparent px-3 text-sm"
                    value={period}
                    onChange={(event) => setPeriod(event.target.value as UsagePeriod)}
                  >
                    {periods.map((p) => (
                      <option key={p} value={p} disabled={taken.periods.has(p)}>
                        {PERIOD_TEXT[p].replace("per ", "Per ")}
                        {taken.periods.has(p) ? " (already set)" : ""}
                      </option>
                    ))}
                  </select>
                </Field>
              )}
            </>
          )}
          <Field label="Credits" htmlFor="limit-amount">
            <Input
              id="limit-amount"
              inputMode="decimal"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              placeholder="500"
              autoFocus
            />
          </Field>
          {validAmount && (
            <p className="text-sm text-muted-foreground">
              Up to {formatCredits(value, locale)} credits{" "}
              {(row?.kind ?? kind) === "perUse" ? "per use" : PERIOD_TEXT[row?.period ?? period]}.
            </p>
          )}
          {!row && blocked && <p className="text-sm text-destructive">There's already a cap like this.</p>}
          {failure && (
            <p role="alert" className="text-sm text-destructive">
              {failure}
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose} disabled={busy}>
              Cancel
            </Button>
            <Button type="submit" disabled={!canSave}>
              {busy ? "Saving…" : "Save"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function RemoveDialog({
  row,
  remove,
  onClose,
}: {
  row: UsageControlRow
  remove: CreditSpendPoliciesHandle["remove"]
  onClose: () => void
}) {
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Remove this limit?</DialogTitle>
          <DialogDescription>
            {row.userId === null ? "Everyone" : (row.userName ?? "A member")} will no longer be capped at {capText(row)}.
          </DialogDescription>
        </DialogHeader>
        {failed && (
          <p role="alert" className="text-sm text-destructive">
            That didn't remove. Try again.
          </p>
        )}
        <DialogFooter>
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            Keep it
          </Button>
          <Button
            variant="destructive"
            disabled={busy}
            onClick={async () => {
              setBusy(true)
              setFailed(false)
              try {
                await remove(row.id)
                onClose()
              } catch {
                setFailed(true)
              } finally {
                setBusy(false)
              }
            }}
          >
            {busy ? "Removing…" : "Remove"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function Field({ label, htmlFor, children }: { label: string; htmlFor?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      {htmlFor ? (
        <label htmlFor={htmlFor} className="text-sm font-medium">
          {label}
        </label>
      ) : (
        <span className="text-sm font-medium">{label}</span>
      )}
      {children}
    </div>
  )
}
