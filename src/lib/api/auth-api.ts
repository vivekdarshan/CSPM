import { type Session } from '@/types/cspm'
import { isAuthenticated, useAuthStore } from '@/stores/auth-store'
import { USE_MOCK_API, authHttp, mockDelay, refreshSession } from './client'

const EVERY_PERMISSION = [
  'accounts:manage',
  'findings:manage',
  'scans:run',
  'settings:manage',
]

/** "jane.doe@acme.com" -> "Jane Doe" */
function nameFromEmail(email: string) {
  return email
    .split('@')[0]
    .split(/[._-]+/)
    .filter(Boolean)
    .map((part) => part[0].toUpperCase() + part.slice(1))
    .join(' ')
}

function demoSession(
  email: string,
  name = nameFromEmail(email),
  organization = 'Acme Ltd'
): Session {
  return {
    accessToken: 'mock-access-token',
    expiresIn: 24 * 60 * 60,
    user: {
      id: 'usr-demo',
      name,
      email,
      tenantId: 'demo',
      organization,
      role: 'owner',
      permissions: EVERY_PERMISSION,
      memberships: [],
    },
  }
}

function start(session: Session) {
  useAuthStore.getState().auth.setSession(session)
  return session
}

export async function signIn(input: {
  email: string
  password: string
}): Promise<Session> {
  if (USE_MOCK_API) return start(await mockDelay(demoSession(input.email)))
  return start((await authHttp.post<Session>('/auth/login', input)).data)
}

export async function signUp(input: {
  fullName: string
  organization: string
  email: string
  password: string
}): Promise<Session> {
  if (USE_MOCK_API) {
    return start(
      await mockDelay(
        demoSession(input.email, input.fullName, input.organization)
      )
    )
  }
  return start((await authHttp.post<Session>('/auth/register', input)).data)
}

/** Ends the session on the server too. Throws if the server can't be reached. */
export async function signOut(): Promise<void> {
  if (!USE_MOCK_API) await authHttp.post('/auth/logout')
  useAuthStore.getState().auth.reset()
}

/**
 * True if signed in. After a page load the token is gone from memory, so this
 * uses the refresh cookie to get a new one.
 */
export async function restoreSession(): Promise<boolean> {
  if (isAuthenticated()) return true
  if (USE_MOCK_API) return false
  return (await refreshSession()) !== null
}
