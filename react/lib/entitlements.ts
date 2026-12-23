import { SchematicClient } from "@schematichq/schematic-typescript-node"
import { DEMO_COMPANY } from "@/lib/inference-events"

/**
 * Asks Schematic whether the company may use a feature right now. Call this in
 * an API route before doing the work: the checks in the browser only hide UI,
 * and anyone can call the route directly.
 *
 * Fails closed. The SDK returns false when it can't reach Schematic, and a
 * missing key counts as "no".
 *
 * Uses a new client per check, because the SDK caches results for a few
 * seconds, long enough for a second request to slip past a limit.
 */
export async function isEntitled(flagKey: string, user?: Record<string, string>): Promise<boolean> {
  const apiKey = process.env.SCHEMATIC_SECRET_KEY
  if (!apiKey) {
    console.error(`[schematic] SCHEMATIC_SECRET_KEY is not set; denying "${flagKey}"`)
    return false
  }

  const client = new SchematicClient({ apiKey })
  try {
    return await client.checkFlag({ company: DEMO_COMPANY, user }, flagKey)
  } finally {
    await client.close()
  }
}
