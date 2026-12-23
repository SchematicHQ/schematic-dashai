import { SchematicClient } from "@schematichq/schematic-typescript-node"

// Read when called: the seed scripts load .env.local after their imports run.
export function schematicApiUrl() {
  return process.env.NEXT_PUBLIC_SCHEMATIC_API_URL || "https://api.schematichq.com"
}

export function createSchematicClient(apiKey: string) {
  return new SchematicClient({
    apiKey,
    basePath: schematicApiUrl(),
    eventCaptureBaseURL: process.env.NEXT_PUBLIC_SCHEMATIC_EVENT_URL,
  })
}
