import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Seo } from '@/lib/seo';
import { useAuth } from '@/context/AuthContext';
import { getErrorMessage } from '@/lib/api';
import { Button, FormField, Input } from '@/components/ui';

const schema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(1, 'Enter your password'),
});
type Values = z.infer<typeof schema>;

export default function Login() {
  const { login, user, isStaff } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from;
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema) });

  if (user) return <Navigate to={from ?? (isStaff ? '/admin' : '/')} replace />;

  const onSubmit = async (values: Values) => {
    setServerError(null);
    try {
      const signedIn = await login(values.email, values.password);
      navigate(from ?? (signedIn.role !== 'user' ? '/admin' : '/'), { replace: true });
    } catch (err) {
      setServerError(getErrorMessage(err));
    }
  };

  return (
    <>
      <Seo title="Sign in" noindex />
      <section className="container grid min-h-[60vh] max-w-md items-center py-16">
        <div>
          <p className="eyebrow">Welcome back</p>
          <h1 className="mt-3 text-3xl md:text-4xl">Sign in</h1>
          <p className="mt-3 text-sm text-muted">Sign in to upvote artwork, place orders and view your order history.</p>

          <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-8 space-y-5">
            {serverError && <p role="alert" className="border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800">{serverError}</p>}
            <FormField label="Email" required error={errors.email?.message}>
              <Input type="email" autoComplete="email" {...register('email')} />
            </FormField>
            <FormField label="Password" required error={errors.password?.message}>
              <Input type="password" autoComplete="current-password" {...register('password')} />
            </FormField>
            <Button type="submit" size="lg" fullWidth loading={isSubmitting}>Sign in</Button>
          </form>

          <p className="mt-6 text-sm text-muted">
            New here?{' '}
            <Link to="/register" state={location.state} className="text-navy underline underline-offset-4">Create an account</Link>
          </p>
        </div>
      </section>
    </>
  );
}
