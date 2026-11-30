MAZAYA FRONTEND — REVISI v3

Perubahan:
1. Cek ketersediaan memakai input tanggal dan jam yang ramah pengguna. Format ISO WIB dibuat otomatis di belakang layar.
2. Buat reservasi menampilkan kartu area/blok dari endpoint GET /api/v1/blocks/availability?jadwal=...
3. Customer memilih area berdasarkan nama, foto, kapasitas, fasilitas, status, dan DP. ID blok dikirim otomatis saat POST reservasi.
4. Validasi kapasitas area dibandingkan dengan jumlah tamu sebelum dikirim.
5. Foto detail menu diperbesar dan modal dibuat lebih lebar.

Cara pasang: backup frontend lama, ganti index.html dan server.js dengan file dalam paket ini, serta salin folder img. Backend tidak perlu diubah. Jalankan ulang server dan hard refresh browser (Ctrl+F5).

Catatan: Foto area menggunakan foto_url yang dikirim API; jika backend tidak memiliki foto untuk blok, gambar depan Mazaya menjadi fallback.
