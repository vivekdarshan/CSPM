import {
  type ErrorComponentProps,
  createFileRoute,
  redirect,
  useRouter,
} from '@tanstack/react-router'
import { WifiOff } from 'lucide-react'
import { restoreSession } from '@/lib/api/auth-api'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/cspm/empty-state'
import { AuthenticatedLayout } from '@/components/layout/authenticated-layout'
import { GeneralError } from '@/features/errors/general-error'

/** restoreSession throws, rather than signing out, when the API is down. */
function SessionError({ error }: ErrorComponentProps) {
  const router = useRouter()
  if (error.message !== "Can't reach the server.") return <GeneralError />
  return (
    <div className='flex h-svh items-center justify-center p-4'>
      <EmptyState
        icon={WifiOff}
        title="Can't reach the server"
        description='Check your connection. You are still signed in.'
        action={<Button onClick={() => router.invalidate()}>Try again</Button>}
      />
    </div>
  )
}

export const Route = createFileRoute('/_authenticated')({
  beforeLoad: async ({ location }) => {
    if (!(await restoreSession())) {
      throw redirect({
        to: '/sign-in',
        search: { redirect: location.href },
      })
    }
  },
  component: AuthenticatedLayout,
  errorComponent: SessionError,
})
