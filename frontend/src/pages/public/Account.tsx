import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Seo } from '@/lib/seo';
import { api, getErrorMessage, unwrap } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { ArtworkGrid, ArtworkGridSkeleton } from '@/components/art/ArtworkGrid';
import { Button, EmptyState, ErrorState, FormField, Input, useToast } from '@/components/ui';
import type { Artwork } from '@/types/api';

const profileSchema = z.object({
  name: z.string().trim().min(2, 'Please enter your name'),
  phone: z.string().trim().max(30, 'Phone number is too long').optional(),
});
type ProfileValues = z.infer<typeof profileSchema>;

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password'),
    newPassword: z.string().min(8, 'Use at least 8 characters').regex(/[A-Za-z]/, 'Include a letter').regex(/[0-9]/, 'Include a number'),
    confirm: z.string(),
  })
  .refine((v) => v.newPassword === v.confirm, { message: 'Passwords do not match', path: ['confirm'] });
type PasswordValues = z.infer<typeof passwordSchema>;

export default function Account() {
  const { user, updateProfile, logout, isStaff } = useAuth();
  const toast = useToast();

  const profile = useForm<ProfileValues>({ resolver: zodResolver(profileSchema), defaultValues: { name: user?.name ?? '', phone: user?.phone ?? '' } });
  const password = useForm<PasswordValues>({ resolver: zodResolver(passwordSchema) });

  const saveProfile = useMutation({
    mutationFn: (v: ProfileValues) => updateProfile(v),
    onSuccess: () => toast.success('Profile updated'),
    onError: (e) => toast.error(getErrorMessage(e)),
  });
  const changePassword = useMutation({
    mutationFn: (v: PasswordValues) => api.post('/auth/change-password', { currentPassword: v.currentPassword, newPassword: v.newPassword }),
    onSuccess: () => {
      toast.success('Password changed');
      password.reset();
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  const upvoted = useQuery({ queryKey: ['me', 'upvotes'], queryFn: () => unwrap<Artwork[]>(api.get('/me/upvotes')) });

  return (
    <>
      <Seo title="My account" noindex />
      <section className="container py-12 md:py-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow">My account</p>
            <h1 className="mt-3">Hello, {user?.name?.split(' ')[0]}</h1>
            <p className="mt-2 text-sm text-muted">{user?.email}</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button to="/account/orders" variant="outline">My orders</Button>
            {isStaff && <Button to="/admin" variant="secondary">Dashboard</Button>}
            <Button variant="ghost" onClick={() => void logout()}>Sign out</Button>
          </div>
        </div>

        <div className="mt-12 grid gap-10 lg:grid-cols-2">
          <form onSubmit={profile.handleSubmit((v) => saveProfile.mutate(v))} noValidate className="space-y-5 border border-muted-border bg-white p-6">
            <h2 className="font-body text-lg font-semibold text-navy">Profile</h2>
            <FormField label="Full name" required error={profile.formState.errors.name?.message}><Input autoComplete="name" {...profile.register('name')} /></FormField>
            <FormField label="Phone" error={profile.formState.errors.phone?.message}><Input type="tel" autoComplete="tel" {...profile.register('phone')} /></FormField>
            <Button type="submit" loading={saveProfile.isPending}>Save changes</Button>
          </form>

          <form onSubmit={password.handleSubmit((v) => changePassword.mutate(v))} noValidate className="space-y-5 border border-muted-border bg-white p-6">
            <h2 className="font-body text-lg font-semibold text-navy">Change password</h2>
            <FormField label="Current password" required error={password.formState.errors.currentPassword?.message}><Input type="password" autoComplete="current-password" {...password.register('currentPassword')} /></FormField>
            <FormField label="New password" required error={password.formState.errors.newPassword?.message} hint="At least 8 characters, with a letter and a number."><Input type="password" autoComplete="new-password" {...password.register('newPassword')} /></FormField>
            <FormField label="Confirm new password" required error={password.formState.errors.confirm?.message}><Input type="password" autoComplete="new-password" {...password.register('confirm')} /></FormField>
            <Button type="submit" loading={changePassword.isPending}>Update password</Button>
          </form>
        </div>

        <div className="mt-16">
          <p className="eyebrow">Saved</p>
          <h2 className="mt-2">Artwork you&rsquo;ve upvoted</h2>
          <div className="mt-8">
            {upvoted.isLoading ? (
              <ArtworkGridSkeleton count={3} />
            ) : upvoted.isError ? (
              <ErrorState message={getErrorMessage(upvoted.error)} onRetry={() => void upvoted.refetch()} />
            ) : upvoted.data && upvoted.data.length > 0 ? (
              <ArtworkGrid artworks={upvoted.data} />
            ) : (
              <EmptyState title="No upvotes yet" description="Upvote artwork in the gallery and it will be collected here." action={<Link to="/gallery" className="text-navy underline underline-offset-4">Explore the gallery</Link>} />
            )}
          </div>
        </div>
      </section>
    </>
  );
}
