"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"

const TABS = [
  { href: "/plan/overview", label: "Overview" },
  { href: "/plan/credits", label: "Credits" },
  { href: "/plan/limits", label: "Limits" },
  { href: "/plan/invoices", label: "Invoices" },
]

export function PlanTabs() {
  const pathname = usePathname()

  return (
    <nav className="flex gap-6 border-b border-border">
      {TABS.map((tab) => {
        const active = pathname === tab.href
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "-mb-px border-b-2 pb-2 text-sm transition-colors",
              active
                ? "border-foreground font-medium text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {tab.label}
          </Link>
        )
      })}
    </nav>
  )
}
