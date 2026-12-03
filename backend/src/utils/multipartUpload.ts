import { Request } from 'express';
import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import { ServiceError } from './errors.js';
import {
  isSupabaseStorageConfigured,
  uploadImageToSupabase,
  type MediaFolder,
} from './supabaseStorage.js';

export type AllowedImageExtension = '.jpg' | '.png' | '.webp';

export interface UploadedImageFile {
  fieldName: string;
  originalName: string;
  mimeType: string;
  extension: AllowedImageExtension;
  buffer: Buffer;
}

export interface ParsedMultipartResult {
  fields: Record<string, string>;
  file?: {
    fieldName: string;
    originalName: string;
    mimeType: string;
    extension: '.jpg' | '.png';
    buffer: Buffer;
  };
}

export interface ParsedMediaMultipartResult {
  fields: Record<string, string>;
  file?: UploadedImageFile;
}

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB (TSD 3.1 & FSD-2.8)

const detectImageExtension = (
  buf: Buffer,
  allowWebp = false
): AllowedImageExtension | null => {
  // JPEG magic bytes: FF D8 FF
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return '.jpg';
  }
  // PNG magic bytes: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return '.png';
  }
  // WEBP magic bytes: RIFF....WEBP
  if (
    allowWebp &&
    buf.length >= 12 &&
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return '.webp';
  }
  return null;
};

const mimeFromExtension = (ext: AllowedImageExtension): string => {
  if (ext === '.png') return 'image/png';
  if (ext === '.webp') return 'image/webp';
  return 'image/jpeg';
};

const parseMultipartInternal = async (
  req: Request,
  options: { allowWebp: boolean; fieldLabel: string }
): Promise<ParsedMediaMultipartResult> => {
  const contentType = req.headers['content-type'] || '';
  const boundaryMatch = contentType.match(/boundary=(?:"([^"]+)"|([^;]+))/i);
  if (!contentType.toLowerCase().includes('multipart/form-data') || !boundaryMatch) {
    throw new ServiceError(
      422,
      'ERR-FILE-01',
      `Permintaan harus menggunakan multipart/form-data dengan berkas gambar (maksimal 10 MB).`,
      options.fieldLabel
    );
  }

  const boundary = boundaryMatch[1] || boundaryMatch[2];
  const maxBodyBytes = MAX_UPLOAD_BYTES + 256 * 1024;

  const rawBuffer = await new Promise<Buffer>((resolve, reject) => {
    const chunks: Buffer[] = [];
    let totalLength = 0;
    let rejected = false;

    req.on('data', (chunk: Buffer) => {
      if (rejected) return;
      totalLength += chunk.length;
      if (totalLength > maxBodyBytes) {
        rejected = true;
        reject(
          new ServiceError(
            422,
            'ERR-FILE-01',
            'Ukuran berkas melebihi batas maksimal 10 MB.',
            options.fieldLabel
          )
        );
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      if (!rejected) resolve(Buffer.concat(chunks));
    });

    req.on('error', (err) => {
      if (!rejected) reject(err);
    });
  });

  const boundaryBuf = Buffer.from(`--${boundary}`);
  const headerSep = Buffer.from('\r\n\r\n');
  const fields: Record<string, string> = {};
  let uploadedFile: UploadedImageFile | undefined;

  let pos = rawBuffer.indexOf(boundaryBuf);
  while (pos !== -1) {
    pos += boundaryBuf.length;

    if (rawBuffer[pos] === 0x2d && rawBuffer[pos + 1] === 0x2d) {
      break;
    }

    if (rawBuffer[pos] === 0x0d && rawBuffer[pos + 1] === 0x0a) {
      pos += 2;
    }

    const nextPos = rawBuffer.indexOf(boundaryBuf, pos);
    if (nextPos === -1) break;

    let partEnd = nextPos;
    if (rawBuffer[partEnd - 2] === 0x0d && rawBuffer[partEnd - 1] === 0x0a) {
      partEnd -= 2;
    }

    const part = rawBuffer.subarray(pos, partEnd);
    const sepIndex = part.indexOf(headerSep);
    if (sepIndex !== -1) {
      const headersStr = part.subarray(0, sepIndex).toString('utf8');
      const contentBuf = part.subarray(sepIndex + 4);

      const dispMatch = headersStr.match(/name="([^"]+)"/i);
      const fileMatch = headersStr.match(/filename="([^"]*)"/i);
      const typeMatch = headersStr.match(/content-type:\s*([^\r\n;]+)/i);

      if (dispMatch) {
        const fieldName = dispMatch[1];
        if (fileMatch && fileMatch[1]) {
          const originalName = fileMatch[1];
          const declaredMime = (typeMatch?.[1] || '').trim().toLowerCase();

          if (contentBuf.length === 0) {
            throw new ServiceError(
              422,
              'ERR-FILE-01',
              'Berkas gambar tidak boleh kosong.',
              options.fieldLabel
            );
          }

          if (contentBuf.length > MAX_UPLOAD_BYTES) {
            throw new ServiceError(
              422,
              'ERR-FILE-01',
              'Ukuran berkas melebihi batas maksimal 10 MB.',
              options.fieldLabel
            );
          }

          const ext = detectImageExtension(contentBuf, options.allowWebp);
          const allowedMimes = options.allowWebp
            ? ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', '']
            : ['image/jpeg', 'image/jpg', 'image/png', ''];

          if (!ext || !allowedMimes.includes(declaredMime)) {
            const fmtText = options.allowWebp ? 'JPG, PNG, atau WEBP' : 'JPG atau PNG';
            throw new ServiceError(
              422,
              'ERR-FILE-01',
              `Berkas harus berformat ${fmtText} dengan ukuran maksimal 10 MB.`,
              options.fieldLabel
            );
          }

          uploadedFile = {
            fieldName,
            originalName,
            mimeType: mimeFromExtension(ext),
            extension: ext,
            buffer: Buffer.from(contentBuf),
          };
        } else {
          fields[fieldName] = contentBuf.toString('utf8').trim();
        }
      }
    }

    pos = nextPos;
  }

  return { fields, file: uploadedFile };
};

/**
 * Parser multipart/form-data khusus bukti transfer (JPG/JPEG/PNG, maks 10 MB) + validasi magic bytes.
 */
export const parsePaymentProofMultipart = async (
  req: Request
): Promise<ParsedMultipartResult> => {
  const result = await parseMultipartInternal(req, {
    allowWebp: false,
    fieldLabel: 'berkas_bukti',
  });
  return result as ParsedMultipartResult;
};

/**
 * Parser fleksibel untuk endpoint master data (Menu, Blok Meja, Promosi):
 * - Jika Content-Type adalah multipart/form-data, parse field + file gambar (JPG/PNG/WEBP, maks 10 MB)
 * - Jika application/json, langsung kembalikan req.body tanpa file
 */
export const parseBodyOrImageMultipart = async (
  req: Request,
  fieldLabel = 'foto'
): Promise<{ body: Record<string, unknown>; file?: UploadedImageFile }> => {
  const contentType = (req.headers['content-type'] || '').toLowerCase();
  if (contentType.includes('multipart/form-data')) {
    const parsed = await parseMultipartInternal(req, {
      allowWebp: true,
      fieldLabel,
    });
    return { body: parsed.fields, file: parsed.file };
  }
  return { body: (req.body ?? {}) as Record<string, unknown>, file: undefined };
};

/**
 * Menyimpan file gambar ke Supabase Storage jika dikonfigurasi,
 * atau fallback ke disk lokal saat development tanpa konfigurasi Supabase.
 */
export const saveMediaImageFile = async (
  buffer: Buffer,
  extension: AllowedImageExtension,
  folder: MediaFolder
): Promise<string> => {
  if (isSupabaseStorageConfigured()) {
    return uploadImageToSupabase({
      buffer,
      folder,
      extension,
      mimeType: mimeFromExtension(extension),
    });
  }

  if (process.env.NODE_ENV === 'production') {
    throw new ServiceError(
      503,
      'ERR-SYS-01',
      'Penyimpanan gambar cloud (Supabase Storage) belum dikonfigurasi pada server production.'
    );
  }

  console.warn(
    `[Storage] SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY belum diset. Menyimpan berkas ke disk lokal (storage/${folder}/).`
  );
  const storageDir = path.resolve(process.cwd(), 'storage', folder);
  await fs.mkdir(storageDir, { recursive: true });
  const fileName = `${crypto.randomUUID()}${extension}`;
  const fullPath = path.join(storageDir, fileName);
  await fs.writeFile(fullPath, buffer);
  return `storage/${folder}/${fileName}`;
};

/**
 * Menyimpan berkas bukti transfer ke Supabase Storage (folder payment-proofs)
 * dengan fallback ke disk lokal bila environment Supabase belum diisi.
 */
export const savePaymentProofFile = async (
  buffer: Buffer,
  extension: '.jpg' | '.png'
): Promise<string> => {
  return saveMediaImageFile(buffer, extension, 'payment-proofs');
};
