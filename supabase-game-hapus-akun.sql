-- ============================================================
-- Hapus akun Kalensari Game  (jalankan di Supabase → SQL Editor)
-- Dipakai oleh: tombol "Hapus Akun" di game.html dan hapus-akun.html
--
-- BAGIAN YANG HARUS DISESUAIKAN ditandai  -- SESUAIKAN
-- (nama tabel sesi/akun saya tidak tahu; lihat supabase-game-teman.sql
--  atau fungsi game_profil_simpan untuk cara mereka mencari akun dari p_sesi)
-- ============================================================

-- 1) Antrean permintaan hapus (juga untuk permintaan lewat email: insert manual via='email')
create table if not exists public.permintaan_hapus_akun (
  id           bigserial primary key,
  akun_id      text        not null,
  via          text        not null default 'aplikasi',   -- aplikasi | web | email
  status       text        not null default 'menunggu',   -- menunggu | selesai | ditolak
  diminta_pada timestamptz not null default now(),
  selesai_pada timestamptz,
  catatan      text
);
create unique index if not exists uq_hapus_akun_aktif
  on public.permintaan_hapus_akun (akun_id) where status = 'menunggu';
alter table public.permintaan_hapus_akun enable row level security;   -- tanpa policy = tertutup dari klien

-- 2) Cari akun dari token sesi.
-- SESUAIKAN: ganti isi fungsi ini agar sama dengan yang dipakai game_koleksi / game_teman_saya.
-- Jika kamu sudah punya helper serupa, hapus fungsi ini dan panggil helper-mu di langkah 3.
create or replace function public._hapus_akun_dari_sesi(p_sesi text)
returns text language plpgsql security definer set search_path = public as $$
declare v_akun text;
begin
  -- CONTOH (ganti nama tabel/kolom): 
  -- select akun_id into v_akun from sesi_pembeli where token = p_sesi and (kedaluwarsa is null or kedaluwarsa > now());
  if v_akun is null then raise exception 'SESI: sesi tidak valid, silakan masuk lagi'; end if;
  return v_akun;
end $$;
revoke all on function public._hapus_akun_dari_sesi(text) from public, anon, authenticated;

-- 3) Dipanggil dari game / web: catat permintaan lalu keluarkan akun dari semua perangkat
create or replace function public.game_minta_hapus_akun(p_sesi text)
returns json language plpgsql security definer set search_path = public as $$
declare v_akun text;
begin
  v_akun := public._hapus_akun_dari_sesi(p_sesi);

  insert into public.permintaan_hapus_akun (akun_id, via)
  values (v_akun, 'aplikasi')
  on conflict do nothing;

  -- SESUAIKAN: matikan semua sesi akun ini (supaya langsung keluar di semua HP)
  -- delete from sesi_pembeli where akun_id = v_akun;

  return json_build_object('ok', true, 'akun', v_akun);
end $$;
grant execute on function public.game_minta_hapus_akun(text) to anon, authenticated;

-- 4) Penghapusan sebenarnya. Jalankan manual / jadwalkan (pg_cron) untuk permintaan 'menunggu'.
-- Tidak bisa dipanggil dari klien. SESUAIKAN daftar tabel dengan skema aslimu.
create or replace function public.proses_hapus_akun(p_akun text)
returns void language plpgsql security definer set search_path = public as $$
begin
  -- Contoh urutan (aktifkan & sesuaikan nama tabel/kolom yang benar-benar ada):
  -- delete from game_pesan        where dari = p_akun or ke = p_akun;
  -- delete from game_teman        where akun = p_akun or teman = p_akun;
  -- delete from game_item         where akun = p_akun;
  -- delete from game_hiasan       where akun = p_akun;
  -- delete from game_rank         where akun = p_akun;      -- + riwayat
  -- delete from game_koleksi      where akun = p_akun;      -- hero, skin, kartu
  -- update kartu_game set pemilik = null, diklaim_pada = null where pemilik = p_akun; -- opsional
  -- delete from sesi_pembeli      where akun_id = p_akun;
  -- delete from akun_pembeli      where id = p_akun;         -- akun Store ikut dihapus

  update public.permintaan_hapus_akun
     set status = 'selesai', selesai_pada = now()
   where akun_id = p_akun and status = 'menunggu';
end $$;
revoke all on function public.proses_hapus_akun(text) from public, anon, authenticated;

-- Cara memakai:
--   select * from permintaan_hapus_akun where status = 'menunggu' order by diminta_pada;
--   select proses_hapus_akun('PB0002');
-- Permintaan via email:  insert into permintaan_hapus_akun(akun_id, via) values ('PB0002','email');
