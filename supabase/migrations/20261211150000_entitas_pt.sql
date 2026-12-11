-- Entitas PT pemberi kerja: 1 karyawan = 1 PT (keputusan owner 2026-12-11).
-- Sumber kebenaran: outlet_staff.entitas_id. Kolom JSONB payroll_allocations
-- (staff_financials & payroll_records draft) DIISI TRIGGER mengikuti entitas,
-- supaya pembaca di finance/admin-dashboard (getSukaShawarmaPayrollShare) tetap jalan.
-- Payroll finalized (riwayat <= Nov 2026) tidak diubah alokasinya.

-- 1. Master entitas ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.entitas (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kode       text NOT NULL UNIQUE,
  nama       text NOT NULL UNIQUE,
  aktif      boolean NOT NULL DEFAULT true,
  urutan     int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.entitas (kode, nama, urutan) VALUES
  ('SPB', 'PT Suka Profit Berkah', 1),
  ('AKBAR', 'PT Akbar Capital', 2),
  ('BARMEN', 'BARMEN', 3)
ON CONFLICT (kode) DO NOTHING;

ALTER TABLE public.entitas ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.entitas FROM anon, authenticated;
GRANT SELECT ON public.entitas TO authenticated;
GRANT INSERT, UPDATE ON public.entitas TO authenticated;

DROP POLICY IF EXISTS entitas_read ON public.entitas;
CREATE POLICY entitas_read ON public.entitas FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS entitas_tulis_gaji ON public.entitas;
CREATE POLICY entitas_tulis_gaji ON public.entitas FOR ALL TO authenticated
  USING ((SELECT public.can_write_payroll())) WITH CHECK ((SELECT public.can_write_payroll()));

CREATE OR REPLACE FUNCTION public.entitas_kunci_spb()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF OLD.kode = 'SPB' AND (TG_OP = 'DELETE' OR NEW.nama IS DISTINCT FROM OLD.nama OR NEW.kode IS DISTINCT FROM OLD.kode) THEN
    RAISE EXCEPTION 'Nama PT Suka Profit Berkah dikunci: dibaca laporan Laba Rugi.';
  END IF;
  RETURN COALESCE(NEW, OLD);
END $$;

DROP TRIGGER IF EXISTS trg_entitas_00_kunci_spb ON public.entitas;
CREATE TRIGGER trg_entitas_00_kunci_spb BEFORE UPDATE OR DELETE ON public.entitas
  FOR EACH ROW EXECUTE FUNCTION public.entitas_kunci_spb();

CREATE OR REPLACE FUNCTION public.entitas_spb_id()
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT id FROM public.entitas WHERE kode = 'SPB';
$$;

CREATE OR REPLACE FUNCTION public.alokasi_dari_entitas(p_entitas uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT jsonb_build_array(jsonb_build_object('company_name', e.nama, 'percentage', 100))
  FROM public.entitas e
  WHERE e.id = COALESCE(p_entitas, public.entitas_spb_id());
$$;

-- 2. Kolom entitas_id ----------------------------------------------------------
ALTER TABLE public.outlet_staff ADD COLUMN IF NOT EXISTS entitas_id uuid REFERENCES public.entitas(id);
UPDATE public.outlet_staff SET entitas_id = public.entitas_spb_id() WHERE entitas_id IS NULL;
ALTER TABLE public.outlet_staff ALTER COLUMN entitas_id SET DEFAULT public.entitas_spb_id();
ALTER TABLE public.outlet_staff ALTER COLUMN entitas_id SET NOT NULL;
CREATE INDEX IF NOT EXISTS idx_outlet_staff_entitas ON public.outlet_staff (entitas_id);

ALTER TABLE public.payroll_records ADD COLUMN IF NOT EXISTS entitas_id uuid REFERENCES public.entitas(id);
CREATE INDEX IF NOT EXISTS idx_payroll_records_entitas ON public.payroll_records (entitas_id);

-- 3. Trigger sinkron alokasi ---------------------------------------------------
CREATE OR REPLACE FUNCTION public.staff_financials_alokasi_entitas()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  NEW.payroll_allocations := public.alokasi_dari_entitas(
    (SELECT entitas_id FROM public.outlet_staff WHERE id = NEW.staff_id));
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_staff_financials_alokasi_entitas ON public.staff_financials;
CREATE TRIGGER trg_staff_financials_alokasi_entitas BEFORE INSERT OR UPDATE ON public.staff_financials
  FOR EACH ROW EXECUTE FUNCTION public.staff_financials_alokasi_entitas();

CREATE OR REPLACE FUNCTION public.payroll_records_entitas()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  NEW.entitas_id := COALESCE(
    (SELECT entitas_id FROM public.outlet_staff WHERE id = NEW.staff_id), public.entitas_spb_id());
  NEW.payroll_allocations := public.alokasi_dari_entitas(NEW.entitas_id);
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_payroll_records_entitas ON public.payroll_records;
-- Hanya draft periode Desember 2026 ke atas: draft lama (Jul–Nov) & slip yang dikembalikan
-- ke draft tetap memakai alokasi riwayatnya.
CREATE TRIGGER trg_payroll_records_entitas BEFORE INSERT OR UPDATE ON public.payroll_records
  FOR EACH ROW WHEN (NEW.status = 'draft' AND NEW.period_year * 100 + NEW.period_month >= 202612)
  EXECUTE FUNCTION public.payroll_records_entitas();

CREATE OR REPLACE FUNCTION public.outlet_staff_sinkron_entitas()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.staff_financials SET payroll_allocations = payroll_allocations WHERE staff_id = NEW.id;
  UPDATE public.payroll_records SET entitas_id = NEW.entitas_id
   WHERE staff_id = NEW.id AND status = 'draft' AND period_year * 100 + period_month >= 202612;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_outlet_staff_sinkron_entitas ON public.outlet_staff;
CREATE TRIGGER trg_outlet_staff_sinkron_entitas AFTER UPDATE OF entitas_id ON public.outlet_staff
  FOR EACH ROW WHEN (NEW.entitas_id IS DISTINCT FROM OLD.entitas_id)
  EXECUTE FUNCTION public.outlet_staff_sinkron_entitas();

-- 4. Penugasan karyawan (berlaku payroll Desember 2026) ------------------------
DO $$
DECLARE r record; v_id uuid; v_n int;
BEGIN
  FOR r IN SELECT * FROM (VALUES
      ('Tri Gusfri Nasnur', 'AKBAR'), ('Rendy Irawan', 'AKBAR'), ('Maulana Yusuf', 'AKBAR'),
      ('Muhammad Fazri Ardiansyah', 'AKBAR'), ('Ahmad Darin', 'BARMEN'), ('Muhammad Idrus', 'BARMEN')) AS t(nama, kode)
  LOOP
    SELECT count(*), min(id::text)::uuid INTO v_n, v_id FROM public.outlet_staff WHERE name = r.nama;
    IF v_n <> 1 THEN RAISE EXCEPTION 'Penugasan entitas: % ditemukan % baris', r.nama, v_n; END IF;
    UPDATE public.outlet_staff SET entitas_id = (SELECT id FROM public.entitas WHERE kode = r.kode) WHERE id = v_id;
  END LOOP;
END $$;

-- Sinkronkan semua alokasi (termasuk Irsyad 50/50 → 100% SPB) & draft Desember.
UPDATE public.staff_financials SET payroll_allocations = payroll_allocations;
UPDATE public.payroll_records SET status = status
 WHERE status = 'draft' AND period_year * 100 + period_month >= 202612;

-- Riwayat (finalized & draft < Desember): isi entitas_id saja dari entri utama berporsi terbesar;
-- payroll_allocations-nya tidak disentuh (trigger draft hanya untuk periode >= 202612).
UPDATE public.payroll_records p
   SET entitas_id = COALESCE((
     SELECT e.id
       FROM jsonb_array_elements(
              CASE WHEN jsonb_typeof(p.payroll_allocations) = 'array' THEN p.payroll_allocations ELSE '[]'::jsonb END) a
       JOIN public.entitas e ON lower(e.nama) = lower(trim(a ->> 'company_name'))
      WHERE COALESCE(a ->> 'component', 'all') = 'all'
      ORDER BY CASE WHEN (a ->> 'percentage') ~ '^[0-9]+(\.[0-9]+)?$' THEN (a ->> 'percentage')::numeric ELSE 0 END DESC,
               e.urutan
      LIMIT 1), public.entitas_spb_id())
 WHERE p.entitas_id IS NULL;

-- 5. Gian dikembalikan ke Kantor Pusat (admin_hr; lokasi sempat terpindah tanpa jejak).
DO $$
DECLARE v_n int; v_kp uuid;
BEGIN
  SELECT count(*), min(id::text)::uuid INTO v_n, v_kp FROM public.outlets WHERE name = 'KANTOR PUSAT';
  IF v_n <> 1 THEN RAISE EXCEPTION 'KANTOR PUSAT ditemukan % baris', v_n; END IF;
  UPDATE public.outlet_staff SET outlet_id = v_kp, sub_role = NULL WHERE name = 'Muhammad Gian Mahadika';
  GET DIAGNOSTICS v_n = ROW_COUNT;
  IF v_n <> 1 THEN RAISE EXCEPTION 'Gian ditemukan % baris', v_n; END IF;
END $$;
