import axios, { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';
import type { ApiErrorBody, AuthResponse, PaginationMeta } from '@/types/api';

let accessToken: string | null = null;

export const setAccessToken = (token: string | null): void => {
  accessToken = token;
};
export const getAccessToken = (): string | null => accessToken;

export const LOGOUT_EVENT = 'kidasa:logout';

const baseURL = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') || '/api';

export const api = axios.create({ baseURL, withCredentials: true });

api.interceptors.request.use((config) => {
  if (accessToken) config.headers.set('Authorization', `Bearer ${accessToken}`);
  return config;
});

type RetriableConfig = InternalAxiosRequestConfig & { _retried?: boolean };

let refreshPromise: Promise<AuthResponse> | null = null;

/** Performs one shared in-flight refresh. Resolves with { user, accessToken }. */
export function refreshSession(): Promise<AuthResponse> {
  if (!refreshPromise) {
    refreshPromise = axios
      .post<{ data: AuthResponse }>(`${baseURL}/auth/refresh`, null, { withCredentials: true })
      .then((res) => {
        setAccessToken(res.data.data.accessToken);
        return res.data.data;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

api.interceptors.response.use(
  (res) => res,
  async (error: AxiosError) => {
    const original = error.config as RetriableConfig | undefined;
    const status = error.response?.status;
    const url = original?.url ?? '';
    if (status === 401 && original && !original._retried && !url.includes('/auth/')) {
      original._retried = true;
      try {
        const { accessToken: token } = await refreshSession();
        original.headers.set('Authorization', `Bearer ${token}`);
        return api(original);
      } catch {
        setAccessToken(null);
        window.dispatchEvent(new CustomEvent(LOGOUT_EVENT));
      }
    }
    return Promise.reject(error);
  },
);

export async function unwrap<T>(p: Promise<AxiosResponse>): Promise<T> {
  const res = await p;
  return res.data.data as T;
}

export async function unwrapWithMeta<T>(
  p: Promise<AxiosResponse>,
): Promise<{ data: T; meta: PaginationMeta }> {
  const res = await p;
  return { data: res.data.data as T, meta: res.data.meta as PaginationMeta };
}

export function getErrorMessage(err: unknown): string {
  if (axios.isAxiosError<ApiErrorBody>(err)) {
    const msg = err.response?.data?.error?.message;
    if (msg) return msg;
    if (!err.response) return 'Unable to reach the server. Check your connection and try again.';
  }
  if (err instanceof Error && err.message) return err.message;
  return 'Something went wrong. Please try again.';
}
