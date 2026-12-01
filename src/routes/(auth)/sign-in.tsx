import { z } from 'zod'
import { createFileRoute, redirect } from '@tanstack/react-router'
import { restoreSession } from '@/lib/api/auth-api'
import { SignIn } from '@/features/auth/sign-in'

const searchSchema = z.object({
  redirect: z.string().optional(),
})

export const Route = createFileRoute('/(auth)/sign-in')({
  validateSearch: searchSchema,
  beforeLoad: async () => {
    // Still show the form if the server can't be reached
    if (await restoreSession().catch(() => false)) throw redirect({ to: '/' })
  },
  component: SignIn,
})
