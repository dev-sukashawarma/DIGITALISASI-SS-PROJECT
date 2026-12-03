'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast as sonnerToast } from 'sonner';
import { AlertTriangle, CheckCircle2, ClipboardCheck, ExternalLink, FileEdit, Save, Search } from 'lucide-react';
import { AppModal } from '@/components/common/AppModal';
import { useBahanBaku } from '@/hooks/useBahanBaku';
import { useStokBalance } from '@/hooks/useStokBalance';
import { useOpnameActions } from '@/hooks/useOpname';
import { useQuery } from '@tanstack/react-query';
import { fetchOutletsList } from '@/lib/queries/monitoring';
import { getBahanBakuSource } from '@suka/design-system';
import { computeSelisih, isSelisihFlagged } from '@/lib/stok/selisih';
import { isBahanOpname } from '@/lib/stok/opnameScope';
import { isSuspiciousZero } from '@/lib/stok/zeroGuard';
import { totalSubVendor, singleVendorBesar, filterResumableInputs, type SubVendorInput } from '@/lib/stok/opnameVendor';
import { convertBesarToGram, formatTriUnitSaldoFromGram } from '@/lib/format/compositeUnit';
import { createClient } from '@/lib/supabase';
import type { BahanBaku } from '@/types/stok';
import { sembunyikanKolomBesar, adaSatuanKecil } from '@/lib/stok/satuanOpname';
import { saringDraftBasi, bacaDraftOpnameLokal, type DraftOpnameLokal } from '@/lib/stok/draftOpnameLokal';
import { getTodayWIB } from '@/lib/stok/opnameDate';
import { isIsianTerisi, aturNilaiIsian, bersihkanIsian, bahanDikosongkan, type IsianSatuan } from '@/lib/stok/isianOpname';
import { checkPendingSuratJalanAction, fetchPemakaianPosOpnameAction } from '@/app/actions/opname';

/** Baris vendor untuk satu bahan multi-vendor, dari RPC `saldo_vendor_gudang`. */
interface VendorInfo {
  vendor_id: string;
  vendor_nama: string;
}

/**
 * Gudang Pusat (HQ) -- satu-satunya outlet yang memegang saldo per vendor.
 * Dikunci ke id, bukan ke nama: `GUDANG SS ONLINE` juga memuat kata "GUDANG".
 * Sumber yang sama dipakai `gudang_pusat_id()` di DB.
 */
const GUDANG_PUSAT_ID = 'd23e11b3-23f1-4f9a-b428-cc73e1aa9b90';

const TIMEOUT_MS = 60000;
async function withTimeout<T>(promise: Promise<T>, ms: number, actionName: string): Promise<T> {
  let timer: NodeJS.Timeout;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`Koneksi lambat/terputus (${actionName} melebihi batas waktu ${ms/1000}s). Silakan periksa jaringan Anda.`)), ms);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => clearTimeout(timer));
}

const CATEGORY_LABELS: Record<string, string> = {
  all: 'Semua',
  'FOOD & BEVERAGE': 'Food & Beverage',
  'BUMBU': 'Bumbu',
  'PACKAGING': 'Packaging',
  'OPERASIONAL': 'Operasional',
};

function calculateTotalFisik(b: BahanBaku, input: { besar?: string; tengah?: string; kecil?: string }) {
  const besar = Number(input.besar || 0);
  const tengah = Number(input.tengah || 0);
  const kecil = Number(input.kecil || 0);
  
  const unitBesarInKecil = b.faktor_tampilan || 1;
  const unitTengahInKecil = b.faktor_tengah ? unitBesarInKecil / b.faktor_tengah : 1;

  if (b.satuan_tengah && adaSatuanKecil(b)) {
    return (besar * unitBesarInKecil) + (tengah * unitTengahInKecil) + kecil;
  } else if (adaSatuanKecil(b)) {
    return (besar * unitBesarInKecil) + kecil;
  }
  return besar;
}

function formatRawInput(b: BahanBaku, input: { besar?: string; tengah?: string; kecil?: string }) {
  const parts = [];
  if (input.besar && Number(input.besar) > 0) parts.push(`${input.besar} ${b.satuan}`);
  if (b.satuan_tengah && input.tengah && Number(input.tengah) > 0) parts.push(`${input.tengah} ${b.satuan_tengah}`);
  if (adaSatuanKecil(b) && input.kecil && Number(input.kecil) > 0) parts.push(`${input.kecil} ${b.satuan_kecil}`);
  return parts.length > 0 ? parts.join(' + ') : `0 ${b.satuan}`;
}

function formatSystemQty(b: BahanBaku, totalSmallestQty: number) {
  return formatTriUnitSaldoFromGram(
    totalSmallestQty,
    b.satuan,
    b.satuan_tengah,
    b.faktor_tengah,
    b.satuan_kecil,
    b.faktor_tampilan
  );
}

export function OpnameForm({ outletId, createdBy, role }: { outletId: string; createdBy: string; role?: string }) {
  const isKitchen = role === 'kitchen' || role === 'purchasing' || role === 'developer';
  const router = useRouter();
  // Segar: satuan bahan bisa diganti (Ganti Satuan) — form opname tak boleh memakai daftar basi.
  const { bahanBaku, error: bahanError, loading: isBahanLoading } = useBahanBaku({ segar: true });
  const { balances, loading: isBalanceLoading } = useStokBalance(outletId);
  const { createOrReuseDraft, fetchTodayDraft, upsertItems, finalize } = useOpnameActions();

  const { data: outlets } = useQuery({
    queryKey: ['monitoring', 'outlets', 'termasuk-persiapan'],
    queryFn: () => fetchOutletsList({ termasukPersiapan: true }),
    // Master outlet jarang berubah — tak perlu ditarik ulang tiap menit.
    staleTime: 10 * 60_000,
  });

  const { data: pendingSJRes } = useQuery({
    queryKey: ['pending-surat-jalan', outletId],
    queryFn: () => checkPendingSuratJalanAction(outletId),
    enabled: !!outletId,
    staleTime: 15000,
  });
  const pendingSuratJalans = pendingSJRes?.data || [];

  const { data: pakaiPosRes } = useQuery({
    queryKey: ['opname-pemakaian-pos', outletId],
    queryFn: () => fetchPemakaianPosOpnameAction(outletId),
    enabled: !!outletId,
    staleTime: 30000,
  });
  const pakaiPosByBahan = pakaiPosRes?.error ? null : (pakaiPosRes?.data ?? null);
  // `isGudang` (berbasis nama) HANYA untuk menyaring bahan bersumber Gudang
  // Pusat di daftar opname -- semantiknya sengaja tetap longgar.
  const isGudang = outlets?.find(o => o.id === outletId)?.nama?.toUpperCase().includes('GUDANG') ?? false;
  // Fitur hitung per-vendor HANYA milik Gudang Pusat, dikunci ke id: outlet lain
  // yang namanya memuat "GUDANG" (mis. GUDANG SS ONLINE) akan merender sub-baris
  // vendor lalu ditolak `simpan_hitung_vendor` ('Opname bukan milik Gudang
  // Pusat'), dan karena `saveVendorHitung` melempar, Simpan Draft MAUPUN
  // Finalisasi ikut gagal total.
  const isGudangPusat = outletId === GUDANG_PUSAT_ID;

  /**
   * Draft localStorage dibaca SEKALI saat form dibuka. `bacaDraftOpnameLokal`
   * membuang draft yang bukan milik hari ini (WIB) -- hitungan kemarin tak boleh
   * ikut dipulihkan lalu difinalisasi sebagai opname hari ini -- dan membersihkan
   * isian "" dari versi form lama (kosong = belum dihitung, bukan 0).
   */
  const [draftAwal] = useState<DraftOpnameLokal | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      return bacaDraftOpnameLokal(localStorage.getItem(`opname_draft_${outletId}`), getTodayWIB());
    } catch {
      return null;
    }
  });

  const [inputs, setInputs] = useState<Record<string, IsianSatuan>>(
    () => (draftAwal?.inputs as Record<string, IsianSatuan> | undefined) || {}
  );
  // State target khusus kitchen: menggantikan qty_fisik saat finalisasi
  const [targets, setTargets] = useState<Record<string, IsianSatuan>>(
    () => (draftAwal?.targets as Record<string, IsianSatuan> | undefined) || {}
  );

  const [notes, setNotes] = useState<string>(() => (typeof draftAwal?.notes === 'string' ? draftAwal.notes : ''));

  /**
   * Hitung fisik per vendor untuk bahan multi-vendor di Gudang Pusat (spec
   * §4.5). Kunci luar = bahan_baku_id, kunci dalam = vendor_id (vendor
   * induk, sama seperti yang dikembalikan `saldo_vendor_gudang`).
   *
   * Draft lama (sebelum fitur ini ada) tidak punya field `vendor` sama
   * sekali -- `bacaDraftOpnameLokal` mengembalikan peta kosong untuknya.
   */
  const [subInputs, setSubInputs] = useState<Record<string, Record<string, SubVendorInput>>>(
    () => (draftAwal?.vendor as Record<string, Record<string, SubVendorInput>> | undefined) || {}
  );

  // Waktu draft lokal mulai diisi (dibuatAt), tanggal WIB-nya (tanggal), dan batas ganti
  // satuan yang sudah disaring (batasAt), dibaca SEKALI saat form dibuka lalu ikut disimpan
  // di setiap auto-save. Draft lama tanpa dibuatAt memakai savedAt-nya, atau 0. Tanpa draft
  // (atau draft hari lain yang dibuang): sekarang.
  const [draftLokalMeta, setDraftLokalMeta] = useState<{ dibuatAt: number; tanggal: string; batasAt?: number }>(() => {
    const sekarang = Date.now();
    const hariIni = getTodayWIB();
    if (!draftAwal) return { dibuatAt: sekarang, tanggal: hariIni };
    const d = draftAwal;
    const dibuatAt = typeof d.dibuatAt === 'number' ? d.dibuatAt : typeof d.savedAt === 'number' ? d.savedAt : 0;
    return typeof d.batasAt === 'number' ? { dibuatAt, tanggal: hariIni, batasAt: d.batasAt } : { dibuatAt, tanggal: hariIni };
  });

  // Auto-save ke localStorage tiap kali input berubah
  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem(`opname_draft_${outletId}`, JSON.stringify({
        inputs, targets, notes, vendor: subInputs, savedAt: Date.now(), ...draftLokalMeta,
      }));
    }
  }, [inputs, targets, notes, subInputs, outletId, draftLokalMeta]);
  const [busy, setBusy] = useState(false);
  const [showUnfilledModal, setShowUnfilledModal] = useState(false);
  /**
   * Bahan yang hitungan fisiknya turun drastis dari catatan sistem.
   * Diisi tepat sebelum finalisasi; selama tidak kosong, modal konfirmasi
   * tampil dan finalisasi ditahan.
   *
   * Latar: 4 September 2026 di BNR, 24 bahan difinalisasi dengan angka 0 yang
   * memang diketik crew (bukan baris kosong) -- Rp1,2 juta stok terhapus dalam
   * satu klik. 16 di antaranya sudah ditandai `flagged`, tapi penanda itu dulu
   * cuma mengganti bunyi notifikasi, tidak menahan apa pun.
   */
  const [penurunanDrastis, setPenurunanDrastis] = useState<
    { id: string; nama: string; sistemText: string; fisikText: string; habisTotal: boolean; bolehLewati: boolean }[]
  >([]);

  const [searchTerm, setSearchTerm] = useState('');
  const [activeCategory, setActiveCategory] = useState('all');

  const showToast = (message: string, type: 'success' | 'warning' = 'success') => {
    const clean = message.replace(/^[⚠️🔴🟢✅⛔🚨]+\s*/u, '');
    if (type === 'warning') {
      sonnerToast.warning(clean, { duration: 5000 });
    } else {
      sonnerToast.success(clean, { duration: 4000 });
    }
  };

  // Isian draft untuk bahan yang satuannya diganti SESUDAH draft mulai diisi bermakna satuan
  // lama — buang dan minta crew hitung ulang. Dijalankan ulang setiap kali daftar bahan (yang
  // di-refetch berkala, lihat useBahanBaku({ segar })) membawa satuan_diganti_at baru, sehingga
  // tab yang tetap terbuka melewati ganti satuan ikut tertangani; batasAt mencegah isian yang
  // sudah diketik ulang terbuang lagi.
  const tandaGantiSatuan = bahanBaku.map((b) => `${b.id}:${b.satuan_diganti_at ?? ''}`).join('|');
  useEffect(() => {
    if (bahanBaku.length === 0) return;
    const { draft, dibuang } = saringDraftBasi(
      { ...draftLokalMeta, inputs, targets, vendor: subInputs },
      bahanBaku,
    );
    if (draft.batasAt !== draftLokalMeta.batasAt) {
      setDraftLokalMeta({ dibuatAt: draftLokalMeta.dibuatAt, tanggal: draftLokalMeta.tanggal, batasAt: draft.batasAt });
    }
    if (dibuang.length === 0) return;
    setInputs(draft.inputs as typeof inputs);
    setTargets(draft.targets as typeof targets);
    setSubInputs(draft.vendor as typeof subInputs);
    showToast(`⚠️ Satuan ${dibuang.join(', ')} baru diganti — hitung ulang bahan ini.`, 'warning');
  }, [tandaGantiSatuan]); // eslint-disable-line react-hooks/exhaustive-deps

  // Resume draft yang sudah tersimpan (via "Simpan Draft") saat form dibuka
  // ulang, supaya crew tidak harus mulai dari nol lagi.
  const [draftChecked, setDraftChecked] = useState(false);
  const [lastDraftSavedAt, setLastDraftSavedAt] = useState<string | null>(null);

  /**
   * Hasil resume yang sudah didapat dari server tapi BELUM diterapkan ke
   * `inputs` -- ditahan sampai daftar bahan multi-vendor (`vendorsByBahan`)
   * diketahui pasti (`vendorsLoaded`). Lihat efek "Terapkan resumedInputs..."
   * di bawah untuk alasannya (Task 8 fix round 1, temuan Penting).
   */
  const [pendingResumedInputs, setPendingResumedInputs] = useState<Record<string, { besar?: string; tengah?: string; kecil?: string }> | null>(null);

  useEffect(() => {
    if (draftChecked || isBahanLoading) return;
    let cancelled = false;
    (async () => {
      try {
        const draft = await fetchTodayDraft(outletId);
        if (!cancelled && draft) {
          const resumedInputs: Record<string, IsianSatuan> = {};
          const resumedTargets: Record<string, IsianSatuan> = {};
          for (const item of draft.opname_item || []) {
            try {
              const parsed = JSON.parse(String(item.catatan || '').replace(/^\[RAW\]\s*/, ''));
              // Draft dari versi form lama bisa memuat "" (kolom diketik lalu dihapus).
              // Dibersihkan: kosong = belum dihitung, jangan dipulihkan sebagai "terisi".
              const raw = bersihkanIsian(parsed?.raw);
              if (raw) resumedInputs[item.bahan_baku_id] = raw;
              const traw = bersihkanIsian(parsed?.traw);
              if (traw) resumedTargets[item.bahan_baku_id] = traw;
            } catch {
              // item lama dari sebelum fitur draft ada — tak bisa di-resume otomatis, lewati
            }
          }
          if (Object.keys(resumedInputs).length > 0) {
            // JANGAN setInputs langsung di sini -- lihat efek di bawah.
            // Resume server-side belum memulihkan sub-baris per vendor, jadi
            // menerapkan angka gabungan lama untuk bahan yang (ternyata)
            // multi-vendor akan menjebak angka itu tanpa rincian di baliknya.
            setPendingResumedInputs(resumedInputs);
            if (Object.keys(resumedTargets).length > 0) {
              setTargets(prev => Object.keys(prev).length > 0 ? prev : resumedTargets);
            }
            setLastDraftSavedAt(draft.updated_at || draft.created_at);
            showToast('📝 Draft opname sebelumnya dilanjutkan.', 'success');
          }
          if (draft.notes) setNotes((prev: string) => prev || draft.notes || '');
        }
      } catch {
        // gagal ambil draft (mis. offline) — biarkan form kosong seperti biasa
      } finally {
        if (!cancelled) setDraftChecked(true);
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [outletId, isBahanLoading, draftChecked]);

  const balanceDataOf = useMemo(() => {
    const m: Record<string, { saldo: number, saldo_is_gram: boolean }> = {};
    for (const b of balances) {
      m[b.bahan_baku_id] = { saldo: b.saldo, saldo_is_gram: b.saldo_is_gram };
    }
    return m;
  }, [balances]);

  // Kolom yang dikosongkan (diketik lalu dihapus = "") MENGHAPUS level itu, bukan menyimpan
  // "": kosong = belum dihitung, 0 = habis. Bahan yang seluruh levelnya kosong dibuang dari
  // peta sehingga kembali berstatus "belum dihitung" (lihat lib/stok/isianOpname.ts).
  const ubahPetaIsian = (
    prev: Record<string, IsianSatuan>,
    bahanId: string,
    level: 'besar' | 'tengah' | 'kecil',
    value: string,
  ): Record<string, IsianSatuan> => {
    const isian = aturNilaiIsian(prev[bahanId], level, value);
    const next = { ...prev };
    if (isIsianTerisi(isian)) next[bahanId] = isian;
    else delete next[bahanId];
    return next;
  };

  // Bahan yang pernah terisi di perangkat ini (diketik atau dipulihkan dari draft).
  // Bila kemudian dikosongkan lagi, baris draft server-nya dihapus saat simpan --
  // tanpa ini angka lama tetap ikut difinalisasi.
  const pernahTerisiRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    for (const [id, inp] of Object.entries(inputs)) if (isIsianTerisi(inp)) pernahTerisiRef.current.add(id);
    for (const [id, tgt] of Object.entries(targets)) if (isIsianTerisi(tgt)) pernahTerisiRef.current.add(id);
  }, [inputs, targets]);

  const handleInputChange = (bahanId: string, level: 'besar' | 'tengah' | 'kecil', value: string) => {
    setInputs(prev => ubahPetaIsian(prev, bahanId, level, value));
  };

  const handleTargetChange = (bahanId: string, level: 'besar' | 'tengah' | 'kecil', value: string) => {
    setTargets(prev => ubahPetaIsian(prev, bahanId, level, value));
  };

  const handleSubVendorChange = (bahanId: string, vendorId: string, level: 'besar' | 'tengah' | 'kecil', value: string) => {
    // Kunci vendor tetap ada walau isiannya jadi {} -- `totalSubVendor` memakai jumlah kunci
    // vendor untuk membedakan "kosong semua" dari "sebagian terisi".
    setSubInputs(prev => ({
      ...prev,
      [bahanId]: {
        ...(prev[bahanId] || {}),
        [vendorId]: aturNilaiIsian(prev[bahanId]?.[vendorId], level, value),
      },
    }));
  };

  const relevantBahan = useMemo(() => {
    return bahanBaku.filter((b) => {
      // Aset hardware & atribut perlengkapan tidak di-opname pada opname bahan baku harian
      if (!isBahanOpname(b)) return false;

      const source = getBahanBakuSource(b.nama);
      if (source === 'GUDANG_PUSAT' && !isGudang) return false;
      return true;
    });
  }, [bahanBaku, isGudang]);

  const relevantBahanIdsKey = useMemo(() => relevantBahan.map((b) => b.id).sort().join(','), [relevantBahan]);

  // Vendor per bahan multi-vendor di Gudang Pusat -- SENGAJA tanpa `sisa`:
  // opname adalah hitung buta, angka sistem tidak boleh terlihat sebelum
  // dihitung (lihat brief Task 8 & isSuspiciousZero di atas). Hanya bahan
  // dengan >=2 vendor induk yang dikelompokkan di sini; bahan 1-vendor tak
  // masuk map ini sama sekali, sehingga jadi penanda "bukan multi-vendor".
  const [vendorsByBahan, setVendorsByBahan] = useState<Record<string, VendorInfo[]>>({});
  /**
   * True hanya setelah `vendorsByBahan` DIKETAHUI PASTI benar (RPC selesai
   * tanpa galat, atau memang tidak relevan -- outlet non-Gudang / tak ada
   * bahan). Selama false, `vendorsByBahan` tetap `{}` yang AMBIGU: bisa
   * berarti "sudah dicek, memang tak ada bahan multi-vendor" atau "belum
   * dicek sama sekali". Dua konsumen bergantung pada bedanya:
   * 1. Efek "Terapkan resumedInputs..." di bawah -- menahan resume draft
   *    sampai daftar ini pasti, supaya bahan multi-vendor tak kejebak angka
   *    gabungan lama tanpa sub-baris (Task 8 fix round 1, temuan Penting).
   * 2. `handleSaveDraft`/`handleFinalizeClick` -- menahan Simpan/Finalisasi
   *    selama `isGudangPusat && !vendorsLoaded`, supaya bahan yang "akan ketahuan"
   *    multi-vendor tak sempat tersimpan lewat jalur biasa di jendela waktu
   *    sebelum RPC selesai (temuan Minor).
   */
  const [vendorsLoaded, setVendorsLoaded] = useState(false);

  useEffect(() => {
    if (!isGudangPusat) {
      setVendorsByBahan({});
      setVendorsLoaded(true); // tak relevan untuk outlet non-Gudang
      return;
    }
    const ids = relevantBahan.map((b) => b.id);
    if (ids.length === 0) {
      setVendorsByBahan({});
      setVendorsLoaded(true); // tak ada bahan untuk dicek
      return;
    }
    let active = true;
    setVendorsLoaded(false);
    const supabase = createClient();
    supabase
      .rpc('saldo_vendor_gudang', { p_bahan_ids: ids })
      .then(({ data, error }: { data: any[] | null; error: any }) => {
        if (!active) return;
        if (error) {
          console.error('Gagal memuat vendor bahan multi-vendor', error);
          return; // vendorsLoaded TETAP false -> gerbang Simpan/Finalisasi tetap menahan
        }
        const grouped: Record<string, VendorInfo[]> = {};
        for (const row of data || []) {
          if (!row.multi) continue; // bahan 1-vendor tidak perlu sub-baris
          const list = grouped[row.bahan_baku_id] || (grouped[row.bahan_baku_id] = []);
          list.push({ vendor_id: row.vendor_id, vendor_nama: row.vendor_nama });
        }
        setVendorsByBahan(grouped);
        setVendorsLoaded(true);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isGudangPusat, relevantBahanIdsKey]);

  /**
   * Terapkan resumedInputs HANYA setelah `vendorsLoaded` -- lihat komentar di
   * `pendingResumedInputs`/`vendorsLoaded` di atas. Bahan yang ternyata
   * multi-vendor di-strip lewat `filterResumableInputs` (bukan diterapkan lalu
   * dikoreksi): resume server-side tak membawa sub-baris per vendor sama
   * sekali, jadi bahan itu harus mulai dari nol saat resume, bukan dari total
   * lama yang tak punya rincian di baliknya.
   */
  useEffect(() => {
    if (!pendingResumedInputs || !vendorsLoaded) return;
    const filtered = filterResumableInputs(pendingResumedInputs, Object.keys(vendorsByBahan));
    if (Object.keys(filtered).length > 0) {
      setInputs(prev => Object.keys(prev).length > 0 ? prev : filtered);
    }
    setPendingResumedInputs(null);
  }, [pendingResumedInputs, vendorsLoaded, vendorsByBahan]);

  // Pastikan setiap vendor bahan multi-vendor punya kunci di subInputs (biar
  // "kosong semua" vs "sebagian" bisa dibedakan sebelum user mengetik apa
  // pun), tanpa menimpa isian yang sudah ada (mis. dari draft localStorage).
  useEffect(() => {
    setSubInputs((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const [bahanId, vendors] of Object.entries(vendorsByBahan)) {
        const current = next[bahanId] || {};
        let bahanChanged = false;
        const merged = { ...current };
        for (const v of vendors) {
          if (!(v.vendor_id in merged)) {
            merged[v.vendor_id] = {};
            bahanChanged = true;
          }
        }
        if (bahanChanged) {
          next[bahanId] = merged;
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [vendorsByBahan]);

  // Baris utama bahan multi-vendor = jumlah sub-baris (read-only). Disinkron
  // ke `inputs` supaya seluruh pipa lama (buildItemsToSave, calculateTotalFisik,
  // filledCount, dst) tetap jalan tanpa diduplikasi -- lihat singleVendorBesar:
  // total (satuan besar, pecahan) dikali faktor_tampilan == totalKecilSum yang
  // sama persis dipakai simpan_hitung_vendor per vendor.
  useEffect(() => {
    setInputs((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const bahanId of Object.keys(vendorsByBahan)) {
        const b = bahanBaku.find((x) => x.id === bahanId);
        if (!b) continue;
        const sub = subInputs[bahanId] || {};
        const { total } = totalSubVendor(sub, b);
        if (total !== null) {
          const val = String(total);
          if (next[bahanId]?.besar !== val || next[bahanId]?.tengah !== undefined || next[bahanId]?.kecil !== undefined) {
            next[bahanId] = { besar: val };
            changed = true;
          }
        } else if (next[bahanId] !== undefined) {
          delete next[bahanId];
          changed = true;
        }
      }
      return changed ? next : prev;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vendorsByBahan, subInputs, bahanBaku]);

  /**
   * Bahan multi-vendor yang sebagian vendornya terisi, sebagian belum --
   * keadaan yang WAJIB diblokir (spec §4.5): RPC `simpan_hitung_vendor` pun
   * menolak kiriman yang tak memuat semua vendor induk sebuah bahan.
   */
  const sebagianVendorIds = useMemo(() => {
    const ids: string[] = [];
    for (const bahanId of Object.keys(vendorsByBahan)) {
      const b = bahanBaku.find((x) => x.id === bahanId);
      if (!b) continue;
      const sub = subInputs[bahanId] || {};
      if (totalSubVendor(sub, b).sebagian) ids.push(bahanId);
    }
    return ids;
  }, [vendorsByBahan, subInputs, bahanBaku]);

  const filledCount = useMemo(() => {
    return relevantBahan.filter((b) => {
      return isIsianTerisi(inputs[b.id]);
    }).length;
  }, [relevantBahan, inputs]);

  const unfilledCount = relevantBahan.length - filledCount;

  const filteredBahan = useMemo(() => {
    return relevantBahan.filter((b) => {
      const matchesSearch = b.nama.toLowerCase().includes(searchTerm.toLowerCase());
      
      let matchesCategory = true;
      if (activeCategory === 'unfilled') {
        matchesCategory = !isIsianTerisi(inputs[b.id]);
      } else if (activeCategory !== 'all') {
        matchesCategory = b.kategori === activeCategory;
      }

      return matchesSearch && matchesCategory;
    });
  }, [relevantBahan, searchTerm, activeCategory, inputs]);

  function buildItemsToSave(opnameId: string) {
    return bahanBaku
      .filter((b) => {
         // Isian lama (draft localStorage/server) untuk item di luar opname
         // tidak boleh ikut tersimpan walau kolomnya tak lagi tampil.
         if (!isBahanOpname(b)) return false;
         return isIsianTerisi(inputs[b.id]);
      })
      .map((b) => {
        // Hanya level yang benar-benar berisi angka yang ikut dihitung: "" tidak boleh
        // terbaca Number("") = 0, dan target kosong tidak boleh menimpa hitungan fisik.
        const inp = bersihkanIsian(inputs[b.id]) || {};
        const tgt = bersihkanIsian(targets[b.id]);
        const hasTarget = isKitchen && isIsianTerisi(tgt);

        // Jika kitchen mengisi target → target menggantikan qty_fisik (Opsi A)
        const effectiveInp = hasTarget ? tgt! : inp;
        const qtyFisik = calculateTotalFisik(b, effectiveInp);
        
        const balanceData = balanceDataOf[b.id] ?? { saldo: 0, saldo_is_gram: true };
        let qtySystem = balanceData.saldo;
        if (!balanceData.saldo_is_gram) {
          qtySystem = convertBesarToGram(qtySystem, b);
        }

        const selisih = computeSelisih(qtyFisik, qtySystem);

        const rawInputText = formatRawInput(b, inp);
        const rawSystemText = formatSystemQty(b, qtySystem);
        const rawSelisihText = formatSystemQty(b, selisih);

        // `raw` (besar/tengah/kecil mentah) disimpan supaya "Simpan Draft" bisa
        // di-resume persis seperti input aslinya, bukan cuma teks berformat.
        // `t` dan `traw` disimpan jika kitchen mengisi target.
        const rawData: Record<string, unknown> = { f: rawInputText, s: rawSystemText, d: rawSelisihText, raw: inp };
        if (hasTarget) {
          rawData.t = formatRawInput(b, tgt!);
          rawData.traw = tgt;
        }

        const pakaiPos = pakaiPosByBahan !== null ? (pakaiPosByBahan[b.id] ?? 0) : undefined;

        return {
          opname_id: opnameId,
          bahan_baku_id: b.id,
          qty_fisik: qtyFisik,
          qty_system: qtySystem,
          flagged: isSelisihFlagged(selisih, qtySystem, b.satuan, b.satuan_kecil, b.nama, pakaiPos),
          catatan: `[RAW] ${JSON.stringify(rawData)}`,
        };
      });
  }

  /**
   * Payload untuk RPC `simpan_hitung_vendor`: satu baris per (bahan, vendor)
   * bahan multi-vendor yang SUDAH lengkap (semua vendornya terisi). Bahan
   * kosong-semua atau sebagian sengaja tak masuk sini -- yang kosong berarti
   * "belum dihitung, lewati" (perilaku lama); yang sebagian sudah diblokir
   * lebih dulu oleh `sebagianVendorIds` sebelum fungsi ini dipanggil.
   */
  function buildVendorItemsToSave(): { bahan_baku_id: string; vendor_id: string; qty_besar: number }[] {
    const items: { bahan_baku_id: string; vendor_id: string; qty_besar: number }[] = [];
    for (const [bahanId, vendors] of Object.entries(vendorsByBahan)) {
      const b = bahanBaku.find((x) => x.id === bahanId);
      if (!b) continue;
      const sub = subInputs[bahanId] || {};
      const { total } = totalSubVendor(sub, b);
      if (total === null) continue;
      for (const v of vendors) {
        const inp = sub[v.vendor_id] || {};
        items.push({ bahan_baku_id: bahanId, vendor_id: v.vendor_id, qty_besar: singleVendorBesar(inp, b) });
      }
    }
    return items;
  }

  /**
   * Simpan hitungan per vendor ke `opname_item_vendor` (RPC
   * `simpan_hitung_vendor`, Task 4) -- trigger di DB yang mengubahnya jadi
   * mutasi `hitung_fisik` per vendor baru jalan SAAT FINALISASI, jadi ini
   * WAJIB dipanggil sebelum `finalize()`. Gagal (mis. RPC menolak karena
   * sebagian vendor belum lengkap, atau bukan staff Gudang Pusat) harus
   * melempar supaya pemanggilnya menghentikan proses & menampilkan pesan RPC
   * apa adanya -- bukan ditelan di sini.
   */
  async function saveVendorHitung(opnameId: string) {
    if (!isGudangPusat || Object.keys(vendorsByBahan).length === 0) return;
    const items = buildVendorItemsToSave();
    const supabase = createClient();
    const { error } = await supabase.rpc('simpan_hitung_vendor', { p_opname_id: opnameId, p_items: items });
    if (error) throw new Error(error.message || 'Gagal menyimpan hitungan per vendor');
  }

  async function handleSaveDraft() {
    if (isGudangPusat && !vendorsLoaded) {
      showToast('🔴 Sedang memuat daftar vendor Gudang Pusat. Tunggu sebentar lalu coba lagi.', 'warning');
      return;
    }
    if (sebagianVendorIds.length > 0) {
      showToast(`🔴 ${sebagianVendorIds.length} bahan multi-vendor belum diisi lengkap. Isi semua vendornya atau kosongkan semuanya.`, 'warning');
      return;
    }
    setBusy(true);
    try {
      const opname = await withTimeout(createOrReuseDraft(outletId, 'harian', createdBy, notes), TIMEOUT_MS, 'membuat draft');
      await withTimeout(saveVendorHitung(opname.id), TIMEOUT_MS, 'menyimpan hitungan vendor');
      const itemsToSave = buildItemsToSave(opname.id);

      if (itemsToSave.length === 0) {
        showToast('🔴 Belum ada item yang diinput.', 'warning');
        setBusy(false);
        return;
      }

      await withTimeout(upsertItems(itemsToSave, bahanDikosongkan(pernahTerisiRef.current, itemsToSave.map((i) => i.bahan_baku_id as string))), TIMEOUT_MS, 'menyimpan data');
      setLastDraftSavedAt(new Date().toISOString());
      showToast('💾 Draft opname tersimpan. Bisa dilanjutkan nanti sebelum finalisasi.', 'success');
    } catch (err: any) {
      showToast(`🔴 Gagal menyimpan draft: ${err.message || err}`, 'warning');
    } finally {
      setBusy(false);
    }
  }

  /**
   * Daftar bahan yang hitungan fisiknya turun drastis dari catatan sistem.
   *
   * Sengaja memakai `buildItemsToSave` — sumber angka yang SAMA dengan yang
   * nanti benar-benar disimpan. Kalau perhitungannya disalin ulang di sini,
   * suatu saat peringatan dan data yang tersimpan akan bercerita beda.
   *
   * Hanya penurunan yang diperingatkan, bukan kenaikan: stok yang naik memang
   * janggal juga, tapi tidak menghapus apa pun — dan memperingatkan segalanya
   * membuat orang berhenti membaca peringatan.
   */
  function hitungPenurunanDrastis() {
    return buildItemsToSave('')
      .filter((i) => i.flagged && i.qty_fisik < i.qty_system)
      .map((i) => {
        const b = bahanBaku.find((x) => x.id === i.bahan_baku_id);
        return {
          id: i.bahan_baku_id,
          nama: b?.nama ?? '(bahan tidak dikenal)',
          sistemText: b ? formatSystemQty(b, i.qty_system) : String(i.qty_system),
          fisikText: b ? formatSystemQty(b, i.qty_fisik) : String(i.qty_fisik),
          habisTotal: i.qty_fisik === 0 && i.qty_system > 0,
          // Bahan yang ditandai habis padahal sistem masih mencatat stok berarti
          // boleh dikembalikan ke status "belum dihitung" -- lihat skipItem.
          bolehLewati: isSuspiciousZero(i.qty_fisik, i.qty_system, b?.faktor_konversi),
        };
      })
      .sort((a, b) => Number(b.habisTotal) - Number(a.habisTotal));
  }

  /**
   * Mengembalikan bahan ke status "belum dihitung": isiannya dihapus sehingga
   * item dilewati opname dan saldo sistemnya tidak diubah sama sekali.
   *
   * Definisi yang berlaku (keputusan owner, 8 September 2026): kolom kosong =
   * belum dihitung (saldo aman), kolom 0 = sudah dihitung dan fisiknya habis
   * (saldo dinolkan). Crew terbiasa memakai 0 untuk keduanya, jadi peringatan
   * saja tidak cukup -- perlu jalan keluar yang benar di tempat peringatan itu
   * muncul.
   */
  function skipItem(bahanId: string) {
    setInputs((prev) => {
      const next = { ...prev };
      delete next[bahanId];
      return next;
    });
    setTargets((prev) => {
      const next = { ...prev };
      delete next[bahanId];
      return next;
    });
    setPenurunanDrastis((prev) => prev.filter((x) => x.id !== bahanId));
  }

  /** Gerbang terakhir sebelum finalisasi, dipakai dua jalur masuk. */
  function lanjutkanKeFinalisasi() {
    const turun = hitungPenurunanDrastis();
    if (turun.length > 0) {
      setPenurunanDrastis(turun);
      return;
    }
    executeFinalize();
  }

  function handleFinalizeClick() {
    if (pendingSuratJalans.length > 0) {
      const sjDocs = pendingSuratJalans
        .map((s) => s.document_number || `SJ-${s.id.slice(0, 8).toUpperCase()}`)
        .join(', ');
      showToast(
        `⛔ Tidak dapat memfinalisasi opname! Ada ${pendingSuratJalans.length} Surat Jalan (${sjDocs}) yang masih dalam status DIKIRIM (Transit). Silakan buka menu Distribusi -> tab TRANSIT lalu klik "Terima Barang" terlebih dahulu agar stok tidak dobel!`,
        'warning'
      );
      return;
    }
    if (isGudangPusat && !vendorsLoaded) {
      showToast('🔴 Sedang memuat daftar vendor Gudang Pusat. Tunggu sebentar lalu coba lagi.', 'warning');
      return;
    }
    if (sebagianVendorIds.length > 0) {
      showToast(`🔴 ${sebagianVendorIds.length} bahan multi-vendor belum diisi lengkap. Isi semua vendornya atau kosongkan semuanya.`, 'warning');
      return;
    }
    if (filledCount === 0) {
      showToast('🔴 Belum ada item yang diinput.', 'warning');
      return;
    }
    if (unfilledCount > 0) {
      setShowUnfilledModal(true);
      return;
    }
    lanjutkanKeFinalisasi();
  }

  async function executeFinalize() {
    setBusy(true);
    try {
      const opname = await withTimeout(createOrReuseDraft(outletId, 'harian', createdBy, notes), TIMEOUT_MS, 'membuat draft');
      await withTimeout(saveVendorHitung(opname.id), TIMEOUT_MS, 'menyimpan hitungan vendor');
      const itemsToSave = buildItemsToSave(opname.id);

      if (itemsToSave.length === 0) {
        showToast('🔴 Tidak ada item yang diinput.', 'warning');
        setBusy(false);
        return;
      }

      await withTimeout(upsertItems(itemsToSave, bahanDikosongkan(pernahTerisiRef.current, itemsToSave.map((i) => i.bahan_baku_id as string))), TIMEOUT_MS, 'menyimpan data item');
      const hasFlagged = itemsToSave.some(i => i.flagged);
      // finalize uses offline queue internally, so a timeout here is mostly to catch local hang,
      // but if the queue adds synchronously, the rpc hangs inside finalize.
      const res = await withTimeout(finalize(opname.id), TIMEOUT_MS, 'finalisasi opname');

      if (hasFlagged) {
         // Dulu bercentang hijau 'success' — terbaca seperti keberhasilan biasa,
         // padahal justru menandai selisih besar yang baru saja memotong stok.
         const jml = itemsToSave.filter(i => i.flagged).length;
         showToast(`⚠️ Opname difinalisasi dengan ${jml} selisih besar — stok sudah dipotong.`, 'warning');
      } else {
         const successMsg = res.queued
           ? '⚠️ Offline: Data disimpan di antrean lokal & akan disinkron saat online!'
           : '🟢 Berhasil: Formulir opname berhasil disimpan dan difinalisasi!';
         showToast(successMsg, res.queued ? 'warning' : 'success');
      }
      
      // Bersihkan local storage karena sudah berhasil difinalisasi
      localStorage.removeItem(`opname_draft_${outletId}`);

      setTimeout(() => {
        router.push('/stok/opname');
      }, 2000);

    } catch (err: any) {
      showToast(`🔴 Gagal memproses opname: ${err.message || err}`, 'warning');
    } finally {
      setBusy(false);
    }
  }

  if (bahanError) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-2xl p-6 text-center shadow-xs max-w-lg mx-auto space-y-2">
        <div className="size-12 rounded-2xl bg-red-100 text-suka-danger flex items-center justify-center mx-auto">
          <AlertTriangle className="size-6" aria-hidden="true" />
        </div>
        <p className="text-suka-danger font-extrabold">Gagal Muat Bahan Baku</p>
        <p className="text-xs text-red-700">{bahanError}</p>
      </div>
    );
  }

  if (isBahanLoading || isBalanceLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <div className="size-10 border-4 border-suka-brown border-t-transparent rounded-full animate-spin mx-auto"></div>
        <p className="text-suka-brown/75 font-bold uppercase tracking-wider text-xs mt-4">Memuat data inventaris...</p>
      </div>
    );
  }

  return (
    <div className="space-y-5 relative pb-8">
      {lastDraftSavedAt && (
        <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-suka-surface-tint border border-suka-orange/35 text-suka-brown text-xs font-bold">
          <FileEdit className="size-4 text-suka-orange shrink-0" aria-hidden="true" />
          <span>
            Draft tersimpan — terakhir diperbarui{' '}
            {new Date(lastDraftSavedAt).toLocaleString('id-ID', {
              day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit',
            })}
          </span>
        </div>
      )}

      {/* Warning Banner: Surat Jalan Belum Diterima / Dalam Transit */}
      {pendingSuratJalans.length > 0 && (
        <div className="p-4 bg-amber-50 border-2 border-amber-300 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-xs">
          <div className="flex items-start gap-3">
            <div className="size-10 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
              <AlertTriangle className="size-5" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <h4 className="text-sm font-extrabold text-amber-950">
                Ada {pendingSuratJalans.length} Surat Jalan Dalam Transit (Belum Diterima)
              </h4>
              <p className="text-xs text-amber-900 leading-relaxed font-medium">
                Terdapat kiriman barang dari Gudang Pusat yang masih berstatus <strong>dikirim / transit</strong> ({pendingSuratJalans.map((s) => s.document_number || `SJ-${s.id.slice(0, 8).toUpperCase()}`).join(', ')}).
                <strong> Buka tab TRANSIT di menu Distribusi lalu klik &quot;Terima Barang&quot; sebelum Opname</strong> agar stok fisik tidak tercatat ganda.
              </p>
            </div>
          </div>
          <a
            href="/distribusi/surat-jalan?tab=dikirim"
            target="_blank"
            rel="noopener noreferrer"
            className="w-full sm:w-auto min-h-11 px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0 shadow-xs transition-colors"
          >
            <span>Buka Tab Transit</span>
            <ExternalLink className="size-3.5" aria-hidden="true" />
          </a>
        </div>
      )}

      {/* Progress Widget */}
      <div className="bg-suka-surface border border-suka-border/60 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-[var(--shadow-card)]">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <ClipboardCheck className="size-4 text-suka-orange shrink-0" aria-hidden="true" />
            <span className="text-xs font-extrabold uppercase tracking-wider text-suka-brown">Progres Opname</span>
            <span className="text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-suka-orange/15 text-suka-brown border border-suka-orange/30 tabular-nums">
              {filledCount} dari {relevantBahan.length} Bahan Terisi
            </span>
            {unfilledCount === 0 && relevantBahan.length > 0 && (
              <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-suka-success-soft text-suka-success border border-suka-success/20 inline-flex items-center gap-1">
                <CheckCircle2 className="size-3.5" aria-hidden="true" />
                <span>Lengkap</span>
              </span>
            )}
          </div>
          <p className="text-xs text-suka-text-muted">
            {unfilledCount > 0
              ? `${unfilledCount} bahan belum diisi (akan dilewati jika tidak diisi)`
              : 'Semua bahan baku telah dihitung'}
          </p>
        </div>
        <div className="w-full sm:w-48 bg-suka-gray-100 rounded-full h-2.5 overflow-hidden border border-suka-gray-200 shrink-0">
          <div
            className={`h-full transition-all duration-300 ${filledCount === relevantBahan.length && relevantBahan.length > 0 ? 'bg-suka-success' : 'bg-suka-orange'}`}
            style={{ width: `${relevantBahan.length > 0 ? (filledCount / relevantBahan.length) * 100 : 0}%` }}
          />
        </div>
      </div>

      <div className="space-y-3">
        <div className="relative">
          <Search className="size-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-suka-text-muted/60" aria-hidden="true" />
          <input
            type="text"
            aria-label="Cari nama bahan baku"
            className="w-full min-h-11 px-4 py-2.5 pl-10 rounded-xl border border-suka-border/60 bg-suka-surface focus:border-suka-orange text-sm text-suka-text placeholder:text-suka-text-muted/60 font-medium transition-colors shadow-2xs"
            placeholder="Cari nama bahan baku di sini..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1 -mx-4 px-4 scrollbar-none">
          {Object.entries(CATEGORY_LABELS).map(([key, label]) => {
            const isActive = activeCategory === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setActiveCategory(key)}
                className={`min-h-10 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors border whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'bg-suka-orange border-suka-orange text-white shadow-xs'
                    : 'bg-suka-surface border-suka-border/60 text-suka-text-muted hover:bg-suka-surface-warm'
                }`}
              >
                {label}
              </button>
            );
          })}

          {unfilledCount > 0 && (
            <button
              type="button"
              onClick={() => setActiveCategory('unfilled')}
              className={`min-h-10 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors border whitespace-nowrap cursor-pointer inline-flex items-center gap-1.5 ${
                activeCategory === 'unfilled'
                  ? 'bg-amber-600 border-amber-600 text-white shadow-xs'
                  : 'bg-amber-50 border-amber-300 text-amber-950 hover:bg-amber-100'
              }`}
            >
              <span>Belum Terisi</span>
              <span className={`px-2 py-0.5 rounded-full text-xs font-extrabold leading-none tabular-nums ${
                activeCategory === 'unfilled' ? 'bg-white text-amber-800' : 'bg-amber-200 text-amber-950'
              }`}>
                {unfilledCount}
              </span>
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        {filteredBahan.map((b) => {
          const inp = inputs[b.id] || {};
          const tgt = targets[b.id] || {};
          const tanpaBesar = sembunyikanKolomBesar(b, { isGudangPusat, nilaiBesar: inp.besar });
          const isSaved = isIsianTerisi(inp);
          const hasTarget = isKitchen && isIsianTerisi(tgt);

          // Bahan multi-vendor (>=2 vendor induk) di Gudang Pusat -- hitung
          // PER VENDOR, bukan satu angka gabungan (spec §4.5). `sisa`/stok
          // sistem TIDAK ditampilkan di sini -- hitung buta dipertahankan.
          const vendorList = vendorsByBahan[b.id];
          const isMultiVendor = !!vendorList && vendorList.length >= 2;
          const sub = subInputs[b.id] || {};
          const vendorTotal = isMultiVendor ? totalSubVendor(sub, b) : null;

          return (
            <div
              key={b.id}
              className={`p-5 rounded-xl border flex flex-col justify-between transition-all duration-200 bg-white shadow-[0px_4px_12px_rgba(144,77,0,0.03)] ${
                hasTarget
                  ? 'border-suka-success/40 shadow-[0px_4px_12px_rgba(10,125,44,0.06)]'
                  : 'border-suka-border/45 hover:border-suka-orange/45'
              }`}
            >
              <div className="flex justify-between items-start gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-1">
                    <span className="text-xs font-bold uppercase tracking-wider text-suka-brown/60 bg-suka-surface-muted px-2 py-0.5 rounded border border-suka-border/30">
                      {CATEGORY_LABELS[b.kategori] || b.kategori}
                    </span>
                  </div>
                  <h3 className="font-bold text-suka-text text-sm uppercase tracking-wide mt-2 leading-tight truncate">
                    {b.nama}
                  </h3>
                  <p className="text-xs text-suka-text-muted/60 font-semibold mt-1">
                    Satuan: <span className="text-gray-700 font-bold">{tanpaBesar ? b.satuan_tengah : b.satuan}</span>
                    {b.satuan_tengah && !tanpaBesar && ` ➜ ${b.satuan_tengah}`}
                    {adaSatuanKecil(b) && ` ➜ ${b.satuan_kecil}`}
                  </p>
                </div>

                <div className="text-right min-w-[65px] flex-shrink-0">
                  {hasTarget ? (
                    <div className="space-y-0.5">
                      <p className="text-xs font-black text-suka-success uppercase tracking-wider">🎯 Target</p>
                    </div>
                  ) : isSaved ? (
                    <div className="space-y-0.5">
                      <p className="text-xs font-black text-suka-success">✓ Diisi</p>
                    </div>
                  ) : null}
                </div>
              </div>

              {/* Input Fisik Crew */}
              {isMultiVendor ? (
                <div className="mt-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-suka-text-muted/50 uppercase tracking-wider">
                      Hitung Fisik per Vendor
                    </span>
                    <span className="text-xs font-black text-suka-brown flex-shrink-0">
                      {vendorTotal?.total !== null && vendorTotal?.total !== undefined
                        ? `Total: ${vendorTotal.total.toFixed(2)} ${b.satuan}`
                        : vendorTotal?.sebagian
                          ? '⚠️ belum lengkap'
                          : 'Total: —'}
                    </span>
                  </div>

                  {vendorTotal?.sebagian && (
                    <p className="text-xs font-bold text-red-700 bg-red-50 border border-red-200 rounded-lg px-2.5 py-1.5 leading-relaxed">
                      ⚠️ Isi hitungan untuk SEMUA vendor bahan ini, atau kosongkan semuanya kalau belum dihitung.
                    </p>
                  )}

                  {(vendorList || []).map((v) => {
                    const vInp = sub[v.vendor_id] || {};
                    return (
                      <div key={v.vendor_id} className="border border-suka-border/40 rounded-lg p-2.5 bg-suka-surface-muted/25">
                        <p className="text-xs font-bold text-suka-brown/80 mb-1.5 truncate" title={v.vendor_nama}>
                          {v.vendor_nama}
                        </p>
                        <div className="flex flex-wrap gap-2 items-center justify-end">
                          <div className="flex flex-col items-center">
                            <span className="text-xs font-bold text-suka-text-muted/60 uppercase mb-1">{b.satuan}</span>
                            <input
                              type="number"
                              inputMode="decimal"
                              min={0}
                              className="w-14 text-center bg-white border border-suka-border/45 rounded-lg font-extrabold text-xs text-suka-brown py-1 shadow-inner focus:ring-1 focus:ring-suka-orange focus:border-suka-orange"
                              placeholder="0"
                              value={vInp.besar ?? ''}
                              onChange={(e) => handleSubVendorChange(b.id, v.vendor_id, 'besar', e.target.value)}
                            />
                          </div>

                          {b.satuan_tengah && (
                            <>
                              <span className="text-xs font-bold text-suka-text-muted/40 mt-3">+</span>
                              <div className="flex flex-col items-center">
                                <span className="text-xs font-bold text-suka-text-muted/60 uppercase mb-1">{b.satuan_tengah}</span>
                                <input
                                  type="number"
                                  inputMode="decimal"
                                  min={0}
                                  className="w-14 text-center bg-white border border-suka-border/45 rounded-lg font-extrabold text-xs text-suka-brown py-1 shadow-inner focus:ring-1 focus:ring-suka-orange focus:border-suka-orange"
                                  placeholder="0"
                                  value={vInp.tengah ?? ''}
                                  onChange={(e) => handleSubVendorChange(b.id, v.vendor_id, 'tengah', e.target.value)}
                                />
                              </div>
                            </>
                          )}

                          {adaSatuanKecil(b) && (
                            <>
                              <span className="text-xs font-bold text-suka-text-muted/40 mt-3">+</span>
                              <div className="flex flex-col items-center">
                                <span className="text-xs font-bold text-suka-text-muted/60 uppercase mb-1">{b.satuan_kecil}</span>
                                <input
                                  type="number"
                                  inputMode="decimal"
                                  min={0}
                                  className="w-14 text-center bg-white border border-suka-border/45 rounded-lg font-extrabold text-xs text-suka-brown py-1 shadow-inner focus:ring-1 focus:ring-suka-orange focus:border-suka-orange"
                                  placeholder="0"
                                  value={vInp.kecil ?? ''}
                                  onChange={(e) => handleSubVendorChange(b.id, v.vendor_id, 'kecil', e.target.value)}
                                />
                              </div>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="mt-4">
                  <span className="text-xs font-bold text-suka-text-muted/50 uppercase tracking-wider">
                    Stok Fisik Crew
                  </span>
                  <div className="mt-1.5 flex flex-wrap gap-2 items-center justify-end">
                    {/* Input untuk Satuan Besar -- disembunyikan di outlet bila barang dikirim per satuan tengah */}
                    {!tanpaBesar && (
                    <div className="flex flex-col items-center">
                      <span className="text-xs font-bold text-suka-text-muted/60 uppercase mb-1">{b.satuan}</span>
                      <input
                        type="number"
                        inputMode="decimal"
                        min={0}
                        className="w-16 text-center bg-suka-surface-muted/30 border border-suka-border/45 rounded-lg font-extrabold text-sm text-suka-brown py-1.5 shadow-inner focus:ring-1 focus:ring-suka-orange focus:border-suka-orange"
                        placeholder="0"
                        value={inp.besar ?? ''}
                        onChange={(e) => handleInputChange(b.id, 'besar', e.target.value)}
                      />
                    </div>
                    )}

                    {/* Input untuk Satuan Tengah */}
                    {b.satuan_tengah && (
                      <>
                        {!tanpaBesar && (
                          <span className="text-xs font-bold text-suka-text-muted/40 mt-3">+</span>
                        )}
                        <div className="flex flex-col items-center">
                          <span className="text-xs font-bold text-suka-text-muted/60 uppercase mb-1">{b.satuan_tengah}</span>
                          <input
                            type="number"
                            inputMode="decimal"
                            min={0}
                            className="w-16 text-center bg-suka-surface-muted/30 border border-suka-border/45 rounded-lg font-extrabold text-sm text-suka-brown py-1.5 shadow-inner focus:ring-1 focus:ring-suka-orange focus:border-suka-orange"
                            placeholder="0"
                            value={inp.tengah ?? ''}
                            onChange={(e) => handleInputChange(b.id, 'tengah', e.target.value)}
                          />
                        </div>
                      </>
                    )}

                    {/* Input untuk Satuan Kecil */}
                    {adaSatuanKecil(b) && (
                      <>
                        <span className="text-xs font-bold text-suka-text-muted/40 mt-3">+</span>
                        <div className="flex flex-col items-center">
                          <span className="text-xs font-bold text-suka-text-muted/60 uppercase mb-1">{b.satuan_kecil}</span>
                          <input
                            type="number"
                            inputMode="decimal"
                            min={0}
                            className="w-16 text-center bg-suka-surface-muted/30 border border-suka-border/45 rounded-lg font-extrabold text-sm text-suka-brown py-1.5 shadow-inner focus:ring-1 focus:ring-suka-orange focus:border-suka-orange"
                            placeholder="0"
                            value={inp.kecil ?? ''}
                            onChange={(e) => handleInputChange(b.id, 'kecil', e.target.value)}
                          />
                        </div>
                      </>
                    )}
                  </div>
                </div>
              )}

              {/* Input Target — hanya untuk role kitchen */}
              {isKitchen && (
                <div className="mt-3 pt-3 border-t border-suka-success/15">
                  <span className="text-xs font-bold text-suka-success/70 uppercase tracking-wider">
                    🎯 Target Kitchen <span className="font-normal text-suka-text-muted/50">(opsional — override fisik)</span>
                  </span>
                  <div className="mt-1.5 flex flex-wrap gap-2 items-center justify-end">
                    {/* Target Satuan Besar */}
                    <div className="flex flex-col items-center">
                      <span className="text-xs font-bold text-suka-success/60 uppercase mb-1">{b.satuan}</span>
                      <input
                        type="number"
                        inputMode="decimal"
                        min={0}
                        className="w-16 text-center bg-suka-success-soft/40 border border-suka-success/30 rounded-lg font-extrabold text-sm text-suka-success py-1.5 shadow-inner focus:ring-1 focus:ring-suka-success/50 focus:border-suka-success/60 placeholder-suka-success/30"
                        placeholder="–"
                        value={tgt.besar ?? ''}
                        onChange={(e) => handleTargetChange(b.id, 'besar', e.target.value)}
                      />
                    </div>

                    {/* Target Satuan Tengah */}
                    {b.satuan_tengah && (
                      <>
                        <span className="text-xs font-bold text-suka-success/30 mt-3">+</span>
                        <div className="flex flex-col items-center">
                          <span className="text-xs font-bold text-suka-success/60 uppercase mb-1">{b.satuan_tengah}</span>
                          <input
                            type="number"
                            inputMode="decimal"
                            min={0}
                            className="w-16 text-center bg-suka-success-soft/40 border border-suka-success/30 rounded-lg font-extrabold text-sm text-suka-success py-1.5 shadow-inner focus:ring-1 focus:ring-suka-success/50 focus:border-suka-success/60 placeholder-suka-success/30"
                            placeholder="–"
                            value={tgt.tengah ?? ''}
                            onChange={(e) => handleTargetChange(b.id, 'tengah', e.target.value)}
                          />
                        </div>
                      </>
                    )}

                    {/* Target Satuan Kecil */}
                    {adaSatuanKecil(b) && (
                      <>
                        <span className="text-xs font-bold text-suka-success/30 mt-3">+</span>
                        <div className="flex flex-col items-center">
                          <span className="text-xs font-bold text-suka-success/60 uppercase mb-1">{b.satuan_kecil}</span>
                          <input
                            type="number"
                            inputMode="decimal"
                            min={0}
                            className="w-16 text-center bg-suka-success-soft/40 border border-suka-success/30 rounded-lg font-extrabold text-sm text-suka-success py-1.5 shadow-inner focus:ring-1 focus:ring-suka-success/50 focus:border-suka-success/60 placeholder-suka-success/30"
                            placeholder="–"
                            value={tgt.kecil ?? ''}
                            onChange={(e) => handleTargetChange(b.id, 'kecil', e.target.value)}
                          />
                        </div>
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}

        {filteredBahan.length === 0 && (
          <div className="col-span-full text-center py-12 bg-suka-surface rounded-2xl border border-suka-border/60 p-8 shadow-[var(--shadow-card)] space-y-2">
            <div className="size-12 rounded-2xl bg-suka-surface-muted text-suka-text-muted flex items-center justify-center mx-auto">
              <Search className="size-6" aria-hidden="true" />
            </div>
            <p className="font-extrabold text-sm text-suka-brown">Bahan Baku Tidak Ditemukan</p>
            <p className="text-xs text-suka-text-muted">Coba gunakan kata kunci lain atau pilih kategori berbeda.</p>
          </div>
        )}
      </div>

      <div className="bg-suka-surface border border-suka-border/60 p-5 rounded-2xl shadow-[var(--shadow-card)] space-y-4">
        <div>
          <label htmlFor="opname-notes" className="block text-xs font-bold uppercase tracking-wider text-suka-text-muted mb-2">
            Catatan Tambahan
          </label>
          <textarea
            id="opname-notes"
            placeholder="Masukkan keterangan atau penyebab selisih di sini (opsional)..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full px-4 py-3 border border-suka-border/70 rounded-xl bg-suka-surface focus:border-suka-orange text-sm text-suka-text placeholder:text-suka-text-muted/60 font-medium min-h-[84px] transition-colors resize-y"
          />
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={handleSaveDraft}
            className="w-full sm:w-auto sm:flex-1 min-h-12 py-3 px-4 bg-suka-surface hover:bg-suka-surface-muted text-suka-brown border border-suka-border transition-colors rounded-xl font-bold text-xs inline-flex items-center justify-center gap-2 shadow-2xs disabled:opacity-50 active:scale-[0.99] cursor-pointer"
          >
            <Save className="size-4 text-suka-orange" aria-hidden="true" />
            <span>Simpan Draft</span>
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={handleFinalizeClick}
            className="w-full sm:w-auto sm:flex-[2] min-h-12 py-3 px-4 bg-suka-brown hover:bg-suka-brown-dark active:bg-suka-brown-darker text-white transition-colors rounded-xl font-bold text-xs shadow-sm disabled:opacity-50 active:scale-[0.99] cursor-pointer"
          >
            {busy ? (
              <span className="flex items-center justify-center gap-2">
                <span className="size-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                <span>Menyimpan Data Opname...</span>
              </span>
            ) : (
              'Finalisasi Opname & Simpan'
            )}
          </button>
        </div>
      </div>

      {/* Accessible Confirmation Modal when there are unfilled items */}
      <AppModal
        open={showUnfilledModal}
        onClose={() => setShowUnfilledModal(false)}
        size="md"
        title={
          <span className="inline-flex items-center gap-2.5">
            <span className="size-9 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
              <AlertTriangle className="size-5" aria-hidden="true" />
            </span>
            <span>Ada {unfilledCount} Bahan Belum Diisi</span>
          </span>
        }
        subtitle={`${filledCount} dari ${relevantBahan.length} bahan sudah terisi.`}
        footer={
          <div className="w-full flex gap-2.5">
            <button
              type="button"
              onClick={() => {
                setShowUnfilledModal(false);
                setActiveCategory('unfilled');
              }}
              className="flex-1 min-h-11 py-2.5 px-3 bg-suka-surface border border-suka-border hover:bg-suka-surface-muted text-suka-text-muted rounded-xl font-bold text-xs cursor-pointer transition-colors"
            >
              Periksa Bahan
            </button>
            <button
              type="button"
              onClick={() => {
                setShowUnfilledModal(false);
                lanjutkanKeFinalisasi();
              }}
              className="flex-1 min-h-11 py-2.5 px-3 bg-suka-brown hover:bg-suka-brown-dark text-white rounded-xl font-bold text-xs cursor-pointer transition-colors shadow-xs"
            >
              Lanjutkan ({filledCount} Item)
            </button>
          </div>
        }
      >
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-3.5 text-xs text-amber-950 leading-relaxed space-y-1">
          <p className="font-extrabold">Perhatian Stok Sistem</p>
          <p>
            Bahan yang dikosongkan <strong>tidak akan di-opname (dilewati)</strong>. Saldo sistem untuk bahan tersebut tetap aman dan tidak akan berubah.
          </p>
        </div>
      </AppModal>

      {/* Accessible Confirmation Modal for drastic stock drops */}
      <AppModal
        open={penurunanDrastis.length > 0}
        onClose={() => setPenurunanDrastis([])}
        size="md"
        title={
          <span className="inline-flex items-center gap-2.5">
            <span className="size-9 rounded-xl bg-red-100 text-suka-danger flex items-center justify-center shrink-0">
              <AlertTriangle className="size-5" aria-hidden="true" />
            </span>
            <span>{penurunanDrastis.length} Bahan Turun Drastis</span>
          </span>
        }
        subtitle="Hitungan fisik jauh di bawah catatan sistem."
        footer={
          <div className="w-full flex gap-2.5">
            <button
              type="button"
              onClick={() => setPenurunanDrastis([])}
              className="flex-1 min-h-11 py-2.5 px-3 bg-suka-surface border border-suka-border hover:bg-suka-surface-muted text-suka-text-muted rounded-xl font-bold text-xs cursor-pointer transition-colors"
            >
              Periksa Lagi
            </button>
            <button
              type="button"
              onClick={() => {
                setPenurunanDrastis([]);
                executeFinalize();
              }}
              className="flex-1 min-h-11 py-2.5 px-3 bg-suka-danger hover:bg-red-800 text-white rounded-xl font-bold text-xs cursor-pointer transition-colors shadow-xs"
            >
              Ya, Sudah Saya Hitung
            </button>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="max-h-56 overflow-y-auto rounded-xl border border-red-200 bg-red-50/70 divide-y divide-red-200/70">
            {penurunanDrastis.map((it) => (
              <div key={it.id} className="px-3.5 py-3">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-extrabold text-xs text-suka-brown">{it.nama}</span>
                  {it.habisTotal && (
                    <span className="shrink-0 rounded-full bg-suka-danger px-2 py-0.5 text-xs font-bold text-white">
                      habis total
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-red-950 leading-relaxed">
                  Sistem <strong>{it.sistemText}</strong> → fisik{' '}
                  <strong>{it.fisikText}</strong>
                </p>
                {it.bolehLewati && (
                  <button
                    type="button"
                    onClick={() => skipItem(it.id)}
                    className="mt-2 min-h-9 py-1.5 px-3 bg-suka-surface border border-suka-border hover:bg-suka-surface-muted text-suka-text rounded-lg font-bold text-xs cursor-pointer transition-colors"
                  >
                    Belum dihitung — lewati
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="bg-amber-50 border border-amber-200 rounded-xl p-3.5 text-xs text-amber-950 leading-relaxed space-y-1.5">
            <p>
              Pastikan bahan-bahan di atas benar-benar sudah dihitung. Setelah difinalisasi, selisihnya langsung memotong stok dan <strong>tidak bisa dibatalkan</strong>.
            </p>
            <p>
              Kalau bahannya <strong>belum sempat dihitung</strong>, tekan &quot;Belum dihitung — lewati&quot; agar stoknya tetap aman. Mengisi <strong>0</strong> berarti fisiknya benar-benar habis.
            </p>
          </div>
        </div>
      </AppModal>
    </div>
  );
}
