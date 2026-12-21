#!/usr/bin/env node
// Membuat menu arsip untuk produk Pawoon Jan–Jun 2026 yang tidak punya padanan
// di menu_items (disetujui user 21 Des 2026). Menu disembunyikan dari semua
// kanal jual; nama diberi akhiran "(Arsip Pawoon)" supaya tidak bentrok dengan
// pengisian menu otomatis (order_items_isi_menu_dari_nama butuh tepat 1 nama).
// Idempoten: menu dengan nama sama tidak dibuat dua kali.
//   node scripts/pawoon/buat_menu_arsip.js --env <.env.local> [--apply]
'use strict';
const fs = require('fs');
const path = require('path');

const DESKRIPSI = 'Arsip Pawoon — data historis penjualan Jan–Jun 2026. Jangan diaktifkan, jangan dihapus (punya riwayat penjualan).';
const SUFIKS = ' (Arsip Pawoon)';

// nama dasar → harga Pawoon (harga offline / harga paket)
const MENU = [
  ['BEST SELLER - ORI AYAM JUMBO', 30000],
  ['PAKET SHARING RAMADAN', 66000],
  ['PAKET RAMADAN EXTRA 1', 66000],
  ['PAKET RAMADAN EXTRA 2', 46000],
  ['PAKET RAMADAN COMBO', 55000],
  ['PAKET RAMADAN KOMPLIT 1', 80000],
  ['PAKET RAMADAN KOMPLIT 2', 83000],
  ['SS PACK MIX ORI', 45000],
  ['SS PACK SAPI ORI', 35000],
  ['SS PACK AYAM ORI', 30000],
  ['Shawarmie Ayam', 27000],
  ['Shawarmie Sapi', 30000],
  ['SHAWARMIE DUO VARIAN', 46000],
  ['PAKET SUKAcita Fitri', 75000],
  ['PAKET SUKAcita Lebaran', 140000],
  ['PAKET SUKAcita Raya', 178000],
  ['SUKA PILDUN', 83200],
  ['PAKET JUARA', 83000],
  ['PAKET NOBAR', 84000],
];

function muatEnv(p) {
  for (const line of fs.readFileSync(p, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

async function main() {
  const args = process.argv.slice(2);
  const envPath = args[args.indexOf('--env') + 1];
  const apply = args.includes('--apply');
  muatEnv(envPath);
  const { createClient } = require('@supabase/supabase-js');
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });

  const namaArsip = MENU.map(([n]) => n + SUFIKS);
  const { data: ada, error } = await sb.from('menu_items').select('id, name').in('name', namaArsip);
  if (error) throw new Error(error.message);
  const sudah = new Map(ada.map((m) => [m.name, m.id]));
  const baru = MENU.filter(([n]) => !sudah.has(n + SUFIKS)).map(([n, harga]) => ({
    name: n + SUFIKS, price: harga, description: DESKRIPSI, category_id: null,
    is_available: false, is_hidden_pos: true, is_available_online: false,
    tampil_di_app: false, is_published_order_online: false,
  }));
  console.log(`Sudah ada: ${sudah.size}, akan dibuat: ${baru.length}`);
  if (apply && baru.length) {
    const { data, error: e } = await sb.from('menu_items').insert(baru).select('id, name');
    if (e) throw new Error(e.message);
    data.forEach((m) => sudah.set(m.name, m.id));
  }
  const peta = Object.fromEntries(MENU.map(([n]) => [n, sudah.get(n + SUFIKS) || null]));
  console.log(JSON.stringify(peta, null, 1));
  if (!apply) console.log('UJI COBA — tambah --apply untuk membuat.');
  else fs.writeFileSync(path.join(require('os').tmpdir(), 'pawoon-menu-arsip.json'), JSON.stringify(peta, null, 1));
}
main().catch((e) => { console.error('GAGAL:', e.message); process.exit(1); });
