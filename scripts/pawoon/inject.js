#!/usr/bin/env node
// Inject ringkasan penjualan Pawoon (Jan–Jun 2026) ke orders/order_items.
//
//   node scripts/pawoon/inject.js --file "<xls>" [--file …] [--bulan 2026-01] [--apply]
//
// Tanpa --apply = UJI COBA: baca Excel, ringkas, cocokkan ke DB (baca saja),
// cetak laporan. Tidak menulis apa pun.
// Dengan --apply: menulis order ringkasan yang belum ada (idempoten lewat
// external_order_id). Jalankan di luar jam operasional.
//
// Env: SUPABASE_URL/NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY, atau
// --env <path .env.local>. Kunci tidak pernah dicetak.
// Plan: docs/superpowers/plans/2026-12-21-inject-pawoon-januari-juni-2026.md
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { bacaFile } = require('./lib/parse');
const { ringkas } = require('./lib/ringkas');

const ROOT = path.resolve(__dirname, '..', '..');

function argumen(argv) {
  const a = { file: [], apply: false, bulan: null, env: null, batch: 25, jeda: 300 };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    if (k === '--file') a.file.push(argv[++i]);
    else if (k === '--bulan') a.bulan = argv[++i];
    else if (k === '--env') a.env = argv[++i];
    else if (k === '--batch') a.batch = parseInt(argv[++i], 10);
    else if (k === '--jeda') a.jeda = parseInt(argv[++i], 10);
    else if (k === '--apply') a.apply = true;
    else throw new Error(`Argumen tak dikenal: ${k}`);
  }
  if (a.file.length === 0) throw new Error('Minimal satu --file');
  return a;
}

function muatEnv(p) {
  if (!p || !fs.existsSync(p)) return;
  for (const line of fs.readFileSync(p, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

const rp = (n) => 'Rp' + Math.round(n).toLocaleString('id-ID');
const tidur = (ms) => new Promise((r) => setTimeout(r, ms));

function muatPeta() {
  const outlet = JSON.parse(fs.readFileSync(path.join(__dirname, 'mapping', 'outlet_map.json'), 'utf8'));
  delete outlet._catatan;
  const juli = JSON.parse(fs.readFileSync(path.join(ROOT, 'apps', 'admin-dashboard', 'src', 'data', 'pawoon_item_map.json'), 'utf8')).mapping;
  const tambahan = JSON.parse(fs.readFileSync(path.join(__dirname, 'mapping', 'item_map_jan_jun.json'), 'utf8')).mapping;
  delete tambahan._menu_sudah_dihapus;
  return { outlet, item: { ...juli, ...tambahan } };
}

async function ambilSemua(q) {
  const hasil = [];
  for (let dari = 0; ; dari += 1000) {
    const { data, error } = await q().range(dari, dari + 999);
    if (error) throw new Error(error.message);
    hasil.push(...data);
    if (data.length < 1000) return hasil;
  }
}

async function main() {
  const a = argumen(process.argv.slice(2));

  // 1. Baca & cocokkan tiap file dengan Grand Total-nya.
  const semua = [];
  for (const f of a.file) {
    const { baris, sheets, grandTotal } = bacaFile(f);
    const strukTotal = new Map();
    for (const b of baris) if (b.total !== null) strukTotal.set(b.struk, (strukTotal.get(b.struk) || 0) + b.total);
    const jumlah = [...strukTotal.values()].reduce((s, x) => s + x, 0);
    const cocok = grandTotal && grandTotal.total === jumlah;
    console.log(`File ${path.basename(f)}: ${sheets.map((s) => `${s.sheet}=${s.baris}`).join(', ')} baris; Σ Total ${rp(jumlah)} vs Grand Total ${grandTotal ? rp(grandTotal.total) : '-'} ${cocok ? 'COCOK' : 'TIDAK COCOK'}`);
    if (!cocok) throw new Error('Σ Total tidak sama dengan Grand Total — berhenti.');
    semua.push(...baris);
  }

  // 2. Ringkas.
  const peta = muatPeta();
  const r = ringkas(semua, peta);
  if (r.outletBelum.length || r.itemBelum.length) {
    console.log('\nBELUM TERPETAKAN — lengkapi scripts/pawoon/mapping/*.json dulu:');
    r.outletBelum.forEach((o) => console.log(`  outlet ${o.kode} "${o.nama}" (${o.baris} baris)`));
    r.itemBelum.forEach((x) => console.log(`  menu "${x.nama}" [${x.kategori}] qty ${x.qty}, ${rp(x.nilai)}`));
    process.exit(1);
  }
  let order = r.order;
  if (a.bulan) order = order.filter((o) => o.tanggal.startsWith(a.bulan));

  // 3. Cocokkan ke DB (baca saja).
  muatEnv(a.env || path.join(ROOT, 'apps', 'admin-dashboard', '.env.local'));
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY tidak ada (pakai --env).');
  const { createClient } = require('@supabase/supabase-js');
  const sb = createClient(url, key, { auth: { persistSession: false } });

  const { data: outlets, error: eO } = await sb.from('outlets').select('id, name, status, type');
  if (eO) throw new Error(eO.message);
  const outletId = new Map(outlets.map((o) => [o.name, o]));
  for (const nama of new Set(order.map((o) => o.outlet_nama_db))) {
    const o = outletId.get(nama);
    if (!o) throw new Error(`Outlet DB "${nama}" tidak ditemukan`);
    if (o.status === 'pending') throw new Error(`Outlet "${nama}" berstatus Persiapan — trigger akan menolak`);
    if (o.type === 'test') throw new Error(`Outlet "${nama}" adalah outlet tes`);
  }
  const menuIds = [...new Set(order.flatMap((o) => o.items.map((i) => i.menu_item_id)).filter(Boolean))];
  const { data: menus, error: eM } = await sb.from('menu_items').select('id').in('id', menuIds);
  if (eM) throw new Error(eM.message);
  const adaMenu = new Set(menus.map((m) => m.id));
  const menuHilang = menuIds.filter((id) => !adaMenu.has(id));
  if (menuHilang.length) throw new Error(`menu_item_id di mapping tidak ada di DB: ${menuHilang.join(', ')}`);

  const sudah = new Set((await ambilSemua(() => sb.from('orders').select('external_order_id')
    .like('external_order_id', 'PAWOON-RINGKAS-%').order('external_order_id'))).map((o) => o.external_order_id));
  const baru = order.filter((o) => !sudah.has(o.external_order_id));

  // 4. Laporan.
  const perBulan = new Map();
  for (const o of order) {
    const k = o.tanggal.slice(0, 7);
    const x = perBulan.get(k) || { order: 0, item: 0, struk: 0, ch: {} };
    x.order++; x.item += o.items.length; x.struk += o.jumlahStruk;
    const c = (x.ch[o.kodeChannel + (o.status === 'cancelled' ? '-VOID' : '')] ||= { struk: 0, total: 0, item: 0 });
    c.struk += o.jumlahStruk; c.total += o.totalBertanda; c.item += o.items.reduce((s, i) => s + i.subtotal, 0);
    perBulan.set(k, x);
  }
  console.log('\nRINGKASAN');
  for (const [k, x] of [...perBulan].sort()) {
    console.log(`${k}: ${x.struk} struk asli → ${x.order} order ringkasan, ${x.item} baris item`);
    for (const [c, v] of Object.entries(x.ch).sort()) console.log(`   ${c.padEnd(8)} ${String(v.struk).padStart(6)} struk  Total ${rp(v.total).padStart(16)}  Σ item ${rp(v.item).padStart(16)}`);
  }
  const perOutlet = new Map();
  for (const o of order) {
    const k = `${o.tanggal.slice(0, 7)} ${o.outlet_nama_db}`;
    const x = perOutlet.get(k) || { struk: 0, total: 0 };
    x.struk += o.jumlahStruk; x.total += o.totalBertanda; perOutlet.set(k, x);
  }
  console.log('\nPER OUTLET (NET = Success − Void)');
  for (const [k, x] of [...perOutlet].sort()) console.log(`   ${k.padEnd(48)} ${String(x.struk).padStart(6)} struk  ${rp(x.total).padStart(16)}`);
  console.log(`\nSudah ada di DB: ${order.length - baru.length} order; akan ditulis: ${baru.length} order, ${baru.reduce((s, o) => s + o.items.length, 0)} item.`);

  const laporan = path.join(require('os').tmpdir(), `pawoon-ringkas-${a.bulan || 'semua'}.json`);
  fs.writeFileSync(laporan, JSON.stringify(order, null, 1));
  console.log(`Detail order ringkasan: ${laporan}`);

  if (!a.apply) { console.log('\nUJI COBA — tidak ada yang ditulis. Tambah --apply untuk menulis.'); return; }

  // 5. Tulis.
  let ok = 0;
  for (let i = 0; i < baru.length; i += a.batch) {
    const potong = baru.slice(i, i + a.batch).map((o) => ({ ...o, id: crypto.randomUUID() }));
    const rowsO = potong.map((o) => ({
      id: o.id, external_order_id: o.external_order_id, outlet_id: outletId.get(o.outlet_nama_db).id,
      source: o.source, channel: o.channel, sales_source: o.sales_source, status: o.status,
      payment_method: null, total_amount: o.total_amount, customer_name: o.customer_name,
      notes: o.notes, created_at: o.created_at, updated_at: o.created_at,
    }));
    const rowsI = potong.flatMap((o) => o.items.map((it) => ({
      order_id: o.id, menu_item_id: it.menu_item_id, menu_item_name: it.menu_item_name,
      quantity: it.quantity, unit_price: it.unit_price, subtotal: it.subtotal, channel: it.channel,
      created_at: o.created_at,
    })));
    const { error: e1 } = await sb.from('orders').insert(rowsO);
    if (e1) throw new Error(`Gagal insert orders batch ${i}: ${e1.message}`);
    const { error: e2 } = await sb.from('order_items').insert(rowsI);
    if (e2) {
      await sb.from('orders').delete().in('id', rowsO.map((o) => o.id));
      throw new Error(`Gagal insert order_items batch ${i} (order batch ini dihapus lagi): ${e2.message}`);
    }
    ok += potong.length;
    process.stdout.write(`\r  ditulis ${ok}/${baru.length}`);
    await tidur(a.jeda);
  }
  console.log('\nSelesai.');
}

main().catch((e) => { console.error('\nGAGAL:', e.message); process.exit(1); });
