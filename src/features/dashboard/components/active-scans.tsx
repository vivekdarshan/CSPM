import { useEffect, useRef } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { cspmQueries } from '@/lib/api/queries'
import { ScanStatusCard } from '@/components/cspm/scan-status-card'

/**
 * Scans that are queued or running in any account, including scheduled ones.
 * When one finishes, the rest of the dashboard reloads.
 */
export function ActiveScans() {
  const queryClient = useQueryClient()
  const { data: scans } = useQuery(cspmQueries.activeScans())
  const { data: accounts } = useQuery(cspmQueries.accounts())

  const previous = useRef<Set<string> | null>(null)
  useEffect(() => {
    if (!scans) return
    const current = new Set(scans.map((s) => s.id))
    const finished = [...(previous.current ?? [])].filter(
      (id) => !current.has(id)
    )
    if (finished.length > 0) {
      toast.success(
        finished.length === 1
          ? 'Scan finished'
          : `${finished.length} scans finished`,
        { description: 'The dashboard now shows the latest results.' }
      )
      queryClient.invalidateQueries({
        predicate: (q) => q.queryKey[0] !== 'scans',
      })
    }
    previous.current = current
  }, [scans, queryClient])

  if (!scans?.length) return null
  const names = new Map(accounts?.map((a) => [a.id, a.name]))

  return (
    <section
      aria-label='Scans in progress'
      className='grid gap-4 lg:grid-cols-2'
    >
      {scans.map((run) => (
        <ScanStatusCard
          key={run.id}
          run={run}
          accountName={names.get(run.accountId)}
        />
      ))}
    </section>
  )
}
