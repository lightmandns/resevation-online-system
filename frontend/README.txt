MAZAYA FRONTEND REDESIGN

Isi:
- frontend/index.html: halaman frontend hasil redesign.
- frontend/server.js: server frontend/proxy yang sama seperti file awal.

Cara menerapkan:
1. Ekstrak ZIP.
2. Salin index.html dan server.js ke folder frontend pada project kamu (backup file lama terlebih dahulu).
3. Pastikan struktur backend tetap berada sejajar dengan folder frontend:
   project/
     backend/
     frontend/
4. Jalankan backend seperti biasa pada port 5000.
5. Dari terminal, masuk ke folder frontend lalu jalankan: node server.js
6. Buka http://localhost:3000/

Catatan:
- Desain menambahkan pencarian menu, filter kategori, pengurutan harga/nama, favorit lokal, kartu menu bergambar, dan detail menu.
- Foto menu akan memakai URL gambar dari API jika tersedia (image_url/foto/gambar/url_gambar/image/photo). Jika tidak ada, digunakan foto fallback.
- Fitur favorit tersimpan di browser (localStorage), bukan database.
- Jangan membagikan file .env. Jika ZIP awal berisi kredensial aktif, ganti/rotasi kredensial tersebut.
