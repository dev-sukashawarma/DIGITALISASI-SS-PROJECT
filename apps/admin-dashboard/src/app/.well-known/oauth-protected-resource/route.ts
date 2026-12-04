import { NextResponse, type NextRequest } from 'next/server'
import { headerCors, originPublik } from '@/lib/mcpConnector/crypto'
import { MCP_SCOPES } from '@/lib/mcpConnector/scope'

export const dynamic = 'force-dynamic'

export function GET(req: NextRequest) {
  const origin = originPublik(req.headers, req.url)
  const cors = headerCors(req.headers.get('origin'))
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
        'Cache-Control': 'public, max-age=300',
      },
    },
  )
}

export function OPTIONS(req: NextRequest) {
  return new NextResponse(null, {
    status: 204,
    headers: headerCors(req.headers.get('origin')),
  })
}
