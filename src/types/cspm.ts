/**
 * Core domain types for the CSPM platform.
 *
 * Types the API returns come from the generated `schema.d.ts`, so they can't
 * drift from the backend. After changing the API, run `pnpm api:types`.
 * Hand-written types cover screens the backend doesn't serve yet, plus asset
 * configuration, which OpenAPI leaves open.
 */
import { type components } from '@/lib/api/schema'

type Schemas = components['schemas']

/**
 * The API sends null for a missing value. Demo data leaves the field out.
 * This allows both, at every level.
 */
type View<T> = T extends (infer Item)[]
  ? View<Item>[]
  : T extends object
    ? string extends keyof T
      ? T
      : {
          [K in keyof T as null extends T[K] ? never : K]: View<T[K]>
        } & {
          [K in keyof T as null extends T[K] ? K : never]?: View<T[K]>
        }
    : T

/** Make fields that demo data doesn't have optional. */
type Optional<T, K extends keyof T> = Omit<T, K> & Partial<Pick<T, K>>

export type CurrentUser = Schemas['CurrentUser']
export type Session = Schemas['SessionOut']
export type UserRole = CurrentUser['role']

export type CloudProvider = Finding['provider']
export type Severity = Schemas['FindingOut']['severity']
export type Exposure = Schemas['FindingOut']['exposure']
export type ConnectionStatus = Schemas['CloudAccountOut']['status']
export type FindingStatus = Schemas['FindingOut']['status']
export type FindingCategory = Schemas['FindingOut']['category']
export type AccountEnvironment = Schemas['CloudAccountOut']['environment']
export type ConnectionCheckStatus = ConnectionCheck['status']

/** One step of a connection test, e.g. "Assume IAM role". */
export type ConnectionCheck = Schemas['ConnectionCheck']

export type CloudAccount = Optional<
  View<Schemas['CloudAccountOut']>,
  'connection' | 'scanAllRegions'
> & {
  /** Last successful scan */
  lastScanAt: string | null
  /** Demo only: the backend doesn't ask for write access yet */
  remediationRoleArn?: string
}

/** Values the platform issues for a new AWS connection. */
export type AwsOnboardingSetup = Schemas['AwsOnboardingSetup']

export type ConnectAwsAccountInput = Required<Schemas['ConnectAwsAccountInput']>

export type ConnectionTestResult = Schemas['ConnectionTestResult']

/** `account` is set only when the test passed and the account was saved. */
export type ConnectAwsAccountResult = ConnectionTestResult & {
  account?: CloudAccount | null
}

export type UpdateAccountInput = Required<Schemas['UpdateAccountInput']>

export type ScanRun = View<Schemas['ScanRunOut']> & {
  finishedAt: string | null
  assetsScanned: number | null
  findingsFound: number | null
}

export type ScanStatus = ScanRun['status']

/** Live progress, estimated from finished steps. */
export type ScanProgress = ScanRun['progress']

export interface SecurityGroupRule {
  /** tcp, udp, icmp, all, or a protocol number */
  protocol: string
  /** "22", "443", "0-65535" or "All" */
  ports: string
  /** CIDR or security group ID */
  source: string
  description?: string | null
}

export interface IamAccessKey {
  id: string
  active: boolean
  createdAt: string
  lastUsedAt: string | null
}

/** Security-relevant settings, shaped per resource type. null means it couldn't be read. */
export type AssetConfiguration =
  | {
      kind: 'ec2_instance'
      instanceType: string
      state: 'running' | 'stopped'
      publicIp: string | null
      privateIp: string | null
      vpcId: string | null
      securityGroupIds: string[]
      iamRole: string | null
      imdsV2Required: boolean | null
      launchedAt: string
    }
  | {
      kind: 's3_bucket'
      blockPublicAccess: boolean | null
      publicPolicy: boolean | null
      /** Not in demo data */
      publicAcl?: boolean | null
      encryption: 'SSE-S3' | 'SSE-KMS' | 'none' | null
      versioning: boolean | null
      accessLogging: boolean | null
      sizeGb: number | null
    }
  | {
      kind: 'rds_instance'
      engine: string
      instanceClass: string
      publiclyAccessible: boolean | null
      storageEncrypted: boolean | null
      multiAz: boolean | null
      backupRetentionDays: number
      deletionProtection: boolean | null
    }
  | {
      kind: 'iam_user'
      consoleAccess: boolean | null
      mfaEnabled: boolean | null
      accessKeys: IamAccessKey[]
      lastActivityAt: string | null
      policies: string[]
    }
  | {
      kind: 'iam_role'
      trustedEntities: string[]
      policies: string[]
      lastUsedAt: string | null
    }
  | {
      kind: 'security_group'
      vpcId: string | null
      description: string
      inboundRules: SecurityGroupRule[]
      attachedResources: number | null
    }
  | {
      kind: 'vpc'
      cidrBlock: string
      flowLogsEnabled: boolean
      isDefault: boolean
    }
  | {
      kind: 'ebs_volume'
      sizeGb: number
      volumeType: string
      encrypted: boolean | null
      attachedTo: string | null
    }
  | {
      kind: 'password_policy'
      minimumLength: number
      requireSymbols: boolean
      requireNumbers: boolean
      requireUppercase: boolean
      maxAgeDays: number | null
      reusePrevention: number | null
    }
  | {
      kind: 'cloudtrail_trail'
      multiRegion: boolean
      isLogging: boolean | null
      deliveryError: string | null
      managementEvents: 'all' | 'read_only' | 'write_only' | 'none' | null
      logFileValidation: boolean
      kmsEncrypted: boolean
      s3Bucket: string | null
      organizationTrail: boolean
    }
  | {
      kind: 'aws_account'
      accountId: string
    }

export type Asset = Optional<
  View<Omit<Schemas['AssetOut'], 'configuration'>>,
  'exposure' | 'lifecycle' | 'firstSeenAt'
> & {
  configuration: AssetConfiguration
}

export type AssetCategory = Asset['category']

export type Finding = Optional<
  View<Schemas['FindingOut']>,
  'exposure' | 'evidence'
>

export type Remediation = Finding['remediation']

/** Plain-language explanation of why a finding matters. */
export type FindingRisk = Finding['risk']
export type RiskImpact = FindingRisk['impacts'][number]

/** `by` is a person's name, or the product's name for scanner events. */
export type FindingEvent = Finding['history'][number]

export type UpdateFindingStatusInput = Schemas['UpdateFindingStatusInput']
export type SuppressionReason = NonNullable<UpdateFindingStatusInput['reason']>

export type SeverityCounts = Record<Severity, number>

/** `score` is null until the first scan finishes. */
export type PostureSummary = Schemas['DashboardSummary']

export type FindingsTrendPoint = Schemas['TrendPoint']

/* ----- Compliance (Phase 5) ----- */

export type ComplianceControl = Schemas['ComplianceControl']

/**
 * pass and fail come from scans. manual controls need a person to check.
 * not_assessed means no check covers it yet, or its data couldn't be read.
 */
export type ControlStatus = ComplianceControl['status']
export type ComplianceSection = Schemas['ComplianceSection']
export type ComplianceFramework = Schemas['ComplianceFramework']

/* ----- Alerts (Phase 5) ----- */

export type Alert = View<Schemas['AlertOut']> & {
  severity: Severity | null
  /** Demo only */
  remediationId?: string
}

export type AlertType = Alert['type']

export type ChannelType = 'email' | 'slack' | 'teams'

export interface NotificationChannel {
  id: string
  type: ChannelType
  name: string
  /** Email address or webhook URL */
  target: string
  enabled: boolean
  lastTestedAt: string | null
}

export type AlertTrigger =
  | 'new_finding'
  | 'connection_failed'
  | 'scan_failed'
  | 'weekly_digest'

export interface AlertRule {
  id: string
  trigger: AlertTrigger
  /** For new_finding: alert at this severity and above */
  minSeverity?: Exclude<Severity, 'informational'>
  channelIds: string[]
  enabled: boolean
}

export interface AlertSettings {
  rules: AlertRule[]
  channels: NotificationChannel[]
}

export type NewChannelInput = Pick<
  NotificationChannel,
  'type' | 'name' | 'target'
>

/* ----- Remediation (Phase 6) ----- */

export type RemediationStatus =
  | 'pending_approval'
  | 'running'
  | 'verifying'
  | 'completed'
  | 'failed'
  | 'rejected'
  | 'cancelled'
  | 'rolled_back'

export interface RemediationChange {
  setting: string
  before: string
  after: string
}

export interface RemediationStep {
  id: string
  label: string
  status: 'pending' | 'running' | 'done' | 'failed' | 'skipped'
  detail?: string
  finishedAt?: string
}

export interface RemediationEvent {
  at: string
  by: string
  type:
    | 'requested'
    | 'approved'
    | 'rejected'
    | 'cancelled'
    | 'started'
    | 'completed'
    | 'failed'
    | 'verified'
    | 'rolled_back'
  note?: string
}

/** A proposed or executed automatic fix for one finding. */
export interface RemediationAction {
  id: string
  findingId: string
  findingTitle: string
  severity: Severity
  ruleId: string
  assetId: string
  resourceName: string
  resourceType: string
  accountId: string
  region: string
  status: RemediationStatus
  requestedBy: string
  requestedAt: string
  /** Why the fix was requested */
  note?: string
  decidedBy?: string
  decidedAt?: string
  rejectionReason?: string
  /** What will change, setting by setting */
  changes: RemediationChange[]
  /** AWS API actions the fix calls */
  apiCalls: string[]
  /** Things that may break, shown before approval */
  warnings: string[]
  reversible: boolean
  /** True while the pre-fix configuration is still available */
  canRollBack?: boolean
  steps: RemediationStep[]
  verification?: {
    status: 'passed' | 'failed'
    checkedAt: string
    detail: string
  }
  error?: string
  events: RemediationEvent[]
}

export interface RemediationSettings {
  /** Four-eyes rule: the requester cannot approve their own fix */
  requireSecondApprover: boolean
}

export interface RequestRemediationInput {
  findingId: string
  note?: string
}
