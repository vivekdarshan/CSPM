/**
 * The single place the UI fetches data from. Each function either returns
 * mock data or calls the backend; screens never know the difference.
 */
import {
  type Asset,
  type AwsOnboardingSetup,
  type CloudAccount,
  type ConnectAwsAccountInput,
  type ConnectAwsAccountResult,
  type ConnectionTestResult,
  type Finding,
  type FindingsTrendPoint,
  type PostureSummary,
  type ScanRun,
  type SeverityCounts,
  type UpdateAccountInput,
  type UpdateFindingStatusInput,
  type Alert,
  type AlertRule,
  type AlertSettings,
  type ComplianceFramework,
  type NewChannelInput,
  type NotificationChannel,
  type RemediationAction,
  type RemediationSettings,
  type RequestRemediationInput,
} from '@/types/cspm'
import { SEVERITY_META, SEVERITY_ORDER } from '@/lib/severity'
import { USE_MOCK_API, getAll, http, mockDelay } from './client'
import {
  mockAccounts,
  mockAssets,
  mockFindings,
  mockFindingsTrend,
} from './mock/data'
import * as mockRemediation from './mock/remediation'
import * as mockStore from './mock/store'

const isOpen = (f: Finding) => f.status === 'open' || f.status === 'in_progress'

export function countBySeverity(findings: Finding[]): SeverityCounts {
  const counts = Object.fromEntries(
    SEVERITY_ORDER.map((s) => [s, 0])
  ) as SeverityCounts
  for (const f of findings) counts[f.severity]++
  return counts
}

/**
 * 100 with no open findings, falling towards 0 as weighted risk grows.
 * The curve keeps the score meaningful for both small and large estates.
 */
const SCORE_HALF_POINT = 60 // weighted penalty at which the score is 50

export function computePostureScore(counts: SeverityCounts) {
  const penalty = SEVERITY_ORDER.reduce(
    (sum, s) => sum + counts[s] * SEVERITY_META[s].weight,
    0
  )
  return Math.round((100 * SCORE_HALF_POINT) / (SCORE_HALF_POINT + penalty))
}

export async function getAccounts(): Promise<CloudAccount[]> {
  if (USE_MOCK_API) return mockDelay(mockAccounts)
  return getAll<CloudAccount>('/cloud-accounts')
}

export async function getAssets(): Promise<Asset[]> {
  if (USE_MOCK_API) return mockDelay(mockAssets)
  return getAll<Asset>('/assets')
}

export async function getAsset(id: string): Promise<Asset> {
  if (USE_MOCK_API) {
    return mockDelay(null).then(() => {
      const asset = mockAssets.find((a) => a.id === id)
      if (!asset) throw new Error('Asset not found')
      return structuredClone(asset)
    })
  }
  return (await http.get<Asset>(`/assets/${id}`)).data
}

export async function getFindings(): Promise<Finding[]> {
  if (USE_MOCK_API) return mockDelay(mockFindings)
  return getAll<Finding>('/findings')
}

export async function getFindingsTrend(): Promise<FindingsTrendPoint[]> {
  if (USE_MOCK_API) {
    // Make "today" match the live finding counts
    const counts = countBySeverity(mockFindings.filter(isOpen))
    const trend = [...mockFindingsTrend]
    const last = trend[trend.length - 1]
    trend[trend.length - 1] = {
      date: last.date,
      critical: counts.critical,
      high: counts.high,
      medium: counts.medium,
      low: counts.low,
    }
    return mockDelay(trend)
  }
  return (await http.get<FindingsTrendPoint[]>('/dashboard/trend')).data
}

export async function getPostureSummary(): Promise<PostureSummary> {
  if (USE_MOCK_API) {
    const open = mockFindings.filter(isOpen)
    const counts = countBySeverity(open)
    const score = computePostureScore(counts)
    const first = mockFindingsTrend[0]
    const scoreThen = computePostureScore({ ...first, informational: 0 })
    const scans = mockAccounts
      .map((a) => a.lastScanAt)
      .filter((d): d is string => d !== null)
      .sort()
    return mockDelay({
      score,
      scoreDelta: score - scoreThen,
      openFindings: counts,
      totalAssets: mockAssets.length,
      exposedAssets: mockAssets.filter((a) => a.publiclyExposed).length,
      connectedAccounts: mockAccounts.filter((a) => a.status === 'connected')
        .length,
      totalAccounts: mockAccounts.length,
      lastScanAt: scans[scans.length - 1] ?? null,
    })
  }
  return (await http.get<PostureSummary>('/dashboard/summary')).data
}

/** Kicks off a scan of every connected account. */
export async function startScan(): Promise<ScanRun[]> {
  if (USE_MOCK_API) return mockDelay(mockStore.startAllScans(), 800)
  return (await http.post<ScanRun[]>('/scans')).data
}

/** Queued and running scans in every account. */
export async function getActiveScans(): Promise<ScanRun[]> {
  if (USE_MOCK_API) return mockDelay(mockStore.getActiveScans(), 150)
  return getAll<ScanRun>('/scans?active=true')
}

/** The job-status API: one scan's state and live progress. */
export async function getScan(id: string): Promise<ScanRun> {
  if (USE_MOCK_API)
    return mockDelay(null, 150).then(() => mockStore.getScan(id))
  return (await http.get<ScanRun>(`/scans/${id}`)).data
}

/* ----- Account onboarding (Phase 2) ----- */

export async function getAccount(id: string): Promise<CloudAccount> {
  if (USE_MOCK_API) {
    return mockDelay(null).then(() => structuredClone(mockStore.getAccount(id)))
  }
  return (await http.get<CloudAccount>(`/cloud-accounts/${id}`)).data
}

/** Issues the external ID and role details for a new AWS connection. */
export async function getAwsOnboardingSetup(): Promise<AwsOnboardingSetup> {
  if (USE_MOCK_API) return mockDelay(mockStore.getOnboardingSetup())
  return (await http.post<AwsOnboardingSetup>('/cloud-accounts/aws/setup')).data
}

/** Tests the role and, if every check passes, saves the account. */
export async function connectAwsAccount(
  input: ConnectAwsAccountInput
): Promise<ConnectAwsAccountResult> {
  if (USE_MOCK_API) return mockDelay(mockStore.connectAwsAccount(input), 2200)
  return (
    await http.post<ConnectAwsAccountResult>('/cloud-accounts/aws', input)
  ).data
}

export async function testAccountConnection(
  id: string
): Promise<ConnectionTestResult> {
  if (USE_MOCK_API) return mockDelay(mockStore.testConnection(id), 1800)
  return (
    await http.post<ConnectionTestResult>(
      `/cloud-accounts/${id}/test-connection`
    )
  ).data
}

export async function updateAccount(
  id: string,
  input: UpdateAccountInput
): Promise<CloudAccount> {
  if (USE_MOCK_API) return mockDelay(mockStore.updateAccount(id, input))
  return (await http.patch<CloudAccount>(`/cloud-accounts/${id}`, input)).data
}

export async function disconnectAccount(id: string): Promise<void> {
  if (USE_MOCK_API) {
    mockStore.disconnectAccount(id)
    return mockDelay(undefined, 600)
  }
  await http.delete(`/cloud-accounts/${id}`)
}

export async function getAccountScans(accountId: string): Promise<ScanRun[]> {
  if (USE_MOCK_API) return mockDelay(mockStore.getScanRuns(accountId))
  return getAll<ScanRun>(`/cloud-accounts/${accountId}/scans`)
}

export async function startAccountScan(accountId: string): Promise<ScanRun> {
  if (USE_MOCK_API) return mockDelay(mockStore.startAccountScan(accountId))
  return (await http.post<ScanRun>(`/cloud-accounts/${accountId}/scans`)).data
}

/* ----- Findings (Phase 4) ----- */

export async function getFinding(id: string): Promise<Finding> {
  if (USE_MOCK_API) {
    return mockDelay(null).then(() => structuredClone(mockStore.getFinding(id)))
  }
  return (await http.get<Finding>(`/findings/${id}`)).data
}

export async function updateFindingStatus(
  id: string,
  input: UpdateFindingStatusInput
): Promise<Finding> {
  if (USE_MOCK_API) {
    return mockDelay(null, 500).then(() =>
      structuredClone(mockStore.updateFindingStatus(id, input))
    )
  }
  return (await http.patch<Finding>(`/findings/${id}/status`, input)).data
}

/* ----- Compliance (Phase 5) ----- */

export async function getCompliance(): Promise<ComplianceFramework> {
  if (USE_MOCK_API) return mockDelay(mockStore.getComplianceFramework())
  return (await http.get<ComplianceFramework>('/compliance')).data
}

/* ----- Alerts (Phase 5) ----- */

export async function getAlerts(): Promise<Alert[]> {
  if (USE_MOCK_API) return mockDelay(mockStore.getAlerts(), 250)
  return getAll<Alert>('/alerts')
}

export async function markAlertsRead(ids: string[] | 'all'): Promise<void> {
  if (USE_MOCK_API) {
    mockStore.markAlertsRead(ids)
    return mockDelay(undefined, 150)
  }
  await http.post('/alerts/read', { ids })
}

export async function getAlertSettings(): Promise<AlertSettings> {
  if (USE_MOCK_API) return mockDelay(mockStore.getAlertSettings())
  return (await http.get<AlertSettings>('/alerts/settings')).data
}

export async function updateAlertRule(
  id: string,
  patch: Partial<Pick<AlertRule, 'enabled' | 'minSeverity' | 'channelIds'>>
): Promise<AlertRule> {
  if (USE_MOCK_API) return mockDelay(mockStore.updateAlertRule(id, patch), 200)
  return (await http.patch<AlertRule>(`/alerts/rules/${id}`, patch)).data
}

export async function addNotificationChannel(
  input: NewChannelInput
): Promise<NotificationChannel> {
  if (USE_MOCK_API) return mockDelay(mockStore.addChannel(input))
  return (await http.post<NotificationChannel>('/alerts/channels', input)).data
}

export async function updateNotificationChannel(
  id: string,
  patch: Partial<Pick<NotificationChannel, 'enabled'>>
): Promise<NotificationChannel> {
  if (USE_MOCK_API) return mockDelay(mockStore.updateChannel(id, patch), 200)
  return (
    await http.patch<NotificationChannel>(`/alerts/channels/${id}`, patch)
  ).data
}

export async function removeNotificationChannel(id: string): Promise<void> {
  if (USE_MOCK_API) {
    mockStore.removeChannel(id)
    return mockDelay(undefined)
  }
  await http.delete(`/alerts/channels/${id}`)
}

/** Sends a test message through the channel. */
export async function testNotificationChannel(
  id: string
): Promise<NotificationChannel> {
  if (USE_MOCK_API) return mockDelay(mockStore.testChannel(id), 900)
  return (await http.post<NotificationChannel>(`/alerts/channels/${id}/test`))
    .data
}

/* ----- Remediation (Phase 6) ----- */

/** Runs a mock command after the usual latency so errors reject the promise. */
const mockCommand = <T>(fn: () => T, ms = 400) =>
  mockDelay(null, ms).then(() => structuredClone(fn()))

export async function getRemediations(): Promise<RemediationAction[]> {
  if (USE_MOCK_API) return mockDelay(mockRemediation.getRemediations(), 250)
  return getAll<RemediationAction>('/remediations')
}

export async function getRemediation(id: string): Promise<RemediationAction> {
  if (USE_MOCK_API) {
    return mockCommand(() => mockRemediation.getRemediation(id), 200)
  }
  return (await http.get<RemediationAction>(`/remediations/${id}`)).data
}

export async function requestRemediation(
  input: RequestRemediationInput
): Promise<RemediationAction> {
  if (USE_MOCK_API) {
    return mockCommand(() => mockRemediation.requestRemediation(input))
  }
  return (await http.post<RemediationAction>('/remediations', input)).data
}

export async function approveRemediation(
  id: string
): Promise<RemediationAction> {
  if (USE_MOCK_API) {
    return mockCommand(() => mockRemediation.approveRemediation(id))
  }
  return (await http.post<RemediationAction>(`/remediations/${id}/approve`))
    .data
}

export async function rejectRemediation(
  id: string,
  reason: string
): Promise<RemediationAction> {
  if (USE_MOCK_API) {
    return mockCommand(() => mockRemediation.rejectRemediation(id, reason))
  }
  return (
    await http.post<RemediationAction>(`/remediations/${id}/reject`, {
      reason,
    })
  ).data
}

export async function cancelRemediation(
  id: string
): Promise<RemediationAction> {
  if (USE_MOCK_API) {
    return mockCommand(() => mockRemediation.cancelRemediation(id))
  }
  return (await http.post<RemediationAction>(`/remediations/${id}/cancel`)).data
}

export async function rollbackRemediation(
  id: string
): Promise<RemediationAction> {
  if (USE_MOCK_API) {
    return mockCommand(() => mockRemediation.rollbackRemediation(id), 1500)
  }
  return (await http.post<RemediationAction>(`/remediations/${id}/rollback`))
    .data
}

export async function getRemediationSettings(): Promise<RemediationSettings> {
  if (USE_MOCK_API) return mockDelay(mockRemediation.remediationSettings, 200)
  return (await http.get<RemediationSettings>('/remediations/settings')).data
}

export async function updateRemediationSettings(
  patch: Partial<RemediationSettings>
): Promise<RemediationSettings> {
  if (USE_MOCK_API) {
    return mockCommand(() => mockRemediation.updateRemediationSettings(patch))
  }
  return (
    await http.patch<RemediationSettings>('/remediations/settings', patch)
  ).data
}

/** Pass null to turn automatic fixes off for the account. */
export async function setRemediationRole(
  accountId: string,
  roleArn: string | null
): Promise<CloudAccount> {
  if (USE_MOCK_API) {
    return mockCommand(() => mockStore.setRemediationRole(accountId, roleArn))
  }
  return (
    await http.put<CloudAccount>(
      `/cloud-accounts/${accountId}/remediation-role`,
      {
        roleArn,
      }
    )
  ).data
}

export type RemediationPreview = Pick<
  RemediationAction,
  'changes' | 'apiCalls' | 'warnings' | 'reversible'
>

export async function previewRemediation(
  findingId: string
): Promise<RemediationPreview> {
  if (USE_MOCK_API) {
    return mockCommand(() => mockRemediation.previewRemediation(findingId), 300)
  }
  return (
    await http.get<RemediationPreview>(`/findings/${findingId}/fix-preview`)
  ).data
}
