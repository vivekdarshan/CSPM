import { Link } from '@tanstack/react-router'
import { DEMO_FEATURES } from '@/lib/api/client'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { AuthLayout } from '../auth-layout'
import { ForgotPasswordForm } from './components/forgot-password-form'

export function ForgotPassword() {
  return (
    <AuthLayout>
      <Card className='gap-4'>
        <CardHeader>
          <CardTitle className='text-lg tracking-tight'>
            Forgot Password
          </CardTitle>
          <CardDescription>
            {DEMO_FEATURES ? (
              <>
                Enter your registered email and <br /> we will send you a link
                to reset your password.
              </>
            ) : (
              "Password reset isn't available yet. Contact support for help."
            )}
          </CardDescription>
        </CardHeader>
        {DEMO_FEATURES && (
          <CardContent>
            <ForgotPasswordForm />
          </CardContent>
        )}
        <CardFooter>
          <p className='text-muted-foreground mx-auto px-8 text-center text-sm text-balance'>
            Don't have an account?{' '}
            <Link
              to='/sign-up'
              className='hover:text-primary underline underline-offset-4'
            >
              Sign up
            </Link>
            .
          </p>
        </CardFooter>
      </Card>
    </AuthLayout>
  )
}
