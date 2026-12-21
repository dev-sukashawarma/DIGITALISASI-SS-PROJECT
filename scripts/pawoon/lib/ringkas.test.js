'use strict';
// node --test scripts/pawoon/lib/
const test = require('node:test');
const assert = require('node:assert/strict');
const { ringkas, putuskanBaris, channelItem } = require('./ringkas');
const { tanggalWib } = require('./parse');

const peta = {
  outlet: { 'OT-1': { nama_db: 'SUKA SHAWARMA A' } },
  item: {
    'SAPI BESAR': { system_id: 'm-sapi', system_name: 'Original Sapi Besar' },
    'FOOD APPS SAPI BESAR': { system_id: 'm-sapi', system_name: 'Original Sapi Besar' },
    'EXTRA KEJU': { system_id: 'm-keju', system_name: 'Extra Keju' },
    'ORI DUO COMBO': { system_id: 'm-duo', system_name: 'SHAWARMA DUO COMBO' },
    'TRIPLE COMBO': { system_id: 'm-tri', name: 'TRIPLE COMBO' },
    'PAKET RAMADAN COMBO': { system_id: null, system_name: 'PAKET RAMADAN COMBO', tanpa_menu: true },
  },
};

const b = (o) => ({ outletKode: 'OT-1', outletNama: 'A', tanggal: '2026-01-05', status: 'Success', kategori: '', qty: 1, harga: 0, kotor: 0, total: null, ...o });

test('tanggal Pawoon dd-mm-yyyy dan yyyy-mm-dd', () => {
  assert.equal(tanggalWib('31-01-2026 22:33:30'), '2026-01-31');
  assert.equal(tanggalWib('5/2/2026 08:00'), '2026-02-05');
  assert.equal(tanggalWib('2026-01-31 10:00:00'), '2026-01-31');
});

test('modifier gratis dibuang, modifier berbayar jadi item', () => {
  assert.equal(putuskanBaris('+ Tidak pedas', 0, 3).aksi, 'lewati');
  assert.deepEqual(putuskanBaris(' + EXTRA KEJU', 7000, 1), { aksi: 'item', nama: 'EXTRA KEJU' });
  assert.equal(putuskanBaris('', 0, 0).aksi, 'lewati');
});

test('channel per baris + menu wajib TikTok Go', () => {
  assert.equal(channelItem('FOOD APPS SAPI BESAR', 'FOOD APPS', 'Original Sapi Besar'), 'food_apps');
  assert.equal(channelItem('ORI DUO COMBO', 'SS TIKTOK GO', 'SHAWARMA DUO COMBO'), 'tiktok_go');
  assert.equal(channelItem('TRIPLE COMBO', '', 'TRIPLE COMBO'), 'tiktok_go');
  assert.equal(channelItem('SAPI BESAR', 'SHAWARMA ORIGINAL SAPI', 'Original Sapi Besar'), 'offline');
});

test('struk diringkas per outlet×tanggal×channel×status; Σ nilai terjaga', () => {
  const baris = [
    b({ struk: 'S1', produk: 'SAPI BESAR', qty: 2, harga: 35000, kotor: 70000, total: 77000 }),
    b({ struk: 'S1', produk: '+ EXTRA KEJU', qty: 1, harga: 7000, kotor: 7000 }),
    b({ struk: 'S1', produk: '+ Tidak pedas', qty: 2 }),
    b({ struk: 'S2', produk: 'SAPI BESAR', qty: 1, harga: 35000, kotor: 35000, total: 35000 }),
    b({ struk: 'S3', produk: 'FOOD APPS SAPI BESAR', kategori: 'FOOD APPS', qty: 1, harga: 42000, kotor: 42000, total: 42000 }),
    b({ struk: 'S4', produk: 'ORI DUO COMBO', kategori: 'SS TIKTOK GO', qty: 1, harga: 46000, kotor: 46000, total: 46000 }),
    b({ struk: 'S5', status: 'Void', produk: 'SAPI BESAR', qty: -1, harga: -35000, kotor: -35000, total: -35000 }),
    b({ struk: 'S6', produk: 'PAKET RAMADAN COMBO', kategori: 'SS TIKTOK GO', qty: 15, harga: 55000, kotor: 825000, total: 825000 }),
    b({ struk: 'S7', tanggal: '2026-01-06', produk: 'SAPI BESAR', qty: 1, harga: 35000, kotor: 35000, total: 35000 }),
  ];
  const r = ringkas(baris, peta);
  assert.equal(r.itemBelum.length, 0);
  assert.equal(r.jumlahStruk, 7);
  const k = (s) => r.order.find((o) => o.external_order_id === `PAWOON-RINGKAS-OT-1-${s}`);

  const off = k('20260105-OFF-OK');
  assert.equal(off.jumlahStruk, 2);
  assert.equal(off.total_amount, 112000);
  assert.equal(off.channel, 'pos');
  const sapi = off.items.find((i) => i.menu_item_id === 'm-sapi');
  assert.deepEqual([sapi.quantity, sapi.subtotal, sapi.unit_price], [3, 105000, 35000]);
  assert.equal(off.items.find((i) => i.menu_item_id === 'm-keju').quantity, 1);
  assert.equal(off.items.length, 2);

  const fa = k('20260105-FA-OK');
  assert.deepEqual([fa.channel, fa.sales_source, fa.items[0].channel], ['food_apps', 'pos', 'food_apps']);
  assert.match(fa.notes, /tidak dibedakan/);

  const ttg = k('20260105-TTG-OK');
  assert.deepEqual([ttg.channel, ttg.sales_source, ttg.jumlahStruk], ['tiktokgo', 'tiktok', 2]);
  const ram = ttg.items.find((i) => i.menu_item_name === 'PAKET RAMADAN COMBO');
  assert.deepEqual([ram.menu_item_id, ram.quantity], [null, 15]);

  const v = k('20260105-OFF-VOID');
  assert.deepEqual([v.status, v.total_amount, v.totalBertanda, v.items[0].quantity], ['cancelled', 35000, -35000, 1]);

  assert.ok(k('20260106-OFF-OK'));
  const net = r.order.reduce((s, o) => s + o.totalBertanda, 0);
  assert.equal(net, 77000 + 35000 + 42000 + 46000 - 35000 + 825000 + 35000);
});

test('outlet & menu belum terpetakan dilaporkan, tidak diam-diam dibuang', () => {
  const r = ringkas([
    b({ struk: 'X1', outletKode: 'OT-9', produk: 'SAPI BESAR', total: 1 }),
    b({ struk: 'X2', produk: 'MENU BARU', qty: 2, kotor: 20000, total: 20000 }),
  ], peta);
  assert.equal(r.outletBelum[0].kode, 'OT-9');
  assert.equal(r.itemBelum[0].nama, 'MENU BARU');
});
