# Ngiler Nusantara — versi Supabase (tanpa Render)

Versi ini baru: halaman statis + Supabase Auth/Database. Tidak memakai `server.js`, Express, `node_modules`, atau kartu Render. Proyek lokal lama tidak diubah.

## Proyek Supabase
- URL: `https://hsjfxrzfpivblhtrigyl.supabase.co`
- Publishable key sudah di `assets/config.js` (boleh berada di browser karena bukan secret).
- Jangan masukkan atau mengunggah `service_role` / secret key.

## 1. Skema database
Anda sudah menjalankan skema SQL awal. File `SUPABASE-SCHEMA.sql` sekarang berisi versi lengkap dengan helper admin yang menghindari policy recursive.

Di Supabase → SQL Editor → New query, tempel isi file tersebut dan Run. Jika mendapat pesan bahwa policy sudah ada, cek apakah Anda menjalankan skema terbaru. Policies memakai drop-if-exists.

Setelah itu, ambil UID admin dari Authentication → Users, lalu di SQL Editor jalankan hanya (ganti UUID):

```sql
insert into public.admins(user_id) values ('UUID-ADMIN-ANDA') on conflict do nothing;
```

UID yang Anda kirim di chat sebelumnya harus cocok dengan user di proyek ini; tidak perlu kirim lagi.

## 2. Konfirmasi email Auth
Agar link konfirmasi email kembali ke halaman situs, setelah publish buka Supabase → Authentication → URL Configuration:
- Site URL: URL GitHub Pages Anda (misalnya `https://USERNAME.github.io/ngiler-nusantara-supabase/`)
- Redirect URLs: tambahkan URL yang sama, dan pola `https://USERNAME.github.io/ngiler-nusantara-supabase/**`

Untuk uji awal, Anda dapat mematikan Confirm email di Authentication → Sign In / Providers → Email. Jangan lakukan untuk publik permanen tanpa mempertimbangkan spam; lebih aman biarkan konfirmasi aktif.

## 3. Publish gratis via GitHub Pages

1. Buat repository baru di GitHub: `ngiler-nusantara-supabase` (Public; Pages pada akun gratis mensyaratkan repo public).
2. Unggah **isi folder `ngiler-nusantara-supabase` ini** ke root repo: `index.html`, file halaman lain, folder `assets`, `.nojekyll`, dll. Jangan unggah folder proyek Node lama.
3. Repo → Settings → Pages.
4. Build and deployment: **Deploy from a branch**.
5. Branch `main`, folder `/(root)`, klik Save.
6. Tunggu beberapa menit. GitHub akan memberikan alamat Pages.

GitHub Pages hanya menyajikan file statis. API/data/auth berjalan lewat Supabase.

## 4. Uji
- Beranda: URL Pages
- Daftar warung: `.../penjual.html`
- Daftar pemilik: `.../penjual-daftar.html`
- Masuk pemilik: `.../penjual-masuk.html`
- Panel admin: `.../admin.html`

**Email confirmation aktif:** sesudah penjual mendaftar, klik link email, lalu masuk; panel pemilik dapat membuat profil jika belum ada.

## Penting: isu deploy yang sedang dibereskan
- Link halaman memakai path relatif agar bekerja pada subfolder GitHub Pages.
- GitHub Pages gratis umumnya perlu repo public; jangan unggah secrets.
- `assets/config.js` memuat URL + publishable key saja. RLS di database adalah perlindungan utama.
- Paket gratis Supabase/GitHub Pages punya batas/ketentuan yang bisa berubah. Tidak ada QRIS atau pembayaran di versi ini; situs gratis dulu.
