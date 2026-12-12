import { Router } from 'express';
import authRoutes from './modules/auth.routes';
import cartRoutes from './modules/cart.routes';
import * as artworks from './modules/artworks.routes';
import * as categories from './modules/categories.routes';
import * as products from './modules/products.routes';
import * as orders from './modules/orders.routes';
import * as users from './modules/users.routes';
import * as settings from './modules/settings.routes';
import * as analytics from './modules/analytics.routes';
import { authenticate, requireStaff } from './middleware/auth';
import { authLimiter } from './middleware/rateLimit';

const api = Router();

api.get('/health', (_req, res) => res.json({ data: { status: 'ok' } }));

// Public / user-facing
api.use('/auth', authRoutes);
api.use(artworks.publicRouter);
api.use(categories.publicRouter);
api.use(products.publicRouter);
api.use(settings.publicRouter);
api.use('/cart', cartRoutes);
api.use('/orders', orders.customerRouter);

// Staff area: every /admin route requires a valid session AND an editor/super_admin role.
// Routes needing super_admin add requireSuperAdmin themselves.
const admin = Router();
admin.use(authenticate, requireStaff);
admin.use(artworks.adminRouter);
admin.use(categories.adminRouter);
admin.use(products.adminRouter);
admin.use(orders.adminRouter);
admin.use(users.adminRouter);
admin.use(settings.adminRouter);
admin.use(analytics.adminRouter);
api.use('/admin', admin);

export default api;
