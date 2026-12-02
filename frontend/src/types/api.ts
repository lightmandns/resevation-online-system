export type UserRole = 'Customer' | 'Admin' | 'Manajer' | 'Petugas Inventaris' | string;

export interface PaginationMeta {
  current_page: number;
  per_page: number;
  total: number;
  last_page: number;
}

export interface ApiEnvelope<T> {
  status: 'success' | 'error';
  data: T;
  meta?: PaginationMeta;
  message: string;
  errors: Array<{ code: string; field?: string }> | null;
}

export interface AuthUser {
  id: string;
  nama: string;
  email: string;
  no_whatsapp?: string | null;
  role: UserRole;
  is_active?: boolean;
  last_login_at?: string | null;
  created_at?: string | null;
}

export interface LoginResponse {
  token: string;
  expires_in: number;
  user: AuthUser;
  redirect: string;
}

export interface RestaurantInfo {
  profil: {
    nama: string;
    deskripsi: string;
    jam_operasional: {
      buka: string;
      tutup: string;
      zona_waktu: string;
      label?: string;
    };
  };
  alamat: string;
  kisaran_harga?: string;
  lokasi: {
    lat: number;
    lng: number;
  };
  fasilitas: string[];
  faq: Array<{
    pertanyaan: string;
    jawaban: string;
  }>;
  kontak: {
    whatsapp: string;
    telepon_display?: string;
    whatsapp_url: string;
    email: string;
  };
  media_sosial: Array<{
    platform: string;
    handle: string;
    url: string;
  }>;
  galeri: string[];
}

export interface MenuAlternative {
  id: string;
  nama: string;
  harga: number;
}

export interface MenuItem {
  id: string;
  menu_id?: string;
  nama: string;
  nama_menu?: string;
  kategori: 'Reguler' | 'Khusus' | string;
  kategori_menu?: string;
  harga: number;
  tersedia: boolean;
  is_available?: boolean;
  minimal_porsi: number;
  deskripsi: string | null;
  foto_url: string | null;
  link_foto_menu?: string | null;
  is_active?: boolean;
  alternatif?: MenuAlternative[];
  created_at?: string;
  updated_at?: string;
}

export interface Promotion {
  id: string;
  promosi_id?: string;
  judul: string;
  deskripsi: string;
  gambar_url: string | null;
  tanggal_mulai: string;
  tanggal_selesai: string | null;
  aktif?: boolean;
  created_at?: string;
}

export interface ServiceOptions {
  jenis_layanan: string[];
  whatsapp_admin: {
    nomor: string | null;
    tautan: string | null;
  };
}

export interface BlockAvailability {
  blok_id: string;
  kode: string;
  nama_blok?: string;
  kapasitas: number;
  nominal_dp: number;
  fasilitas: string | null;
  foto_url: string | null;
  status: 'Tersedia' | 'Terisi' | 'Waiting' | string;
  status_ketersediaan?: string;
  is_active?: boolean;
  terkunci?: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface ReservationSummaryItem {
  reservasi_id: string;
  jadwal_reservasi: string;
  jadwal_selesai: string;
  jenis_layanan: string;
  jenis_acara: string;
  jumlah_tamu: number;
  blok: string[];
  status: string;
  status_pembayaran: {
    dp: string;
    pelunasan: string | null;
  };
  aksi_tersedia: {
    lanjut_bayar: boolean;
    pesan_menu: boolean;
    lihat_receipt: boolean;
    beri_ulasan: boolean;
  };
}

export interface PaymentItem {
  pembayaran_id: string;
  reservasi_id?: string;
  jenis: 'DP' | 'Pelunasan' | string;
  metode: string;
  bank: string | null;
  nominal: number;
  kode_va: string | null;
  id_transaksi_gateway?: string | null;
  link_bukti_transfer?: string | null;
  status?: string;
  status_pembayaran?: string;
  waktu_kadaluarsa: string | null;
  paid_at: string | null;
  catatan_verifikasi?: string | null;
}

export interface OrderItem {
  id?: string;
  order_detail_id: string;
  menu_id: string | null;
  menu?: string;
  nama_menu?: string;
  nama_menu_request?: string | null;
  jumlah_porsi: number;
  harga_satuan: number | null;
  subtotal: number | null;
  status_item: 'Diterima' | 'Diajukan' | 'Ditolak' | string;
  catatan_request: string | null;
  catatan_admin: string | null;
  keterangan_harga?: string | null;
}

export interface StatusHistoryItem {
  status_lama?: string | null;
  status_baru?: string;
  diubah_pada?: string;
  created_at?: string;
  catatan?: string | null;
}

export interface ReservationDetail {
  reservasi: {
    reservasi_id: string;
    nama_pemesan?: string;
    no_whatsapp?: string;
    jadwal_reservasi: string;
    jadwal_selesai: string;
    jenis_layanan: string;
    jenis_acara: string;
    jumlah_tamu: number;
    status: string;
    batas_penahanan: string | null;
    created_at: string;
  };
  pelanggan?: {
    user_id: string;
    nama: string;
    no_whatsapp: string;
    email: string;
  };
  blok: Array<{
    blok_id: string;
    kode: string;
    kapasitas: number;
    nominal_dp: number;
    status_penahanan?: string;
  }>;
  pembayaran: PaymentItem[];
  pesanan?: OrderItem[];
  pesanan_menu?: OrderItem[];
  status_history: StatusHistoryItem[];
  ulasan: {
    rating: number;
    komentar: string | null;
    created_at: string;
  } | null;
}

export interface ReservationReceipt {
  id_reservasi: string;
  nama_pemesan: string;
  no_whatsapp: string;
  jadwal_reservasi: string;
  jadwal_selesai: string;
  jenis_layanan: string;
  jenis_acara: string;
  jumlah_tamu: number;
  status_reservasi: string;
  blok: Array<{
    blok_id: string;
    kode: string;
    kapasitas: number;
    nominal_dp: number;
  }>;
  pesanan_menu: OrderItem[];
  pesan_menu_info: string | null;
  status_pembayaran: {
    dp: string;
    nominal_dp: number;
    pelunasan: string | null;
    nominal_pelunasan: number;
  };
}

export interface NotificationItem {
  id: string;
  judul: string;
  pesan: string;
  dibaca: boolean;
  waktu: string;
}

export interface AdminReservationItem {
  reservasi_id: string;
  nama_customer: string;
  no_whatsapp: string;
  jadwal_reservasi: string;
  jadwal_selesai: string;
  jenis_layanan: string;
  jenis_acara: string;
  jumlah_tamu: number;
  blok: string[];
  status: string;
  nominal_dp: number;
  status_pembayaran: {
    dp: string;
    pelunasan: string | null;
  };
}

export interface AdminPaymentItem {
  pembayaran_id: string;
  reservasi_id: string;
  nama_pelanggan: string;
  no_whatsapp: string;
  jadwal_reservasi: string;
  jenis_pembayaran: string;
  metode_pembayaran: string;
  nominal: number;
  bukti_url: string | null;
  status_pembayaran: string;
  status_reservasi: string;
  waktu_unggah: string;
}

export interface AdminMenuRequestItem {
  order_detail_id: string;
  reservasi_id: string;
  nama_pemesan: string;
  no_whatsapp: string;
  jadwal_reservasi: string;
  nama_menu_request: string;
  deskripsi: string | null;
  jumlah_porsi: number;
  status_item: string;
  harga_satuan: number | null;
  subtotal: number | null;
  catatan_admin: string | null;
  diajukan_pada: string;
}

export interface StockItem {
  bahan_id: string;
  nama_bahan: string;
  jumlah_stok: number;
  satuan: string;
  harga_satuan: number;
  tanggal_masuk: string;
  updated_at: string;
}

export interface ManagerDashboardData {
  ringkasan_reservasi: Array<{ status: string; jumlah: number }>;
  ringkasan_pembayaran: Array<{
    jenis: string;
    status: string;
    jumlah: number;
    total_nominal: number;
  }>;
  total_dp_terkonfirmasi: number;
  total_pelunasan_terkonfirmasi: number;
  total_pendapatan_reservasi: number;
  rating: {
    rata_rata: number;
    total_ulasan: number;
  };
  reservasi_terdekat: Array<{
    reservasi_id: string;
    nama_customer: string;
    jadwal_reservasi: string;
    jenis_layanan: string;
    jenis_acara: string;
    status: string;
    blok: string[];
  }>;
  perubahan_tercatat_7_hari: number;
}

export interface ManagerReviewItem {
  reservasi_id: string;
  nama_pelanggan: string;
  rating: number;
  komentar: string | null;
  jadwal_reservasi: string;
  created_at: string;
}

export interface SystemSettings {
  min_porsi_request: number;
  batas_waktu_dp_menit: number;
  batas_waktu_pelunasan_menit: number;
  durasi_slot_jam: number;
  batas_submit_menu_hari: number;
  jam_operasional: {
    buka: string;
    tutup: string;
  };
  whatsapp_admin: string;
}

export interface AuditLogItem {
  log_id: string;
  user_id: string | null;
  user_email: string;
  role: string | null;
  action_type: string;
  resource_type: string;
  resource_id: string | null;
  ip_address: string | null;
  created_at: string;
  old_values?: unknown;
  new_values?: unknown;
}
