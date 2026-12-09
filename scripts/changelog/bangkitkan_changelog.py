"""Bangkitkan CHANGELOG.md dari riwayat git.

Sumber: commit non-merge berawalan feat/fix/perf (conventional commit).
Dikelompokkan per bulan (terbaru di atas), lalu per app (scope commit).

Jalankan dari root repo:
    python scripts/changelog/bangkitkan_changelog.py

Berkas CHANGELOG.md ditulis ulang penuh setiap kali; jangan disunting tangan,
perbaiki pesan commit-nya (untuk ke depan) atau aturan di skrip ini.
"""
from __future__ import annotations

import re
import subprocess
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]

BULAN = [
    "", "Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli",
    "Agustus", "September", "Oktober", "November", "Desember",
]

JENIS = {"feat": "Baru", "fix": "Perbaikan", "perf": "Performa"}

# Scope lama/singkatan -> nama app di monorepo.
ALIAS = {
    "admin": "admin-dashboard",
    "pos": "pos-kasir",
    "pos-admin": "admin-dashboard",
    "hr": "HR",
    "supabase": "db",
    "database": "db",
    "migration": "db",
    "migrations": "db",
    "native": "native-superapp",
    "superapp": "native-superapp",
}

POLA = re.compile(r"^(feat|fix|perf)(?:\(([^)]*)\))?!?:\s*(.+)$")


def nama_app(scope: str | None) -> str:
    if not scope:
        return "Umum"
    utama = re.split(r"[,/ ]", scope.strip())[0].strip().lower()
    if not utama:
        return "Umum"
    return ALIAS.get(utama, utama)


def main() -> None:
    keluaran = subprocess.run(
        ["git", "log", "--no-merges", "--date=format:%Y-%m-%d",
         "--format=%h%x1f%ad%x1f%s"],
        cwd=ROOT, capture_output=True, text=True, encoding="utf-8", check=True,
    ).stdout

    per_bulan: dict[str, dict[str, list[str]]] = defaultdict(lambda: defaultdict(list))
    jumlah = 0
    for baris in keluaran.splitlines():
        try:
            sha, tanggal, subjek = baris.split("\x1f", 2)
        except ValueError:
            continue
        m = POLA.match(subjek.strip())
        if not m:
            continue
        jenis, scope, isi = m.groups()
        app = nama_app(scope)
        isi = isi.strip().replace("|", "\\|")
        per_bulan[tanggal[:7]][app].append(
            f"- {tanggal[8:]} · **{JENIS[jenis]}** — {isi} (`{sha}`)"
        )
        jumlah += 1

    out = [
        "# Changelog",
        "",
        "Log perubahan seluruh monorepo, dibangkitkan otomatis dari pesan commit",
        "(`feat` = Baru, `fix` = Perbaikan, `perf` = Performa). Jangan disunting",
        "tangan — jalankan ulang `python scripts/changelog/bangkitkan_changelog.py`.",
        "",
        "Konteks & keputusan di balik perubahan besar ada di [docs/sesi/](docs/sesi/README.md),",
        "desain di `docs/superpowers/specs/`, keputusan arsitektur di `docs/adr/`.",
        "",
        f"Total {jumlah} perubahan.",
        "",
    ]
    for bulan in sorted(per_bulan, reverse=True):
        th, bl = bulan.split("-")
        apps = per_bulan[bulan]
        total = sum(len(v) for v in apps.values())
        out += [f"## {BULAN[int(bl)]} {th} ({total})", ""]
        # App dengan perubahan terbanyak di atas, "Umum" paling bawah.
        for app in sorted(apps, key=lambda a: (a == "Umum", -len(apps[a]), a)):
            out += [f"### {app}", ""]
            out += apps[app]  # git log sudah terbaru di atas
            out.append("")

    (ROOT / "CHANGELOG.md").write_text("\n".join(out), encoding="utf-8", newline="\n")
    print(f"CHANGELOG.md: {jumlah} perubahan, {len(per_bulan)} bulan")


if __name__ == "__main__":
    main()
