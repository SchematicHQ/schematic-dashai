import { PlanTabs } from "@/components/billing/plan-tabs"

export default function PlanLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto max-w-5xl px-6 py-8">
        <h1 className="mb-4 text-2xl font-bold">Usage & Plan</h1>
        <PlanTabs />
        <div className="mt-6">{children}</div>
      </div>
    </div>
  )
}
