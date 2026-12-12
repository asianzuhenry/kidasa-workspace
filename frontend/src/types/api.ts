export type Role = 'super_admin' | 'editor' | 'user';

export interface User {
  _id: string;
  name: string;
  email: string;
  role: Role;
  status: 'active' | 'suspended';
  phone?: string;
  avatarUrl?: string;
  lastLoginAt?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ApiEnvelope<T, M = PaginationMeta> {
  data: T;
  meta?: M;
}

export interface ApiErrorBody {
  error: { message: string; code?: string; details?: unknown };
}

export interface Paginated<T> {
  data: T[];
  meta: PaginationMeta;
}

export interface ArtworkImage {
  publicId?: string;
  previewUrl: string;
  thumbUrl: string;
  width: number;
  height: number;
  blurDataUrl?: string;
}

export interface ArtworkCategory {
  _id: string;
  name: string;
  slug: string;
  description?: string;
  order?: number;
  count?: number;
}

export type ArtworkStatus = 'draft' | 'published' | 'archived';
export type ArtworkVisibility = 'public' | 'unlisted';

export interface Artwork {
  _id: string;
  title: string;
  slug: string;
  description?: string;
  category?: ArtworkCategory | string | null;
  tags: string[];
  image: ArtworkImage;
  additionalImages?: ArtworkImage[];
  createdOn?: string;
  publishedAt?: string;
  status: ArtworkStatus;
  featured: boolean;
  visibility: ArtworkVisibility;
  upvoteCount: number;
  hasUpvoted?: boolean;
  linkedProduct?: Product | string | null;
  whatsappUrl?: string;
  related?: Artwork[];
  createdAt?: string;
  updatedAt?: string;
}

export interface ArtworkTag {
  tag: string;
  count: number;
}

export interface UpvoteResult {
  upvoteCount: number;
  hasUpvoted: boolean;
}

export interface ProductCategory {
  _id: string;
  name: string;
  slug: string;
  description?: string;
  order?: number;
}

export type ProductType = 'original' | 'print' | 'commission' | 'digital';
export type ProductAvailability = 'available' | 'sold_out' | 'made_to_order' | 'hidden';
export type ProductStatus = 'draft' | 'published';

export interface ProductImage {
  publicId?: string;
  url?: string;
  previewUrl: string;
  thumbUrl: string;
  width?: number;
  height?: number;
}

export interface Product {
  _id: string;
  name: string;
  slug: string;
  description?: string;
  type: ProductType;
  category?: ProductCategory | string | null;
  images: ProductImage[];
  price: number;
  currency: string;
  inventory: { tracked: boolean; quantity: number };
  availability: ProductAvailability;
  linkedArtwork?: Artwork | string | null;
  featured: boolean;
  status: ProductStatus;
  whatsappUrl?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export interface Cart {
  items: CartItem[];
  subtotal: number;
  currency?: string;
}

export interface GuestCartItem {
  productId: string;
  quantity: number;
  product: {
    name: string;
    slug: string;
    price: number;
    image: string;
    availability: ProductAvailability;
  };
}

export type OrderStatus = 'pending' | 'confirmed' | 'processing' | 'ready' | 'completed' | 'cancelled';
export type PaymentStatus = 'unpaid' | 'pending' | 'paid' | 'refunded';

export interface CustomerDetails {
  name: string;
  email: string;
  phone: string;
  address?: string;
  notes?: string;
}

export interface OrderItem {
  product: string | Product;
  name: string;
  image?: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface OrderPayment {
  status: PaymentStatus;
  method?: string;
  reference?: string;
  confirmedBy?: string | User;
  confirmedAt?: string;
}

export interface OrderStatusHistoryEntry {
  status: OrderStatus;
  note?: string;
  by?: string | User;
  at: string;
}

export interface Order {
  _id: string;
  orderNumber: string;
  customer: string | User;
  customerDetails: CustomerDetails;
  items: OrderItem[];
  subtotal: number;
  total: number;
  currency: string;
  status: OrderStatus;
  payment: OrderPayment;
  statusHistory: OrderStatusHistoryEntry[];
  createdAt: string;
  updatedAt?: string;
}

export interface SocialLinks {
  instagram?: string;
  facebook?: string;
  x?: string;
  tiktok?: string;
  youtube?: string;
}

export interface WebsiteSettings {
  brand: { name?: string; tagline?: string; logoUrl?: string; watermarkText?: string };
  home: { heroHeadline?: string; heroIntro?: string; heroImage?: string; ctaText?: string };
  about: {
    bio?: string;
    journey?: string;
    philosophy?: string;
    disciplines?: string[];
    achievements?: string[];
    portraitUrl?: string;
  };
  contact: { email?: string; phone?: string; whatsappNumber?: string; address?: string };
  social: SocialLinks;
  featuredArtworkIds: string[];
  featuredProductIds: string[];
}

export interface AnalyticsOverview {
  totalArtworks: number;
  publishedArtworks: number;
  draftArtworks: number;
  totalUpvotes: number;
  registeredUsers: number;
  totalProducts: number;
  pendingOrders: number;
  completedOrders: number;
  totalOrders: number;
  revenue: number;
  currency?: string;
}

export interface ActivityLog {
  _id: string;
  actor: User | string | null;
  action: string;
  entityType: string;
  entityId?: string;
  summary: string;
  meta?: Record<string, unknown>;
  ip?: string;
  createdAt: string;
}

export interface ContactMessage {
  _id: string;
  name: string;
  email: string;
  message: string;
  createdAt: string;
}

export interface AuthResponse {
  user: User;
  accessToken: string;
}
