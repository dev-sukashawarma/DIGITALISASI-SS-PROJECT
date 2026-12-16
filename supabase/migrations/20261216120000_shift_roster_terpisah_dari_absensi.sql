-- Shift Roster HR punya tabel sendiri.
--
-- Sebelumnya halaman /roster (apps/HR) menyimpan jadwal ke attendance_logs dengan
-- status 'hadir' — termasuk tanggal mendatang. attendance_logs dihitung sebagai
-- kehadiran oleh pool bonus crew (status = 'hadir') dan rekap payroll, jadi jadwal
-- = kehadiran palsu. Jadwal kini disimpan terpisah; attendance_logs hanya kehadiran.
--
-- Baris lama yang dibuat roster TIDAK dihapus di sini (hanya 1 baris, 15 Sep 2026,
-- bulan yang sudah closing) — angka closing sengaja tidak diubah.

CREATE TABLE IF NOT EXISTS public.shift_roster (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  staff_id    uuid NOT NULL REFERENCES public.outlet_staff(id) ON DELETE CASCADE,
  outlet_id   uuid NOT NULL REFERENCES public.outlets(id) ON DELETE CASCADE,
  date        date NOT NULL,
  shift       text NOT NULL CHECK (shift IN ('Pagi', 'Siang', 'Sore', 'Malam', 'Middle', 'Full', 'Off')),
  updated_by  uuid DEFAULT auth.uid(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (staff_id, date)
);

CREATE INDEX IF NOT EXISTS shift_roster_outlet_date_idx ON public.shift_roster (outlet_id, date);

ALTER TABLE public.shift_roster ENABLE ROW LEVEL SECURITY;

-- Default privileges memberi ALL ke anon/authenticated — cabut eksplisit, lalu beri seperlunya.
REVOKE ALL ON public.shift_roster FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.shift_roster TO authenticated;

DROP POLICY IF EXISTS shift_roster_hr ON public.shift_roster;
CREATE POLICY shift_roster_hr ON public.shift_roster
  FOR ALL TO authenticated
  USING (public.is_hr_pusat())
  WITH CHECK (public.is_hr_pusat());
