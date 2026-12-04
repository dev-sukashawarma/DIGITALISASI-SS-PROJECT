import { createHash } from 'node:crypto'
import {
  cocokRedirectUri,
  headerCors,
  headerWwwAuthenticate,
  originPublik,
  uraiBasicAuth,
  uraiBearerToken,
  validasiRedirectUri,
  verifikasiPkceS256,
  verifikasiSameOrigin,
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

  it('cocokRedirectUri menangani normalisasi trailing slash & RFC 8252 loopback dynamic port', () => {
    expect(cocokRedirectUri(['http://127.0.0.1:54321/'], 'http://127.0.0.1:54321').ok).toBe(true)
    expect(cocokRedirectUri(['http://127.0.0.1:54321/callback'], 'http://127.0.0.1:60000/callback').ok).toBe(true)
    expect(cocokRedirectUri(['http://127.0.0.1:54321/callback'], 'http://127.0.0.1:60000/other').ok).toBe(false)
    expect(cocokRedirectUri(['https://claude.ai/api/mcp/auth_callback'], 'https://claude.ai:8443/api/mcp/auth_callback').ok).toBe(false)
  })

  it('originPublik menolak X-Forwarded-Host asing dan mengambil hop terakhir yang dipercaya', () => {
    const spoofed = new Headers({
      'x-forwarded-host': 'evil.invalid, admin.sukashawarma.com',
      'x-forwarded-proto': 'http, https',
    })
    expect(originPublik(spoofed, 'https://admin.sukashawarma.com/api/mcp', '')).toBe('https://admin.sukashawarma.com')

    const fullyEvil = new Headers({
      'x-forwarded-host': 'evil.invalid',
      host: 'evil.invalid',
    })
    expect(originPublik(fullyEvil, 'https://evil.invalid/api/mcp', '')).toBe('https://admin.sukashawarma.com')
  })

  it('verifikasiSameOrigin menolak lintas origin (anti-CSRF)', () => {
    expect(
      verifikasiSameOrigin(new Headers({ origin: 'https://admin.sukashawarma.com', 'sec-fetch-site': 'same-origin' }), 'https://admin.sukashawarma.com'),
    ).toBe(true)
    expect(
      verifikasiSameOrigin(new Headers({ origin: 'https://finance.sukashawarma.com', 'sec-fetch-site': 'same-site' }), 'https://admin.sukashawarma.com'),
    ).toBe(false)
    expect(verifikasiSameOrigin(new Headers({}), 'https://admin.sukashawarma.com')).toBe(false)
  })

  it('headerCors staticWildcard tidak merefleksikan Origin agar aman di CDN', () => {
    const cors = headerCors('https://chatgpt.com', { staticWildcard: true })
    expect(cors['Access-Control-Allow-Origin']).toBe('*')
    expect(cors.Vary).toBeUndefined()
  })

  it('uraiBearerToken, uraiBasicAuth, dan headerWwwAuthenticate bekerja konsisten', () => {
    expect(uraiBearerToken('Bearer ss_mcp_at_1234')).toBe('ss_mcp_at_1234')
    expect(uraiBearerToken('Basic abc')).toBeNull()

    const encoded = Buffer.from('mc_1234:mcs_secret').toString('base64')
    expect(uraiBasicAuth(`Basic ${encoded}`)).toEqual({ clientId: 'mc_1234', clientSecret: 'mcs_secret' })

    expect(headerWwwAuthenticate('https://admin.sukashawarma.com', 'invalid_token')).toContain(
      'resource_metadata="https://admin.sukashawarma.com/.well-known/oauth-protected-resource/api/mcp"',
    )
  })
})
