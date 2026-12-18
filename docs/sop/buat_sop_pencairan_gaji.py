from PIL import Image, ImageDraw, ImageFont
from reportlab.lib.pagesizes import A4, landscape
from reportlab.platypus import (SimpleDocTemplate, Paragraph, Spacer, Image as RLImage, Table,
                                TableStyle, PageBreak, KeepTogether)
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib import colors
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont

SHOT = 'C:/t/sop-shots/'
OUT = 'C:/t/sop-build/'
ORANYE = (234, 88, 12); MERAH = (220, 38, 38); BIRU = (37, 99, 235)
FB = ImageFont.truetype('C:/Windows/Fonts/segoeuib.ttf', 26)
FS = ImageFont.truetype('C:/Windows/Fonts/segoeuib.ttf', 22)

def anotasi(nama, kotak, crop=None, catatan=()):
    """kotak: list (no, x, y, w, h[, warna, gaya]) ; catatan: (x, y, teks, warna) label bebas."""
    im = Image.open(SHOT + nama + '.png').convert('RGB')
    d = ImageDraw.Draw(im)
    for k in kotak:
        no, x, y, w, h = k[:5]
        warna = k[5] if len(k) > 5 else ORANYE
        pad = 5
        x0, y0, x1, y1 = x - pad, y - pad, x + w + pad, y + h + pad
        if len(k) > 6 and k[6] == 'putus':
            for i in range(int(x0), int(x1), 18):
                d.line([(i, y0), (min(i + 10, x1), y0)], fill=warna, width=4)
                d.line([(i, y1), (min(i + 10, x1), y1)], fill=warna, width=4)
            for i in range(int(y0), int(y1), 18):
                d.line([(x0, i), (x0, min(i + 10, y1))], fill=warna, width=4)
                d.line([(x1, i), (x1, min(i + 10, y1))], fill=warna, width=4)
        else:
            d.rounded_rectangle([x0, y0, x1, y1], radius=8, outline=warna, width=5)
        r = 21
        cx, cy = (x0 - 4, y0 - 4) if h >= 50 else ((x0 + x1) / 2, y0 - 26)
        cx = max(cx, r + 2); cy = max(cy, r + 2)
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=warna, outline='white', width=3)
        tb = d.textbbox((0, 0), str(no), font=FB)
        d.text((cx - (tb[2] - tb[0]) / 2, cy - (tb[3] - tb[1]) / 2 - tb[1]), str(no), font=FB, fill='white')
    for (x, y, teks, warna) in catatan:
        tb = d.textbbox((x, y), teks, font=FS)
        d.rounded_rectangle([tb[0] - 10, tb[1] - 8, tb[2] + 10, tb[3] + 8], radius=8, fill=warna)
        d.text((x, y), teks, font=FS, fill='white')
    if crop:
        im = im.crop(crop)
    p = OUT + nama + '_anot.jpg'
    im.save(p, quality=88)
    return p, im.size

pdfmetrics.registerFont(TTFont('Segoe', 'C:/Windows/Fonts/segoeui.ttf'))
pdfmetrics.registerFont(TTFont('SegoeB', 'C:/Windows/Fonts/segoeuib.ttf'))
COKLAT = colors.HexColor('#5c1a0b'); OR = colors.HexColor('#ea580c')
st = {
  'judul': ParagraphStyle('j', fontName='SegoeB', fontSize=24, leading=30, textColor=COKLAT),
  'sub': ParagraphStyle('s', fontName='Segoe', fontSize=11, leading=15, textColor=colors.HexColor('#57534e')),
  'h': ParagraphStyle('h', fontName='SegoeB', fontSize=15, leading=20, textColor=COKLAT, spaceBefore=4, spaceAfter=4),
  'b': ParagraphStyle('b', fontName='Segoe', fontSize=9.5, leading=13),
  'bb': ParagraphStyle('bb', fontName='SegoeB', fontSize=9.5, leading=13),
  'kecil': ParagraphStyle('k', fontName='Segoe', fontSize=8, leading=11, textColor=colors.HexColor('#78716c')),
  'peran_hr': ParagraphStyle('ph', fontName='SegoeB', fontSize=9, leading=12, textColor=colors.white),
}

def gambar(path, size, lebar_mm=255, tinggi_maks_mm=120):
    w, h = size
    lw = lebar_mm * mm; lh = lw * h / w
    if lh > tinggi_maks_mm * mm:
        lh = tinggi_maks_mm * mm; lw = lh * w / h
    return RLImage(path, width=lw, height=lh)

def legenda(items):
    rows = [[Paragraph(f'<font color="#ea580c"><b>{n}</b></font>', st['bb']), Paragraph(t, st['b'])] for n, t in items]
    t = Table(rows, colWidths=[9 * mm, 246 * mm])
    t.setStyle(TableStyle([('VALIGN', (0, 0), (-1, -1), 'TOP'), ('BOTTOMPADDING', (0, 0), (-1, -1), 2),
                           ('TOPPADDING', (0, 0), (-1, -1), 1)]))
    return t

def halaman(judul, pengantar, path_size, items, tinggi=118):
    return [Paragraph(judul, st['h']), Paragraph(pengantar, st['b']), Spacer(1, 3 * mm),
            gambar(*path_size, tinggi_maks_mm=tinggi), Spacer(1, 3 * mm), legenda(items), PageBreak()]

# ---------- anotasi ----------
hr1 = anotasi('hr1', [
    (1, 293, 290, 1672, 77, MERAH),
    (2, 549, 463, 148, 32), (3, 904, 463, 192, 32), (4, 1104, 463, 172, 32),
    (5, 705, 463, 190, 32, BIRU)],
    catatan=[(1290, 515, 'Setelah update: tombol "Gaji + Bonus sekaligus" di samping (4)', BIRU)], crop=(260, 80, 2012, 960))
hr2 = anotasi('hr2', [(1, 1849, 282, 74, 22), (2, 1653, 284, 43, 19, (120, 113, 108))], crop=(220, 220, 2012, 1030))
hr3 = anotasi('hr3', [(1, 263, 279, 111, 33, BIRU), (2, 1357, 281, 206, 30, (22, 163, 74)),
                      (3, 1785, 882, 80, 72, (22, 163, 74))], crop=(220, 0, 2012, 1030))
fin1 = anotasi('fin1', [
    (1, 1799, 118, 172, 34, BIRU), (2, 229, 171, 865, 182), (3, 1150, 518, 300, 30, (22, 163, 74)),
    (4, 243, 430, 1714, 27, MERAH), (5, 236, 518, 28, 400, (120, 113, 108)), (6, 1735, 392, 222, 24, BIRU),
    (7, 1535, 1024, 218, 32), (8, 1763, 1011, 195, 41)], crop=(212, 60, 2012, 1092))
fin2 = anotasi('fin2', [(1, 1107, 171, 865, 182), (2, 1355, 518, 95, 30, (22, 163, 74)),
                        (3, 1747, 1011, 210, 41)], crop=(212, 60, 2012, 1092))
fin3 = anotasi('fin3', [(1, 229, 191, 340, 92), (2, 1108, 392, 424, 104, MERAH), (3, 255, 600, 1700, 50, BIRU)],
               crop=(212, 60, 2012, 1092))

# ---------- dokumen ----------
doc = SimpleDocTemplate(OUT + 'SOP-Pencairan-Gaji-Bonus-Akhir-Bulan.pdf', pagesize=landscape(A4),
                        leftMargin=14 * mm, rightMargin=14 * mm, topMargin=12 * mm, bottomMargin=12 * mm,
                        title='SOP Pencairan Gaji & Bonus Akhir Bulan', author='Suka Shawarma')
E = []
E += [Paragraph('SOP Pencairan Gaji &amp; Bonus — Akhir Bulan', st['judul']),
      Paragraph('Suka Shawarma · App HR (Payroll) &amp; App Finance (Pencairan Gaji) · berlaku mulai periode Desember 2026', st['sub']),
      Spacer(1, 5 * mm),
      Paragraph('Prinsip: <b>gaji cair tanggal 1, bonus cair tanggal 3</b>, keduanya lewat sistem payroll bank. '
                'Termin bonus = bonus penjualan + reward absensi + lembur. Bila potongan lebih besar dari gaji, '
                'kekurangannya memotong bonus. HR mengunci gaji dan bonus terpisah; finance mencatat tiap termin '
                'sebagai satu batch (= satu transaksi kas) <b>setelah</b> payroll bank terkirim.', st['b']),
      Spacer(1, 5 * mm)]
H = lambda t: Paragraph(t, st['bb'])
P = lambda t: Paragraph(t, st['b'])
jadwal = [[H('Waktu'), H('Siapa'), H('Langkah'), H('Halaman')],
  [P('± 25–31'), P('HR'), P('Bereskan kasbon pending · Sync Gaji dari DB · input lembur/potongan manual · Sinkron Absensi &amp; Bonus'), P('HR › Payroll (hal. 2)')],
  [P('31 malam / 1 pagi'), P('HR'), P('<b>Finalisasi Gaji (semua PT)</b> — setelah absensi tgl 31 masuk, agar denda telat hari terakhir ikut'), P('HR › Payroll (hal. 2–3)')],
  [P('<b>Tgl 1</b>'), P('Finance'), P('Termin <b>Gaji</b>: cek tanpa rekening &amp; beda bank → upload payroll BCA → <b>Catat batch gaji</b> (langsung Dibayar, saldo berkurang) → transfer manual sisanya sebagai batch susulan'), P('Finance › Pencairan Gaji (hal. 5–6)')],
  [P('Tgl 1–2'), P('HR'), P('<b>Sinkron Bonus &amp; Reward</b> (penjualan bulan lalu sudah tutup) → cek → <b>Finalisasi Bonus</b> paling lambat tgl 2'), P('HR › Payroll (hal. 4)')],
  [P('<b>Tgl 3</b>'), P('Finance'), P('Termin <b>Bonus</b>: ulangi alur tgl 1, lalu cek mutasi rekening'), P('Finance › Pencairan Gaji &amp; Rekening (hal. 7–8)')],
  [P('Setelah bonus final'), P('HR'), P('Kirim slip via WhatsApp (total di slip sudah lengkap)'), P('HR › Payroll')]]
t = Table(jadwal, colWidths=[32 * mm, 22 * mm, 150 * mm, 65 * mm])
t.setStyle(TableStyle([('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#fde7d4')),
  ('GRID', (0, 0), (-1, -1), 0.4, colors.HexColor('#e7e5e4')), ('VALIGN', (0, 0), (-1, -1), 'TOP'),
  ('BACKGROUND', (1, 3), (1, 3), colors.HexColor('#fff7ed')), ('BACKGROUND', (1, 5), (1, 5), colors.HexColor('#fff7ed')),
  ('TOPPADDING', (0, 0), (-1, -1), 4), ('BOTTOMPADDING', (0, 0), (-1, -1), 4)]))
E += [Paragraph('Urutan per tanggal (contoh slip Desember → cair Januari)', st['h']), t, Spacer(1, 5 * mm),
      Paragraph('Kalau ada yang salah', st['h']),
      P('• <b>Gaji salah, finance belum mencatat batch</b>: HR buka slip kembali ke draft, perbaiki, finalisasi lagi.'),
      P('• <b>Batch sudah dicatat tapi salah / payroll bank gagal</b>: finance klik <b>Batalkan batch (salah catat)</b> di daftar batch, isi alasan. Saldo dikembalikan, slip kembali "siap dicatat", HR bisa memperbaiki.'),
      P('• <b>Sudah dibayar dan benar terkirim</b>: slip tidak diubah; koreksi masuk periode berikutnya.'),
      P('• <b>Slip PT lain (AKBAR / BARMEN)</b> dibayar di luar rekening SS — tampil abu-abu "PT lain", tidak ikut batch.'),
      Spacer(1, 4 * mm),
      Paragraph('Tangkapan layar diambil dari tampilan asli app (data November–Desember 2026, akun developer). '
                'Kotak bernomor = langkah; biru = info; merah = peringatan; hijau = tanda sudah final.', st['kecil']),
      PageBreak()]

E += halaman('HR · Langkah 1–2: siapkan slip, lalu Finalisasi Gaji',
  'App HR › Kompensasi › <b>Payroll &amp; Slip Gaji</b>. Pilih periode (bulan slip). Semua slip masih <b>Draft</b>.',
  hr1, [
  (1, '<b>Guard kasbon.</b> Bila banner ini muncul, setujui/tolak dulu pengajuan kasbon di Modul Kasbon — finalisasi gaji tertahan selama masih ada kasbon pending.'),
  (2, '<b>Sync Gaji dari DB</b> — ambil gapok &amp; tunjangan terbaru, tambahkan staf baru.'),
  (3, '<b>Sinkron Absensi &amp; Bonus</b> — hitung denda telat. Ulangi setelah absensi hari terakhir masuk.'),
  (4, '<b>Finalisasi Gaji (semua PT)</b> — 31 malam / 1 pagi. Komponen gaji &amp; potongan terkunci; potongan kasbon tercatat ke Modul Kasbon. Bonus <u>belum</u> terkunci.'),
  (5, '<b>Sinkron Bonus &amp; Reward</b> — dipakai lagi tgl 1–2 sebelum Finalisasi Bonus.'),
  ('i', 'Bila data bonus sudah lengkap bersamaan dengan gaji, tombol <b>Gaji + Bonus sekaligus</b> mengunci keduanya dalam satu klik (alur kasbon &amp; konfirmasi sama).')])

E += halaman('HR · Finalisasi per orang (opsional)',
  'Di tabel slip, tiap baris punya tombol aksi. Dipakai bila hanya sebagian slip yang siap.',
  hr2, [
  (1, '<b>Final Gaji</b> — kunci gaji satu karyawan (cair tgl 1).'),
  (2, 'Status slip. <b>Draft</b> → setelah gaji final menjadi <b>Gaji Final · Bonus Draft</b>, lalu muncul tombol <b>Final Bonus</b> di baris yang sama.')])

E += halaman('HR · Langkah 4: Finalisasi Bonus (tgl 1–2) — contoh periode sudah tuntas',
  'Setelah gaji final, deretan tombol atas menampilkan tombol biru <b>Finalisasi Bonus (n)</b> selama masih ada bonus draft. '
  'Contoh di bawah: periode November yang gaji &amp; bonusnya sudah final semua.',
  hr3, [
  (1, 'Periode slip.'),
  (2, 'Penanda periode tuntas: <b>Gaji &amp; Bonus Terfinalisasi (93 slip)</b>. Sebelum itu, di posisi ini ada <b>Sinkron Bonus &amp; Reward</b> dan <b>Finalisasi Bonus (n)</b>.'),
  (3, 'Status per slip: <b>Gaji Final</b>, <b>Bonus Final</b>, dan status cair (Belum cair / Gaji dibayar · Bonus belum / Dibayar).')])

E += halaman('Finance · Tgl 1: catat termin Gaji',
  'App Finance › Pembayaran &amp; Biaya › <b>Pencairan Gaji</b>. Upload file payroll di internet banking dulu, baru catat di sini.',
  fin1, [
  (1, '<b>Periode slip</b> — bulan slip (slip November cair 1 Desember). Default: bulan lalu.'),
  (2, '<b>Kartu Termin Gaji</b> (klik untuk memilih termin): total, jadwal cair, dan progres siap / dibayar.'),
  (3, '<b>Final HR</b> — tanda gaji/bonus slip itu sudah dikunci HR. "Draft HR" = belum bisa dicatat.'),
  (4, 'Karyawan <b>tanpa rekening</b> otomatis tidak ikut batch — minta HR melengkapi Data Karyawan, lalu catat sebagai batch susulan.'),
  (5, 'Centang = ikut batch. Klik baris untuk mengeluarkan/memasukkan. Untuk admin finance juga tampil chip bank (BCA / BSI / SeaBank) + tombol "Kecualikan selain BCA".'),
  (6, 'Filter status &amp; pencarian (nama, jabatan, bank, no. rekening).'),
  (7, '<b>Sumber dana</b> — selalu <b>Rekening Utama</b> (bank), terpilih otomatis dan tidak bisa diganti. Saldo tercatat <b>boleh minus</b>: sistem hanya memberi peringatan, batch tetap bisa dicatat.'),
  (8, '<b>Catat batch gaji · N orang</b> → jendela konfirmasi (total, penerima per bank, saldo sebelum → sesudah). Hanya owner / admin / admin finance.')], tinggi=112)

E += [Paragraph('Finance · Setelah klik Catat batch', st['h']),
  P('1. Jendela konfirmasi menampilkan total batch, jumlah penerima per bank, yang tidak ikut, rekening sumber, dan saldo sebelum → sesudah. Isi catatan (mis. referensi upload payroll bank) lalu klik <b>Catat Rp …</b>.'),
  P('2. Batch langsung berstatus <b>Dibayar</b>: saldo rekening berkurang, slip di batch itu berstatus dibayar untuk termin tersebut. Tidak ada approval kedua — karena itu catat <b>hanya setelah</b> payroll bank sukses terkirim.'),
  P('3. Batch muncul di kotak <b>Batch tercatat</b> di atas tabel. Karyawan beda bank / tanpa rekening yang ditransfer manual dicatat sebagai batch kedua (centang hanya mereka).'),
  P('4. <b>Salah catat atau payroll bank gagal?</b> Klik <b>Batalkan batch (salah catat)</b> pada kartu batch, isi alasan → transaksi kas dibatalkan, saldo dikembalikan, slip kembali "siap dicatat".'),
  Spacer(1, 4 * mm),
  Paragraph('Catatan: jendela konfirmasi dan tombol Batalkan hanya tampil untuk akun owner / admin / admin finance, jadi tidak ikut tertangkap pada screenshot akun developer.', st['kecil']),
  PageBreak()]

E += halaman('Finance · Tgl 3: catat termin Bonus',
  'Klik kartu <b>Termin Bonus</b>. Alurnya sama dengan termin gaji. Termin bonus hanya bisa dicatat untuk slip yang bonusnya sudah <b>Final HR</b>.',
  fin2, [
  (1, '<b>Kartu Termin Bonus</b> terpilih (bingkai oranye). Isi termin: bonus penjualan + reward + lembur; bila potongan melebihi gaji, sisanya sudah dipotong dari bonus.'),
  (2, 'Kolom aktif kini <b>Bonus · tgl 3</b>, dengan tanda Final HR per slip. Bonus yang masih draft tampil "Bonus belum final" dan tidak bisa dicentang.'),
  (3, '<b>Catat batch bonus · N orang</b> → konfirmasi → langsung Dibayar.')])

E += halaman('Finance · Cek mutasi rekening',
  'App Finance › Kas &amp; Treasury › <b>Rekening &amp; Mutasi</b>. Setiap batch gaji/bonus tampil sebagai satu baris keluar (kategori "Gaji 11/2026" / "Bonus 11/2026") — cocokkan dengan mutasi rekening koran.',
  fin3, [
  (1, 'Pilih <b>Rekening Utama</b> (sumber dana gaji).'),
  (2, '<b>Keluar</b> bertambah sebesar batch yang dicatat; saldo akhir harus sama dengan rekening koran.'),
  (3, 'Daftar mutasi: batch tampil dengan keterangan "Payroll bank gaji/bonus …/2026 · N karyawan".')])
E.pop()  # PageBreak terakhir

def nomor(c, d):
    c.setFont('Segoe', 8); c.setFillColor(colors.HexColor('#a8a29e'))
    c.drawRightString(landscape(A4)[0] - 14 * mm, 7 * mm, f'SOP Pencairan Gaji & Bonus · hal. {d.page}')
doc.build(E, onFirstPage=nomor, onLaterPages=nomor)
print('OK', OUT + 'SOP-Pencairan-Gaji-Bonus-Akhir-Bulan.pdf')
