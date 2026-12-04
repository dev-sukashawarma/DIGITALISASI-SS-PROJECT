import { createHash } from 'node:crypto'
import {
  headerWwwAuthenticate,
  originPublik,
  uraiBasicAuth,
  uraiBearerToken,
  validasiRedirectUri,
  verifikasiPkceS256,
} from './crypto'

describe('mcpConnector crypto & OAuth 2.1 validation', () => {
  it('verifikasiPkceS256 memvalidasi pasangan verifier & challenge S256', () => {
    const verifier = 'a'.repeat(43) + '-._~1234567890'
    const challenge = createHash('sha256').update(verifier, 'ascii').digest('base64url')
    expect(verifikasiPkceS256(verifier, challenge)).toBe(true)
    expect(verifikasiPkceS256('b'.repeat(50), challenge)).toBe(false)
    expect(verifikasiPkceS256('terlalu-pendek', challenge)).toBe(false)
  })

  it('validasiRedirectUri menerima callback resmi ChatGPT, Claude, dan loopback lokal', () => {
    expect(validasiRedirectUri('https://chatgpt.com/connector_platform_oauth_redirect', []).ok).toBe(true)
    expect(validasiRedirectUri('https://platform.openai.com/apps-manage/oauth', []).ok).toBe(true)
    expect(validasiRedirectUri('https://claude.ai/api/mcp/auth_callback', []).ok).toBe(true)
    expect(validasiRedirectUri('https://claude.com/api/mcp/auth_callback', []).ok).toBe(true)
    expect(validasiRedirectUri('http://localhost:53123/callback', []).ok).toBe(true)
    expect(validasiRedirectUri('http://127.0.0.1:8787/oauth/cb', []).ok).toBe(true)
  })

  it('validasiRedirectUri menolak host asing, HTTP non-lokal, fragment, dan kredensial', () => {
    expect(validasiRedirectUri('https://evil.example.com/cb', []).ok).toBe(false)
    expect(validasiRedirectUri('http://chatgpt.com/cb', []).ok).toBe(false)
    expect(validasiRedirectUri('https://claude.ai/cb#frag', []).ok).toBe(false)
    expect(validasiRedirectUri('https://user:pass@claude.ai/cb', []).ok).toBe(false)
    expect(validasiRedirectUri('javascript:alert(1)', []).ok).toBe(false)
  })

  it('validasiRedirectUri mendukung host tambahan lewat allowlist env', () => {
    expect(validasiRedirectUri('https://inspector.internal.id/callback', ['inspector.internal.id']).ok).toBe(true)
  })

  it('uraiBearerToken dan uraiBasicAuth mem-parse header dengan benar', () => {
    expect(uraiBearerToken('Bearer ss_mcp_at_1234')).toBe('ss_mcp_at_1234')
    expect(uraiBearerToken('Basic abc')).toBeNull()

    const encoded = Buffer.from('mc_1234:mcs_secret').toString('base64')
    expect(uraiBasicAuth(`Basic ${encoded}`)).toEqual({ clientId: 'mc_1234', clientSecret: 'mcs_secret' })
  })

  it('originPublik dan headerWwwAuthenticate menyusun metadata RFC 9728', () => {
    const hdrs = new Headers({
      'x-forwarded-host': 'admin.sukashawarma.com',
      'x-forwarded-proto': 'https',
    })
    const origin = originPublik(hdrs, 'http://localhost:3005/api/mcp', '')
    expect(origin).toBe('https://admin.sukashawarma.com')
    expect(headerWwwAuthenticate(origin, 'invalid_token')).toContain(
      'resource_metadata="https://admin.sukashawarma.com/.well-known/oauth-protected-resource/api/mcp"',
    )
  })
})
