import { type CurrentUser, type Session } from '@/types/cspm'
import { create } from 'zustand'
import { removeCookie } from '@/lib/cookies'

export type Permission =
  | 'accounts:manage'
  | 'findings:manage'
  | 'scans:run'
  | 'settings:manage'

interface AuthState {
  auth: {
    user: CurrentUser | null
    accessToken: string
    setSession: (session: Session) => void
    reset: () => void
  }
}

// Older versions kept the session in cookies that scripts could read
removeCookie('cspm_access_token')
removeCookie('cspm_user')

const DEMO_KEY = 'cspm_demo_session'
const isDemo = import.meta.env.VITE_USE_MOCK_API !== 'false'

/** Keeps the demo signed in after a reload. It has no real token or data. */
function readDemoSession(): Session | null {
  if (!isDemo) return null
  try {
    return JSON.parse(sessionStorage.getItem(DEMO_KEY) ?? 'null')
  } catch {
    return null
  }
}

function writeDemoSession(session: Session | null) {
  if (!isDemo) return
  try {
    if (session) sessionStorage.setItem(DEMO_KEY, JSON.stringify(session))
    else sessionStorage.removeItem(DEMO_KEY)
  } catch {
    // Storage is blocked, so a reload signs out of the demo
  }
}

/**
 * The real access token is only ever kept in memory, so injected scripts can't
 * find it in storage. After a reload, the HttpOnly refresh cookie gets a new
 * one (see lib/api/client.ts).
 */
export const useAuthStore = create<AuthState>()((set) => {
  const demo = readDemoSession()
  return {
    auth: {
      user: demo?.user ?? null,
      accessToken: demo?.accessToken ?? '',
      setSession: (session) => {
        writeDemoSession(session)
        set((state) => ({
          auth: {
            ...state.auth,
            user: session.user,
            accessToken: session.accessToken,
          },
        }))
      },
      reset: () => {
        writeDemoSession(null)
        set((state) => ({
          auth: { ...state.auth, user: null, accessToken: '' },
        }))
      },
    },
  }
})

export function isAuthenticated() {
  const { accessToken, user } = useAuthStore.getState().auth
  return Boolean(accessToken && user)
}

/**
 * Whether to show an action. This only tidies the screen: the API checks every
 * request itself.
 */
export function useCan(permission: Permission) {
  return useAuthStore(
    (s) => s.auth.user?.permissions.includes(permission) ?? false
  )
}

export function getInitials(name: string) {
  return (
    name
      .split(/[\s._-]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]!.toUpperCase())
      .join('') || '?'
  )
}
