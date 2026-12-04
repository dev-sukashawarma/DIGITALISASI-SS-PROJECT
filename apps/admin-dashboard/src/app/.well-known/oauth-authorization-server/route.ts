import { NextResponse, type NextRequest } from 'next/server'
import { headerCors, originPublik } from '@/lib/mcpConnector/crypto'
import { MCP_SCOPES } from '@/lib/mcpConnector/scope'

export const dynamic = 'force-dynamic'

export function GET(req: NextRequest) {
  const origin = originPublik(req.headers, req.url)
  // staticWildcard ('*'): aman di-cache oleh CDN tanpa meracuni header CORS lintas klien (ChatGPT vs Claude).
  const cors = headerCors(null, { staticWildcard: true })
  return NextResponse.json(
    {
      issuer: origin,
      authorization_endpoint: `${origin}/oauth/authorize`,
      token_endpoint: `${origin}/api/oauth/token`,
      registration_endpoint: `${origin}/api/oauth/register`,
      revocation_endpoint: `${origin}/api/oauth/revoke`,
      response_types_supported: ['code'],
      response_modes_supported: ['query'],
      grant_types_supported: ['authorization_code', 'refresh_token'],
      token_endpoint_auth_methods_supported: ['none', 'client_secret_post', 'client_secret_basic'],
      code_challenge_methods_supported: ['S256'],
      scopes_supported: [...MCP_SCOPES],
      service_documentation: `${origin}/dashboard/sistem/mcp-connector`,
    },
    {
      headers: {
        ...cors,
        'Cache-Control': 'public, max-age=60',
      },
    },
  )
}

export function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: headerCors(null, { staticWildcard: true }),
  })
}
