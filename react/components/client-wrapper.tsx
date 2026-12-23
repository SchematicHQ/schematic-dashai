"use client"

import { ClerkProvider, useUser } from '@clerk/nextjs'
import { SchematicProvider, useSchematicEvents } from '@schematichq/schematic-react'
import { CheckoutLauncherProvider, SchematicStyles } from '@schematichq/schematic-components/elements'
import { useEffect, useMemo } from 'react'

async function fetchAccessToken() {
  const response = await fetch('/api/accessToken')
  const result = await response.json()
  if (!result.accessToken) throw new Error(result.message ?? 'No access token')
  return result.accessToken as string
}

const SchematicWrapper = ({ children }: { children: React.ReactNode }) => {
  const { isSignedIn, user, isLoaded } = useUser()
  const { identify } = useSchematicEvents()

  const clerkId = user?.id
  const email = user?.primaryEmailAddress?.emailAddress

  useEffect(() => {
    if (isLoaded && isSignedIn && clerkId) {
      identify({
        keys: {
          clerkid: clerkId,
          email: email || "",
        },
        name: email,
        company: {
          keys: {
            'id': 'demo',
          },
        },
      })
    }
  }, [isLoaded, isSignedIn, clerkId, email, identify])

  return <>{children}</>
}

// Clerk reports no user both while it loads and when nobody is signed in. The
// billing hooks read undefined as "not known yet" and null as signed out.
// The access token is company-wide, so the session names no user.
const SchematicSession = ({ children }: { children: React.ReactNode }) => {
  const { isLoaded, isSignedIn } = useUser()

  const session = useMemo(() => {
    if (!isLoaded) return undefined
    if (!isSignedIn) return null
    return { company: 'demo', token: fetchAccessToken }
  }, [isLoaded, isSignedIn])

  return (
    <SchematicProvider
      publishableKey={process.env.NEXT_PUBLIC_SCHEMATIC_PUBLISHABLE_KEY || ''}
      session={session}
      apiUrl={process.env.NEXT_PUBLIC_SCHEMATIC_API_URL || undefined}
      eventUrl={process.env.NEXT_PUBLIC_SCHEMATIC_EVENT_URL || undefined}
      webSocketUrl={process.env.NEXT_PUBLIC_SCHEMATIC_WEBSOCKET_URL || undefined}
    >
      <SchematicStyles />
      <CheckoutLauncherProvider defaults={{ steps: { hideSkipped: true } }}>
        <SchematicWrapper>{children}</SchematicWrapper>
      </CheckoutLauncherProvider>
    </SchematicProvider>
  )
}

export const ClientWrapper = ({ children }: { children: React.ReactNode }) => {
  return (
    <ClerkProvider>
      <SchematicSession>{children}</SchematicSession>
    </ClerkProvider>
  )
}
