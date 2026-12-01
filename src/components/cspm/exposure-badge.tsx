import { type Asset, type Exposure } from '@/types/cspm'
import { CircleHelp, Globe, Lock, ShieldAlert } from 'lucide-react'
import { Badge } from '@/components/ui/badge'

const META: Record<
  Exposure,
  { label: string; hint: string; icon: React.ElementType; className: string }
> = {
  confirmed: {
    label: 'Public',
    hint: 'All the settings that control access were read, and it is public.',
    icon: Globe,
    className: 'border-severity-high/40 text-severity-high-ink',
  },
  likely: {
    label: 'Likely public',
    hint: "Public as far as the scan can see. A control it doesn't read could still block access.",
    icon: Globe,
    className: 'border-severity-high/40 text-severity-high-ink',
  },
  potential: {
    label: 'Could become public',
    hint: 'Not known to be public now, but a setting is unsafe.',
    icon: ShieldAlert,
    className: 'border-severity-medium/40 text-severity-medium-ink',
  },
  unknown: {
    label: 'Exposure unknown',
    hint: "Some of the settings that control access couldn't be read.",
    icon: CircleHelp,
    className: 'text-muted-foreground border-dashed',
  },
  none: {
    label: 'No exposure found',
    hint: 'None of the checks found a way to reach it from the internet. They may not cover every route.',
    icon: Lock,
    className: 'text-muted-foreground',
  },
}

export function ExposureBadge({
  asset,
}: {
  asset: Pick<Asset, 'exposure' | 'publiclyExposed'>
}) {
  // Demo data only says whether an asset is public
  const exposure =
    asset.exposure ?? (asset.publiclyExposed ? 'confirmed' : 'none')
  const { label, hint, icon: Icon, className } = META[exposure]
  return (
    <Badge variant='outline' className={className} title={hint}>
      <Icon aria-hidden /> {label}
    </Badge>
  )
}
