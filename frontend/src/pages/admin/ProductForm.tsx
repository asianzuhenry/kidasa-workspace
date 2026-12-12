import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Trash2, X } from 'lucide-react';
import { Seo } from '@/lib/seo';
import { api, getErrorMessage, unwrap } from '@/lib/api';
import { Button, Checkbox, ConfirmDialog, ErrorState, FormField, Input, Select, Skeleton, Textarea, useToast } from '@/components/ui';
import { ImageDropzone, ProgressBar } from '@/components/admin/ImageDropzone';
import { PageHeader, Panel, refId } from '@/components/admin/common';
import type { Artwork, Product, ProductCategory, ProductImage } from '@/types/api';

const schema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(140, 'Max 140 characters'),
  description: z.string().max(4000, 'Max 4000 characters'),
  type: z.enum(['original', 'print', 'commission', 'digital']),
  category: z.string(),
  price: z.string().regex(/^\d{1,9}$/, 'Enter a whole number in UGX, no decimals'),
  tracked: z.boolean(),
  quantity: z.string().regex(/^\d{1,6}$/, 'Enter a whole number, 0 or more'),
  availability: z.enum(['available', 'sold_out', 'made_to_order', 'hidden']),
  status: z.enum(['draft', 'published']),
  featured: z.boolean(),
  linkedArtwork: z.string(),
});
type Values = z.infer<typeof schema>;

const defaults: Values = {
  name: '', description: '', type: 'original', category: '', price: '', tracked: true, quantity: '1',
  availability: 'available', status: 'draft', featured: false, linkedArtwork: '',
};

function Thumb({ file, onRemove }: { file: File; onRemove: () => void }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    const u = URL.createObjectURL(file);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);
  return (
    <li className="relative border border-muted-border">
      {url && <img src={url} alt={`Preview of ${file.name}`} className="aspect-square w-full object-cover" />}
      <button type="button" onClick={onRemove} aria-label={`Remove ${file.name}`} className="absolute right-1 top-1 bg-white p-1.5 text-navy shadow hover:bg-ivory">
        <X className="h-4 w-4" />
      </button>
    </li>
  );
}

export default function AdminProductForm() {
  const { id } = useParams();
  const isEdit = !!id;
  const navigate = useNavigate();
  const toast = useToast();
  const qc = useQueryClient();
  const [files, setFiles] = useState<File[]>([]);
  const [progress, setProgress] = useState<number | null>(null);
  const [removeImg, setRemoveImg] = useState<ProductImage | null>(null);

  const { register, handleSubmit, reset, watch, formState: { errors } } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: defaults });
  const tracked = watch('tracked');

  const product = useQuery({ queryKey: ['admin', 'product', id], queryFn: () => unwrap<Product>(api.get(`/admin/products/${id}`)), enabled: isEdit });
  const categories = useQuery({ queryKey: ['product-categories'], queryFn: () => unwrap<ProductCategory[]>(api.get('/product-categories')) });
  const artworks = useQuery({
    queryKey: ['admin', 'artworks', 'published-for-select'],
    queryFn: () => unwrap<Artwork[]>(api.get('/admin/artworks', { params: { status: 'published', limit: 100 } })),
  });

  useEffect(() => {
    const p = product.data;
    if (!p) return;
    reset({
      name: p.name,
      description: p.description ?? '',
      type: p.type,
      category: refId(p.category as never),
      price: String(p.price),
      tracked: p.inventory?.tracked ?? true,
      quantity: String(p.inventory?.quantity ?? 0),
      availability: p.availability,
      status: p.status,
      featured: p.featured,
      linkedArtwork: refId(p.linkedArtwork as never),
    });
  }, [product.data, reset]);

  const save = useMutation({
    mutationFn: async (v: Values) => {
      const fd = new FormData();
      fd.append('name', v.name.trim());
      fd.append('description', v.description);
      fd.append('type', v.type);
      fd.append('price', v.price);
      fd.append('inventoryTracked', String(v.tracked));
      fd.append('inventoryQuantity', v.quantity);
      fd.append('availability', v.availability);
      fd.append('status', v.status);
      fd.append('featured', String(v.featured));
      if (v.category || isEdit) fd.append('category', v.category);
      if (v.linkedArtwork || isEdit) fd.append('linkedArtwork', v.linkedArtwork);
      files.forEach((f) => fd.append('images', f));
      setProgress(files.length ? 0 : null);
      const cfg = { onUploadProgress: (e: { loaded: number; total?: number }) => e.total && setProgress((e.loaded / e.total) * 100) };
      return isEdit ? unwrap<Product>(api.patch(`/admin/products/${id}`, fd, cfg)) : unwrap<Product>(api.post('/admin/products', fd, cfg));
    },
    onSuccess: (p) => {
      toast.success(isEdit ? 'Product updated' : 'Product created');
      void qc.invalidateQueries({ queryKey: ['admin', 'products'] });
      void qc.invalidateQueries({ queryKey: ['admin', 'product', p._id] });
      void qc.invalidateQueries({ queryKey: ['admin', 'overview'] });
      setFiles([]);
      setProgress(null);
      if (!isEdit) navigate('/admin/products');
    },
    onError: (e) => {
      setProgress(null);
      toast.error(getErrorMessage(e));
    },
  });

  const deleteImage = useMutation({
    mutationFn: (img: ProductImage) => api.delete(`/admin/products/${id}/images/${encodeURIComponent(img.publicId ?? '')}`),
    onSuccess: () => {
      toast.success('Image removed');
      setRemoveImg(null);
      void qc.invalidateQueries({ queryKey: ['admin', 'product', id] });
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  const title = isEdit ? 'Edit product' : 'New product';
  if (isEdit && product.isLoading) return (<><PageHeader title={title} /><Skeleton className="h-96" /></>);
  if (isEdit && product.isError) return <ErrorState message={getErrorMessage(product.error)} onRetry={() => void product.refetch()} />;

  const existing = product.data?.images ?? [];

  return (
    <>
      <Seo title={`${title} | Admin`} noindex />
      <PageHeader title={title} description={isEdit ? product.data?.name : undefined} actions={<Button to="/admin/products" variant="ghost">Back to products</Button>} />
      <form onSubmit={handleSubmit((v) => save.mutate(v))} noValidate className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Panel title="Details">
            <div className="space-y-5">
              <FormField label="Name" required error={errors.name?.message}><Input {...register('name')} maxLength={140} /></FormField>
              <FormField label="Description" error={errors.description?.message}><Textarea rows={5} {...register('description')} /></FormField>
              <div className="grid gap-5 sm:grid-cols-2">
                <FormField label="Type">
                  <Select {...register('type')}>
                    <option value="original">Original</option>
                    <option value="print">Print</option>
                    <option value="commission">Commission</option>
                    <option value="digital">Digital</option>
                  </Select>
                </FormField>
                <FormField label="Category">
                  <Select {...register('category')}>
                    <option value="">Uncategorised</option>
                    {categories.data?.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
                  </Select>
                </FormField>
                <FormField label="Price (UGX)" required error={errors.price?.message} hint="Whole shillings, no decimals">
                  <Input inputMode="numeric" {...register('price')} />
                </FormField>
                <FormField label="Linked artwork" hint="Published artworks only">
                  <Select {...register('linkedArtwork')}>
                    <option value="">None</option>
                    {artworks.data?.map((a) => <option key={a._id} value={a._id}>{a.title}</option>)}
                  </Select>
                </FormField>
              </div>
            </div>
          </Panel>

          <Panel title="Images">
            <div className="space-y-4">
              {existing.length > 0 && (
                <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {existing.map((img, i) => (
                    <li key={img.publicId ?? i} className="relative border border-muted-border">
                      <img src={img.thumbUrl} alt={`Product image ${i + 1}`} draggable={false} className="aspect-square w-full object-cover" />
                      {img.publicId && (
                        <button type="button" onClick={() => setRemoveImg(img)} aria-label={`Delete product image ${i + 1}`} className="absolute right-1 top-1 bg-white p-1.5 text-red-700 shadow hover:bg-red-50">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              {files.length > 0 && (
                <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {files.map((f, i) => <Thumb key={`${f.name}-${i}`} file={f} onRemove={() => setFiles((fs) => fs.filter((_, j) => j !== i))} />)}
                </ul>
              )}
              <ImageDropzone multiple label="Drop images here, or browse" disabled={save.isPending} onFiles={(f) => setFiles((cur) => [...cur, ...f].slice(0, 10))} onReject={toast.error} hint="JPEG, PNG or WebP, up to 15MB each, 10 images maximum" />
              {progress !== null && <ProgressBar value={progress} label="Uploading images" />}
            </div>
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel title="Inventory">
            <div className="space-y-5">
              <Checkbox label="Track inventory" {...register('tracked')} />
              <FormField label="Quantity" error={errors.quantity?.message}><Input inputMode="numeric" disabled={!tracked} {...register('quantity')} /></FormField>
              <FormField label="Availability">
                <Select {...register('availability')}>
                  <option value="available">Available</option>
                  <option value="sold_out">Sold out</option>
                  <option value="made_to_order">Made to order</option>
                  <option value="hidden">Hidden</option>
                </Select>
              </FormField>
            </div>
          </Panel>
          <Panel title="Publishing">
            <div className="space-y-5">
              <FormField label="Status">
                <Select {...register('status')}>
                  <option value="draft">Draft</option>
                  <option value="published">Published</option>
                </Select>
              </FormField>
              <Checkbox label="Feature this product" {...register('featured')} />
            </div>
          </Panel>
          <Button type="submit" fullWidth loading={save.isPending}>{isEdit ? 'Save changes' : 'Create product'}</Button>
        </div>
      </form>

      <ConfirmDialog
        open={!!removeImg}
        onClose={() => setRemoveImg(null)}
        onConfirm={() => { if (removeImg) deleteImage.mutate(removeImg); }}
        loading={deleteImage.isPending}
        tone="danger"
        title="Delete this image?"
        message="The image will be removed from the product permanently."
        confirmLabel="Delete image"
      />
    </>
  );
}
