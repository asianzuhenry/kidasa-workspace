import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Lock, Trash2 } from 'lucide-react';
import { Seo } from '@/lib/seo';
import { api, getErrorMessage, unwrap } from '@/lib/api';
import { Button, Checkbox, ConfirmDialog, ErrorState, FormField, Input, Select, Skeleton, Textarea, useToast } from '@/components/ui';
import { ImageDropzone, ProgressBar } from '@/components/admin/ImageDropzone';
import { TagInput } from '@/components/admin/TagInput';
import { PageHeader, Panel, refId } from '@/components/admin/common';
import type { Artwork, ArtworkCategory, ArtworkImage, ArtworkTag, Product } from '@/types/api';

const schema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(140, 'Max 140 characters'),
  description: z.string().max(4000, 'Max 4000 characters'),
  category: z.string(),
  createdOn: z.string(),
  status: z.enum(['draft', 'published', 'archived']),
  featured: z.boolean(),
  visibility: z.enum(['public', 'unlisted']),
  linkedProduct: z.string(),
});
type Values = z.infer<typeof schema>;

const defaults: Values = { title: '', description: '', category: '', createdOn: '', status: 'draft', featured: false, visibility: 'public', linkedProduct: '' };

export default function AdminArtworkForm() {
  const { id } = useParams();
  const isEdit = !!id;
  const navigate = useNavigate();
  const toast = useToast();
  const qc = useQueryClient();

  const [tags, setTags] = useState<string[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState('');
  const [progress, setProgress] = useState<number | null>(null);
  const [extraProgress, setExtraProgress] = useState<number | null>(null);
  const [removeImage, setRemoveImage] = useState<ArtworkImage | null>(null);
  const preview = useMemo(() => (file ? URL.createObjectURL(file) : ''), [file]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: defaults });
  const { register, handleSubmit, reset, formState: { errors } } = form;

  const artwork = useQuery({
    queryKey: ['admin', 'artwork', id],
    queryFn: () => unwrap<Artwork>(api.get(`/admin/artworks/${id}`)),
    enabled: isEdit,
  });
  const categories = useQuery({ queryKey: ['artwork-categories'], queryFn: () => unwrap<ArtworkCategory[]>(api.get('/artwork-categories')) });
  const tagList = useQuery({ queryKey: ['artwork-tags'], queryFn: () => unwrap<ArtworkTag[]>(api.get('/artwork-tags')) });
  const products = useQuery({
    queryKey: ['admin', 'products', 'all-for-select'],
    queryFn: () => unwrap<Product[]>(api.get('/admin/products', { params: { limit: 100 } })),
  });

  useEffect(() => {
    const a = artwork.data;
    if (!a) return;
    reset({
      title: a.title,
      description: a.description ?? '',
      category: refId(a.category as never),
      createdOn: a.createdOn ? a.createdOn.slice(0, 10) : '',
      status: a.status,
      featured: a.featured,
      visibility: a.visibility,
      linkedProduct: refId(a.linkedProduct as never),
    });
    setTags(a.tags ?? []);
  }, [artwork.data, reset]);

  const save = useMutation({
    mutationFn: async (v: Values) => {
      const fd = new FormData();
      fd.append('title', v.title.trim());
      fd.append('description', v.description);
      fd.append('tags', tags.join(','));
      fd.append('status', v.status);
      fd.append('featured', String(v.featured));
      fd.append('visibility', v.visibility);
      if (v.createdOn) fd.append('createdOn', v.createdOn);
      // On edit, empty strings clear the relation; on create they are simply omitted.
      if (v.category || isEdit) fd.append('category', v.category);
      if (v.linkedProduct || isEdit) fd.append('linkedProduct', v.linkedProduct);
      if (file) fd.append('image', file);
      setProgress(file ? 0 : null);
      const cfg = { onUploadProgress: (e: { loaded: number; total?: number }) => e.total && setProgress((e.loaded / e.total) * 100) };
      return isEdit ? unwrap<Artwork>(api.patch(`/admin/artworks/${id}`, fd, cfg)) : unwrap<Artwork>(api.post('/admin/artworks', fd, cfg));
    },
    onSuccess: (a, v) => {
      toast.success(isEdit ? 'Artwork updated' : v.status === 'published' ? 'Artwork published' : 'Draft saved');
      void qc.invalidateQueries({ queryKey: ['admin', 'artworks'] });
      void qc.invalidateQueries({ queryKey: ['admin', 'overview'] });
      void qc.invalidateQueries({ queryKey: ['admin', 'artwork', a._id] });
      setFile(null);
      setProgress(null);
      if (!isEdit) navigate(`/admin/artworks/${a._id}/edit`, { replace: true });
    },
    onError: (e) => {
      setProgress(null);
      toast.error(getErrorMessage(e));
    },
  });

  const addImages = useMutation({
    mutationFn: async (files: File[]) => {
      const fd = new FormData();
      files.forEach((f) => fd.append('images', f));
      setExtraProgress(0);
      return unwrap<Artwork>(api.post(`/admin/artworks/${id}/images`, fd, { onUploadProgress: (e) => e.total && setExtraProgress((e.loaded / e.total) * 100) }));
    },
    onSuccess: () => {
      toast.success('Images added');
      setExtraProgress(null);
      void qc.invalidateQueries({ queryKey: ['admin', 'artwork', id] });
    },
    onError: (e) => {
      setExtraProgress(null);
      toast.error(getErrorMessage(e));
    },
  });

  const deleteImage = useMutation({
    mutationFn: (img: ArtworkImage) => api.delete(`/admin/artworks/${id}/images/${encodeURIComponent(img.publicId ?? '')}`),
    onSuccess: () => {
      toast.success('Image removed');
      setRemoveImage(null);
      void qc.invalidateQueries({ queryKey: ['admin', 'artwork', id] });
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  const submitAs = (status?: Values['status']) =>
    handleSubmit((v) => {
      if (!isEdit && !file) {
        setFileError('A main image is required.');
        return;
      }
      save.mutate(status ? { ...v, status } : v);
    });

  const title = isEdit ? 'Edit artwork' : 'New artwork';
  const busy = save.isPending;
  const mainSrc = preview || artwork.data?.image?.previewUrl;

  if (isEdit && artwork.isLoading) {
    return (
      <>
        <PageHeader title={title} />
        <Skeleton className="h-96" />
      </>
    );
  }
  if (isEdit && artwork.isError) {
    return <ErrorState message={getErrorMessage(artwork.error)} onRetry={() => void artwork.refetch()} />;
  }

  return (
    <>
      <Seo title={`${title} | Admin`} noindex />
      <PageHeader
        title={title}
        description={isEdit ? artwork.data?.title : 'Upload the original; a watermarked preview is generated for the public gallery.'}
        actions={<Button to="/admin/artworks" variant="ghost">Back to artworks</Button>}
      />

      <form onSubmit={(e) => void submitAs()(e)} noValidate className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Panel title="Details">
            <div className="space-y-5">
              <FormField label="Title" required error={errors.title?.message}>
                <Input {...register('title')} maxLength={140} />
              </FormField>
              <FormField label="Description" error={errors.description?.message}>
                <Textarea rows={5} {...register('description')} />
              </FormField>
              <div className="grid gap-5 sm:grid-cols-2">
                <FormField label="Category">
                  <Select {...register('category')}>
                    <option value="">Uncategorised</option>
                    {categories.data?.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
                  </Select>
                </FormField>
                <FormField label="Created on" hint="When the piece was made">
                  <Input type="date" {...register('createdOn')} />
                </FormField>
              </div>
              <FormField label="Tags" hint="Press Enter or comma to add a tag">
                <TagInput value={tags} onChange={setTags} suggestions={tagList.data?.map((t) => t.tag)} />
              </FormField>
            </div>
          </Panel>

          {isEdit && (
            <Panel title="Additional images">
              <div className="space-y-4">
                {artwork.data?.additionalImages?.length ? (
                  <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {artwork.data.additionalImages.map((img, i) => (
                      <li key={img.publicId ?? i} className="relative border border-muted-border">
                        <img src={img.thumbUrl} alt={`Additional image ${i + 1}`} draggable={false} className="aspect-square w-full object-cover" />
                        {img.publicId && (
                          <button type="button" onClick={() => setRemoveImage(img)} aria-label={`Delete additional image ${i + 1}`} className="absolute right-1 top-1 bg-white p-1.5 text-red-700 shadow hover:bg-red-50">
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-muted">No additional images (detail shots, process, framing).</p>
                )}
                <ImageDropzone multiple label="Drop images here, or browse" disabled={addImages.isPending} onFiles={(f) => addImages.mutate(f)} onReject={toast.error} />
                {extraProgress !== null && <ProgressBar value={extraProgress} label="Uploading images" />}
              </div>
            </Panel>
          )}
        </div>

        <div className="space-y-6">
          <Panel title="Main image">
            <div className="space-y-4">
              {mainSrc && <img src={mainSrc} alt="Main artwork preview" draggable={false} className="max-h-72 w-full bg-ivory object-contain" />}
              <ImageDropzone
                label={mainSrc ? 'Drop a new image to replace, or browse' : 'Drop an image here, or browse'}
                error={fileError}
                disabled={busy}
                onReject={(m) => setFileError(m)}
                onFiles={([f]) => {
                  setFile(f);
                  setFileError('');
                }}
              />
              {file && <p className="truncate text-xs text-muted">{file.name} ({(file.size / 1024 / 1024).toFixed(1)} MB)</p>}
              {progress !== null && <ProgressBar value={progress} label="Uploading" />}
              <p className="flex gap-2 text-xs text-muted">
                <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                Originals are stored privately. Only watermarked previews are public.
              </p>
            </div>
          </Panel>

          <Panel title="Publishing">
            <div className="space-y-5">
              <FormField label="Status">
                <Select {...register('status')}>
                  <option value="draft">Draft</option>
                  <option value="published">Published</option>
                  <option value="archived">Archived</option>
                </Select>
              </FormField>
              <FormField label="Visibility" hint="Unlisted pieces are reachable by link but hidden from the gallery.">
                <Select {...register('visibility')}>
                  <option value="public">Public</option>
                  <option value="unlisted">Unlisted</option>
                </Select>
              </FormField>
              <FormField label="Linked product" hint="Shown as a purchase option on the artwork page.">
                <Select {...register('linkedProduct')}>
                  <option value="">None</option>
                  {products.data?.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}
                </Select>
              </FormField>
              <Checkbox label="Feature this artwork" {...register('featured')} />
            </div>
          </Panel>

          <div className="flex flex-wrap gap-3">
            <Button variant="outline" loading={busy} onClick={() => void submitAs('draft')()}>Save draft</Button>
            <Button loading={busy} onClick={() => void submitAs('published')()}>Publish</Button>
            {isEdit && <Button type="submit" variant="secondary" loading={busy}>Save changes</Button>}
          </div>
        </div>
      </form>

      <ConfirmDialog
        open={!!removeImage}
        onClose={() => setRemoveImage(null)}
        onConfirm={() => { if (removeImage) deleteImage.mutate(removeImage); }}
        loading={deleteImage.isPending}
        tone="danger"
        title="Delete this image?"
        message="The image will be removed from the artwork permanently."
        confirmLabel="Delete image"
      />
    </>
  );
}
