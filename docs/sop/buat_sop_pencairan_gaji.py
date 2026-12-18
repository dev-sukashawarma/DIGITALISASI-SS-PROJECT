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
pdfmetrics.registerFont(TTFont('SegoeSym', 'C:/Windows/Fonts/seguisym.ttf'))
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
    (1, 1766, 117, 202, 60, BIRU), (2, 269, 200, 1714, 150), (3, 290, 395, 480, 85),
    (4, 1589, 395, 146, 50, BIRU), (5, 1743, 395, 219, 50), (6, 290, 495, 1672, 38, BIRU, 'putus'),
    (7, 270, 579, 1712, 48, (120, 113, 108))], crop=(250, 60, 2012, 650))
fin2 = anotasi('fin2', [(1, 270, 593, 1697, 48, (120, 113, 108)), (2, 286, 658, 1665, 38, BIRU),
                        (3, 1074, 713, 390, 440, (22, 163, 74)), (4, 1729, 1190, 222, 48)],
               crop=(250, 430, 2012, 1289))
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
  [P('± 25–30'), P('HR'), P('Bereskan kasbon pending · Sync Gaji dari DB · Sinkron Absensi &amp; Bonus · koreksi manual'), P('HR › Payroll (hal. 3)')],
  [P('± 25–30'), P('Finance'), P('Pantau <b>Perkiraan · gaji masih draft di HR</b> di Pencairan Gaji → siapkan dana, ingatkan HR soal karyawan tanpa rekening'), P('Finance › Pencairan Gaji (hal. 6)')],
  [P('<b>Hari kerja terakhir</b>'), P('HR'), P('<b>Finalisasi Gaji (semua PT)</b> → cek angka di jendela konfirmasi → <b>Ya, Kunci Gaji</b>'), P('HR › Payroll (hal. 3–4)')],
  [P('Hari yang sama'), P('Finance'), P('Termin <b>Gaji</b>: <b>Export Excel</b> → buat jadwal payroll bank untuk tgl 1 sesuai total'), P('Finance › Pencairan Gaji (hal. 6–7)')],
  [P('<b>Tgl 1</b>'), P('Bank'), P('Payroll gaji keluar otomatis (terjadwal)'), P('—')],
  [P('Tgl 1–2 (hari kerja)'), P('HR'), P('<b>Sinkron Bonus &amp; Reward</b> → cek lembur → <b>Finalisasi Bonus</b>'), P('HR › Payroll (hal. 5)')],
  [P('Setelah bank sukses'), P('Finance'), P('<b>Catat sudah ditransfer</b> termin Gaji, lalu termin Bonus setelah ditransfer (tgl 3)'), P('Finance › Pencairan Gaji &amp; Mutasi (hal. 6–8)')],
  [P('Setelah bonus final'), P('HR'), P('Kirim slip via <b>Kirim Massal WhatsApp</b> (tidak terkirim otomatis)'), P('HR › Payroll')]]
t = Table(jadwal, colWidths=[34 * mm, 20 * mm, 150 * mm, 65 * mm])
t.setStyle(TableStyle([('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#fde7d4')),
  ('GRID', (0, 0), (-1, -1), 0.4, colors.HexColor('#e7e5e4')), ('VALIGN', (0, 0), (-1, -1), 'TOP'),
  ('BACKGROUND', (1, 2), (1, 2), colors.HexColor('#fff7ed')), ('BACKGROUND', (1, 4), (1, 4), colors.HexColor('#fff7ed')),
  ('BACKGROUND', (1, 7), (1, 7), colors.HexColor('#fff7ed')),
  ('TOPPADDING', (0, 0), (-1, -1), 4), ('BOTTOMPADDING', (0, 0), (-1, -1), 4)]))
E += [Paragraph('Urutan per bulan (slip bulan M cair awal bulan M+1) · to-do lengkap di hal. 2', st['h']), t, Spacer(1, 5 * mm),
      Paragraph('Kalau ada yang salah', st['h']),
      P('• <b>Gaji salah, finance belum mencatat batch</b>: HR buka slip kembali ke draft, perbaiki, finalisasi lagi.'),
      P('• <b>Batch sudah dicatat tapi salah / payroll bank gagal</b>: finance klik <b>Batalkan batch (salah catat)</b> di daftar batch, isi alasan. Saldo dikembalikan, slip kembali "siap dicatat", HR bisa memperbaiki.'),
      P('• <b>Sudah dibayar dan benar terkirim</b>: slip tidak diubah; koreksi masuk periode berikutnya.'),
      P('• <b>Slip PT lain (AKBAR / BARMEN)</b> dibayar di luar rekening SS — tampil abu-abu "PT lain", tidak ikut batch.'),
      P('• <b>Akhir bulan jatuh Sabtu/Minggu</b>: HR finalisasi gaji hari <b>Jumat</b>, JANGAN pakai "Gaji + Bonus sekaligus"; bonus disinkron &amp; dikunci di hari kerja berikutnya. Denda telat Sabtu–Minggu terakhir tidak terhitung.'),
      P('• <b>Tanggal cair jatuh hari libur</b>: gaji aman bila dijadwalkan di payroll bank; tanggal bonus ditetapkan owner (Desember 2026: bonus mundur ke Senin 4 Jan 2027).'),
      Spacer(1, 4 * mm),
      Paragraph('Tangkapan layar diambil dari tampilan asli app (data November–Desember 2026, akun developer). '
                'Kotak bernomor = langkah; biru = info; merah = peringatan; hijau = tanda sudah final.', st['kecil']),
      PageBreak()]

# ---------- to-do list ----------
CB = '<font name="SegoeSym" size="11">\u2610</font>'
def todo(judul, warna, baris):
    rows = [[Paragraph('<b>Kapan</b>', st['bb']), Paragraph('', st['b']), Paragraph('<b>Tugas</b>', st['bb'])]]
    for kapan, tugas in baris:
        for i, tg in enumerate(tugas):
            rows.append([Paragraph(kapan if i == 0 else '', st['bb']), Paragraph(CB, st['b']), Paragraph(tg, st['b'])])
    t = Table(rows, colWidths=[46 * mm, 8 * mm, 215 * mm], repeatRows=1)
    sty = [('BACKGROUND', (0, 0), (-1, 0), warna), ('VALIGN', (0, 0), (-1, -1), 'TOP'),
           ('LINEBELOW', (0, 0), (-1, -1), 0.3, colors.HexColor('#e7e5e4')),
           ('TOPPADDING', (0, 0), (-1, -1), 2.5), ('BOTTOMPADDING', (0, 0), (-1, -1), 2.5)]
    t.setStyle(TableStyle(sty))
    return [Paragraph(judul, st['h']), t]

E += todo('To-do HR — periode Desember 2026', colors.HexColor('#fde7d4'), [
  ('Sebelum Kamis 31 Des', [
    'Buka <b>Kompensasi › Payroll &amp; Slip Gaji</b>, pilih periode <b>Desember 2026</b>; bila slip belum ada klik <b>Generate Slip</b>.',
    'Klik <b>Sync Gaji dari DB</b> (gapok, tunjangan, staf baru).',
    'Selesaikan pengajuan kasbon pending di Modul Kasbon.',
    'Lengkapi <b>nama bank &amp; no. rekening</b> karyawan yang belum punya (lihat peringatan di halaman finance).']),
  ('Kamis 31 Des (pagi)', [
    'Klik <b>Sinkron Absensi &amp; Bonus</b> (denda telat, bonus penjualan, reward).',
    'Koreksi manual lewat <b>Edit</b> bila ada — SESUDAH sinkron, supaya tidak tertimpa.',
    '<b>Finalisasi Gaji (semua PT)</b> → cek <b>Termin gaji · cair tgl 1</b> di jendela konfirmasi → <b>Ya, Kunci Gaji</b>. Jangan pakai "Gaji + Bonus sekaligus".',
    'Kabari finance: gaji sudah final.']),
  ('Senin 4 Jan 2027 (pagi)', [
    'Klik <b>Sinkron Bonus &amp; Reward</b> (penjualan s/d 31 Des masuk).',
    'Cek lembur &amp; bonus, perbaiki lewat <b>Edit Bonus</b> bila perlu.',
    '<b>Finalisasi Bonus</b> → cek <b>Termin bonus</b> &amp; jumlah slip yang dilewati → <b>Ya, Kunci Bonus</b>.',
    'Kabari finance: bonus sudah final. Kirim slip lewat <b>Kirim Massal WhatsApp</b>.']),
])
E += [Spacer(1, 3 * mm)]
E += todo('To-do Finance — periode Desember 2026', colors.HexColor('#dbeafe'), [
  ('Sepekan sebelumnya', [
    'Buka <b>Pencairan Gaji</b> periode Desember: pantau kotak <b>Perkiraan · gaji masih draft di HR</b>, siapkan dana di Rekening Utama.',
    'Ingatkan HR bila ada karyawan <b>belum punya rekening</b>.']),
  ('Kamis 31 Des (setelah HR final)', [
    'Termin <b>Gaji</b>: cek total &amp; total per bank, klik <b>Export Excel</b> (sheet Transfer = daftar upload bank).',
    'Buat <b>jadwal payroll bank</b> untuk cair 1 Jan sesuai total di layar.']),
  ('Senin 4 Jan 2027', [
    'Pastikan payroll gaji 1 Jan sukses → periode <b>Desember 2026</b> (terbuka otomatis = bulan lalu), termin Gaji → <b>Catat sudah ditransfer</b>.',
    'Setelah HR finalisasi bonus: termin <b>Bonus</b> → Export Excel → transfer → setelah sukses <b>Catat sudah ditransfer</b>.',
    'Cek <b>Rekening &amp; Mutasi</b>: 2 transaksi keluar dari Rekening Utama (gaji &amp; bonus).',
    'Karyawan tanpa rekening yang dibayar manual: catat sebagai batch kedua. Salah catat → <b>Batalkan batch (salah catat)</b>.']),
])
E += [Spacer(1, 2 * mm), Paragraph('Tanggal transaksi di Mutasi = saat tombol Catat ditekan. Catat di hari transfer bank sukses.', st['kecil']), PageBreak()]

E += halaman('HR · Langkah 1–2: siapkan slip, lalu Finalisasi Gaji',
  'App HR › Kompensasi › <b>Payroll &amp; Slip Gaji</b>. Pilih periode (bulan slip). Semua slip masih <b>Draft</b>.',
  hr1, [
  (1, '<b>Guard kasbon.</b> Bila banner ini muncul, setujui/tolak dulu pengajuan kasbon di Modul Kasbon — finalisasi gaji tertahan selama masih ada kasbon pending.'),
  (2, '<b>Sync Gaji dari DB</b> — ambil gapok &amp; tunjangan terbaru, tambahkan staf baru.'),
  (3, '<b>Sinkron Absensi &amp; Bonus</b> — hitung denda telat. Ulangi setelah absensi hari terakhir masuk.'),
  (4, '<b>Finalisasi Gaji (semua PT)</b> — hari kerja terakhir. Muncul jendela konfirmasi berisi <b>Termin gaji · cair tgl 1</b> (yang akan ditransfer finance), termin bonus (belum dikunci) dan potongan kasbon → <b>Ya, Kunci Gaji</b>. Bonus <u>belum</u> terkunci.'),
  (5, '<b>Sinkron Bonus &amp; Reward</b> — dipakai lagi tgl 1–2 sebelum Finalisasi Bonus.'),
  ('i', 'Bila data bonus sudah lengkap bersamaan dengan gaji, tombol <b>Gaji + Bonus sekaligus</b> mengunci keduanya dalam satu klik (alur kasbon &amp; konfirmasi sama).')])

E += halaman('HR · Finalisasi per orang (opsional)',
  'Di tabel slip, tiap baris punya tombol aksi. Dipakai bila hanya sebagian slip yang siap.',
  hr2, [
  (1, '<b>Final Gaji</b> — kunci gaji satu karyawan. Jendela konfirmasi menampilkan nama, nominal gaji tgl 1 &amp; bonus tgl 3; tombol <b>Final Bonus</b> sama.'),
  (2, 'Status slip. <b>Draft</b> → setelah gaji final menjadi <b>Gaji Final · Bonus Draft</b>, lalu muncul tombol <b>Final Bonus</b> di baris yang sama.')])

E += halaman('HR · Finalisasi Bonus (hari kerja setelah tgl 1) — contoh periode sudah tuntas',
  'Setelah gaji final, deretan tombol atas menampilkan tombol biru <b>Finalisasi Bonus (n)</b> selama masih ada bonus draft. '
  'Contoh di bawah: periode November yang gaji &amp; bonusnya sudah final semua.',
  hr3, [
  (1, 'Periode slip.'),
  (2, 'Penanda periode tuntas: <b>Gaji &amp; Bonus Terfinalisasi (93 slip)</b>. Sebelum itu, di posisi ini ada <b>Sinkron Bonus &amp; Reward</b> dan <b>Finalisasi Bonus (n)</b> — klik → jendela konfirmasi (total bonus tgl 3, slip yang dilewati karena gaji belum final) → <b>Ya, Kunci Bonus</b>.'),
  (3, 'Status per slip: <b>Gaji Final</b>, <b>Bonus Final</b>, dan status cair (Belum cair / Gaji dibayar · Bonus belum / Dibayar).')])

E += halaman('Finance · Pencairan Gaji: berapa yang harus ditransfer',
  'App Finance › Pembayaran &amp; Biaya › <b>Pencairan Gaji</b>. Contoh periode Desember 2026 saat gaji masih draft di HR.',
  fin1, [
  (1, '<b>Periode slip</b> — bulan slip; terbuka otomatis bulan lalu (Januari → Desember).'),
  (2, '<b>Kartu Termin Gaji / Bonus</b> — klik untuk memilih termin; total, jadwal cair, progres dibayar &amp; tanda finalisasi HR.'),
  (3, '<b>Yang harus ditransfer</b> — total termin terpilih untuk slip yang sudah final HR, jumlah orang, dan total per bank. Kotak kuning <b>Tidak ikut</b> = karyawan tanpa rekening / dikecualikan.'),
  (4, '<b>Export Excel</b> — sheet <b>Transfer</b> (nama, bank, rekening, nominal, total per bank → untuk payroll bank) &amp; <b>Rincian Gaji</b> (gapok, tunjangan, potongan, bonus, nominal per termin, status).'),
  (5, '<b>Catat sudah ditransfer</b> — setelah payroll bank sukses → konfirmasi (total, penerima per bank, saldo Rekening Utama sebelum → sesudah; boleh minus) → batch langsung <b>Dibayar</b>. Hanya owner / admin / admin finance.'),
  (6, '<b>Perkiraan · gaji masih draft di HR</b> — untuk menyiapkan dana sebelum HR finalisasi; tidak masuk total &amp; tidak bisa dicatat.'),
  (7, '<b>Rincian per karyawan</b> (dilipat) — buka bila perlu mencari orang atau mengeluarkan seseorang dari batch.')], tinggi=100)

E += halaman('Finance · Rincian per karyawan (dibuka)',
  'Contoh periode November 2026 (sudah dibayar). Klik baris untuk mengeluarkan/memasukkan karyawan ke batch.',
  fin2, [
  (1, 'Klik judul untuk membuka/menutup rincian.'),
  (2, 'Cari nama, jabatan, bank, no. rekening · filter status (Siap dicatat, Bonus belum final, Dibayar, PT lain).'),
  (3, 'Nominal <b>Gaji · tgl 1</b> &amp; <b>Bonus · tgl 3</b> per orang dengan tanda <b>Final HR</b> / <b>Draft HR</b>.'),
  (4, 'Saat rincian dibuka, bar bawah menampilkan ringkasan batch &amp; tombol catat yang sama.'),
  ('i', 'Salah catat atau payroll bank gagal? Kartu batch di atas tabel punya tombol <b>Batalkan batch (salah catat)</b> — alasan wajib; saldo dikembalikan, slip kembali "siap dicatat".')], tinggi=100)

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
