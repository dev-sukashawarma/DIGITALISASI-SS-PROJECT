# Membangun docs/desain/panduan-ukuran-gambar-aplikasi-pelanggan.pdf
# (panduan ukuran gambar untuk tim desain). Butuh reportlab + font Segoe UI (Windows).
#
# python scripts/desain/buat_pdf_ukuran_gambar.py \
#   docs/desain/panduan-ukuran-gambar-aplikasi-pelanggan.pdf \
#   mobile/customer-app/app/src/main/res/drawable/logo_suka.png
#
# Angka di sini disalin dari kode aplikasi (RASIO_BANNER, PromoPopupDialog, FotoMenu,
# SplashAplikasiScreen) dan dashboard admin (kompresGambar.ts, PanelEditMenuApp.tsx).
# Ubah tampilan aplikasi -> perbarui skrip ini & bangun ulang PDF-nya.

"""Bangun PDF panduan ukuran gambar aplikasi pelanggan Suka Shawarma."""
import sys
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.lib import colors
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.enums import TA_LEFT, TA_CENTER
from reportlab.platypus import (SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle,
                                Flowable, Image, KeepTogether, PageBreak)
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont

OUT, LOGO = sys.argv[1], sys.argv[2]

pdfmetrics.registerFont(TTFont("Segoe", "C:/Windows/Fonts/segoeui.ttf"))
pdfmetrics.registerFont(TTFont("SegoeB", "C:/Windows/Fonts/segoeuib.ttf"))
from reportlab.pdfbase.pdfmetrics import registerFontFamily
registerFontFamily("Segoe", normal="Segoe", bold="SegoeB", italic="Segoe", boldItalic="SegoeB")

BROWN = colors.HexColor("#701604")
ORANGE = colors.HexColor("#F29744")
INK = colors.HexColor("#400A07")
MUTED = colors.HexColor("#8F705A")
TINT = colors.HexColor("#FDF0E2")
LINE = colors.HexColor("#EAE6E2")
GREEN = colors.HexColor("#2E7D32")
RED = colors.HexColor("#D32F2F")

body = ParagraphStyle("body", fontName="Segoe", fontSize=9.5, leading=13.5, textColor=INK)
small = ParagraphStyle("small", parent=body, fontSize=8, leading=11, textColor=MUTED)
bullet = ParagraphStyle("bullet", parent=body, leftIndent=10, bulletIndent=0, spaceAfter=2.5)
h1 = ParagraphStyle("h1", fontName="SegoeB", fontSize=20, leading=24, textColor=BROWN)
h2 = ParagraphStyle("h2", fontName="SegoeB", fontSize=13.5, leading=17, textColor=BROWN,
                    spaceBefore=4, spaceAfter=2)
sub = ParagraphStyle("sub", parent=body, fontSize=10, textColor=MUTED)
size_style = ParagraphStyle("size", fontName="SegoeB", fontSize=16, leading=19, textColor=INK)
cell = ParagraphStyle("cell", parent=body, fontSize=9, leading=12)
cellb = ParagraphStyle("cellb", parent=cell, fontName="SegoeB")
cellh = ParagraphStyle("cellh", parent=cell, fontName="SegoeB", textColor=colors.white)


def B(items):
    return [Paragraph(t, bullet, bulletText="•") for t in items]


class Diagram(Flowable):
    """Gambar skema: kanvas gambar (px) diskalakan ke kotak maksimum."""

    def __init__(self, w_px, h_px, max_w, max_h, zones, radius_px=0, circle=None):
        super().__init__()
        self.w_px, self.h_px = w_px, h_px
        self.s = min(max_w / w_px, max_h / h_px)
        self.zones, self.radius_px, self.circle = zones, radius_px, circle
        self.pad_l, self.pad_b, self.pad_t = 30, 6, 16
        self.width = w_px * self.s + self.pad_l + 4
        self.height = h_px * self.s + self.pad_b + self.pad_t

    def px(self, x, y, w, h):
        """Koordinat px (asal kiri-atas) -> titik PDF."""
        s = self.s
        return (self.pad_l + x * s, self.pad_b + (self.h_px - y - h) * s, w * s, h * s)

    def draw(self):
        c = self.canv
        W, H = self.w_px * self.s, self.h_px * self.s
        x0, y0 = self.pad_l, self.pad_b
        # kanvas gambar
        c.setFillColor(TINT)
        c.setStrokeColor(MUTED)
        c.setLineWidth(0.8)
        c.roundRect(x0, y0, W, H, self.radius_px * self.s, stroke=1, fill=1)
        c.saveState()
        p = c.beginPath()
        p.roundRect(x0, y0, W, H, self.radius_px * self.s)
        c.clipPath(p, stroke=0, fill=0)
        for kind, (x, y, w, h), label in self.zones:
            X, Y, Ww, Hh = self.px(x, y, w, h)
            c.saveState()
            if kind == "crop":
                c.setFillColor(RED)
                c.setFillAlpha(0.16)
                c.rect(X, Y, Ww, Hh, stroke=0, fill=1)
                c.setFillAlpha(1)
                c.setFillColor(RED)
            elif kind == "reserved":
                c.setFillColor(BROWN)
                c.setFillAlpha(0.22)
                c.rect(X, Y, Ww, Hh, stroke=0, fill=1)
                c.setFillAlpha(1)
                c.setFillColor(BROWN)
            elif kind == "safe":
                c.setStrokeColor(GREEN)
                c.setLineWidth(1.3)
                c.setDash(4, 3)
                c.rect(X, Y, Ww, Hh, stroke=1, fill=0)
                c.setFillColor(GREEN)
            elif kind == "crop_outline":
                c.setStrokeColor(MUTED)
                c.setLineWidth(0.9)
                c.setDash(1.5, 2)
                c.rect(X, Y, Ww, Hh, stroke=1, fill=0)
                c.setFillColor(MUTED)
            if label:
                c.setFont("SegoeB", 7)
                lines = label.split("\n")
                for i, ln in enumerate(lines):
                    c.drawCentredString(X + Ww / 2, Y + Hh / 2 + (len(lines) / 2 - i - 0.8) * 8.5, ln)
            c.restoreState()
        c.restoreState()
        if self.circle:
            cx, cy, d, label = self.circle
            X, Y, _, _ = self.px(cx, cy, 0, 0)
            c.saveState()
            c.setStrokeColor(GREEN)
            c.setLineWidth(1.3)
            c.setDash(4, 3)
            c.circle(X, Y, d / 2 * self.s, stroke=1, fill=0)
            c.setFillColor(GREEN)
            c.setFont("SegoeB", 7)
            c.drawCentredString(X, Y - 3, label)
            c.restoreState()
        # label dimensi
        c.setFillColor(MUTED)
        c.setFont("Segoe", 7.5)
        c.drawCentredString(x0 + W / 2, y0 + H + 5, f"{self.w_px} px")
        c.saveState()
        c.translate(x0 - 7, y0 + H / 2)
        c.rotate(90)
        c.drawCentredString(0, 0, f"{self.h_px} px")
        c.restoreState()


def section(no, judul, tempat, ukuran, rasio, diagram, poin, fungsi, diag_col=78 * mm):
    kanan = [Paragraph(f"<font color='#8F705A'>Ukuran</font>", small),
             Paragraph(ukuran, size_style),
             Paragraph(f"Rasio {rasio}", sub), Spacer(1, 5)] + B(poin)
    t = Table([[diagram, kanan]], colWidths=[diag_col, None])
    t.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "TOP"),
                           ("LEFTPADDING", (0, 0), (-1, -1), 0),
                           ("RIGHTPADDING", (0, 0), (0, 0), 10)]))
    return KeepTogether([
        Paragraph(f"{no}. {judul}", h2),
        Paragraph(f"Diunggah di: <b>{tempat}</b>", small),
        Spacer(1, 6), kotak_fungsi(fungsi), Spacer(1, 8), t, Spacer(1, 10),
        Table([[""]], colWidths=[174 * mm], rowHeights=[1],
              style=[("LINEABOVE", (0, 0), (-1, -1), 0.6, LINE)]),
        Spacer(1, 6),
    ])


fungsi_style = ParagraphStyle("fungsi", parent=body, fontSize=9.5, leading=13.5)


def kotak_fungsi(teks):
    t = Table([[Paragraph(f"<b>Fungsinya:</b> {teks}", fungsi_style)]], colWidths=[174 * mm])
    t.setStyle(TableStyle([("BACKGROUND", (0, 0), (-1, -1), TINT),
                           ("LINEBEFORE", (0, 0), (0, -1), 3, ORANGE),
                           ("LEFTPADDING", (0, 0), (-1, -1), 10), ("RIGHTPADDING", (0, 0), (-1, -1), 10),
                           ("TOPPADDING", (0, 0), (-1, -1), 7), ("BOTTOMPADDING", (0, 0), (-1, -1), 7)]))
    return t


def legenda():
    def kotak(kind):
        class K(Flowable):
            def __init__(s):
                super().__init__()
                s.width, s.height = 14, 9
            def draw(s):
                c = s.canv
                if kind == "safe":
                    c.setStrokeColor(GREEN); c.setDash(3, 2); c.setLineWidth(1.2)
                    c.rect(0, 0, 14, 9, stroke=1, fill=0)
                else:
                    c.setFillColor(RED if kind == "crop" else BROWN)
                    c.setFillAlpha(0.2 if kind == "crop" else 0.3)
                    c.rect(0, 0, 14, 9, stroke=0, fill=1)
        return K()
    data = [[kotak("safe"), Paragraph("<b>Area aman</b> — semua teks, logo &amp; produk penting di dalam garis ini", small),
             kotak("crop"), Paragraph("<b>Bisa terpotong</b> di sebagian HP", small),
             kotak("reserved"), Paragraph("<b>Dipakai aplikasi</b> — kosongkan dari elemen penting", small)]]
    t = Table(data, colWidths=[18, 62 * mm, 18, 40 * mm, 18, None])
    t.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                           ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#F6F5F3")),
                           ("TOPPADDING", (0, 0), (-1, -1), 6), ("BOTTOMPADDING", (0, 0), (-1, -1), 6)]))
    return t


def footer(c, doc):
    c.saveState()
    c.setFont("Segoe", 7.5)
    c.setFillColor(MUTED)
    c.drawString(18 * mm, 10 * mm, "Suka Shawarma · Panduan Ukuran Gambar Aplikasi Pelanggan · 19 Desember 2026")
    c.drawRightString(A4[0] - 18 * mm, 10 * mm, f"Halaman {doc.page}")
    c.restoreState()


story = []
logo = Image(LOGO, width=22 * mm, height=22 * mm)
judul = [Paragraph("Panduan Ukuran Gambar", h1),
         Paragraph("Aplikasi Pelanggan Suka Shawarma (Android &amp; iOS) — untuk tim desain", sub)]
t = Table([[logo, judul]], colWidths=[26 * mm, None])
t.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "MIDDLE"), ("LEFTPADDING", (0, 0), (-1, -1), 0)]))
story += [t, Spacer(1, 10)]

# ringkasan
rows = [[Paragraph(x, cellh) for x in ["Jenis gambar", "Fungsi", "Ukuran desain", "Rasio", "Diunggah di (Admin › App Retail)"]],
        [Paragraph("Banner Beranda (carousel)", cellb), Paragraph("Slide promo yang bergeser di atas Beranda", cell), Paragraph("1280 × 776 px", cell), Paragraph("1,65 : 1", cell), Paragraph("Banner › Carousel Beranda", cell)],
        [Paragraph("Popup Promo Beranda", cellb), Paragraph("Jendela promo yang muncul sendiri sekali saat masuk Beranda", cell), Paragraph("1280 × 720 px", cell), Paragraph("16 : 9", cell), Paragraph("Banner › Popup Beranda", cell)],
        [Paragraph("Layar Pembuka (splash)", cellb), Paragraph("Gambar penuh layar tiap aplikasi dibuka", cell), Paragraph("1080 × 1920 px", cell), Paragraph("9 : 16", cell), Paragraph("Splash", cell)],
        [Paragraph("Foto Menu", cellb), Paragraph("Foto produk di semua tempat menu tampil", cell), Paragraph("800 × 800 px", cell), Paragraph("1 : 1", cell), Paragraph("Menu", cell)]]
tbl = Table(rows, colWidths=[36 * mm, 48 * mm, 28 * mm, 18 * mm, None])
tbl.setStyle(TableStyle([
    ("BACKGROUND", (0, 0), (-1, 0), BROWN),
    ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F6F5F3")]),
    ("BOX", (0, 0), (-1, -1), 0.6, LINE), ("LINEBELOW", (0, 1), (-1, -1), 0.4, LINE),
    ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
    ("TOPPADDING", (0, 0), (-1, -1), 6), ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
]))
story += [tbl, Spacer(1, 10)]
story += [Paragraph("<b>Aturan umum</b>", body), Spacer(1, 3)] + B([
    "Format <b>JPG</b> atau <b>WebP</b>. PNG hanya bila butuh latar transparan.",
    "Dashboard admin otomatis mengecilkan gambar yang sisi terpanjangnya lebih dari <b>1280 px</b> "
    "atau berkasnya lebih dari <b>300 KB</b>. Mendesain lebih besar dari ukuran di tabel tidak menambah ketajaman.",
    "Pakai <b>warna RGB (sRGB)</b>, bukan CMYK.",
    "Halaman admin <b>belum menampilkan ukuran yang disarankan</b> — pakai panduan ini sebagai acuan.",
    "Gambar ditampilkan secara <i>isi penuh</i>: bila bentuk layar berbeda, pinggirnya dipotong — "
    "bukan diberi garis kosong. Karena itu setiap jenis gambar punya <b>area aman</b>.",
])
story += [Spacer(1, 8), legenda(), Spacer(1, 12)]

# 1. banner
story.append(section(
    1, "Banner Beranda (carousel)", "Admin › App Retail › Banner › Carousel Beranda",
    "1280 × 776 px", "1,65 : 1 — tetap di semua HP, tidak terpotong",
    Diagram(1280, 776, 64 * mm, 60 * mm, [
        ("reserved", (0, 356, 820, 420), "Lencana, judul, subjudul\n& tombol dari aplikasi"),
        ("safe", (60, 60, 1160, 656), ""),
    ], radius_px=95),
    [
        "Sudut kartu membulat. Jaga teks &amp; logo minimal <b>60 px dari tepi</b>.",
        "Aplikasi menimpa bagian bawah gambar dengan <b>gradasi gelap</b> (mulai ±35% tinggi ke bawah), "
        "lalu menulis <b>lencana, judul, subjudul &amp; tombol</b> (diketik di admin) di <b>kiri bawah</b>.",
        "Kosongkan area <b>±820 × 420 px di kiri bawah</b>. Letakkan foto produk di kanan atau tengah atas.",
        "<b>Jangan menulis judul promo di gambar</b> — judul sudah dari kolom admin, nanti tertulis dua kali.",
        "Banner lama berasio 2 : 1 kini terpotong kiri-kanan; sebaiknya dibuat ulang dengan ukuran ini.",
    ],
    "slide promosi yang bergeser di bagian paling atas Beranda — hal pertama yang dilihat pelanggan "
    "saat membuka aplikasi. Dipakai untuk promo, menu baru, atau kampanye, dan berlaku untuk "
    "<b>semua outlet</b>. Bisa lebih dari satu banner; urutannya mengikuti kolom <b>Urutan</b> dan tiap "
    "banner bisa dinyalakan/dimatikan. Saat diketuk, admin memilih: <b>tanpa aksi</b>, <b>buka daftar Menu</b>, "
    "atau <b>buka menu tertentu</b>. Perubahan terlihat begitu pelanggan membuka Beranda lagi."))

# 2. popup
story.append(section(
    2, "Popup Promo Beranda", "Admin › App Retail › Banner › Popup Beranda",
    "1280 × 720 px", "16 : 9",
    Diagram(1280, 720, 64 * mm, 60 * mm, [
        ("crop", (0, 0, 60, 720), ""), ("crop", (1220, 0, 60, 720), ""),
        ("crop", (60, 0, 1160, 40), ""), ("crop", (60, 680, 1160, 40), ""),
        ("reserved", (1080, 0, 200, 170), "Tutup"),
        ("reserved", (0, 0, 380, 150), "Lencana"),
        ("safe", (60, 40, 1160, 640), "AREA AMAN 1160 × 640"),
    ], radius_px=60),
    [
        "Tinggi gambar di popup tetap, tapi lebarnya mengikuti layar HP — bisa terpotong "
        "<b>±60 px kiri-kanan</b> (HP sempit) atau <b>±40 px atas-bawah</b> (HP lebar).",
        "Semua yang penting masuk kotak tengah <b>1160 × 640 px</b>.",
        "<b>Pojok kanan atas</b> (±200 × 170 px) tertutup tombol tutup, dan <b>kiri atas</b> (±380 × 150 px) dipakai lencana promo bila diisi di admin — kosongkan keduanya.",
        "Teks ajakan &amp; tombol popup ditulis aplikasi di bawah gambar; gambar cukup visual promonya.",
    ],
    "jendela promo yang muncul sendiri di atas Beranda saat pelanggan masuk, untuk pengumuman yang "
    "harus terlihat: promo besar, menu baru, atau event. <b>Hanya satu popup yang tampil</b> — bila lebih "
    "dari satu dinyalakan, yang dipakai adalah Urutan terkecil. Tiap popup tampil <b>sekali per HP</b>: "
    "setelah ditutup tidak muncul lagi (popup baru akan muncul lagi). Muncul setelah pelanggan memilih "
    "outlet yang sedang buka. Aksi tombolnya sama dengan banner."))

# 3. splash
story.append(section(
    3, "Layar Pembuka (splash)", "Admin › App Retail › Splash",
    "1080 × 1920 px", "9 : 16 — tampil penuh satu layar",
    Diagram(1080, 1920, 44 * mm, 72 * mm, [
        ("crop", (0, 0, 110, 1920), ""), ("crop", (970, 0, 110, 1920), ""),
        ("reserved", (110, 0, 860, 150), "Jam & baterai"),
        ("reserved", (110, 1770, 860, 150), "Tombol navigasi HP"),
        ("safe", (110, 150, 860, 1620), "AREA AMAN\n860 × 1620"),
    ]),
    [
        "Admin mengecilkan otomatis ke <b>720 × 1280 px</b>; tetap desain di 1080 × 1920.",
        "HP yang layarnya lebih panjang (9 : 19,5 – 9 : 20) memotong <b>±110 px di kiri dan kanan</b>.",
        "Logo &amp; teks di tengah, dalam lebar <b>860 px</b>.",
        "Jaga <b>±150 px dari atas</b> (jam, sinyal, baterai) dan <b>±150 px dari bawah</b> (tombol navigasi HP).",
        "Latar boleh penuh sampai tepi (warna/pola) supaya tidak ada garis kosong saat terpotong.",
    ],
    "gambar pertama yang tampil penuh layar <b>setiap kali aplikasi dibuka</b>, selama 1, 2, 3, 4, "
    "atau 5 detik (dipilih di admin), sebelum masuk Beranda. Untuk kesan merek atau kampanye musiman. Gambar baru "
    "tampil mulai pembukaan aplikasi <b>berikutnya</b> (diunduh dulu di latar). Bila dikosongkan, "
    "aplikasi memakai gambar bawaannya.", diag_col=58 * mm))

# 4. foto menu
story.append(section(
    4, "Foto Menu", "Admin › App Retail › Menu",
    "800 × 800 px", "1 : 1 (persegi)",
    Diagram(800, 800, 58 * mm, 58 * mm, [
        ("crop_outline", (0, 90, 800, 620), ""),
    ], radius_px=40, circle=(400, 400, 600, "AREA AMAN Ø 600 px")),
    [
        "Disimpan admin sebagai WebP maksimal 800 × 800 px. Admin <b>tidak</b> memotongnya jadi persegi, "
        "jadi foto <b>wajib dibuat persegi</b> sejak awal.",
        "Satu foto dipotong berbeda di tiap layar: <b>persegi</b> (daftar menu), <b>1,15 : 1</b> (kartu Beranda), "
        "<b>±1,3 : 1</b> (halaman detail — garis titik-titik), dan <b>lingkaran</b> (kartu besar &amp; ikon kategori).",
        "Produk harus utuh di dalam <b>lingkaran tengah berdiameter ±600 px</b>.",
        "<b>Tanpa teks, harga, atau logo</b> di foto — aplikasi sudah menulisnya, dan pinggir foto bisa terpotong.",
        "Seragamkan semua foto: sudut pengambilan, pencahayaan, dan warna latar sama. Latar polos/netral paling aman.",
    ],
    "foto produk yang tampil di <b>semua tempat menu muncul</b>: daftar Menu, kartu Menu Terlaris dan "
    "deretan kategori di Beranda, kartu besar Beranda, ikon kategori, dan halaman detail menu (paling "
    "besar, selebar layar). Foto inilah yang paling menentukan pelanggan jadi membeli atau tidak. "
    "Bila foto aplikasi belum diunggah, aplikasi memakai <b>foto dari kasir (POS)</b>. Foto baru "
    "muncul di aplikasi paling lambat ±5 menit setelah disimpan.",
    diag_col=74 * mm))

# tidak perlu dibuat + checklist
story.append(KeepTogether([
    Paragraph("Tidak perlu dibuat", h2), Spacer(1, 2)] + B([
        "<b>Gambar kategori</b> — aplikasi otomatis memakai foto menu pertama di kategori itu.",
        "<b>Logo &amp; ikon aplikasi</b> — sudah tertanam di aplikasi. Mengganti butuh rilis versi baru di Play Store / App Store.",
    ]) + [Spacer(1, 10), Paragraph("Cek sebelum mengirim", h2), Spacer(1, 2)] + B([
        "Ukuran piksel sesuai tabel, mode warna RGB.",
        "Teks, logo &amp; produk ada di dalam area aman; area yang dipakai aplikasi kosong.",
        "Berkas JPG/WebP, idealnya di bawah 300 KB (banner/popup) — tidak wajib, admin mengecilkan otomatis.",
        "Banner &amp; popup: judul promo tidak ditulis di gambar (diketik di kolom admin).",
    ])))

doc = SimpleDocTemplate(OUT, pagesize=A4, leftMargin=18 * mm, rightMargin=18 * mm,
                        topMargin=16 * mm, bottomMargin=18 * mm,
                        title="Panduan Ukuran Gambar Aplikasi Pelanggan Suka Shawarma",
                        author="Suka Shawarma")
doc.build(story, onFirstPage=footer, onLaterPages=footer)
print("OK", OUT)
