/// <reference lib="deno.ns" />
import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import { assertAdmin, CALLER_COLUMNS, assertBolehKelolaAkun, peranTarget } from "../_shared/admin-guard.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const admin = createClient(url, serviceKey);

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) throw new Error("Missing auth header");
    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: userError } = await admin.auth.getUser(token);
    if (userError || !user) throw new Error("Invalid token");

    const { data: caller } = await admin
      .from("outlet_staff").select(CALLER_COLUMNS).eq("id", user.id).maybeSingle();
    assertAdmin(caller);

    const { staff_id, new_password } = await req.json();
    if (!staff_id || !new_password) throw new Error("Missing staff_id or new_password");
    if (String(new_password).length < 6) throw new Error("Password minimal 6 karakter");
    // Reset password akun lain = bisa masuk sebagai akun itu → wajib cek peran target.
    assertBolehKelolaAkun(caller!, user.id, { id: staff_id, peranLama: await peranTarget(admin, staff_id) });

    const { error } = await admin.auth.admin.updateUserById(staff_id, { password: new_password });
    if (error) throw error;

    return new Response(JSON.stringify({ ok: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ ok: false, error: err.message }), {
      status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
