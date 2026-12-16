const VALID_ROLES = ["admin", "admin_hr", "owner", "spv", "leader", "kasir", "crew", "kiosk", "kitchen", "mitra"];
const VALID_STATUSES = ["active", "inactive", "on_leave"];

export type Caller = { id?: string; role: string; status?: string | null; boleh_lihat_gaji?: boolean | null };

/** Kolom pemanggil yang dibutuhkan guard — pakai di `.select(CALLER_COLUMNS)`. */
export const CALLER_COLUMNS = "id, role, status, boleh_lihat_gaji";

export function assertAdmin(caller: Caller | null): void {
  if (!caller || !["admin", "admin_hr", "owner", "developer"].includes(caller.role)) {
    throw new Error("Unauthorized: Only privileged roles (admin, admin_hr, owner) can perform this action");
  }
  if (caller.status && caller.status !== "active") {
    throw new Error("Unauthorized: akun pemanggil tidak aktif");
  }
}

/**
 * Cermin `apps/HR/src/lib/peranAkun.ts` (`alasanTolakKelolaAkun`) — ubah keduanya.
 * admin tak boleh menyentuh/memberi owner & developer; admin_hr juga tak boleh admin.
 * Tak ada yang boleh mengubah peran/status/password-reset akun sendiri lewat jalur admin.
 */
const TERLARANG: Record<string, string[]> = {
  admin: ["owner", "developer"],
  admin_hr: ["owner", "developer", "admin"],
};
const TERLARANG_LAINNYA = ["owner", "developer", "admin", "admin_hr"];

export function assertBolehKelolaAkun(
  caller: Caller,
  callerId: string,
  target: { id?: string | null; peranLama?: string | null; peranBaru?: string | null; aksiAkses?: boolean },
): void {
  const diriSendiri = !!target.id && target.id === callerId;
  const peranBerubah = !!target.peranBaru && target.peranBaru !== target.peranLama;
  if (diriSendiri && (peranBerubah || target.aksiAkses)) {
    throw new Error("Forbidden: tidak boleh mengubah peran/status akun sendiri");
  }
  if (caller.role === "owner" || caller.role === "developer") return;
  const terlarang = TERLARANG[caller.role] ?? TERLARANG_LAINNYA;
  if (target.peranLama && terlarang.includes(target.peranLama) && !diriSendiri) {
    throw new Error(`Forbidden: ${caller.role} tidak boleh mengelola akun ber-peran ${target.peranLama}`);
  }
  if (peranBerubah && terlarang.includes(target.peranBaru!)) {
    throw new Error(`Forbidden: ${caller.role} tidak boleh memberi peran ${target.peranBaru}`);
  }
}

/** Cermin `can_write_payroll()`: admin_hr butuh boleh_lihat_gaji. */
export function punyaIzinGaji(caller: Caller): boolean {
  if (["owner", "admin", "developer"].includes(caller.role)) return true;
  return caller.role === "admin_hr" && caller.boleh_lihat_gaji === true;
}

const FIELD_GAJI = [
  "basic_salary", "allowance_position", "allowance_presence", "allowance_meal",
  "allowance_transport", "allowance_communication", "sales_bonus", "deduction_kasbon",
  "deduction_bpjs", "bank_name", "bank_account_number", "bank_account_name",
  "npwp", "bpjs_ketenagakerjaan", "bpjs_kesehatan",
];
const PERAN_PEMBACA_GAJI = ["owner", "admin", "developer", "admin_finance", "finance"];

/** Tolak field gaji / pemberian peran pembaca gaji bila pemanggil tak punya izin gaji. */
export function assertIzinGajiBila(
  caller: Caller,
  body: Record<string, unknown>,
  peranLama?: string | null,
): void {
  if (punyaIzinGaji(caller)) return;
  if (FIELD_GAJI.some((k) => body[k] !== undefined)) {
    throw new Error("Forbidden: mengubah data gaji butuh izin gaji");
  }
  const baru = body.role as string | undefined;
  if (baru && baru !== peranLama && (PERAN_PEMBACA_GAJI.includes(baru) || PERAN_PEMBACA_GAJI.includes(peranLama ?? ""))) {
    throw new Error("Forbidden: memberi/mencabut peran pembaca gaji butuh izin gaji");
  }
}

/** Ambil peran akun target (null bila tidak ada). */
// deno-lint-ignore no-explicit-any
export async function peranTarget(admin: any, staffId: string): Promise<string | null> {
  const { data, error } = await admin.from("outlet_staff").select("role").eq("id", staffId).maybeSingle();
  if (error) throw error;
  return data?.role ?? null;
}

export function validateCreateInput(body: {
  name?: string;
  username?: string;
  password?: string;
  role?: string;
  outlet_id?: string;
  outlet_ids?: string[];
}): void {
  const { name, username, password, role, outlet_id, outlet_ids } = body;
  if (!name || !username || !password || !role || !outlet_id) {
    throw new Error("Missing required fields");
  }
  if (!VALID_ROLES.includes(role)) {
    throw new Error(`Invalid role: ${role}`);
  }
  if (role === "leader" && (!outlet_ids || outlet_ids.length === 0)) {
    throw new Error("leader requires outlet_ids (minimal 1 outlet binaan)");
  }
}

export function validateStatus(status: string): string {
  if (!VALID_STATUSES.includes(status)) {
    throw new Error(`Invalid status: ${status}`);
  }
  return status;
}
