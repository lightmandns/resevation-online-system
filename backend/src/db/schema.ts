import {
  mssqlTable,
  int,
  tinyint,
  bit,
  varchar,
  nvarchar,
  decimal,
  date,
  datetimeoffset,
  customType,
  primaryKey,
} from 'drizzle-orm/mssql-core';
import { sql } from 'drizzle-orm';

/**
 * Custom Drizzle column type untuk SQL Server UNIQUEIDENTIFIER (UUID).
 */
export const uniqueidentifier = customType<{ data: string; driverData: string }>({
  dataType() {
    return 'uniqueidentifier';
  },
});

// 1. dbo.roles
export const roles = mssqlTable('roles', {
  role_id: int('role_id').primaryKey().identity(),
  role_name: nvarchar('role_name', { length: 30 }).notNull().unique(),
});

// 2. dbo.users
export const users = mssqlTable('users', {
  user_id: uniqueidentifier('user_id')
    .primaryKey()
    .default(sql`NEWID()`),
  role_id: int('role_id')
    .notNull()
    .references(() => roles.role_id),
  full_name: nvarchar('full_name', { length: 100 }).notNull(),
  email: nvarchar('email', { length: 150 }).notNull().unique(),
  password_hash: nvarchar('password_hash', { length: 255 }).notNull(),
  phone_number: nvarchar('phone_number', { length: 20 }).notNull(),
  is_active: bit('is_active').notNull().default(true),
  last_login_at: datetimeoffset('last_login_at', { precision: 0 }),
  created_at: datetimeoffset('created_at', { precision: 0 })
    .notNull()
    .default(sql`SYSDATETIMEOFFSET()`),
  updated_at: datetimeoffset('updated_at', { precision: 0 })
    .notNull()
    .default(sql`SYSDATETIMEOFFSET()`),
});

// 3. dbo.promosi
export const promosi = mssqlTable('promosi', {
  promosi_id: uniqueidentifier('promosi_id')
    .primaryKey()
    .default(sql`NEWID()`),
  judul: nvarchar('judul', { length: 150 }).notNull(),
  deskripsi: nvarchar('deskripsi', { length: 1000 }).notNull(),
  link_foto: nvarchar('link_foto', { length: 255 }),
  periode_mulai: datetimeoffset('periode_mulai', { precision: 0 }).notNull(),
  periode_selesai: datetimeoffset('periode_selesai', { precision: 0 }),
  is_active: bit('is_active').notNull().default(true),
  created_at: datetimeoffset('created_at', { precision: 0 })
    .notNull()
    .default(sql`SYSDATETIMEOFFSET()`),
});

// 4. dbo.stok
export const stok = mssqlTable('stok', {
  bahan_id: uniqueidentifier('bahan_id')
    .primaryKey()
    .default(sql`NEWID()`),
  nama_bahan: nvarchar('nama_bahan', { length: 100 }).notNull(),
  jumlah_stok: decimal('jumlah_stok', { precision: 12, scale: 3, mode: 'number' }).notNull(),
  satuan: nvarchar('satuan', { length: 20 }).notNull(),
  harga_satuan: decimal('harga_satuan', { precision: 12, scale: 2, mode: 'number' }).notNull(),
  tanggal_masuk: date('tanggal_masuk', { mode: 'date' }).notNull(),
  created_at: datetimeoffset('created_at', { precision: 0 })
    .notNull()
    .default(sql`SYSDATETIMEOFFSET()`),
  updated_at: datetimeoffset('updated_at', { precision: 0 })
    .notNull()
    .default(sql`SYSDATETIMEOFFSET()`),
});

// 5. dbo.user_stok
export const userStok = mssqlTable(
  'user_stok',
  {
    user_id: uniqueidentifier('user_id')
      .notNull()
      .references(() => users.user_id),
    bahan_id: uniqueidentifier('bahan_id')
      .notNull()
      .references(() => stok.bahan_id),
  },
  (table) => [primaryKey({ columns: [table.user_id, table.bahan_id] })]
);

// 6. dbo.blokmeja
export const blokmeja = mssqlTable('blokmeja', {
  blok_id: uniqueidentifier('blok_id')
    .primaryKey()
    .default(sql`NEWID()`),
  nama_blok: nvarchar('nama_blok', { length: 100 }).notNull().unique(),
  kapasitas: int('kapasitas').notNull(),
  nominal_dp: decimal('nominal_dp', { precision: 12, scale: 2, mode: 'number' }).notNull(),
  deskripsi: nvarchar('deskripsi', { length: 'max' }),
  link_foto: nvarchar('link_foto', { length: 255 }),
  status_ketersediaan: nvarchar('status_ketersediaan', { length: 15 })
    .notNull()
    .default('Tersedia'),
  is_active: bit('is_active').notNull().default(true),
  created_at: datetimeoffset('created_at', { precision: 0 })
    .notNull()
    .default(sql`SYSDATETIMEOFFSET()`),
  updated_at: datetimeoffset('updated_at', { precision: 0 })
    .notNull()
    .default(sql`SYSDATETIMEOFFSET()`),
});

// 7. dbo.menus
export const menus = mssqlTable('menus', {
  menu_id: uniqueidentifier('menu_id')
    .primaryKey()
    .default(sql`NEWID()`),
  nama_menu: nvarchar('nama_menu', { length: 100 }).notNull(),
  kategori_menu: nvarchar('kategori_menu', { length: 15 }).notNull(),
  harga: decimal('harga', { precision: 12, scale: 2, mode: 'number' }).notNull(),
  is_available: bit('is_available').notNull().default(true),
  minimal_porsi: int('minimal_porsi').notNull().default(1),
  deskripsi: nvarchar('deskripsi', { length: 'max' }),
  link_foto_menu: nvarchar('link_foto_menu', { length: 255 }),
  is_active: bit('is_active').notNull().default(true),
  created_at: datetimeoffset('created_at', { precision: 0 })
    .notNull()
    .default(sql`SYSDATETIMEOFFSET()`),
  updated_at: datetimeoffset('updated_at', { precision: 0 })
    .notNull()
    .default(sql`SYSDATETIMEOFFSET()`),
});

// 8. dbo.reservasi
export const reservasi = mssqlTable('reservasi', {
  reservasi_id: uniqueidentifier('reservasi_id')
    .primaryKey()
    .default(sql`NEWID()`),
  user_id: uniqueidentifier('user_id')
    .notNull()
    .references(() => users.user_id),
  dibuat_oleh: uniqueidentifier('dibuat_oleh').references(() => users.user_id),
  jadwal_reservasi: datetimeoffset('jadwal_reservasi', { precision: 0 }).notNull(),
  jadwal_selesai: datetimeoffset('jadwal_selesai', { precision: 0 }).notNull(),
  jenis_layanan: nvarchar('jenis_layanan', { length: 10 }).notNull().default('Reguler'),
  jenis_acara: nvarchar('jenis_acara', { length: 100 }).notNull().default('Basic'),
  status_reservasi: nvarchar('status_reservasi', { length: 25 })
    .notNull()
    .default('MenungguPembayaran'),
  jumlah_tamu: int('jumlah_tamu').notNull(),
  batas_penahanan: datetimeoffset('batas_penahanan', { precision: 0 }),
  created_at: datetimeoffset('created_at', { precision: 0 })
    .notNull()
    .default(sql`SYSDATETIMEOFFSET()`),
  updated_at: datetimeoffset('updated_at', { precision: 0 })
    .notNull()
    .default(sql`SYSDATETIMEOFFSET()`),
});

// 9. dbo.reservasi_blok
export const reservasiBlok = mssqlTable(
  'reservasi_blok',
  {
    reservasi_id: uniqueidentifier('reservasi_id')
      .notNull()
      .references(() => reservasi.reservasi_id),
    blok_id: uniqueidentifier('blok_id')
      .notNull()
      .references(() => blokmeja.blok_id),
    status_penahanan: nvarchar('status_penahanan', { length: 10 }).notNull().default('Ditahan'),
  },
  (table) => [primaryKey({ columns: [table.reservasi_id, table.blok_id] })]
);

// 10. dbo.reservasi_status_history
export const reservasiStatusHistory = mssqlTable('reservasi_status_history', {
  history_id: uniqueidentifier('history_id')
    .primaryKey()
    .default(sql`NEWID()`),
  reservasi_id: uniqueidentifier('reservasi_id')
    .notNull()
    .references(() => reservasi.reservasi_id),
  status_lama: nvarchar('status_lama', { length: 25 }),
  status_baru: nvarchar('status_baru', { length: 25 }).notNull(),
  diubah_oleh: uniqueidentifier('diubah_oleh').references(() => users.user_id),
  created_at: datetimeoffset('created_at', { precision: 0 })
    .notNull()
    .default(sql`SYSDATETIMEOFFSET()`),
});

// 11. dbo.pembayaran
export const pembayaran = mssqlTable('pembayaran', {
  payment_id: uniqueidentifier('payment_id')
    .primaryKey()
    .default(sql`NEWID()`),
  reservasi_id: uniqueidentifier('reservasi_id')
    .notNull()
    .references(() => reservasi.reservasi_id),
  verified_by: uniqueidentifier('verified_by').references(() => users.user_id),
  jenis_pembayaran: nvarchar('jenis_pembayaran', { length: 15 }).notNull(),
  metode_pembayaran: nvarchar('metode_pembayaran', { length: 20 }).notNull(),
  bank: nvarchar('bank', { length: 20 }),
  nominal: decimal('nominal', { precision: 12, scale: 2, mode: 'number' }).notNull(),
  kode_va: nvarchar('kode_va', { length: 30 }),
  referensi_transaksi: nvarchar('referensi_transaksi', { length: 100 }),
  link_bukti_transfer: nvarchar('link_bukti_transfer', { length: 255 }),
  status: nvarchar('status', { length: 20 }).notNull().default('Menunggu'),
  waktu_kadaluarsa: datetimeoffset('waktu_kadaluarsa', { precision: 0 }).notNull(),
  paid_at: datetimeoffset('paid_at', { precision: 0 }),
  catatan_verifikasi: nvarchar('catatan_verifikasi', { length: 500 }),
  created_at: datetimeoffset('created_at', { precision: 0 })
    .notNull()
    .default(sql`SYSDATETIMEOFFSET()`),
  updated_at: datetimeoffset('updated_at', { precision: 0 })
    .notNull()
    .default(sql`SYSDATETIMEOFFSET()`),
});

// 12. dbo.ulasan
export const ulasan = mssqlTable('ulasan', {
  reservasi_id: uniqueidentifier('reservasi_id')
    .primaryKey()
    .references(() => reservasi.reservasi_id),
  rating: tinyint('rating').notNull(),
  komentar: nvarchar('komentar', { length: 1000 }),
  created_at: datetimeoffset('created_at', { precision: 0 })
    .notNull()
    .default(sql`SYSDATETIMEOFFSET()`),
});

// 13. dbo.detail_pesanan
export const detailPesanan = mssqlTable('detail_pesanan', {
  order_detail_id: uniqueidentifier('order_detail_id')
    .primaryKey()
    .default(sql`NEWID()`),
  reservasi_id: uniqueidentifier('reservasi_id')
    .notNull()
    .references(() => reservasi.reservasi_id),
  menu_id: uniqueidentifier('menu_id').references(() => menus.menu_id),
  decided_by: uniqueidentifier('decided_by').references(() => users.user_id),
  nama_menu_request: nvarchar('nama_menu_request', { length: 100 }),
  catatan_request: nvarchar('catatan_request', { length: 500 }),
  jumlah_porsi: int('jumlah_porsi').notNull(),
  harga_satuan: decimal('harga_satuan', { precision: 12, scale: 2, mode: 'number' }),
  subtotal: decimal('subtotal', { precision: 12, scale: 2, mode: 'number' }),
  status_item: nvarchar('status_item', { length: 15 }).notNull().default('Diterima'),
  catatan_admin: nvarchar('catatan_admin', { length: 500 }),
  created_at: datetimeoffset('created_at', { precision: 0 })
    .notNull()
    .default(sql`SYSDATETIMEOFFSET()`),
});

// 14. dbo.notifikasi
export const notifikasi = mssqlTable('notifikasi', {
  notif_id: uniqueidentifier('notif_id')
    .primaryKey()
    .default(sql`NEWID()`),
  user_id: uniqueidentifier('user_id')
    .notNull()
    .references(() => users.user_id),
  judul: nvarchar('judul', { length: 150 }).notNull(),
  isi: nvarchar('isi', { length: 'max' }).notNull(),
  is_read: bit('is_read').notNull().default(false),
  created_at: datetimeoffset('created_at', { precision: 0 })
    .notNull()
    .default(sql`SYSDATETIMEOFFSET()`),
});

// 15. dbo.audit_log (append-only)
export const auditLog = mssqlTable('audit_log', {
  log_id: uniqueidentifier('log_id')
    .primaryKey()
    .default(sql`NEWID()`),
  user_id: uniqueidentifier('user_id').references(() => users.user_id),
  user_email: nvarchar('user_email', { length: 150 }).notNull(),
  action_type: nvarchar('action_type', { length: 50 }).notNull(),
  resource_type: nvarchar('resource_type', { length: 50 }),
  resource_id: uniqueidentifier('resource_id'),
  old_values: nvarchar('old_values', { length: 'max' }),
  new_values: nvarchar('new_values', { length: 'max' }),
  ip_address: varchar('ip_address', { length: 45 }).notNull(),
  created_at: datetimeoffset('created_at', { precision: 0 })
    .notNull()
    .default(sql`SYSDATETIMEOFFSET()`),
});

// 16. dbo.system_settings
export const systemSettings = mssqlTable('system_settings', {
  setting_key: nvarchar('setting_key', { length: 50 }).primaryKey(),
  setting_value: nvarchar('setting_value', { length: 'max' }).notNull(),
  updated_by: uniqueidentifier('updated_by').references(() => users.user_id),
  updated_at: datetimeoffset('updated_at', { precision: 0 })
    .notNull()
    .default(sql`SYSDATETIMEOFFSET()`),
});

// 17. dbo.password_reset_tokens
export const passwordResetTokens = mssqlTable('password_reset_tokens', {
  token_id: uniqueidentifier('token_id')
    .primaryKey()
    .default(sql`NEWID()`),
  user_id: uniqueidentifier('user_id')
    .notNull()
    .references(() => users.user_id),
  token_hash: nvarchar('token_hash', { length: 255 }).notNull().unique(),
  expires_at: datetimeoffset('expires_at', { precision: 0 }).notNull(),
  used_at: datetimeoffset('used_at', { precision: 0 }),
  created_at: datetimeoffset('created_at', { precision: 0 })
    .notNull()
    .default(sql`SYSDATETIMEOFFSET()`),
});

// 18. dbo.failed_login_attempts
export const failedLoginAttempts = mssqlTable('failed_login_attempts', {
  attempt_id: uniqueidentifier('attempt_id')
    .primaryKey()
    .default(sql`NEWID()`),
  email: nvarchar('email', { length: 150 }).notNull(),
  ip_address: varchar('ip_address', { length: 45 }).notNull(),
  created_at: datetimeoffset('created_at', { precision: 0 })
    .notNull()
    .default(sql`SYSDATETIMEOFFSET()`),
});

export const schema = {
  roles,
  users,
  promosi,
  stok,
  userStok,
  blokmeja,
  menus,
  reservasi,
  reservasiBlok,
  reservasiStatusHistory,
  pembayaran,
  ulasan,
  detailPesanan,
  notifikasi,
  auditLog,
  systemSettings,
  passwordResetTokens,
  failedLoginAttempts,
};
