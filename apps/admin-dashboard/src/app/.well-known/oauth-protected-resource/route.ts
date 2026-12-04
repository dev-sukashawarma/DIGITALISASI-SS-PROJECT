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
      resource: `${origin}/api/mcp`,
      authorization_servers: [origin],
      bearer_methods_supported: ['header'],
      scopes_supported: [...MCP_SCOPES],
      resource_name: 'Suka Shawarma Operational MCP',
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
