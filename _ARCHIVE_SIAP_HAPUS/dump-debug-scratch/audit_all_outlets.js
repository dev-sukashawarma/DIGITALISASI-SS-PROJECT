const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');

const env = fs.readFileSync('apps/admin-dashboard/.env.local', 'utf8');
const url = env.match(/NEXT_PUBLIC_SUPABASE_URL=([^\r\n]+)/)?.[1];
const key = env.match(/SUPABASE_SERVICE_ROLE_KEY=([^\r\n]+)/)?.[1] || env.match(/NEXT_PUBLIC_SUPABASE_ANON_KEY=([^\r\n]+)/)?.[1];
const sb = createClient(url, key);

async function checkAllOutlets() {
  const { data: outlets } = await sb.from('outlets').select('id, name, type').order('name');
  
  // Ambil semua settlement September 2026
  let allSettlements = [];
  const PAGE_SIZE = 1000;
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const { data, error } = await sb.from('platform_settlements')
      .select('*')
      .gte('tanggal', '2026-09-01')
      .lte('tanggal', '2026-09-30')
      .range(offset, offset + PAGE_SIZE - 1);
    if (error) {
      console.error(error);
      break;
    }
    allSettlements.push(...(data || []));
    if (!data || data.length < PAGE_SIZE) break;
  }

  console.log('Total settlements loaded:', allSettlements.length);

  const outletMap = {};
  for (const o of outlets) {
    if (o.type === 'marketplace') continue;
    outletMap[o.id] = {
      id: o.id,
      name: o.name,
      type: o.type || 'cabang',
      gross: 0,
      promo: 0,
      comm: 0,
      net: 0,
      byPlat: {}
    };
  }

  for (const s of allSettlements) {
    const o = outletMap[s.outlet_id];
    if (!o) continue;
    const gross = Number(s.omzet_kotor) || 0;
    const promo = Number(s.promo_merchant) || 0;
    const comm = Number(s.commission) || 0;
    const net = gross - promo - comm;
    o.gross += gross;
    o.promo += promo;
    o.comm += comm;
    o.net += net;

    const plat = (s.platform || 'other').toLowerCase();
    if (!o.byPlat[plat]) o.byPlat[plat] = { gross: 0, promo: 0, comm: 0, net: 0, count: 0 };
    o.byPlat[plat].count++;
    o.byPlat[plat].gross += gross;
    o.byPlat[plat].promo += promo;
    o.byPlat[plat].comm += comm;
    o.byPlat[plat].net += net;
  }

  const results = Object.values(outletMap)
    .filter(o => o.gross > 0)
    .sort((a, b) => b.gross - a.gross);

  console.log('\n========================================================================================');
  console.log('REKAP SETTLEMENT RESMI SEMUA CABANG OUTLET (SEPTEMBER 2026)');
  console.log('========================================================================================\n');

  console.log('| No | Cabang Outlet | Tipe | Omzet Gross | Diskon Resto (%) | Komisi Platform (%) | Net Masuk Bank (%) |');
  console.log('|---|---|---|---|---|---|---|');
  results.forEach((r, idx) => {
    const promoRate = r.gross > 0 ? (r.promo / r.gross * 100).toFixed(1) : '0.0';
    const commRate = r.gross > 0 ? (r.comm / r.gross * 100).toFixed(1) : '0.0';
    const netRate = r.gross > 0 ? (r.net / r.gross * 100).toFixed(1) : '0.0';
    console.log(`| ${idx + 1} | ${r.name} | ${r.type} | Rp ${r.gross.toLocaleString('id-ID')} | Rp ${r.promo.toLocaleString('id-ID')} (${promoRate}%) | Rp ${r.comm.toLocaleString('id-ID')} (${commRate}%) | Rp ${r.net.toLocaleString('id-ID')} (${netRate}%) |`);
  });

  const grandGross = results.reduce((a, b) => a + b.gross, 0);
  const grandPromo = results.reduce((a, b) => a + b.promo, 0);
  const grandComm = results.reduce((a, b) => a + b.comm, 0);
  const grandNet = results.reduce((a, b) => a + b.net, 0);

  console.log('\n========================================================================================');
  console.log(`TOTAL KESELURUHAN (${results.length} OUTLET):`);
  console.log(`- Omzet Gross Online: Rp ${grandGross.toLocaleString('id-ID')}`);
  console.log(`- Diskon Promo Resto (Toko): Rp ${grandPromo.toLocaleString('id-ID')} (${(grandPromo/grandGross*100).toFixed(1)}%)`);
  console.log(`- Komisi & Admin Platform: Rp ${grandComm.toLocaleString('id-ID')} (${(grandComm/grandGross*100).toFixed(1)}%)`);
  console.log(`- Net Bersih Masuk Bank: Rp ${grandNet.toLocaleString('id-ID')} (${(grandNet/grandGross*100).toFixed(1)}%)`);
  console.log('========================================================================================\n');

  // Breakdown platform per outlet for top 5 outlets
  console.log('--- RINCIAN PLATFORM 5 OUTLET TERBESAR ---');
  results.slice(0, 5).forEach(r => {
    console.log(`\n* ${r.name} (Gross: Rp ${r.gross.toLocaleString('id-ID')})`);
    for (const [p, v] of Object.entries(r.byPlat)) {
      const pCommRate = v.gross > 0 ? (v.comm / v.gross * 100).toFixed(1) : '0.0';
      const pPromoRate = v.gross > 0 ? (v.promo / v.gross * 100).toFixed(1) : '0.0';
      console.log(`  - ${p.toUpperCase()} (${v.count} hr): Gross=Rp ${v.gross.toLocaleString('id-ID')} | Promo=Rp ${v.promo.toLocaleString('id-ID')} (${pPromoRate}%) | Comm=Rp ${v.comm.toLocaleString('id-ID')} (${pCommRate}%) | Net=Rp ${v.net.toLocaleString('id-ID')}`);
    }
  });
}

checkAllOutlets();
