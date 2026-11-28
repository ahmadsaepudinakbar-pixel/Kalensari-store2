-- =====================================================================
-- KALENSARI GAME • ITEM (tas, peti, pecahan skin) & EVENT (login harian, misi harian)
-- Jalankan di Supabase > SQL Editor > New query > Run. Aman dijalankan ulang.
-- Butuh yang sudah ada: supabase-kartu-game.sql (tabel game_kartu, game_nama) dan ks_sesi_wa.
--
-- ⚠️ LANGKAH WAJIB (sekali): ganti GANTI-KUNCI-RANK di bagian 1b dengan kunci rahasia server
--    game yang sama dengan KS_RANK_KUNCI di VPS. Kunci ini dipakai server untuk mencatat misi,
--    supaya pemain tidak bisa menambah kemajuan misi sendiri.
--
-- Aturan:
--   • Login Harian 7 hari: klaim 1x per hari (tanggal WIB). Bolos 1 hari = mulai lagi dari hari 1.
--   • Misi Harian (reset tiap tengah malam WIB) dihitung server dari pertandingan online
--     (Main Bareng & Rank): main 3x, menang 3x, kill 10, rebut Tugu Nanas 2x.
--   • Peti dibuka di menu Item → pecahan skin. 30 pecahan = tukar 1 skin terkunci.
--   • Semua tabel tertutup; hanya bisa lewat fungsi di bawah (hadiah tidak bisa dipalsukan).
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;

-- ---------- 1) TABEL ----------
create table if not exists public.game_tas (
  wa      text not null,
  item    text not null check (item in ('peti_kayu', 'peti_perak', 'peti_emas', 'pecahan')),
  jumlah  int  not null default 0 check (jumlah >= 0),
  diubah  timestamptz not null default now(),
  primary key (wa, item)
);

create table if not exists public.game_login (
  wa        text primary key,
  hari      int  not null default 0,     -- hari ke berapa yang terakhir diklaim (1–7)
  terakhir  date                         -- tanggal (WIB) klaim terakhir
);

create table if not exists public.game_misi (
  wa      text not null,
  tgl     date not null,                 -- tanggal WIB
  main    int  not null default 0,
  menang  int  not null default 0,
  kill    int  not null default 0,
  tugu    int  not null default 0,
  klaim   text[] not null default '{}',  -- misi yang hadiahnya sudah diambil
  primary key (wa, tgl)
);

create table if not exists public.game_kunci (
  nama   text primary key,
  kunci  text not null
);

create table if not exists public.game_riwayat_hadiah (   -- catatan semua hadiah (untuk admin bila ada keluhan)
  id     bigserial primary key,
  wa     text not null,
  dari   text not null,                  -- login:3 · misi:menang · peti:peti_emas · tukar:buto:eza
  isi    jsonb not null,
  waktu  timestamptz not null default now()
);
create index if not exists game_riwayat_hadiah_wa on public.game_riwayat_hadiah (wa, waktu desc);

alter table public.game_tas enable row level security;
alter table public.game_login enable row level security;
alter table public.game_misi enable row level security;
alter table public.game_kunci enable row level security;
alter table public.game_riwayat_hadiah enable row level security;
revoke all on public.game_tas, public.game_login, public.game_misi, public.game_kunci, public.game_riwayat_hadiah from anon, authenticated;

-- ---------- 1b) KUNCI SERVER (ganti nilainya!) ----------
insert into public.game_kunci (nama, kunci) values ('server', 'GANTI-KUNCI-RANK')
on conflict (nama) do update set kunci = excluded.kunci where excluded.kunci <> 'GANTI-KUNCI-RANK';   -- dijalankan ulang tanpa diganti: kunci lama tetap

-- ---------- 2) DAFTAR HADIAH (ubah angkanya di sini) ----------
-- login harian hari 1–7
create or replace function public.game_hadiah_login(p_hari int)
returns jsonb language sql immutable as $$
  select (array[
    '{"peti_kayu":1}', '{"pecahan":5}', '{"peti_kayu":2}', '{"pecahan":10}',
    '{"peti_perak":1}', '{"pecahan":15}', '{"peti_emas":1}'
  ])[greatest(1, least(7, p_hari))]::jsonb
$$;

-- misi harian: kode, judul, target, hadiah
create or replace function public.game_daftar_misi()
returns jsonb language sql immutable as $$
  select '[
    {"k":"main",   "judul":"Main 3 pertandingan online", "kolom":"main",   "target":3,  "hadiah":{"peti_kayu":1}},
    {"k":"menang", "judul":"Menang 3 kali",              "kolom":"menang", "target":3,  "hadiah":{"peti_perak":1}},
    {"k":"kill",   "judul":"Kalahkan 10 hero lawan",     "kolom":"kill",   "target":10, "hadiah":{"pecahan":10}},
    {"k":"tugu",   "judul":"Rebut Tugu Nanas 2 kali",    "kolom":"tugu",   "target":2,  "hadiah":{"peti_kayu":1,"pecahan":5}}
  ]'::jsonb
$$;

-- harga tukar skin
create or replace function public.game_harga_skin()
returns int language sql immutable as $$ select 30 $$;

-- ---------- 3) FUNGSI BANTU ----------
create or replace function public.game_hari_ini()
returns date language sql stable as $$ select (now() at time zone 'Asia/Jakarta')::date $$;

-- ID akun (PB0001) → nomor WA (dipakai server game)
create or replace function public.game_wa_dari_akun(p_akun text)
returns text language sql stable security definer set search_path = public as $$
  select e.key from public.store_settings s, jsonb_each(case when jsonb_typeof(s.value) = 'object' then s.value else '{}'::jsonb end) e
   where s.key = 'pembeli_accounts' and e.value->>'id' = p_akun limit 1
$$;
revoke all on function public.game_wa_dari_akun(text) from public, anon, authenticated;

-- tambah isi tas dari objek {"peti_kayu":1,"pecahan":5}
create or replace function public.game_tas_tambah(p_wa text, p_isi jsonb, p_dari text)
returns void language plpgsql security definer set search_path = public as $$
declare r record;
begin
  for r in select key, value from jsonb_each(coalesce(p_isi, '{}'::jsonb)) loop
    if (r.value)::int > 0 then
      insert into public.game_tas (wa, item, jumlah) values (p_wa, r.key, (r.value)::int)
      on conflict (wa, item) do update set jumlah = public.game_tas.jumlah + excluded.jumlah, diubah = now();
    end if;
  end loop;
  insert into public.game_riwayat_hadiah (wa, dari, isi) values (p_wa, p_dari, coalesce(p_isi, '{}'::jsonb));
end $$;
revoke all on function public.game_tas_tambah(text, jsonb, text) from public, anon, authenticated;

-- semua data Item & Event satu pemain
create or replace function public.game_item_isi(p_wa text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare hr date := public.game_hari_ini(); v_l public.game_login; v_m public.game_misi; v_hari int; v_bisa boolean;
begin
  select * into v_l from public.game_login where wa = p_wa;
  -- hari berikutnya yang bisa diklaim
  if v_l.terakhir = hr then v_hari := v_l.hari; v_bisa := false;
  elsif v_l.terakhir = hr - 1 then v_hari := case when v_l.hari >= 7 then 1 else v_l.hari + 1 end; v_bisa := true;
  else v_hari := 1; v_bisa := true; end if;
  select * into v_m from public.game_misi where wa = p_wa and tgl = hr;
  return jsonb_build_object(
    'tas', coalesce((select jsonb_object_agg(item, jumlah) from public.game_tas where wa = p_wa and jumlah > 0), '{}'::jsonb),
    'login', jsonb_build_object('hari', v_hari, 'bisa', v_bisa,
               'hadiah', (select jsonb_agg(public.game_hadiah_login(i) order by i) from generate_series(1, 7) i)),
    'misi', (select jsonb_agg(m || jsonb_build_object(
                'nilai', least((m->>'target')::int, coalesce(case m->>'kolom' when 'main' then v_m.main when 'menang' then v_m.menang when 'kill' then v_m.kill when 'tugu' then v_m.tugu end, 0)),
                'klaim', coalesce(m->>'k' = any(v_m.klaim), false)))
             from jsonb_array_elements(public.game_daftar_misi()) m),
    'harga_skin', public.game_harga_skin(),
    'skin', coalesce((select jsonb_agg(distinct item) from public.game_kartu where pemilik_wa = p_wa and jenis = 'skin' and aktif), '[]'::jsonb));
end $$;
revoke all on function public.game_item_isi(text) from public, anon, authenticated;

create or replace function public.game_wa_sesi(p_sesi text)
returns text language plpgsql stable security definer set search_path = public as $$
declare v_wa text;
begin
  v_wa := public.ks_sesi_wa(p_sesi, 'pembeli');
  if v_wa is null then raise exception 'SESI: Silakan masuk akun warga desa dulu.'; end if;
  return v_wa;
end $$;
revoke all on function public.game_wa_sesi(text) from public, anon, authenticated;

-- ---------- 4) UNTUK PEMAIN (dipanggil dari game.html) ----------
create or replace function public.game_item(p_sesi text)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if coalesce(p_sesi, '') = '' then return jsonb_build_object('login', false); end if;
  if public.ks_sesi_wa(p_sesi, 'pembeli') is null then return jsonb_build_object('login', false, 'sesi_habis', true); end if;
  return jsonb_build_object('login', true) || public.game_item_isi(public.game_wa_sesi(p_sesi));
end $$;
grant execute on function public.game_item(text) to anon, authenticated;

-- klaim login harian
create or replace function public.game_login_klaim(p_sesi text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_wa text := public.game_wa_sesi(p_sesi); hr date := public.game_hari_ini(); v_l public.game_login; v_hari int; v_isi jsonb;
begin
  insert into public.game_login (wa) values (v_wa) on conflict (wa) do nothing;
  select * into v_l from public.game_login where wa = v_wa for update;
  if v_l.terakhir = hr then raise exception 'Hadiah hari ini sudah diambil. Datang lagi besok ya!'; end if;
  v_hari := case when v_l.terakhir = hr - 1 then (case when v_l.hari >= 7 then 1 else v_l.hari + 1 end) else 1 end;
  v_isi := public.game_hadiah_login(v_hari);
  update public.game_login set hari = v_hari, terakhir = hr where wa = v_wa;
  perform public.game_tas_tambah(v_wa, v_isi, 'login:' || v_hari);
  return jsonb_build_object('ok', true, 'hari', v_hari, 'dapat', v_isi) || public.game_item_isi(v_wa);
end $$;
grant execute on function public.game_login_klaim(text) to anon, authenticated;

-- ambil hadiah misi harian yang sudah selesai
create or replace function public.game_misi_klaim(p_sesi text, p_misi text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_wa text := public.game_wa_sesi(p_sesi); hr date := public.game_hari_ini(); v_m public.game_misi; d jsonb; v_nilai int;
begin
  select m.x into d from jsonb_array_elements(public.game_daftar_misi()) as m(x) where m.x->>'k' = p_misi;
  if d is null then raise exception 'Misi tidak dikenal.'; end if;
  select * into v_m from public.game_misi where wa = v_wa and tgl = hr for update;
  if not found then raise exception 'Misi belum selesai.'; end if;
  if p_misi = any(v_m.klaim) then raise exception 'Hadiah misi ini sudah diambil.'; end if;
  v_nilai := case d->>'kolom' when 'main' then v_m.main when 'menang' then v_m.menang when 'kill' then v_m.kill when 'tugu' then v_m.tugu end;
  if v_nilai < (d->>'target')::int then raise exception 'Misi belum selesai (% / %).', v_nilai, d->>'target'; end if;
  update public.game_misi set klaim = klaim || p_misi where wa = v_wa and tgl = hr;
  perform public.game_tas_tambah(v_wa, d->'hadiah', 'misi:' || p_misi);
  return jsonb_build_object('ok', true, 'dapat', d->'hadiah') || public.game_item_isi(v_wa);
end $$;
grant execute on function public.game_misi_klaim(text, text) to anon, authenticated;

-- buka 1 peti → pecahan skin (acak, ditentukan di server)
create or replace function public.game_peti_buka(p_sesi text, p_peti text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_wa text := public.game_wa_sesi(p_sesi); n int; v_pec int; v_bonus jsonb := '{}'::jsonb; v_isi jsonb;
begin
  if p_peti not in ('peti_kayu', 'peti_perak', 'peti_emas') then raise exception 'Peti tidak dikenal.'; end if;
  update public.game_tas set jumlah = jumlah - 1, diubah = now() where wa = v_wa and item = p_peti and jumlah > 0;
  get diagnostics n = row_count;
  if n = 0 then raise exception 'Peti ini sudah habis.'; end if;
  v_pec := case p_peti when 'peti_kayu' then 2 + floor(random() * 4)::int     -- 2–5
                       when 'peti_perak' then 5 + floor(random() * 6)::int    -- 5–10
                       else 12 + floor(random() * 9)::int end;                -- 12–20
  -- bonus kecil: peti kayu 10% dapat peti kayu lagi, peti perak 10% dapat peti kayu
  if p_peti in ('peti_kayu', 'peti_perak') and random() < .10 then v_bonus := '{"peti_kayu":1}'::jsonb; end if;
  v_isi := jsonb_build_object('pecahan', v_pec) || v_bonus;
  perform public.game_tas_tambah(v_wa, v_isi, 'peti:' || p_peti);
  return jsonb_build_object('ok', true, 'peti', p_peti, 'dapat', v_isi) || public.game_item_isi(v_wa);
end $$;
grant execute on function public.game_peti_buka(text, text) to anon, authenticated;

-- tukar pecahan → 1 skin (masuk koleksi seperti kartu skin, tercatat batch "Tukar Pecahan")
create or replace function public.game_tukar_skin(p_sesi text, p_skin text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare v_wa text := public.game_wa_sesi(p_sesi); v_skin text := lower(trim(coalesce(p_skin, ''))); n int; kd text; abjad constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; acak bytea; j int;
begin
  if v_skin !~ '^[a-z]+:[a-z0-9]+$' or length(v_skin) > 40 then raise exception 'Skin tidak dikenal.'; end if;
  if exists (select 1 from public.game_kartu where pemilik_wa = v_wa and jenis = 'skin' and item = v_skin and aktif) then raise exception 'Skin ini sudah kamu miliki.'; end if;
  update public.game_tas set jumlah = jumlah - public.game_harga_skin(), diubah = now()
   where wa = v_wa and item = 'pecahan' and jumlah >= public.game_harga_skin();
  get diagnostics n = row_count;
  if n = 0 then raise exception 'Pecahan belum cukup (butuh %).', public.game_harga_skin(); end if;
  loop
    acak := gen_random_bytes(6); kd := '';
    for j in 0..5 loop kd := kd || substr(abjad, (get_byte(acak, j) % length(abjad)) + 1, 1); end loop;
    kd := 'KLS-TKR-' || kd;
    insert into public.game_kartu (kode, jenis, item, kelas, batch, pemilik_wa, diklaim)
    values (kd, 'skin', v_skin, 'biasa', 'Tukar Pecahan', v_wa, now()) on conflict (kode) do nothing;
    exit when found;
  end loop;
  insert into public.game_riwayat_hadiah (wa, dari, isi) values (v_wa, 'tukar:' || v_skin, jsonb_build_object('pecahan', -public.game_harga_skin(), 'kode', kd));
  return jsonb_build_object('ok', true, 'skin', v_skin) || public.game_item_isi(v_wa);
end $$;
grant execute on function public.game_tukar_skin(text, text) to anon, authenticated;

-- ---------- 5) UNTUK SERVER GAME (VPS) ----------
-- dipanggil server di akhir pertandingan online:
--   p_data = [{"akun":"PB0001","menang":true,"kill":4,"tugu":1}, ...]
create or replace function public.game_misi_catat(p_kunci text, p_data jsonb)
returns int language plpgsql security definer set search_path = public as $$
declare x jsonb; v_wa text; hr date := public.game_hari_ini(); n int := 0;
begin
  if coalesce(p_kunci, '') = '' or p_kunci is distinct from (select kunci from public.game_kunci where nama = 'server') then
    raise exception 'Kunci server salah.';
  end if;
  if jsonb_typeof(p_data) <> 'array' or jsonb_array_length(p_data) > 6 then raise exception 'Data tidak valid.'; end if;
  for x in select * from jsonb_array_elements(p_data) loop
    v_wa := public.game_wa_dari_akun(x->>'akun');
    if v_wa is null then continue; end if;
    insert into public.game_misi (wa, tgl, main, menang, kill, tugu)
    values (v_wa, hr, 1, case when (x->>'menang')::boolean then 1 else 0 end,
            least(30, greatest(0, coalesce((x->>'kill')::int, 0))), least(10, greatest(0, coalesce((x->>'tugu')::int, 0))))
    on conflict (wa, tgl) do update set
      main = public.game_misi.main + 1,
      menang = public.game_misi.menang + excluded.menang,
      kill = public.game_misi.kill + excluded.kill,
      tugu = public.game_misi.tugu + excluded.tugu;
    n := n + 1;
  end loop;
  delete from public.game_misi where tgl < hr - 14;   -- simpan 2 minggu saja
  return n;
end $$;
grant execute on function public.game_misi_catat(text, jsonb) to anon, authenticated;
