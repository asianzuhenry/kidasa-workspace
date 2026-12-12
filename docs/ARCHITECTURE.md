# KIDASA WORKSPACE — Architecture and API Contract

Tagline: **Your Story, Painted.**

Two independent apps in one repository:

```
kidasa-workspace/
├── backend/            Node + Express + TypeScript + Mongoose
├── frontend/           React + TypeScript + Vite + Tailwind
├── docs/ARCHITECTURE.md
└── README.md
```

## 1. Backend structure

```
backend/src/
├── config/        env.ts (zod-validated), db.ts, cloudinary.ts, logger.ts
├── models/        User, Artwork, ArtworkCategory, Product, ProductCategory,
│                  Upvote, Cart, Order, ActivityLog, WebsiteSettings
├── middleware/    auth.ts (authenticate, optionalAuth, requireRole),
│                  validate.ts, errorHandler.ts, rateLimit.ts, upload.ts, sanitize.ts
├── modules/       auth, users, artworks, categories, upvotes, products,
│                  cart, orders, settings, admin(analytics, activity), contact
├── services/      tokens.ts, images.ts, activity.ts, whatsapp.ts,
│                  payments/ (PaymentProvider interface + ManualPaymentProvider)
├── utils/         ApiError.ts, asyncHandler.ts, slug.ts, pagination.ts
├── scripts/       seed.ts (super admin + sample data), createSuperAdmin.ts
├── app.ts         express app (helmet, cors, limits, routes)
└── server.ts      bootstrap
```

## 2. Roles and RBAC

Roles: `super_admin`, `editor`, `user`. Role is read from the database on every
authenticated request, never from the client. Super admin is only created by
`npm run seed` / `npm run create-super-admin`; `POST /auth/register` always
creates `user`.

| Capability                              | super_admin | editor | user |
|-----------------------------------------|:-----------:|:------:|:----:|
| Browse public content                   | ✓ | ✓ | ✓ |
| Upvote, cart, orders, profile           | ✓ | ✓ | ✓ |
| Artwork / category / tag / featured CRUD| ✓ | ✓ |   |
| Product CRUD, inventory                 | ✓ | ✓ |   |
| Orders view + status + payment status   | ✓ | ✓ |   |
| Customer info relevant to orders        | ✓ | ✓ |   |
| Website content (permitted sections)    | ✓ | ✓ |   |
| Sensitive settings (security, payments) | ✓ |   |   |
| Users list/suspend/reactivate           | ✓ |   |   |
| Editor accounts create/edit/delete      | ✓ |   |   |
| Activity logs                           | ✓ |   |   |

Suspended users (`status: "suspended"`) are rejected at `authenticate`.

## 3. Authentication

- Access token: JWT, 15 min, returned in JSON, held in memory by the client.
- Refresh token: JWT, 7 days, `httpOnly`, `sameSite=lax`, `secure` in production,
  cookie path `/api/auth`. Refresh tokens are rotated; the hash of the current
  token id is stored on the user (`refreshTokenHash`) so reuse is detected.
- Passwords: bcrypt (cost 12). Min 8 chars with letter + number.
- Auth endpoints use a stricter rate limiter.

## 4. Data models (Mongoose)

All have `timestamps: true`.

- **User**: name, email (unique, lowercase), passwordHash (select:false), role,
  status (`active|suspended`), phone, avatarUrl, createdBy, refreshTokenHash (select:false), lastLoginAt.
- **ArtworkCategory**: name, slug (unique), description, order.
- **Artwork**: title, slug (unique), description, category→ArtworkCategory, tags[],
  image { publicId, previewUrl, thumbUrl, width, height, blurDataUrl? },
  originalPublicId (private, `select:false`), additionalImages[] (same shape),
  createdOn (date), publishedAt, status (`draft|published|archived`), featured,
  visibility (`public|unlisted`), upvoteCount (denormalised, int), linkedProduct→Product,
  createdBy. Indexes: slug, status+publishedAt, status+upvoteCount, featured, text(title,description,tags).
- **Upvote**: user→User, artwork→Artwork. **Unique compound index `{user, artwork}`.**
- **ProductCategory**: name, slug, description, order.
- **Product**: name, slug, description, type (`original|print|commission|digital`),
  category→ProductCategory, images[], price (integer UGX), currency (default `UGX`),
  inventory { tracked, quantity }, availability (`available|sold_out|made_to_order|hidden`),
  linkedArtwork→Artwork, featured, status (`draft|published`), digital { reserved for future delivery }.
- **Cart**: user (unique)→User, items[{ product, quantity }].
- **Order**: orderNumber (unique, `KW-YYYY-NNNNNN`), customer→User, customerDetails
  {name,email,phone,address,notes}, items[{ product, name, image, unitPrice, quantity, lineTotal }],
  subtotal, total, currency, status, payment { status, method, reference, confirmedBy, confirmedAt },
  statusHistory[]. Prices and totals are always recomputed server-side from Product.
  Order status: `pending|confirmed|processing|ready|completed|cancelled`.
  Payment status: `unpaid|pending|paid|refunded`. Payment is never set to `paid` at
  creation, and only staff with verified confirmation can set it.
- **ActivityLog**: actor→User, action, entityType, entityId, summary, meta, ip.
- **WebsiteSettings** (singleton key `main`): brand, home { heroHeadline, heroIntro, heroImage, ctaText },
  about { bio, journey, philosophy, disciplines[], achievements[], portraitUrl },
  contact { email, phone, whatsappNumber, address }, social { instagram, facebook, x, tiktok, youtube },
  featuredArtworkIds[], featuredProductIds[], security (super-admin-only).

## 5. Image protection architecture

- The upload is validated by decoding it with sharp (not by trusting the MIME type). The original is stored privately (Cloudinary `type: "private"`, or `uploads/private/` locally) and its id is stored with `select:false`; it is never serialised or served.
- Public previews and thumbs are generated by the server with sharp as SEPARATE public assets: max 1600px / 520px, re-encoded to WebP with all EXIF/GPS/ICC metadata stripped and a tiled watermark (configurable text, default `KIDASA WORKSPACE`). The public asset therefore never contains the original-resolution pixels.
- Only preview/thumb URLs appear in API responses. No download button in UI; right-click
  and drag disabled on artwork images; images rendered as `<img draggable=false>` with CSS `user-select:none; -webkit-user-drag:none`.
- `services/images.ts` exposes `getPrivateOriginalSignedUrl(publicId)` reserved for a future verified-purchaser delivery module (not wired to any route in v1).
- When Cloudinary credentials are absent (local dev), a `local` driver stores files under `backend/uploads/` and generates a watermarked preview with `sharp`. Docs state clearly that no browser-based system fully prevents screenshots.

## 6. Payments

`services/payments/PaymentProvider.ts` defines `createCharge`, `verifyPayment`, `handleWebhook`.
v1 ships `ManualPaymentProvider`: orders are created `unpaid`/`pending` and staff mark them paid after
verifying MTN MoMo / Airtel / bank / cash externally. Stubs `MtnMomoProvider`, `AirtelMoneyProvider`, `CardProvider`
throw `NotImplemented` and are registered by method key.

## 7. REST API (all under `/api`, JSON)

Envelope: success `{ "data": ..., "meta"?: {...} }`, error `{ "error": { "message", "code", "details"? } }`.
Pagination: `?page=1&limit=12` → `meta: { page, limit, total, totalPages }`.

### Auth
| Method | Path | Access | Notes |
|---|---|---|---|
| POST | /auth/register | public | name,email,password → creates `user`; returns `{ user, accessToken }` + refresh cookie |
| POST | /auth/login | public | email,password |
| POST | /auth/refresh | cookie | rotates refresh, returns `{ user, accessToken }` |
| POST | /auth/logout | cookie | clears cookie |
| GET | /auth/me | auth | current user |
| PATCH | /auth/me | auth | name, phone, avatarUrl |
| POST | /auth/change-password | auth | currentPassword, newPassword |

### Artwork (public)
| GET | /artworks | public | `q, category(slug), tag, sort=recent|popular|oldest|title, featured=true, page, limit`; only `published` + `public` visibility. Includes `hasUpvoted` if authed |
| GET | /artworks/featured | public | limit |
| GET | /artworks/popular | public | limit |
| GET | /artworks/:slug | public | detail + `related[]` + `hasUpvoted`; includes `whatsappUrl` |
| GET | /artwork-categories | public | |
| GET | /artwork-tags | public | distinct tags with counts |
| POST | /artworks/:id/upvote | user+ | idempotent-safe; 409 if already voted; returns `{ upvoteCount, hasUpvoted }` |
| DELETE | /artworks/:id/upvote | user+ | returns `{ upvoteCount, hasUpvoted }` |
| GET | /me/upvotes | auth | upvoted artworks |

### Artwork (staff: editor, super_admin) — prefix `/admin`
| GET | /admin/artworks | list all statuses, `status, q, page, limit` |
| GET | /admin/artworks/:id | |
| POST | /admin/artworks | multipart: `image` (file) + fields (title, description, category, tags (comma or JSON), createdOn, status, featured, visibility, linkedProduct) |
| PATCH | /admin/artworks/:id | multipart optional `image`; fields as above |
| POST | /admin/artworks/:id/images | multipart `images[]` additional |
| DELETE | /admin/artworks/:id/images/:publicId | |
| POST | /admin/artworks/:id/publish | |
| POST | /admin/artworks/:id/unpublish | → draft |
| POST | /admin/artworks/:id/archive | |
| POST | /admin/artworks/:id/feature | body `{ featured: boolean }` |
| DELETE | /admin/artworks/:id | permanently delete (also removes upvotes + cloud assets) |
| POST/PATCH/DELETE | /admin/artwork-categories[/:id] | |

### Shop (public)
| GET | /products | `q, category(slug), type, availability, minPrice, maxPrice, sort=recent|price_asc|price_desc|name, featured, page, limit`; published and not hidden |
| GET | /products/featured | |
| GET | /products/:slug | detail + `whatsappUrl` |
| GET | /product-categories | |

### Shop (staff)
| GET | /admin/products | all statuses |
| POST | /admin/products | multipart `images[]` + fields |
| PATCH | /admin/products/:id | |
| DELETE | /admin/products/:id | |
| DELETE | /admin/products/:id/images/:publicId | |
| PATCH | /admin/products/:id/inventory | `{ quantity, tracked, availability }` |
| POST/PATCH/DELETE | /admin/product-categories[/:id] | |

### Cart (user+) — server-persisted
| GET | /cart | items with populated product, `subtotal` |
| PUT | /cart/items | `{ productId, quantity }` set quantity (adds if absent; 0 removes) |
| DELETE | /cart/items/:productId | |
| DELETE | /cart | clear |
| POST | /cart/merge | `{ items:[{productId,quantity}] }` merge guest cart after login |

### Orders
| POST | /orders | user+ | body `{ customerDetails }`; builds from server cart; validates stock; decrements inventory; clears cart; returns order |
| GET | /orders/mine | user+ | |
| GET | /orders/mine/:orderNumber | owner | |
| GET | /admin/orders | staff | `status, paymentStatus, q (order number/name/email), from, to, page, limit` |
| GET | /admin/orders/:id | staff | |
| PATCH | /admin/orders/:id/status | staff | `{ status, note? }`; cancelling restores stock |
| PATCH | /admin/orders/:id/payment | staff | `{ status, method, reference }`; setting `paid` requires `reference` |

### Users (super_admin only unless noted)
| GET | /admin/users | `role, status, q, page, limit` |
| GET | /admin/customers | staff — customers with orders, limited fields |
| POST | /admin/editors | create editor `{ name,email,password }` |
| PATCH | /admin/users/:id | name, phone (never role→super_admin; cannot edit another super_admin) |
| POST | /admin/users/:id/suspend | cannot suspend self or a super_admin |
| POST | /admin/users/:id/reactivate | |
| DELETE | /admin/editors/:id | |

### Settings / content
| GET | /settings/public | public | brand, home, about, contact, social, featured ids |
| GET | /admin/settings | staff | |
| PATCH | /admin/settings/content | staff | home, about, contact, social, featured |
| PATCH | /admin/settings/system | super_admin | watermark text, security flags, payment methods |
| POST | /admin/settings/upload | staff | multipart `image` (hero / portrait) → `{ url }` |

### Contact
| POST | /contact | public, rate-limited | name,email,message → stored + logged (email transport optional) |
| GET | /admin/messages | staff | |

### Analytics / activity
| GET | /admin/analytics/overview | staff | totalArtworks, publishedArtworks, draftArtworks, totalUpvotes, registeredUsers, totalProducts, pendingOrders, completedOrders, totalOrders, revenue, currency |
| GET | /admin/analytics/popular-artworks | staff | top upvoted |
| GET | /admin/analytics/sales | staff | by day for last 30 days (paid orders) |
| GET | /admin/activity | super_admin: all; editor: own | `page, limit` |

## 8. Frontend structure

```
frontend/src/
├── lib/          api.ts (axios + refresh interceptor), queryClient.ts, format.ts, whatsapp.ts, seo.tsx
├── types/        api.ts (types matching this contract)
├── context/      AuthContext.tsx, CartContext.tsx(server cart for users, localStorage guest cart merged on login)
├── hooks/        useArtworks, useProducts, useCart, useOrders, useAdmin*, ...
├── components/
│   ├── ui/       Button, Input, Textarea, Select, Modal, ConfirmDialog, Toast, Skeleton, EmptyState, ErrorState, Badge, Pagination, Spinner
│   ├── layout/   SiteLayout, Navbar, Footer, AdminLayout, Sidebar
│   ├── brand/    Logo (official logo, reads /brand/logo.png), Tagline
│   ├── art/      ArtworkCard, ArtworkGrid, ProtectedImage, UpvoteButton, WhatsAppButton
│   └── shop/     ProductCard, CartDrawer, QuantityStepper
├── pages/        public/ (Home, Gallery, ArtworkDetail, Shop, ProductDetail, Cart, Checkout,
│                 OrderConfirmation, About, Contact, Login, Register, Account, Orders)
│                 admin/ (Overview, Artworks, ArtworkForm, Categories, Products, ProductForm,
│                 Orders, OrderDetail, Users, Editors, Content, Activity, Analytics)
├── routes/       index.tsx, guards (RequireAuth, RequireRole)
└── styles/       index.css (Tailwind layers + tokens)
```

Dev proxy: Vite proxies `/api` → `http://localhost:5000`.

## 9. Design system

Colors (derived from the brand logo direction; swap values in `tailwind.config.ts` once the official logo is supplied):

| Token | Hex | Use |
|---|---|---|
| lime | `#C6E02B` (hover `#B3CC1F`, tint `#F1F8C9`) | primary accent, CTAs |
| navy | `#0F1B3D` (900 `#0A1230`, 700 `#1B2B5E`) | secondary, headings, dark surfaces |
| warm | `#FFFDF8` | page background |
| ivory | `#F6F2E8` | alternate sections |
| charcoal | `#25262B` | body text |
| muted | `#7A7D85` (border `#E4E0D4`) | secondary text, borders |

Typography: display serif **Fraunces** (headings, editorial), body **Inter**, small caps eyebrow labels with wide tracking.
Layout: 12-col grid, generous whitespace, asymmetrical hero, masonry gallery (CSS columns), 2px radius (sharp, gallery-like),
hairline borders, no gradients except a subtle image scrim. Motion: 200–300ms fades/translates, respects `prefers-reduced-motion`.
Accessibility: focus rings in navy/lime, 4.5:1 contrast, semantic landmarks, alt text from artwork title, skip link.
