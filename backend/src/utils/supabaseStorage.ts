import crypto from 'crypto';
import { ServiceError } from './errors.js';

export type MediaFolder = 'payment-proofs' | 'menus' | 'blocks' | 'promotions';

const getSupabaseConfig = () => {
  const url = (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const bucket = (process.env.SUPABASE_STORAGE_BUCKET || 'mazaya-media').trim();
  return { url, serviceKey, bucket };
};

export const isSupabaseStorageConfigured = (): boolean => {
  const { url, serviceKey } = getSupabaseConfig();
  return Boolean(url && serviceKey);
};

/**
 * Mengunggah buffer gambar ke Supabase Storage via REST API
 * dan mengembalikan Public HTTPS URL untuk disimpan di SQL Server.
 */
export const uploadImageToSupabase = async (params: {
  buffer: Buffer;
  folder: MediaFolder;
  extension: '.jpg' | '.png' | '.webp';
  mimeType: string;
}): Promise<string> => {
  const { url, serviceKey, bucket } = getSupabaseConfig();
  if (!url || !serviceKey) {
    throw new ServiceError(
      503,
      'ERR-SYS-01',
      'Supabase Storage belum dikonfigurasi (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY kosong).'
    );
  }

  const fileName = `${crypto.randomUUID()}${params.extension}`;
  const objectPath = `${params.folder}/${fileName}`;
  const uploadUrl = `${url}/storage/v1/object/${encodeURIComponent(bucket)}/${objectPath}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);

  try {
    const response = await fetch(uploadUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${serviceKey}`,
        apikey: serviceKey,
        'Content-Type': params.mimeType,
        'x-upsert': 'false',
      },
      body: new Uint8Array(params.buffer),
      signal: controller.signal,
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      console.error('[Supabase Storage Upload Failed]', response.status, errText);
      throw new ServiceError(
        503,
        'ERR-SYS-01',
        'Gagal mengunggah gambar ke penyimpanan cloud. Silakan coba kembali.'
      );
    }

    return `${url}/storage/v1/object/public/${encodeURIComponent(bucket)}/${objectPath}`;
  } catch (error) {
    if (error instanceof ServiceError) throw error;
    console.error('[Supabase Storage Network Error]', error);
    throw new ServiceError(
      503,
      'ERR-SYS-01',
      'Gagal terhubung ke penyimpanan cloud. Silakan coba kembali.'
    );
  } finally {
    clearTimeout(timeout);
  }
};

/**
 * Menghapus file lama dari Supabase Storage secara best-effort (tidak menggagalkan transaksi utama).
 */
export const deleteSupabaseObjectByUrl = async (publicUrl?: string | null): Promise<void> => {
  if (!publicUrl || !isSupabaseStorageConfigured()) return;

  const { url, serviceKey, bucket } = getSupabaseConfig();
  const prefix = `${url}/storage/v1/object/public/${encodeURIComponent(bucket)}/`;
  if (!publicUrl.startsWith(prefix)) return;

  const objectPath = publicUrl.slice(prefix.length);
  if (!objectPath) return;

  try {
    await fetch(`${url}/storage/v1/object/${encodeURIComponent(bucket)}/${objectPath}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${serviceKey}`,
        apikey: serviceKey,
      },
    });
  } catch (error) {
    console.warn('[Supabase Storage Cleanup Warning]', error);
  }
};
