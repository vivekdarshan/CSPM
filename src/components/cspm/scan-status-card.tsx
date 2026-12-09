import { formatDistanceToNow } from 'date-fns'
import { type ScanRun } from '@/types/cspm'
import { AlertTriangle, Clock, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'

/** A queued scan this old probably means no worker is running. */
const SLOW_QUEUE_MS = 60_000

function describe(run: ScanRun) {
  const p = run.progress
  if (p.stalled) {
    return {
      badge: 'Stalled',
      icon: AlertTriangle,
      tone: 'text-severity-medium-ink',
      step: 'The scanner stopped responding. Another will pick it up shortly.',
    }
  }
  if (run.status === 'queued') {
    const waiting = Date.now() - new Date(run.startedAt).getTime()
    return {
      badge: 'Queued',
      icon: Clock,
      tone: 'text-muted-foreground',
      step:
        waiting > SLOW_QUEUE_MS
          ? 'Still waiting for a scanner. Check that the worker is running.'
          : 'Waiting for a scanner to start',
    }
  }
  const step = {
    queued: 'Waiting for a scanner to start',
    connecting: 'Connecting to AWS',
    discovering:
      p.scopesTotal != null
        ? `Discovering resources · ${p.scopesDone ?? 0} of ${p.scopesTotal} service and region lists read`
        : 'Discovering resources',
    evaluating: 'Running security checks',
    saving: 'Saving results',
    finished: 'Finished',
  }[p.phase]
  return { badge: 'Scanning', icon: Loader2, tone: 'text-primary', step }
}

const count = (value: number | null | undefined) =>
  value == null ? '—' : value.toLocaleString()

type ScanStatusCardProps = {
  run: ScanRun
  accountName?: string
  className?: string
}

/** Live status of one queued or running scan, from the job-status API. */
export function ScanStatusCard({
  run,
  accountName,
  className,
}: ScanStatusCardProps) {
  const p = run.progress
  const { badge, icon: Icon, tone, step } = describe(run)
  const checks =
    p.checksTotal == null
      ? '—'
      : `${count(p.checksEvaluated)} / ${count(p.checksTotal)}`

  return (
    <Card className={className} aria-live='polite'>
      <CardHeader>
        <CardTitle>AWS security assessment</CardTitle>
        <CardDescription>Account: {accountName ?? 'Unknown'}</CardDescription>
        <CardAction>
          <Badge variant='outline' className={cn('gap-1.5', tone)}>
            <Icon
              className={cn(Icon === Loader2 && 'animate-spin')}
              aria-hidden
            />
            {badge}
          </Badge>
        </CardAction>
      </CardHeader>
      <CardContent className='space-y-4'>
        <div className='space-y-2'>
          <div className='flex items-baseline justify-between gap-4 text-sm'>
            <span>{step}</span>
            <span className='font-medium tabular-nums'>{p.percent}%</span>
          </div>
          <div
            role='progressbar'
            aria-label='Scan progress'
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={p.percent}
            className='bg-muted h-2 overflow-hidden rounded-full'
          >
            <div
              className='bg-primary h-full rounded-full transition-[width] duration-700'
              style={{ width: `${p.percent}%` }}
            />
          </div>
        </div>

        <dl className='grid grid-cols-3 gap-3 text-sm'>
          {(
            [
              ['Resources discovered', count(p.resourcesDiscovered)],
              ['Security checks evaluated', checks],
              ['Findings detected', count(p.findingsDetected)],
            ] as const
          ).map(([label, value]) => (
            <div key={label} className='min-w-0 rounded-md border p-3'>
              <dt className='text-muted-foreground text-xs'>{label}</dt>
              <dd className='mt-1 text-xl font-semibold tabular-nums'>
                {value}
              </dd>
            </div>
          ))}
        </dl>

        <p className='text-muted-foreground text-xs'>
          Progress is estimated from the steps completed, not from time.{' '}
          {p.updatedAt &&
            `Updated ${formatDistanceToNow(new Date(p.updatedAt), { addSuffix: true })}.`}
        </p>
      </CardContent>
    </Card>
  )
}
