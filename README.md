# Vigil — Cloud Security Posture Management for SMEs

A simplified security platform for small and medium businesses using AWS, Azure and Google Cloud.

- Identify misconfigurations
- Detect exposed resources
- Monitor security settings
- Recommend corrective actions

> "Vigil" is a placeholder product name. Change it in `src/config/app.ts`.

## Build phases

| Phase | Scope                                                                     | Status |
| ----- | ------------------------------------------------------------------------- | ------ |
| 1     | Frontend foundation: login, sidebar, header, shared components, dashboard | Done   |
| 2     | AWS onboarding: connection workflow, status, account details              | Done   |
| 3     | Asset inventory: EC2, S3, RDS, IAM, security groups                       | Done   |
| 4     | Security findings: severity, details, risk, remediation guidance          | Done   |
| 5     | Compliance (CIS) and alerts                                               | Done   |
| 6     | Remediation: approvals, execution, verification                           | Done   |

## Run locally

```bash
pnpm install
pnpm dev
```

The app runs in **demo mode** by default: sign in with any email and password. All data comes from `src/lib/api/mock/data.ts`.

## Project layout

| Path                       | What lives there                                                                    |
| -------------------------- | ----------------------------------------------------------------------------------- |
| `src/types/cspm.ts`        | Domain types (accounts, assets, findings, compliance, remediation)                  |
| `src/lib/api/`             | Data layer: `cspm-api.ts` (fetch functions), `queries.ts` (TanStack Query), `mock/` |
| `src/lib/severity.ts`      | Severity order, labels, colors and score weights                                    |
| `src/components/cspm/`     | Reusable security UI: severity/status badges, provider icon, score ring, stat card  |
| `src/features/dashboard`   | Security overview dashboard                                                         |
| `src/features/accounts`    | Account list, AWS connect wizard, account details                                   |
| `src/features/assets`      | Asset inventory (filters in the URL) and asset details                              |
| `src/features/findings`    | Findings list, finding details (risk, fix steps, CLI), suppress / start fixing      |
| `src/features/compliance`  | CIS AWS v3.0.0 controls, account filter, CSV export, printable report               |
| `src/features/alerts`      | Alert inbox, rules and notification channels (header bell lives in `layout/`)       |
| `src/features/remediation` | Automatic fixes: request, approve, run, verify, roll back                           |
| `public/aws/`              | CloudFormation template for the read-only IAM role                                  |
| `src/routes/`              | File-based routes (TanStack Router)                                                 |

### Using the real API

Start the database, API and worker (see `../CSPM-database` and `../CSPM-api`). Then create `.env` and restart `pnpm dev`:

```bash
VITE_USE_MOCK_API=false
VITE_API_URL=http://localhost:8000/api/v1
```

To go back to the demo, set `VITE_USE_MOCK_API=true`.

- **Types:** `src/lib/api/schema.d.ts` is generated from the API's OpenAPI file. Don't edit it. After an API change, run `pnpm api:types`.
- **Sign-in:** the access token is only kept in memory. After a reload, an HttpOnly cookie is used to get a new one.
- **Scan status:** the dashboard and account pages show each running scan's live progress. They poll the API's job-status endpoints.
- **Remediation:** tracks each finding as to fix, being fixed, fixed (confirmed by a scan) or accepted risk. A deleted resource isn't counted as fixed.
- **Roles:** the screens hide actions your role can't use. The API enforces permissions on every request.
- **Demo only:** automatic fixes, and alert rules and channels. The API doesn't support them yet, so they're hidden when you use it.

## Connecting AWS

The connect wizard (Cloud accounts → Connect account) has the customer create a read-only IAM role that Vigil assumes with an external ID:

- **Template:** the API generates it from its list of read-only actions, with no AWS-managed policies. `public/aws/vigil-read-only-role.yaml` is the demo's copy. `python -m scripts.export_openapi` in `CSPM-api` updates it.
- **External ID:** the API creates and stores a unique one for each connection.
- **Demo mode:** the trusted account is `111122223333` (the AWS documentation example). Any role ARN in the same account as the entered account ID passes; the Shared Services account always fails so the error state can be seen.

## Automatic fixes (demo only)

The real API has read-only access and doesn't ask for the role below.

Fixing is opt-in per account and kept separate from scanning:

- **Separate role:** the connection role stays read-only. Turning fixes on means deploying `public/aws/vigil-remediation-role.yaml`, a second role that can only call the specific APIs the fixes use.
- **Approval first:** every fix shows exactly what changes, what it calls and what might break. By default a second person must approve (the requester can't approve their own fix); small teams can turn this off on the Remediation page.
- **Verified:** after a fix runs, the resource is re-scanned and the finding is only marked resolved if the problem is gone. Reversible fixes can be rolled back.
- **Demo mode:** fixes run in a few seconds against the mock data. The VPC flow logs fix always fails, to show the failure path.

## Tech stack

React 19, Vite, TypeScript, TanStack Router / Query / Table, shadcn/ui (Tailwind CSS + Radix UI), Recharts, Zustand.

## Credits

Built on [shadcn-admin](https://github.com/satnaing/shadcn-admin) by [@satnaing](https://github.com/satnaing), licensed under the [MIT License](./LICENSE).
