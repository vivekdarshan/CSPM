import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { RegionPicker } from './region-picker'

type RegionsFieldProps = {
  scanAll: boolean
  onScanAllChange: (value: boolean) => void
  regions: string[]
  onRegionsChange: (regions: string[]) => void
}

/** Scan every enabled region (the safer default), or choose some. */
export function RegionsField({
  scanAll,
  onScanAllChange,
  regions,
  onRegionsChange,
}: RegionsFieldProps) {
  return (
    <div className='space-y-3'>
      <div className='flex items-start justify-between gap-4 rounded-md border p-3'>
        <div className='space-y-1'>
          <Label htmlFor='scan-all-regions'>Scan all enabled regions</Label>
          <p className='text-muted-foreground text-xs'>
            Recommended. Problems often hide in regions nobody is watching. New
            regions are added automatically.
          </p>
        </div>
        <Switch
          id='scan-all-regions'
          checked={scanAll}
          onCheckedChange={onScanAllChange}
        />
      </div>
      {!scanAll && <RegionPicker value={regions} onChange={onRegionsChange} />}
    </div>
  )
}
