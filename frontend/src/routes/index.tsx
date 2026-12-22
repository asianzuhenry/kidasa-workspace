import { lazy } from 'react';
import { createBrowserRouter } from 'react-router-dom';
import { SiteLayout } from '@/components/layout/SiteLayout';
import { AdminLayout } from '@/components/layout/AdminLayout';
import { RequireAuth, RequireRole } from './guards';

const Home = lazy(() => import('@/pages/public/Home'));
const Gallery = lazy(() => import('@/pages/public/Gallery'));
const ArtworkDetail = lazy(() => import('@/pages/public/ArtworkDetail'));
const Shop = lazy(() => import('@/pages/public/Shop'));
const ProductDetail = lazy(() => import('@/pages/public/ProductDetail'));
const Cart = lazy(() => import('@/pages/public/Cart'));
const Checkout = lazy(() => import('@/pages/public/Checkout'));
const OrderConfirmation = lazy(() => import('@/pages/public/OrderConfirmation'));
const ArtTherapy = lazy(() => import('@/pages/public/ArtTherapy'));
const About = lazy(() => import('@/pages/public/About'));
const Contact = lazy(() => import('@/pages/public/Contact'));
const Login = lazy(() => import('@/pages/public/Login'));
const Register = lazy(() => import('@/pages/public/Register'));
const Account = lazy(() => import('@/pages/public/Account'));
const AccountOrders = lazy(() => import('@/pages/public/AccountOrders'));
const NotFound = lazy(() => import('@/pages/public/NotFound'));

const AdminOverview = lazy(() => import('@/pages/admin/Overview'));
const AdminArtworks = lazy(() => import('@/pages/admin/Artworks'));
const AdminArtworkForm = lazy(() => import('@/pages/admin/ArtworkForm'));
const AdminCategories = lazy(() => import('@/pages/admin/Categories'));
const AdminProducts = lazy(() => import('@/pages/admin/Products'));
const AdminProductForm = lazy(() => import('@/pages/admin/ProductForm'));
const AdminOrders = lazy(() => import('@/pages/admin/Orders'));
const AdminOrderDetail = lazy(() => import('@/pages/admin/OrderDetail'));
const AdminUsers = lazy(() => import('@/pages/admin/Users'));
const AdminContent = lazy(() => import('@/pages/admin/Content'));
const AdminActivity = lazy(() => import('@/pages/admin/Activity'));
const AdminAnalytics = lazy(() => import('@/pages/admin/Analytics'));

export const router = createBrowserRouter([
  {
    path: '/',
    element: <SiteLayout />,
    children: [
      { index: true, element: <Home /> },
      { path: 'gallery', element: <Gallery /> },
      { path: 'gallery/:slug', element: <ArtworkDetail /> },
      { path: 'shop', element: <Shop /> },
      { path: 'shop/:slug', element: <ProductDetail /> },
      { path: 'cart', element: <Cart /> },
      { path: 'checkout', element: <Checkout /> },
      {
        path: 'orders/:orderNumber/confirmation',
        element: (
          <RequireAuth>
            <OrderConfirmation />
          </RequireAuth>
        ),
      },
      { path: 'art-therapy', element: <ArtTherapy /> },
      { path: 'about', element: <About /> },
      { path: 'contact', element: <Contact /> },
      { path: 'login', element: <Login /> },
      { path: 'register', element: <Register /> },
      {
        path: 'account',
        element: (
          <RequireAuth>
            <Account />
          </RequireAuth>
        ),
      },
      {
        path: 'account/orders',
        element: (
          <RequireAuth>
            <AccountOrders />
          </RequireAuth>
        ),
      },
      { path: '*', element: <NotFound /> },
    ],
  },
  {
    path: '/admin',
    element: (
      <RequireRole roles={['super_admin', 'editor']}>
        <AdminLayout />
      </RequireRole>
    ),
    children: [
      { index: true, element: <AdminOverview /> },
      { path: 'artworks', element: <AdminArtworks /> },
      { path: 'artworks/new', element: <AdminArtworkForm /> },
      { path: 'artworks/:id/edit', element: <AdminArtworkForm /> },
      { path: 'categories', element: <AdminCategories /> },
      { path: 'products', element: <AdminProducts /> },
      { path: 'products/new', element: <AdminProductForm /> },
      { path: 'products/:id/edit', element: <AdminProductForm /> },
      { path: 'orders', element: <AdminOrders /> },
      { path: 'orders/:id', element: <AdminOrderDetail /> },
      {
        path: 'users',
        element: (
          <RequireRole roles={['super_admin']}>
            <AdminUsers />
          </RequireRole>
        ),
      },
      { path: 'content', element: <AdminContent /> },
      { path: 'activity', element: <AdminActivity /> },
      { path: 'analytics', element: <AdminAnalytics /> },
    ],
  },
]);
