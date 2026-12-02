import type { ApiEnvelope, PaginationMeta } from '../types/api';

const TOKEN_KEY = 'mazaya_token';

/**
 * Base URL backend API (opsional).
 * - Kosong (default): memakai path relatif /api/v1 (cocok untuk localhost Vite proxy atau 1 domain via Nginx).
 * - Diisi di Environment Variables Vercel (mis. https://api.domainanda.com): memanggil langsung ke VPS backend.
 */
export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '')
  .trim()
  .replace(/\/+$/, '');

export class ApiError extends Error {
  status: number;
  code?: string;
  field?: string;
  errors: Array<{ code: string; field?: string }> | null;

  constructor(
    message: string,
    status: number,
    errors: Array<{ code: string; field?: string }> | null = null
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.errors = errors;
    this.code = errors?.[0]?.code;
    this.field = errors?.[0]?.field;
  }
}

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined | null>;
  signal?: AbortSignal;
  skipAuthErrorEvent?: boolean;
}

export interface ApiResult<T> {
  data: T;
  meta?: PaginationMeta;
  message: string;
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {}
): Promise<ApiResult<T>> {
  const { method = 'GET', body, query, signal, skipAuthErrorEvent = false } = options;

  const apiPath = path.startsWith('/api')
    ? path
    : `/api/v1${path.startsWith('/') ? path : `/${path}`}`;
  let url = API_BASE_URL ? `${API_BASE_URL}${apiPath}` : apiPath;

  if (query) {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== null && String(v).trim() !== '') {
        params.set(k, String(v));
      }
    }
    const qs = params.toString();
    if (qs) {
      url += (url.includes('?') ? '&' : '?') + qs;
    }
  }

  const headers: Record<string, string> = {};
  const token = getStoredToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let requestBody: BodyInit | undefined;
  if (body instanceof FormData) {
    // Let browser attach the proper multipart/form-data boundary automatically
    requestBody = body;
  } else if (body !== undefined && method !== 'GET') {
    headers['Content-Type'] = 'application/json';
    requestBody = JSON.stringify(body);
  }

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers,
      body: requestBody,
      signal,
    });
  } catch {
    throw new ApiError(
      'Tidak dapat terhubung ke server backend. Periksa koneksi internet atau ketersediaan server.',
      0
    );
  }

  const text = await response.text();
  let parsed: Partial<ApiEnvelope<T>> | null = null;
  try {
    parsed = text ? (JSON.parse(text) as Partial<ApiEnvelope<T>>) : null;
  } catch {
    parsed = null;
  }

  if (!response.ok) {
    if (response.status === 401 && token && !skipAuthErrorEvent) {
      window.dispatchEvent(new CustomEvent('mazaya:unauthorized'));
    }
    const msg =
      parsed?.message ||
      (response.status === 404
        ? 'Data tidak ditemukan.'
        : response.status === 403
          ? 'Anda tidak memiliki izin untuk mengakses fitur ini.'
          : 'Terjadi kesalahan saat memproses permintaan.');
    throw new ApiError(msg, response.status, parsed?.errors ?? null);
  }

  return {
    data: (parsed?.data as T) ?? (parsed as unknown as T),
    meta: parsed?.meta,
    message: parsed?.message ?? 'Berhasil',
  };
}

export const api = {
  get: <T>(path: string, query?: RequestOptions['query']) =>
    apiRequest<T>(path, { method: 'GET', query }),
  post: <T>(path: string, body?: unknown, skipAuthErrorEvent = false) =>
    apiRequest<T>(path, { method: 'POST', body, skipAuthErrorEvent }),
  put: <T>(path: string, body?: unknown) =>
    apiRequest<T>(path, { method: 'PUT', body }),
  patch: <T>(path: string, body?: unknown) =>
    apiRequest<T>(path, { method: 'PATCH', body }),
  delete: <T>(path: string) =>
    apiRequest<T>(path, { method: 'DELETE' }),
};
