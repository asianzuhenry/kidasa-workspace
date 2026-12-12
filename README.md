# KIDASA WORKSPACE

**Your Story, Painted.** An artist portfolio, online art gallery and shop, with an editor dashboard and super-admin controls.

| | |
|---|---|
| `backend/` | Node.js, Express, TypeScript, MongoDB (Mongoose), JWT auth, RBAC |
| `frontend/` | React, TypeScript, Vite, Tailwind CSS, React Router, TanStack Query, React Hook Form, Zod |
| `docs/ARCHITECTURE.md` | Folder structure, data models, role matrix, full REST contract, design system |

## What is included

- **Public site:** homepage, gallery (search, category/tag filters, sorting, masonry grid, pagination), artwork detail pages with upvotes, related work and WhatsApp enquiries, shop (filters, product pages), cart, checkout, order confirmation, About, Contact.
- **Accounts:** registration, login, refresh-token rotation, profile, password change, order history, upvoted artwork.
- **Dashboard (`/admin`):** overview, artwork upload/edit/publish/archive/feature, categories and tags, products and inventory, orders (status and payment verification), users and editors (super admin), website content, activity log, analytics.
- **Three roles**, enforced on the server: `super_admin`, `editor`, `user`.
- **Image protection:** private originals, watermarked metadata-stripped previews, no download controls.
- **Payments:** modular provider interface. v1 uses manual payment confirmation. MTN MoMo, Airtel Money and card are stubbed and ready to implement.

## Requirements

- Node.js 18 or newer
- MongoDB 6+ (local, Docker or MongoDB Atlas)
- Optional: a Cloudflare R2 (or Cloudinary) account for production image storage

## Quick start (local)

```bash
# 1. Backend
cd backend
cp .env.example .env          # then edit the values (see below)
npm install
npm run seed                  # creates the super admin, categories and sample content
npm run dev                   # http://localhost:5000

# 2. Frontend (new terminal)
cd frontend
cp .env.example .env
npm install
npm run dev                   # http://localhost:5173 (proxies /api to :5000)
```

Generate strong secrets for the two JWT variables, for example `openssl rand -hex 64`.

Sign in at `/login` with the `SUPER_ADMIN_EMAIL` and `SUPER_ADMIN_PASSWORD` from `backend/.env`, then open `/admin`.

In development only, the seed also creates `editor@kidasa.test` and `customer@kidasa.test` (password `Password123`). They are never created when `NODE_ENV=production`.

### Seed options

```bash
npm run seed                      # super admin + categories + sample artwork/products
npm run seed -- --no-sample       # only super admin, categories, settings (use for production)
npm run seed -- --reset           # remove existing sample content, then reseed
npm run create-super-admin        # only ensure the super admin exists
```

Sample artwork is procedurally generated, titled "Sample — ..." and tagged `sample`, so it cannot be mistaken for real client work. Delete it from the dashboard before launch.

## Environment variables

### `backend/.env`

| Variable | Purpose |
|---|---|
| `NODE_ENV` | `development` or `production` |
| `PORT` | API port (default 5000) |
| `CLIENT_URL` | Public URL of the frontend (used in WhatsApp links) |
| `CORS_ORIGINS` | Comma-separated allowed origins |
| `MONGODB_URI` | MongoDB connection string |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` | Two different random strings, 32+ characters |
| `ACCESS_TOKEN_TTL`, `REFRESH_TOKEN_TTL_DAYS` | Defaults: `15m` and `7` |
| `BCRYPT_COST` | Password hashing cost (default 12) |
| `SUPER_ADMIN_NAME/EMAIL/PASSWORD` | Used only by the seed and `create-super-admin` scripts (password 10+ characters) |
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET` (public), `R2_PRIVATE_BUCKET`, `R2_PUBLIC_URL` | Cloudflare R2 storage (preferred). Needs two buckets: a public one for watermarked previews and a private one for originals |
| `CLOUDINARY_CLOUD_NAME/API_KEY/API_SECRET` | Alternative to R2. Leave all storage vars empty to use the local driver (development only) |
| `WATERMARK_TEXT` | Default watermark (editable later by the super admin) |
| `PUBLIC_API_URL` | Public URL of the API (used to build local-driver image URLs) |
| `WHATSAPP_NUMBER` | Fallback WhatsApp number (digits with country code). The dashboard setting takes priority |

### `frontend/.env`

| Variable | Purpose |
|---|---|
| `VITE_API_URL` | Leave empty in development (Vite proxies `/api`). In production set the full API base, for example `https://api.example.com/api` |
| `VITE_SITE_URL` | Public site URL, used for SEO |

## Roles and security

- The **super administrator can only be created by the seed/CLI scripts.** There is no public endpoint for it, and `POST /auth/register` always creates a `user`.
- Roles and account status are read from the database on every request, never from the token or the client.
- Passwords are hashed with bcrypt. Access tokens last 15 minutes and live in memory. The refresh token is an `httpOnly` cookie, rotated on every use; reuse of an old token revokes the session.
- Helmet headers, CORS allow-list, request size limits, NoSQL-operator sanitising, Zod validation on every write endpoint, and rate limits (general, authentication, voting, contact form).
- Order totals and prices are always computed on the server from the database. Orders are created unpaid, and an order can only be marked **paid** by staff with a payment reference.
- Sensitive administrative actions are written to the activity log.

## Image protection (what it does and does not do)

Originals are stored privately (a separate private R2 bucket, Cloudinary `type: private`, or `backend/uploads/private/`) and are never returned by any API or served over HTTP. Visitors only receive a watermarked, reduced-size (max 1600px) WebP preview with all EXIF/GPS metadata stripped. There are no download buttons, images are not draggable and right-click is disabled on them. The private storage layout leaves room for a future signed-URL delivery module for verified buyers (`getPrivateOriginalUrl` in `backend/src/services/images.ts`, intentionally not routed in v1).

**No browser-based system can fully prevent screenshots or image capture.** These measures deter casual copying; the watermark and reduced resolution limit the value of anything that is captured.

## Payments

Checkout creates an order with `payment.status = unpaid`. The artist agrees payment with the customer, verifies it outside the system, then marks it paid in the dashboard with a reference. To add a gateway, implement `PaymentProvider` (`backend/src/services/payments/index.ts`) and register it; the `mtn_momo`, `airtel_money` and `card` keys are already reserved.

## Deployment

A typical setup: MongoDB Atlas, the API on a Node host (Render, Railway, Fly.io or a VPS), the frontend on a static host (Vercel, Netlify, Cloudflare Pages), and Cloudflare R2 (or Cloudinary) for images.

**Backend**

1. Set `NODE_ENV=production`, `MONGODB_URI`, both JWT secrets, `CLIENT_URL`, `CORS_ORIGINS` (your frontend origin), `PUBLIC_API_URL` and the six `R2_*` values (or the three `CLOUDINARY_*` values). Do not use the local image driver in production: most hosts have ephemeral disks.
2. Build and start: `npm ci && npm run build && npm start`.
3. Create the owner once: set `SUPER_ADMIN_*` and run `npm run seed -- --no-sample` (or `npm run create-super-admin`). Then remove the password from the environment.
4. Put the API behind HTTPS. `trust proxy` is already enabled for one proxy hop.

**Frontend**

1. Set `VITE_API_URL=https://<your-api-host>/api` and `VITE_SITE_URL`.
2. `npm ci && npm run build`, and publish `frontend/dist`.
3. Add an SPA fallback so every path serves `index.html` (on Netlify, a `/*  /index.html  200` redirect; on Vercel, a rewrite to `/index.html`).

**Cookies across domains.** In production the refresh cookie is `Secure` and `SameSite=None` so it works when the site and API are on different domains. Browsers increasingly restrict third-party cookies, so the most reliable setup is to serve both from the same site, for example `example.com` and `api.example.com`, or to proxy `/api` through the frontend host.

## Scripts

| Where | Command | Does |
|---|---|---|
| backend | `npm run dev` | API with reload |
| backend | `npm run build` / `npm start` | Compile and run |
| backend | `npm run typecheck` | TypeScript check |
| backend | `npm run seed` / `create-super-admin` | See above |
| frontend | `npm run dev` | Vite dev server |
| frontend | `npm run build` | Typecheck and production build |
| frontend | `npm run typecheck` | TypeScript check |

## Branding

The official logo is installed unmodified at `frontend/public/brand/logo.png` and is used in the navbar, footer and admin sidebar. Because the supplied file has an opaque white background, it is blended into light backgrounds with CSS (`mix-blend-mode: multiply`) instead of being edited. The file is small (226 x 194 px), so for sharper results on large or high-density screens, replace it with a larger PNG or a transparent SVG of the same logo and update the path in `frontend/src/components/brand/Logo.tsx`. The favicon (`frontend/public/favicon.svg`) is still a placeholder. Brand colours and fonts live in `frontend/tailwind.config.ts`.

## Status and known gaps

- Both apps pass strict TypeScript checks and the frontend builds for production.
- The API was smoke-tested for boot, security headers, validation, authentication gates, NoSQL-operator rejection, payload limits, CORS and rate limiting. **Database-backed flows (registration, upvoting, uploads, cart, orders, dashboard CRUD) have not yet been exercised against a live MongoDB.** Run through them once locally after `npm run seed` before going live.
- Every public and admin page was rendered in a headless browser against mocked API responses with no runtime errors.
- Contact-form messages are stored in the database (`GET /api/admin/messages`). There is no dashboard inbox page or email notification yet.
- There is no automated test suite yet.
- Not in v1 (the architecture leaves room): digital downloads and licensing, online payment gateways, discount codes, reviews, wishlists, multiple artists.
