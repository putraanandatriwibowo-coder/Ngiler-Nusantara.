# Ngiler Nusantara — Supabase + GitHub Pages

Folder ini sudah lengkap (25 berkas, termasuk `assets/` dan `auth-callback.html`). Project URL dan publishable key ada di `assets/config.js` — itu normal untuk situs publik; jangan unggah `service_role` key atau kata sandi database.

## 1. Database Supabase (kalau belum)

Skema sudah pernah dijalankan? Jangan jalankan ulang seluruh file kecuali ada error. Pastikan akun admin Anda ada di tabel `admins`:

```sql
insert into public.admins(user_id)
values ('UID-AKUN-ADMIN-ANDA')
on conflict (user_id) do nothing;
```

## 2. Buat ZIP di laptop Anda

Lingkungan pembuat arsip asisten kadang tidak bisa membuat ZIP untuk Anda. Yang dipakai:

1. Buka folder `ngiler-nusantara-supabase` di laptop.
2. Klik dua kali **`BUAT-ZIP.bat`**.
3. Akan muncul **`ngiler-nusantara-untuk-github.zip`** di folder yang sama.

Isi ZIP: `index.html` dan `assets/` langsung di akar arsip (cocok untuk root repository GitHub).

## 3. Upload ke GitHub

1. Buat repository baru **public**, nama misalnya `ngiler-nusantara-supabase`.
2. **Ekstrak** ZIP, lalu unggah **semua isi** (bukan folder pembungkus) ke root repo. Pastikan `index.html` dan folder `assets` sejajar di root.
3. Settings → Pages → Deploy from a branch → `main` → `/(root)` → Save.
4. Salin URL Pages (mis. `https://USERNAME.github.io/ngiler-nusantara-supabase/`).
5. Supabase → Authentication → URL Configuration: **Site URL** = URL Pages; **Redirect URLs** tambahkan URL itu dan `URL/**`.

## 4. Uji cepat

- Beranda: daftar warung dan formulir daftar tunggu.
- `admin.html`: masuk dengan akun yang sudah di `admins`.
- Daftar pemilik warung, lalu konfirmasi email jika Supabase meminta.

Jangan unggah proyek Node/Render lama ke repo yang sama.
