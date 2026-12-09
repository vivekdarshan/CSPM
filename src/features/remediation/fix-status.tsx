import { useState } from 'react'
import { formatDistanceToNow, subDays } from 'date-fns'
import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { APP_CONFIG } from '@/config/app'
import { type Finding, type FindingEvent } from '@/types/cspm'
import {
  BellOff,
  CheckCircle2,
  ChevronRight,
  CircleDot,
  Hammer,
  Info,
  PlayCircle,
} from 'lucide-react'
import { cspmQueries } from '@/lib/api/queries'
import { SUPPRESSION_REASONS } from '@/lib/findings'
import { compareSeverity } from '@/lib/severity'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/cspm/empty-state'
import { PageHeading } from '@/components/cspm/page-heading'
import { SeverityBadge } from '@/components/cspm/severity-badge'
import { AppHeader } from '@/components/layout/app-header'
import { Main } from '@/components/layout/main'

type Tab = 'to_fix' | 'fixing' | 'fixed' | 'accepted'

const FIXED_WINDOW_DAYS = 30

const last = (f: Finding, test: (e: FindingEvent) => boolean) =>
  [...f.history].reverse().find(test)

/** Fixed only if a scan saw the problem gone, not if someone closed it. */
const fixedEvent = (f: Finding) =>
  f.status === 'resolved'
    ? last(f, (e) => e.type === 'resolved_by_scan')
    : undefined

const ago = (iso: string) =>
  formatDistanceToNow(new Date(iso), { addSuffix: true })

function detail(f: Finding, tab: Tab): string {
  if (tab === 'fixing') {
    const started = last(f, (e) => e.status === 'in_progress')
    return started ? `Started by ${started.by} ${ago(started.at)}` : 'Started'
  }
  if (tab === 'fixed') {
    const fixed = fixedEvent(f)
    return fixed
      ? `Confirmed by a scan ${ago(fixed.at)}`
      : 'Confirmed by a scan'
  }
  if (tab === 'accepted') {
    const s = last(f, (e) => e.status === 'suppressed')
    const reason = s?.reason
      ? SUPPRESSION_REASONS[s.reason].label
      : 'Suppressed'
    return s ? `${reason}, by ${s.by} ${ago(s.at)}` : reason
  }
  return `Found ${ago(f.firstSeenAt)}`
}

/**
 * Fix tracking with the real API. Fixes are made in AWS by your team, and the
 * next scan confirms them. Automatic fixes need write access, which the
 * platform doesn't ask for yet.
 */
export function FixStatus() {
  const [tab, setTab] = useState<Tab>('fixing')
  const findings = useQuery(cspmQueries.findings())
  const accounts = useQuery(cspmQueries.accounts())

  if (!findings.data || !accounts.data) {
    return (
      <>
        <AppHeader />
        <Main>
          <PageHeading title='Remediation' />
          {findings.isError || accounts.isError ? (
            <EmptyState
              icon={Hammer}
              title='Could not load remediation status'
              action={
                <Button variant='outline' onClick={() => findings.refetch()}>
                  Retry
                </Button>
              }
            />
          ) : (
            <Skeleton className='h-96 rounded-xl' />
          )}
        </Main>
      </>
    )
  }

  const accountNames = new Map(accounts.data.map((a) => [a.id, a.name]))
  const since = subDays(new Date(), FIXED_WINDOW_DAYS).toISOString()
  const groups: Record<Tab, Finding[]> = {
    to_fix: findings.data.filter((f) => f.status === 'open'),
    fixing: findings.data.filter((f) => f.status === 'in_progress'),
    fixed: findings.data.filter((f) => (fixedEvent(f)?.at ?? '') > since),
    accepted: findings.data.filter((f) => f.status === 'suppressed'),
  }
  const tiles: {
    id: Tab
    label: string
    hint: string
    icon: React.ElementType
  }[] = [
    {
      id: 'to_fix',
      label: 'To fix',
      hint: 'Open, nobody working on it',
      icon: CircleDot,
    },
    {
      id: 'fixing',
      label: 'Being fixed',
      hint: 'Someone chose Start fixing',
      icon: PlayCircle,
    },
    {
      id: 'fixed',
      label: `Fixed in ${FIXED_WINDOW_DAYS} days`,
      hint: 'Confirmed by a scan',
      icon: CheckCircle2,
    },
    {
      id: 'accepted',
      label: 'Accepted risk',
      hint: 'Suppressed with a reason',
      icon: BellOff,
    },
  ]
  const list = [...groups[tab]].sort(
    (a, b) =>
      compareSeverity(a.severity, b.severity) ||
      a.firstSeenAt.localeCompare(b.firstSeenAt)
  )

  return (
    <>
      <AppHeader />
      <Main>
        <PageHeading
          title='Remediation'
          description='Track fixes from start to finish. Make the change in AWS, and the next scan confirms it.'
        />

        <div className='mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4'>
          {tiles.map((t) => {
            const Icon = t.icon
            return (
              <button
                key={t.id}
                type='button'
                aria-pressed={tab === t.id}
                onClick={() => setTab(t.id)}
                className={cn(
                  'bg-card hover:bg-muted/50 rounded-xl border p-4 text-start transition-colors',
                  'focus-visible:ring-ring/50 outline-none focus-visible:ring-[3px]',
                  tab === t.id && 'border-primary ring-primary/20 ring-2'
                )}
              >
                <div className='text-muted-foreground flex items-center justify-between text-xs font-medium'>
                  {t.label}
                  <Icon className='size-4' aria-hidden />
                </div>
                <div className='mt-2 text-2xl font-bold tabular-nums'>
                  {groups[t.id].length}
                </div>
                <div className='text-muted-foreground mt-0.5 text-xs'>
                  {t.hint}
                </div>
              </button>
            )
          })}
        </div>

        {list.length === 0 ? (
          <EmptyState
            icon={Hammer}
            title={
              {
                to_fix: 'Nothing waiting to be fixed',
                fixing: 'No fixes in progress',
                fixed: `No confirmed fixes in the last ${FIXED_WINDOW_DAYS} days`,
                accepted: 'No accepted risks',
              }[tab]
            }
            description={
              tab === 'fixing'
                ? 'Open a finding and choose Start fixing to track it here.'
                : undefined
            }
          />
        ) : (
          <Card className='gap-0 p-0'>
            <ul className='divide-y'>
              {list.map((f) => (
                <li key={f.id}>
                  <Link
                    to='/findings/$findingId'
                    params={{ findingId: f.id }}
                    className='hover:bg-muted/50 flex items-center gap-3 p-4'
                  >
                    <div className='min-w-0 flex-1 space-y-1'>
                      <SeverityBadge severity={f.severity} />
                      <p className='font-medium'>{f.title}</p>
                      <p className='text-muted-foreground text-xs'>
                        {f.resourceName} · {accountNames.get(f.accountId)} ·{' '}
                        {detail(f, tab)}
                      </p>
                    </div>
                    <ChevronRight
                      className='text-muted-foreground size-4 shrink-0'
                      aria-hidden
                    />
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        )}

        <p className='text-muted-foreground mt-6 flex gap-2 text-sm'>
          <Info className='mt-0.5 size-4 shrink-0' aria-hidden />
          {APP_CONFIG.name} has read-only access, so it can't apply fixes for
          you. Each finding explains how to fix it yourself.
        </p>
      </Main>
    </>
  )
}
