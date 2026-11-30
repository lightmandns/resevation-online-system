MAZAYA FRONTEND REDESIGN - REVISI RESERVASI & GALERI

Isi folder:
- index.html : halaman landing, reservasi customer, halaman Swimming Pool, halaman Gather & Celebrate
- server.js  : server frontend + proxy API (tetap menggunakan backend port 5000)
- img/       : foto tampak depan Mazaya yang diberikan pengguna

CARA MEMASANG
1. Matikan server frontend yang sedang berjalan (Ctrl+C di terminal frontend).
2. Backup folder frontend lama terlebih dahulu.
3. Salin index.html dan server.js dari folder ini ke folder frontend proyek asli, lalu pilih Replace.
4. Salin folder img dari paket ini ke folder frontend proyek asli. Jika folder img sudah ada, gabungkan dan pastikan mazaya-front.jpg ikut tersalin.
5. Jangan mengganti atau menghapus folder backend.
6. Jalankan backend seperti biasa di port 5000.
7. Jalankan frontend dengan: node server.js
8. Buka http://localhost:3000 lalu tekan Ctrl+F5.

CATATAN ROLE
- Tombol Panel staf hanya ditampilkan untuk role Admin, Manajer, atau Petugas Inventaris.
- Role customer hanya melihat Beranda/Menu, Reservasi saya, profil, dan Keluar.
- Backend tetap menjadi penentu izin akses; menyembunyikan menu di frontend bukan pengganti keamanan backend.

CATATAN FOTO
- Foto tampak depan berasal dari file yang diberikan pengguna.
- Video suasana Mazaya di halaman Swimming Pool menggunakan video kunjungan publik khusus Mazaya: https://www.youtube.com/watch?v=YSxq_sR3ALw
- Foto dokumentasi wedding/ulang tahun/bukber yang dapat diverifikasi sebagai acara di Mazaya belum ditemukan dari sumber publik yang bisa diakses. Halaman Gather & Celebrate mengarahkan ke akun Instagram resmi, tanpa memakai foto acara tempat lain seolah-olah acara Mazaya.
