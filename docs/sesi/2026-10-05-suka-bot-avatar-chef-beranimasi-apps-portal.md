# Session 2026-10-05: SUKA Bot — Avatar Chef Beranimasi (apps/portal)


**Status:** Di-merge ke `main` lokal (merge `8e336c17`), **belum di-push**. ⚠️ Perlu push + **redeploy `portal`**.
Uji dengan akun owner/admin di browser terlihat & iPhone belum dilakukan (panel browser Claude tersembunyi).
**Hanya untuk role admin, owner, developer** (gerbang: `bisaSukaBot` launcher, cek role `/asisten`,
`is_owner_or_admin()` server — jangan dilonggarkan).

**Spec/plan:** `docs/superpowers/specs/2026-10-05-suka-bot-avatar-animasi-design.md` (§11 = revisi
akhir), `docs/superpowers/plans/2026-10-05-suka-bot-avatar-animasi.md`

- Chef seluruh badan, transparan, bisa digeser (posisi diingat), panel muncul di samping chef.
  Klip Google Flow (Veo) per pose: `diam`/`berpikir` berulang, `rekap`/`bingung`/`sapa` sekali.
- Format per perangkat: WebM VP9 alfa (Chromium/Firefox) vs WebP beranimasi 12 fps (semua
  browser iOS + Safari Mac — WebKit tak menggambar alfa WebM). Pemilih: `avatar/modeTampil.ts`.
- **Klip berulang WAJIB dibuat dengan *Frames to Video*** (frame awal = akhir = `chefss.jpeg`).
- Aset = hasil `python scripts/suka-bot/olah_klip.py` (jangan edit tangan); video mentah di Drive
  tim. `--periksa` menjaga loop, frame beku, alfa, sisa hijau, ukuran, sinkron `klip.gen.ts`.
- Gotcha: `chromakey` ffmpeg membuat janggut tembus → kunci dominansi hijau di skrip. Kunci WAJIB di resolusi
  penuh lalu dikecilkan premultiplied + pulihkan warna tepi dari latar — kunci setelah diperkecil = tepi
  bertangga & garis hijau (keluhan owner, diperbaiki). Dekoder
  ffmpeg bawaan membuang alfa VP9 → wajib `-c:v libvpx-vp9` sebelum `-i`. Satu kotak potong
  untuk semua klip. Matcher middleware portal dulu tak meloloskan video → redirect 307 ikut
  ter-cache 1 tahun; kini `.webm` diloloskan.
- Geser chef: pointer WAJIB ditangkap sejak `pointerdown` (`useGeserChef.ts`); kalau baru ditangkap
  setelah ambang, geseran cepat yang langsung keluar chef (63 px di HP) hilang. Ketahuan saat uji browser.
- Panel browser Claude yang tersembunyi menunda video (Chrome "background media paused") —
  bukan bug.
- Setelan avatar (ukuran chef slider 80–400 px, bawaan desktop 385 px / HP 110 px, kotak chat slider lebar 300–640 × tinggi 400–900, semua bisa Otomatis, animasi bergerak/diam, kembalikan posisi, sembunyikan
  jadi tab) di ikon roda gigi panel, **per perangkat** (`localStorage`), spec §12.
- Portal kini punya Vitest (`yarn test`); `framer-motion`/`vitest` tanpa ubah lockfile.
