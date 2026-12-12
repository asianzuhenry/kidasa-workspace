import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Seo } from '@/lib/seo';
import { useAuth } from '@/context/AuthContext';
import { getErrorMessage } from '@/lib/api';
import { Button, FormField, Input } from '@/components/ui';

const schema = z
  .object({
    name: z.string().trim().min(2, 'Please enter your name'),
    email: z.string().trim().email('Enter a valid email address'),
    password: z
      .string()
      .min(8, 'Use at least 8 characters')
      .regex(/[A-Za-z]/, 'Include at least one letter')
      .regex(/[0-9]/, 'Include at least one number'),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { message: 'Passwords do not match', path: ['confirm'] });
type Values = z.infer<typeof schema>;

export default function Register() {
  const { register: signUp, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from;
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema) });

  if (user) return <Navigate to={from ?? '/'} replace />;

  const onSubmit = async (values: Values) => {
    setServerError(null);
    try {
      await signUp({ name: values.name, email: values.email, password: values.password });
      navigate(from ?? '/', { replace: true });
    } catch (err) {
      setServerError(getErrorMessage(err));
    }
  };

  return (
    <>
      <Seo title="Create an account" noindex />
      <section className="container grid min-h-[60vh] max-w-md items-center py-16">
        <div>
          <p className="eyebrow">Join the workspace</p>
          <h1 className="mt-3 text-3xl md:text-4xl">Create an account</h1>
          <p className="mt-3 text-sm text-muted">An account lets you upvote artwork you love, place orders and follow their progress.</p>

          <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-8 space-y-5">
            {serverError && <p role="alert" className="border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800">{serverError}</p>}
            <FormField label="Full name" required error={errors.name?.message}>
              <Input autoComplete="name" {...register('name')} />
            </FormField>
            <FormField label="Email" required error={errors.email?.message}>
              <Input type="email" autoComplete="email" {...register('email')} />
            </FormField>
            <FormField label="Password" required error={errors.password?.message} hint="At least 8 characters, with a letter and a number.">
              <Input type="password" autoComplete="new-password" {...register('password')} />
            </FormField>
            <FormField label="Confirm password" required error={errors.confirm?.message}>
              <Input type="password" autoComplete="new-password" {...register('confirm')} />
            </FormField>
            <Button type="submit" size="lg" fullWidth loading={isSubmitting}>Create account</Button>
          </form>

          <p className="mt-6 text-sm text-muted">
            Already have an account?{' '}
            <Link to="/login" state={location.state} className="text-navy underline underline-offset-4">Sign in</Link>
          </p>
        </div>
      </section>
    </>
  );
}
