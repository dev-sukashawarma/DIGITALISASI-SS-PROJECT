// Meringkas baris Pawoon per struk menjadi "order ringkasan":
//   1 order = 1 outlet × 1 tanggal × 1 channel × 1 status (OK / VOID)
//   1 item  = 1 menu (× channel item) di dalam order itu, qty & nilai dijumlah.
// Lihat docs/superpowers/plans/2026-12-21-inject-pawoon-januari-juni-2026.md.
'use strict';

// Keputusan owner 29 Jul 2026: menu ini SELALU TikTok Go, apa pun outlet & prefixnya.
const SELALU_TIKTOK_GO = new Set([
  'Best Seller 2', 'Best Seller (Mix Jumbo)', 'SHAWARMA DUO COMBO', 'TRIPLE COMBO',
  'Suka duo Favorite', 'SUKA TRIPLE FAVORIT', 'SHAWARMIE DUO VARIAN', 'MIX CHEESE COMBO',
  'SUKA PREMIUS KRISPY', 'PAKET NONGKI 1', 'PAKET NONGKI 2', 'PAKET SPESIAL SUKA LOVERS',
  'DOUBLE SUKA', 'MEGABITE COMBO', 'PAKET MOOD', 'TRIPLE SERU', 'PAKET NIKMAT', 'PAKET COUPLE',
]);

const CHANNEL = {
  OFF: { kode: 'OFF', channel: 'pos', sales_source: 'pos', label: 'Offline' },
  // sales_source 'food_apps' ditolak orders_sales_source_check; laporan membaca
  // channel lebih dulu, dan getChannel('food_apps') = "Food Apps" generik.
  FA: { kode: 'FA', channel: 'food_apps', sales_source: 'pos', label: 'Food Apps' },
  TTG: { kode: 'TTG', channel: 'tiktokgo', sales_source: 'tiktok', label: 'TikTok Go' },
};

/**
 * Baris produk Pawoon → item atau dilewati.
 * Modifier "+ …" harga 0 = catatan pesanan (qty-nya menggandakan induk) → buang.
 * Modifier berbayar (" + EXTRA KEJU") = barang terjual → item (tanpa "+").
 */
function putuskanBaris(produk, harga, qty) {
  const nama = (produk || '').trim();
  if (!nama) return { aksi: 'lewati', alasan: 'kosong' };
  if (nama.startsWith('+')) {
    if (Math.abs(harga || 0) * Math.abs(qty || 0) === 0) return { aksi: 'lewati', alasan: 'modifier-gratis' };
    return { aksi: 'item', nama: nama.replace(/^\+\s*/, '').trim() };
  }
  return { aksi: 'item', nama };
}

function channelItem(produk, kategori, namaSistem) {
  if (produk.startsWith('FOOD APPS') || kategori === 'FOOD APPS') return 'food_apps';
  if (produk.startsWith('BEST SELLER') || kategori === 'SS TIKTOK GO') return 'tiktok_go';
  if (namaSistem && SELALU_TIKTOK_GO.has(namaSistem)) return 'tiktok_go';
  return 'offline';
}

function kunciChannelStruk(channels) {
  if (channels.has('food_apps')) return 'FA';
  if (channels.has('tiktok_go')) return 'TTG';
  return 'OFF';
}

/**
 * @param baris  hasil parse.bacaFile().baris (boleh gabungan beberapa file)
 * @param peta   { outlet: {kodePawoon: {nama_db}}, item: {namaPawoon: {system_id|null, system_name|name}} }
 */
function ringkas(baris, peta) {
  const outletBelum = new Map();
  const itemBelum = new Map();
  const struk = new Map();

  for (const b of baris) {
    const o = peta.outlet[b.outletKode];
    if (!o) {
      const x = outletBelum.get(b.outletKode) || { kode: b.outletKode, nama: b.outletNama, baris: 0 };
      x.baris++; outletBelum.set(b.outletKode, x);
      continue;
    }
    const s = struk.get(b.outletKode + "|" + b.struk) || {
      struk: b.struk, outletKode: b.outletKode, tanggal: b.tanggal, void: false,
      total: 0, channels: new Set(), item: [],
    };
    if (s.tanggal !== b.tanggal) {
      throw new Error(`Struk ${b.struk} muncul di tanggal berbeda (outlet ${b.outletKode})`);
    }
    const st = b.status.toLowerCase();
    if (st === 'void' || st === 'refund') s.void = true;
    if (b.total !== null) s.total += b.total;
    struk.set(b.outletKode + "|" + b.struk, s);

    const kep = putuskanBaris(b.produk, b.harga, b.qty);
    if (kep.aksi === 'lewati') continue;
    const m = peta.item[kep.nama];
    if (!m) {
      const x = itemBelum.get(kep.nama) || { nama: kep.nama, kategori: b.kategori, qty: 0, nilai: 0 };
      x.qty += Math.abs(b.qty); x.nilai += Math.abs(b.kotor); itemBelum.set(kep.nama, x);
      continue;
    }
    const namaSistem = m.name || m.system_name || kep.nama;
    const ch = channelItem(b.produk, b.kategori, namaSistem);
    s.channels.add(ch);
    s.item.push({ menu_item_id: m.system_id || null, menu_item_name: namaSistem, channel: ch, qty: Math.abs(b.qty), nilai: Math.abs(b.kotor) });
  }

  const order = new Map();
  for (const s of struk.values()) {
    const ch = kunciChannelStruk(s.channels);
    const stat = s.void ? 'VOID' : 'OK';
    const kunci = `PAWOON-RINGKAS-${s.outletKode}-${s.tanggal.replace(/-/g, '')}-${ch}-${stat}`;
    const o = order.get(kunci) || {
      external_order_id: kunci, outletKode: s.outletKode, outlet_nama_db: peta.outlet[s.outletKode].nama_db,
      tanggal: s.tanggal, kodeChannel: ch, status: s.void ? 'cancelled' : 'completed',
      jumlahStruk: 0, totalBertanda: 0, item: new Map(),
    };
    o.jumlahStruk++;
    o.totalBertanda += s.total;
    for (const it of s.item) {
      const k = `${it.menu_item_id || 'nama:' + it.menu_item_name}|${it.channel}`;
      const x = o.item.get(k) || { menu_item_id: it.menu_item_id, menu_item_name: it.menu_item_name, channel: it.channel, quantity: 0, subtotal: 0 };
      x.quantity += it.qty; x.subtotal += it.nilai;
      o.item.set(k, x);
    }
    order.set(kunci, o);
  }

  const hasil = [...order.values()].map((o) => {
    const c = CHANNEL[o.kodeChannel];
    const item = [...o.item.values()].filter((x) => x.quantity > 0).map((x) => ({
      ...x, unit_price: Math.round((x.subtotal / x.quantity) * 100) / 100,
    }));
    return {
      external_order_id: o.external_order_id,
      outletKode: o.outletKode,
      outlet_nama_db: o.outlet_nama_db,
      tanggal: o.tanggal,
      kodeChannel: o.kodeChannel,
      source: 'pos',
      channel: c.channel,
      sales_source: c.sales_source,
      status: o.status,
      payment_method: null,
      // Nilai Total Pawoon sudah net. Void bernilai negatif di Pawoon → disimpan
      // positif; trigger handle_void_order lalu menolkan total order batal.
      total_amount: Math.abs(o.totalBertanda),
      totalBertanda: o.totalBertanda,
      customer_name: 'Pawoon Import',
      created_at: `${o.tanggal}T12:00:00+07:00`,
      notes: `Ringkasan Pawoon ${o.tanggal} — ${o.jumlahStruk} struk — ${c.label}` +
        (o.kodeChannel === 'FA' ? ' (GoFood/GrabFood/ShopeeFood tidak dibedakan di Pawoon)' : '') +
        (o.status === 'cancelled' ? ' — VOID' : ''),
      jumlahStruk: o.jumlahStruk,
      items: item,
    };
  }).sort((a, b) => a.external_order_id.localeCompare(b.external_order_id));

  return { order: hasil, outletBelum: [...outletBelum.values()], itemBelum: [...itemBelum.values()].sort((a, b) => b.nilai - a.nilai), jumlahStruk: struk.size };
}

module.exports = { ringkas, putuskanBaris, channelItem, kunciChannelStruk, SELALU_TIKTOK_GO, CHANNEL };
