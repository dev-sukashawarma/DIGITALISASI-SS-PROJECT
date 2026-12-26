-- Migration: 20300257120000_tighten_login_rate_limit.sql
-- Perketat rate limit login & ganti password:
--   - Jendela waktu: 10 menit -> 15 menit
--   - Maks gagal per akun (identifier): 8 -> 5 kali
--   - Maks gagal per IP: 20 -> 10 kali
--   - Mengembalikan remaining_attempts agar UI dapat menampilkan sisa percobaan

CREATE OR REPLACE FUNCTION public.check_login_rate_limit(p_ip text, p_identifier text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_ip text := COALESCE(NULLIF(btrim(p_ip), ''), 'unknown');
  v_ident text := lower(COALESCE(NULLIF(btrim(p_identifier), ''), 'unknown'));
  v_window timestamptz := now() - interval '15 minutes';
  v_ident_fails int := 0;
  v_ip_fails int := 0;
  v_oldest timestamptz;
  v_retry int := 900;
  v_remaining int := 5;
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role'
     AND COALESCE(auth.jwt() ->> 'role', '') <> 'service_role'
     AND current_user NOT IN ('postgres', 'supabase_admin') THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
  END IF;

  SELECT count(*), min(attempted_at)
    INTO v_ident_fails, v_oldest
    FROM public.auth_login_attempts
   WHERE identifier_key = v_ident
     AND success = false
     AND cleared = false
     AND attempted_at >= v_window;

  IF v_ident_fails >= 5 THEN
    v_retry := GREATEST(60, LEAST(900, CEIL(EXTRACT(EPOCH FROM ((v_oldest + interval '15 minutes') - now())))::int));
    RETURN jsonb_build_object(
      'allowed', false,
      'retry_after_sec', v_retry,
      'remaining_attempts', 0,
      'reason', 'identifier_locked'
    );
  END IF;

  v_remaining := GREATEST(0, 5 - v_ident_fails);

  IF v_ip <> 'unknown' THEN
    SELECT count(*), min(attempted_at)
      INTO v_ip_fails, v_oldest
      FROM public.auth_login_attempts
     WHERE ip_address = v_ip
       AND success = false
       AND cleared = false
       AND attempted_at >= v_window;

    IF v_ip_fails >= 10 THEN
      v_retry := GREATEST(60, LEAST(900, CEIL(EXTRACT(EPOCH FROM ((v_oldest + interval '15 minutes') - now())))::int));
      RETURN jsonb_build_object(
        'allowed', false,
        'retry_after_sec', v_retry,
        'remaining_attempts', 0,
        'reason', 'ip_rate_limited'
      );
    END IF;

    v_remaining := LEAST(v_remaining, GREATEST(0, 10 - v_ip_fails));
  END IF;

  RETURN jsonb_build_object(
    'allowed', true,
    'retry_after_sec', 0,
    'remaining_attempts', v_remaining,
    'reason', null
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.record_login_attempt(p_ip text, p_identifier text, p_success boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_ip text := COALESCE(NULLIF(btrim(p_ip), ''), 'unknown');
  v_ident text := lower(COALESCE(NULLIF(btrim(p_identifier), ''), 'unknown'));
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role'
     AND COALESCE(auth.jwt() ->> 'role', '') <> 'service_role'
     AND current_user NOT IN ('postgres', 'supabase_admin') THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
  END IF;

  IF p_success THEN
    UPDATE public.auth_login_attempts
       SET cleared = true
     WHERE identifier_key = v_ident
       AND ip_address = v_ip
       AND success = false
       AND cleared = false
       AND attempted_at >= now() - interval '15 minutes';
  END IF;

  INSERT INTO public.auth_login_attempts (ip_address, identifier_key, success)
  VALUES (v_ip, v_ident, p_success);
END;
$function$;

NOTIFY pgrst, 'reload schema';
