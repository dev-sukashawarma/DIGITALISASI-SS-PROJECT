import { cookies, headers } from 'next/headers'
import { getVerifiedUserId } from '@suka/auth'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { cocokRedirectUri, originPublik } from '@/lib/mcpConnector/crypto'
import {
  ambilKlienOAuth,
  ambilStafAktifConnector,
  validasiResourceTarget,
} from '@/lib/mcpConnector/server'
import { konfigurasiMarcomBridge } from '@/lib/mcpConnector/marcomBridge'
import { bolehHrRinci, MCP_DEFAULT_SCOPES, uraiScopeString, type McpScope } from '@/lib/mcpConnector/scope'
import OAuthAuthorizeClient from './OAuthAuthorizeClient'

export const dynamic = 'force-dynamic'

function ambilSatu(val: string | string[] | undefined): string {
  if (Array.isArray(val)) return val[0] ?? ''
  return val ?? ''
}

export default async function HalamanOAuthAuthorize({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const sp = await searchParams
  const clientId = ambilSatu(sp.client_id)
  const redirectUri = ambilSatu(sp.redirect_uri)
  const responseType = ambilSatu(sp.response_type)
  const state = ambilSatu(sp.state)
  const codeChallenge = ambilSatu(sp.code_challenge)
  const codeChallengeMethod = ambilSatu(sp.code_challenge_method)
  const rawResource = ambilSatu(sp.resource)
  const rawScope = ambilSatu(sp.scope)

  const hdrs = await headers()
  const origin = originPublik(hdrs, 'https://admin.sukashawarma.com')

  let errorPesan: string | null = null
  let clientName = ''
  let redirectHost = ''
  let canonicalRedirectUri = redirectUri
  let validatedResource = ''

  if (responseType !== 'code') {
    errorPesan = 'Parameter response_type wajib bernilai "code".'
  } else if (!clientId || !redirectUri) {
    errorPesan = 'Parameter client_id dan redirect_uri wajib disertakan.'
  } else if (codeChallengeMethod !== 'S256' || codeChallenge.length < 43 || codeChallenge.length > 128) {
    errorPesan = 'Parameter PKCE (code_challenge & code_challenge_method=S256) tidak valid.'
  }

  if (!errorPesan) {
    const resCheck = validasiResourceTarget(rawResource, origin)
    if (!resCheck.ok) {
      errorPesan = resCheck.alasan
    } else {
      validatedResource = resCheck.resource ?? ''
    }
  }

  let svc: any = null
  if (!errorPesan) {
    try {
      svc = createServiceClient()
      const klien = await ambilKlienOAuth(svc, clientId)
      const uriMatch = klien ? cocokRedirectUri(klien.redirect_uris, redirectUri) : { ok: false as const }
      if (!klien) {
        errorPesan = 'Klien OAuth tidak terdaftar atau client_id tidak valid.'
      } else if (!uriMatch.ok) {
        errorPesan = 'redirect_uri tidak cocok dengan daftar URI yang didaftarkan klien.'
      } else {
        clientName = klien.client_name
        canonicalRedirectUri = uriMatch.canonicalUri
        try {
          redirectHost = new URL(canonicalRedirectUri).host
        } catch {
          redirectHost = canonicalRedirectUri
        }
      }
    } catch (e) {
      errorPesan = e instanceof Error ? e.message : 'Server tidak dapat memverifikasi klien OAuth.'
    }
  }

  if (errorPesan) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
        <div className="w-full max-w-md rounded-2xl border border-red-200 bg-white p-6 shadow-sm">
          <h1 className="text-lg font-bold text-red-700">Permintaan Otorisasi Tidak Valid</h1>
          <p className="mt-2 text-sm text-slate-600">{errorPesan}</p>
          <p className="mt-4 text-xs text-slate-400">
            Tutup tab ini lalu coba sambungkan ulang dari ChatGPT atau Claude.
          </p>
        </div>
      </main>
    )
  }

  // Periksa sesi login Suka Shawarma yang sedang aktif (cookie SSO .sukashawarma.com)
  const cookieStore = await cookies()
  const supabase = await createClient()
  const userId = await getVerifiedUserId(supabase, cookieStore.getAll())

  let authState:
    | { kind: 'unauthenticated' }
    | { kind: 'forbidden'; name: string; role: string }
    | { kind: 'authorized'; userId: string; name: string; role: 'owner' | 'admin' | 'developer'; canHrRinci: boolean } = {
    kind: 'unauthenticated',
  }

  if (userId && svc) {
    try {
      const staf = await ambilStafAktifConnector(svc, userId)
      if (staf) {
        authState = {
          kind: 'authorized',
          userId: staf.id,
          name: staf.name,
          role: staf.role,
          canHrRinci: bolehHrRinci(staf.role),
        }
      } else {
        const { data: rawStaff } = await svc
          .from('outlet_staff')
          .select('name, username, role, status')
          .eq('id', userId)
          .maybeSingle()
        authState = {
          kind: 'forbidden',
          name: String(rawStaff?.name || rawStaff?.username || 'Akun Saat Ini'),
          role: String(rawStaff?.role || 'tidak diketahui') + (rawStaff?.status !== 'active' ? ' (nonaktif)' : ''),
        }
      }
    } catch (e) {
      console.error('[mcp-connector] gagal membaca staf di /oauth/authorize:', e)
    }
  }

  // Default checkbox: semua domain non-hr_rinci (bila client minta subset valid non-hr_rinci, ikuti; hr_rinci selalu unchecked awal)
  const diminta = uraiScopeString(rawScope).filter((s) => s !== 'hr_rinci')
  const defaultScopes: McpScope[] = diminta.length > 0 ? diminta : [...MCP_DEFAULT_SCOPES]

  return (
    <OAuthAuthorizeClient
      authState={authState}
      clientName={clientName}
      redirectHost={redirectHost}
      marcomBridgeAktif={Boolean(konfigurasiMarcomBridge())}
      defaultScopes={defaultScopes}
      oauthParams={{
        client_id: clientId,
        redirect_uri: canonicalRedirectUri,
        state,
        code_challenge: codeChallenge,
        code_challenge_method: codeChallengeMethod,
        resource: validatedResource,
      }}
    />
  )
}
