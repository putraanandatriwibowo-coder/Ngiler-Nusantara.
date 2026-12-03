create extension if not exists pgcrypto;

create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create table if not exists public.sellers (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid unique references auth.users(id) on delete cascade,
  nama_usaha text not null,
  nama_pemilik text,
  kota text not null,
  jenis_menu text not null,
  harga_kisaran text,
  jam_jual text,
  lokasi text not null,
  deskripsi text,
  whatsapp text not null,
  status text not null default 'pending' check(status in ('pending','approved','rejected')),
  created_at timestamptz not null default now(),
  approved_at timestamptz
);
create table if not exists public.waitlist (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  kota text,
  created_at timestamptz not null default now()
);
create unique index if not exists waitlist_email_lower_unique on public.waitlist(lower(email));

alter table public.admins enable row level security;
alter table public.sellers enable row level security;
alter table public.waitlist enable row level security;

create or replace function public.is_nn_admin()
returns boolean language sql stable security definer set search_path=public
as $$ select exists(select 1 from public.admins where user_id=auth.uid()); $$;
revoke all on function public.is_nn_admin() from public;
grant execute on function public.is_nn_admin() to authenticated;

drop policy if exists "Public sees approved sellers" on public.sellers;
drop policy if exists "Owner sees own seller profile" on public.sellers;
drop policy if exists "Owner creates own pending profile" on public.sellers;
drop policy if exists "Owner updates own profile" on public.sellers;
drop policy if exists "Admin updates seller status" on public.sellers;
drop policy if exists "Visitor joins waitlist" on public.waitlist;
drop policy if exists "Admin reads waitlist" on public.waitlist;
drop policy if exists "Admin reads admin membership" on public.admins;
drop policy if exists "Pengunjung melihat warung yang disetujui" on public.sellers;
drop policy if exists "Pemilik melihat profil sendiri" on public.sellers;
drop policy if exists "Pemilik mendaftarkan warung sendiri" on public.sellers;
drop policy if exists "Admin melihat semua warung" on public.sellers;
drop policy if exists "Admin mengubah status warung" on public.sellers;
drop policy if exists "Pengunjung mengirim daftar tunggu" on public.waitlist;
drop policy if exists "Admin melihat daftar tunggu" on public.waitlist;
drop policy if exists "Admin membaca status admin sendiri" on public.admins;

create policy "Public sees approved sellers" on public.sellers for select to anon,authenticated using(status='approved');
create policy "Owner sees own seller profile" on public.sellers for select to authenticated using(owner_id=auth.uid() or public.is_nn_admin());
create policy "Owner creates own pending profile" on public.sellers for insert to authenticated with check(owner_id=auth.uid() and status='pending');
create policy "Owner updates own profile" on public.sellers for update to authenticated using(owner_id=auth.uid()) with check(owner_id=auth.uid() and status='pending');
create policy "Admin updates seller status" on public.sellers for update to authenticated using(public.is_nn_admin()) with check(public.is_nn_admin());
create policy "Visitor joins waitlist" on public.waitlist for insert to anon,authenticated with check(true);
create policy "Admin reads waitlist" on public.waitlist for select to authenticated using(public.is_nn_admin());
create policy "Admin reads admin membership" on public.admins for select to authenticated using(user_id=auth.uid());

-- Setelah membuat akun admin melalui Authentication > Users, salin UID dan jalankan:
-- insert into public.admins(user_id) values ('ADMIN-USER-UUID') on conflict do nothing;
