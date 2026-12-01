import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios'
import { type Session } from '@/types/cspm'
import { useAuthStore } from '@/stores/auth-store'

/**
 * Demo mode uses built-in sample data. Set VITE_USE_MOCK_API=false and
 * VITE_API_URL to use the real API. No screens need to change.
 */
export const USE_MOCK_API = import.meta.env.VITE_USE_MOCK_API !== 'false'

/**
 * Features only the demo has. The backend has read-only access to AWS, so it
 * can't apply fixes, and it doesn't send email, Slack or Teams messages yet.
 */
export const DEMO_FEATURES = USE_MOCK_API

const config = {
  baseURL: import.meta.env.VITE_API_URL ?? 'http://localhost:8000/api/v1',
  // Connection tests make several AWS calls
  timeout: 60_000,
}

export const http = axios.create(config)

/** For /auth calls. Sends the refresh cookie, and never retries on a 401. */
export const authHttp = axios.create({ ...config, withCredentials: true })

/** Show the API's own message instead of "Request failed with status...". */
function withApiMessage(error: unknown) {
  if (error instanceof AxiosError) {
    const title = error.response?.data?.title
    if (typeof title === 'string') error.message = title
    else if (!error.response) error.message = "Can't reach the server."
  }
  return Promise.reject(error)
}

let refreshing: Promise<Session | null> | null = null

async function requestSession(): Promise<Session | null> {
  try {
    return (await authHttp.post<Session>('/auth/refresh')).data
  } catch (error) {
    // Only a 401 means signed out. Don't sign people out when offline.
    if (error instanceof AxiosError && error.response?.status === 401) {
      return null
    }
    throw error
  }
}

/**
 * Get a new access token using the refresh cookie. Resolves to null if the
 * session has ended. Each refresh token works once, so calls in this tab share
 * one request, and a lock makes other tabs wait their turn.
 */
export function refreshSession(): Promise<Session | null> {
  refreshing ??= (async () => {
    const session = await (navigator.locks
      ? navigator.locks.request('cspm-refresh', requestSession)
      : requestSession())
    if (session) useAuthStore.getState().auth.setSession(session)
    else useAuthStore.getState().auth.reset()
    return session
  })().finally(() => {
    refreshing = null
  })
  return refreshing
}

http.interceptors.request.use((request) => {
  const token = useAuthStore.getState().auth.accessToken
  if (token) request.headers.Authorization = `Bearer ${token}`
  return request
})

type Retryable = InternalAxiosRequestConfig & { retried?: boolean }

http.interceptors.response.use(undefined, async (error: unknown) => {
  if (error instanceof AxiosError && error.response?.status === 401) {
    const request = error.config as Retryable | undefined
    if (request && !request.retried) {
      request.retried = true
      const session = await refreshSession().catch(() => null)
      if (session) return http(request)
    }
  }
  return withApiMessage(error)
})
authHttp.interceptors.response.use(undefined, withApiMessage)

type Page<T> = { items: T[]; total: number }

const PAGE_SIZE = 500

/** Fetch every page of a list. The tables filter and sort in the browser. */
export async function getAll<T extends { id: string }>(
  path: string
): Promise<T[]> {
  // Keyed by ID, in case a scan adds rows between pages
  const items = new Map<string, T>()
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const { data } = await http.get<Page<T>>(path, {
      params: { limit: PAGE_SIZE, offset },
    })
    for (const item of data.items) items.set(item.id, item)
    if (
      data.items.length < PAGE_SIZE ||
      offset + data.items.length >= data.total
    ) {
      return [...items.values()]
    }
  }
}

/** Simulated network latency for mock responses. */
export function mockDelay<T>(value: T, ms = 350): Promise<T> {
  return new Promise((resolve) =>
    setTimeout(() => resolve(structuredClone(value)), ms)
  )
}
