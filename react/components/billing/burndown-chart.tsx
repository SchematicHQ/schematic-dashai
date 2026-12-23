"use client"

import {
  type CreditBurndownDay,
  type CreditBurndownView,
  formatNumber,
  useResolvedLocale,
} from "@schematichq/schematic-components/elements"
import {
  Area,
  Bar,
  ComposedChart,
  Line,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"

const MIN_FORECAST_LABEL_GAP = 3
// Bars take the bottom third, under the balance line.
const BAR_HEADROOM = 3
const MAX_STEP_LABELS = 4
// Labels nearer than this share of the axis would overlap.
const MIN_LABEL_GAP = 0.08

type Point = { i: number; balance?: number; forecast?: number; consumed?: number; day?: CreditBurndownDay }
type Step = { i: number; to: number; change: number; first: boolean }

// A day's balance is where it closed, so a grant's jump is drawn halfway through the day with
// half the day's draws on each side; that lands back on the closing balance.
function series(view: CreditBurndownView): { points: Point[]; steps: Step[] } {
  const points: Point[] = []
  const steps: Step[] = []
  view.days.forEach((day, i) => {
    const hasStep = day.change !== 0 && (i > 0 || view.openingBalance !== 0)
    if (hasStep) {
      const before = i === 0 ? view.openingBalance : view.days[i - 1].balance - day.consumed / 2
      const x = i === 0 ? 0 : i - 0.5
      points.push({ i: x, balance: before }, { i: x, balance: before + day.change })
      if (day.change > 0) steps.push({ i: x, to: before + day.change, change: day.change, first: i === 0 })
    } else if (i === 0 && day.change > 0) {
      steps.push({ i: 0, to: day.balance, change: day.change, first: true })
    }
    points.push({ i, balance: day.balance, consumed: day.consumed, day })
  })

  const today = view.days.length - 1
  const forecast = view.forecast
  if (forecast?.kind === "runsOut" && today >= 0) {
    const start = view.days[today].balance
    points[points.length - 1].forecast = start
    for (let k = 1; k <= view.extraDays; k++) {
      points.push({ i: today + k, forecast: Math.max(0, start - forecast.ratePerDay * k) })
    }
  } else {
    for (let k = 1; k <= view.extraDays; k++) points.push({ i: today + k })
  }
  return { points, steps }
}

function labelled(steps: Step[], span: number) {
  const kept: Step[] = []
  for (const step of [...steps].sort((a, b) => b.change - a.change)) {
    if (kept.length === MAX_STEP_LABELS) break
    if (kept.every((other) => Math.abs(other.i - step.i) / span >= MIN_LABEL_GAP)) kept.push(step)
  }
  return kept
}

export function BurndownChart({
  view,
  className = "h-28",
  detailed = false,
}: {
  view: CreditBurndownView
  className?: string
  detailed?: boolean
}) {
  const locale = useResolvedLocale()
  const { points, steps } = series(view)
  const today = view.days.length - 1
  const end = today + view.extraDays
  // A forecast only a day or two out would put its label on top of "Today".
  const ticks = [...new Set(end - today >= MIN_FORECAST_LABEL_GAP ? [0, today, end] : [0, today])]
  const last = ticks[ticks.length - 1]
  const label = (i: number) => (i === 0 ? view.rangeStartText : i === today ? "Today" : view.endText)
  const anchor = (i: number) => (i === 0 ? "start" : i === last ? "end" : "middle")
  const warn = view.forecast?.kind === "runsOut" && view.forecast.warn
  const bars = detailed && view.maxConsumed > 0

  return (
    <div className={`w-full ${className}`}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={points} margin={{ top: detailed ? 16 : 4, right: 0, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id="burndown-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.25} />
              <stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0.05} />
            </linearGradient>
          </defs>
          <XAxis
            dataKey="i"
            type="number"
            domain={[0, Math.max(end, 1)]}
            ticks={ticks}
            axisLine={{ stroke: "var(--border)" }}
            tickLine={false}
            interval={0}
            tick={({ x, y, payload }: { x: number; y: number; payload: { value: number } }) => (
              <text x={x} y={y + 12} textAnchor={anchor(payload.value)} fill="var(--muted-foreground)" fontSize={11}>
                {label(payload.value)}
              </text>
            )}
          />
          <YAxis yAxisId="balance" hide domain={[Math.min(0, view.minBalance), Math.max(view.maxBalance, 1)]} />
          {bars && <YAxis yAxisId="consumed" hide domain={[0, view.maxConsumed * BAR_HEADROOM]} />}
          <ReferenceLine yAxisId="balance" x={today} stroke="var(--border)" strokeDasharray="2 3" />
          {bars && (
            <Bar
              yAxisId="consumed"
              dataKey="consumed"
              fill="var(--muted-foreground)"
              fillOpacity={0.25}
              barSize={4}
              isAnimationActive={false}
            />
          )}
          <Area
            yAxisId="balance"
            dataKey="balance"
            type="linear"
            stroke="var(--chart-1)"
            strokeWidth={1.5}
            fill="url(#burndown-fill)"
            isAnimationActive={false}
            connectNulls={false}
          />
          <Line
            yAxisId="balance"
            dataKey="forecast"
            type="linear"
            stroke={warn ? "var(--chart-3)" : "var(--muted-foreground)"}
            strokeWidth={1.5}
            strokeDasharray="4 4"
            dot={false}
            isAnimationActive={false}
          />
          {detailed &&
            labelled(steps, Math.max(end, 1)).map((step) => (
              <ReferenceDot
                key={step.i}
                yAxisId="balance"
                x={step.i}
                y={step.to}
                r={0}
                label={{
                  value: formatNumber(step.change, locale, { maximumFractionDigits: 0, signDisplay: "exceptZero" }),
                  position: step.first ? "right" : "top",
                  dy: step.first ? -10 : 0,
                  fill: "var(--muted-foreground)",
                  fontSize: 11,
                }}
              />
            ))}
          {detailed && <Tooltip cursor={{ stroke: "var(--border)" }} content={<DayTooltip />} />}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  )
}

function DayTooltip({ active, payload }: { active?: boolean; payload?: { payload: Point }[] }) {
  const day = payload?.[0]?.payload.day
  if (!active || !day) return null
  return (
    <div className="rounded-md border bg-popover px-3 py-2 text-xs shadow-md">
      <p className="mb-1 font-medium">{day.dateText}</p>
      <p className="text-muted-foreground">
        Balance <span className="text-foreground tabular-nums">{day.balanceText}</span>
      </p>
      {day.consumed > 0 && (
        <p className="text-muted-foreground">
          Used <span className="text-foreground tabular-nums">{day.consumedText}</span>
        </p>
      )}
      {day.change !== 0 && (
        <p className="text-muted-foreground">
          {day.change > 0 ? "Added" : "Removed"}{" "}
          <span className="text-foreground tabular-nums">{day.changeText.replace(/^[+-]/, "")}</span>
        </p>
      )}
    </div>
  )
}
